const engine = require('../../utils/draw-engine');
const quizMod = require('../../utils/quiz');
const sound = require('../../utils/sound');
const poster = require('../../utils/poster');

function computeTableRows(tables, bigScreenMode) {
  const n = tables.length;
  if (bigScreenMode && n <= 3) return [tables];
  if (n <= 2) return [tables];
  if (n === 3) return [[tables[0]], [tables[1], tables[2]]];
  if (n === 4) return [[tables[0], tables[1]], [tables[2], tables[3]]];
  if (n === 5) return [[tables[0], tables[1]], [tables[2], tables[3], tables[4]]];
  return [[tables[0], tables[1], tables[2]], [tables[3], tables[4], tables[5]]];
}

function getTableSizeClass(count, bigScreenMode) {
  if (bigScreenMode) return count <= 3 ? 'sz-big-3' : 'sz-big-6';
  if (count === 1) return 'sz-1';
  if (count <= 4) return 'sz-2to4';
  return 'sz-5to6';
}

function formatLeadersText(leaders) {
  return (leaders || []).map((l) => l.name + (l.fullName ? `（${l.fullName}）` : '')).join('\n');
}

Page({
  data: {
    activeView: 'home', // 'home' | 'draw' | 'quiz'
    bigScreenMode: false,

    // Shared meta
    subtitle: engine.DEFAULT_CONFIG.subtitle,
    title: engine.DEFAULT_CONFIG.title,
    soundEnabled: true,
    vibrateEnabled: true,
    drawMode: 'sequential',
    hasLeaders: true,
    totalPeople: 26,
    tableCount: 3,

    // Home progress badges
    drawProgressText: '进度 0/26',
    drawProgressDone: false,
    quizProgressText: '已公开 0/10',
    quizProgressDone: false,

    // Draw view state
    tables: [],
    tableRows: [],
    tableSizeClass: 'sz-2to4',
    remainingLeadersCount: 3,
    remainingEmployeesCount: 23,
    phase: 'leader',
    phaseText: '领导抽签 0/3',
    drawBtnText: '抽取一号桌领导',
    remainingHint: '',
    revealLabel: '准备就绪 · 先抽领导座位',
    revealName: '点击下方开始抽签',
    revealDest: '共 3 桌 · 26 人',
    isAnimating: false,
    isRolling: false,
    autoMode: false,
    canUndo: false,
    activeTableId: -1,
    targetKey: '',
    landedKey: '',
    flashTableId: -1,
    selectedSeatKey: '',
    selectedSeatName: '',
    flying: {
      visible: false,
      text: '',
      isLeader: false,
      style: ''
    },
    ring: {
      visible: false,
      x: 0,
      y: 0
    },

    // Modals: '' | 'roster' | 'summary' | 'poster' | 'settings' | 'quiz' | 'quizEdit'
    modalType: '',
    rosterLeaders: [],
    rosterEmployees: [],
    summaryCards: [],
    posterPath: '',

    // Quiz view state
    quizCards: [],
    quizHeaderSummary: '已公开 0/10 题 · 8气氛 + 2业务',
    quizRevealedCount: 0,
    quizRemainingCount: 10,
    rollingQuizId: -1,
    currentQuiz: null,
    currentQuizOptIdx: -1,

    // Quiz Editor state
    editQuizIdx: 0,
    editQuizPickerLabels: [],
    editQuizDraft: {
      category: 'fun',
      tag: '',
      question: '',
      optionsText: '',
      answer: '',
      explanation: ''
    },

    // Settings state
    settingsTab: 'roster',
    settingsError: '',
    settingsDraft: null,
    draftTotalSeats: 26,
    draftTotalPeople: 26,
    draftLeadersCount: 3,
    draftEmployeesCount: 23,
    draftLeadersText: '',
    draftEmployeesText: '',
    allPeopleNames: [],
    tableLabels: [],
    pinPersonIdx: 0,
    pinTableIdx: 0,
    sameAIdx: 0,
    sameBIdx: 1,
    avoidAIdx: 0,
    avoidBIdx: 1,
    draftPinLabels: [],
    draftSameLabels: [],
    draftAvoidLabels: []
  },

  onLoad() {
    this._timers = [];
    this._rollInterval = null;
    this._drawRunId = 0;
    this._selectedSeat = null;
    this._drawState = engine.createInitialState(engine.DEFAULT_CONFIG);
    this._quizState = quizMod.createInitialQuizState(quizMod.DEFAULT_QUIZ_QUESTIONS);

    let restored = false;
    try {
      const raw = wx.getStorageSync(engine.STORAGE_KEY);
      const hydrated = engine.hydrateState(raw);
      if (hydrated && hydrated.draw) {
        this._drawState = hydrated.draw;
        if (hydrated.quiz) {
          this._quizState = quizMod.normalizeQuizState(hydrated.quiz);
        }
        const filled = this._drawState.tables.reduce((s, t) => s + t.filledCount, 0);
        restored = filled > 0 || this._quizState.revealedIds.length > 0;
      }
    } catch (e) {
      // Ignore corrupt storage
    }

    this.syncViewData(this._getIdleRevealPatch());
    if (restored) {
      wx.showToast({ title: '已恢复上次进度', icon: 'none', duration: 1800 });
    }
  },

  _getIdleRevealPatch() {
    const ds = this._drawState;
    const totalPeople = ds.config.leaders.length + ds.config.employees.length;
    const filled = ds.tables.reduce((s, t) => s + t.filledCount, 0);
    if (ds.phase === 'done') {
      return {
        revealLabel: '全部落座完成',
        revealName: '祝各位抽签顺利！',
        revealDest: `${ds.tables.length} 桌 · ${totalPeople} 人`
      };
    }
    if (filled > 0) {
      return {
        revealLabel: ds.phase === 'leader' ? '领导抽签进行中' : '员工抽签进行中',
        revealName: `已落座 ${filled}/${totalPeople} 人`,
        revealDest: '点击继续抽签'
      };
    }
    return {
      revealLabel: ds.config.leaders.length > 0 ? '准备就绪 · 先抽领导座位' : '准备就绪 · 开始员工抽签',
      revealName: '点击下方开始抽签',
      revealDest: `共 ${ds.tables.length} 桌 · ${totalPeople} 人`
    };
  },

  onUnload() {
    this.cancelRunningDraw();
  },

  onShareAppMessage() {
    return {
      title: this._drawState.config.title || '中信银行南七支行抽签',
      path: '/pages/index/index'
    };
  },

  onShareTimeline() {
    return {
      title: this._drawState.config.title || '中信银行南七支行抽签'
    };
  },

  scheduleTimer(fn, ms) {
    const id = setTimeout(() => {
      this._timers = this._timers.filter((t) => t !== id);
      fn();
    }, ms);
    this._timers.push(id);
    return id;
  },

  cancelRunningDraw() {
    this._drawRunId++;
    this._timers.forEach((id) => clearTimeout(id));
    this._timers = [];
    if (this._rollInterval) {
      clearInterval(this._rollInterval);
      this._rollInterval = null;
    }
    this.setData({
      isAnimating: false,
      isRolling: false,
      autoMode: false,
      targetKey: '',
      rollingQuizId: -1,
      flying: { visible: false, text: '', isLeader: false, style: '' },
      ring: { visible: false, x: 0, y: 0 }
    });
  },

  persistAll() {
    try {
      const payload = engine.serializeState(this._drawState, this._quizState);
      wx.setStorageSync(engine.STORAGE_KEY, payload);
    } catch (e) {
      // Ignore storage quota issues
    }
  },

  syncViewData(extra) {
    const ds = this._drawState;
    const cfg = ds.config;
    const qs = this._quizState;
    const hasLeaders = cfg.leaders.length > 0;
    const totalPeople = cfg.leaders.length + cfg.employees.length;
    const filledTotal = ds.tables.reduce((s, t) => s + t.filledCount, 0);
    const leadersDone = cfg.leaders.length - ds.remainingLeaders.length;
    const empDone = cfg.employees.length - ds.remainingEmployees.length;

    let phaseText = '';
    let drawBtnText = '';
    let remainingHint = '';
    if (ds.phase === 'leader') {
      const nextT = cfg.drawMode === 'sequential' ? (ds.tables.find((t) => !t.leader) || ds.tables[0]) : null;
      phaseText = `领导抽签 ${leadersDone}/${cfg.leaders.length}`;
      drawBtnText = nextT ? `抽取${nextT.label}领导` : '随机抽取领导';
      remainingHint = `待抽领导：${ds.remainingLeaders.map((l) => l.name).join('、')}`;
    } else if (ds.phase === 'employee') {
      const empStart = hasLeaders ? 1 : 0;
      const nextT = cfg.drawMode === 'sequential'
        ? (ds.tables.find((t) => t.seats.some((s, i) => i >= empStart && !s.name)) || ds.tables[0])
        : null;
      phaseText = `员工抽签 ${empDone}/${cfg.employees.length}`;
      drawBtnText = `${nextT ? '抽取' + nextT.label + '员工' : '随机抽取员工'}（剩 ${ds.remainingEmployees.length} 人）`;
      const preview = ds.remainingEmployees.slice(0, 6).join('、');
      remainingHint = `待抽员工：${preview}${ds.remainingEmployees.length > 6 ? ` 等 ${ds.remainingEmployees.length} 人` : ''} · 点击座位换座`;
    } else {
      phaseText = `已完成 · 共 ${totalPeople} 人落座`;
      drawBtnText = '全部抽签完成（看总览/海报）';
      remainingHint = '点击「总览」可复制文字或保存分桌海报，点击座位可换座微调';
    }

    const revealedSet = new Set((qs.revealedIds || []).map(Number));
    const funCount = qs.questions.filter((q) => q.category !== 'banking').length;
    const bankCount = qs.questions.filter((q) => q.category === 'banking').length;
    const quizCards = qs.questions.map((q) => {
      const isRevealed = revealedSet.has(q.id);
      return {
        id: q.id,
        numStr: q.id < 10 ? '0' + q.id : String(q.id),
        category: q.category,
        categoryLabel: q.category === 'banking' ? '银行业务' : '气氛题',
        tag: q.tag,
        isRevealed,
        shortQuestion: q.question.length > 26 ? q.question.slice(0, 26) + '…' : q.question,
        shortAnswer: q.answer.length > 24 ? q.answer.slice(0, 24) + '…' : q.answer
      };
    });

    const tablesDecorated = ds.tables.map((t) => ({
      ...t,
      dense: t.seatCount >= 10,
      discTitle: t.leader ? t.leader.tableTitle : (hasLeaders ? '待抽领导' : t.label),
      seats: t.seats.map((s, sIdx) => ({
        ...s,
        key: `${t.id}-${sIdx}`,
        isLeaderSeat: hasLeaders && sIdx === 0,
        displayText: s.name ? (hasLeaders && sIdx === 0 ? '★' + s.name : s.name) : (hasLeaders && sIdx === 0 ? '主位' : String(sIdx))
      }))
    }));

    const tableRows = computeTableRows(tablesDecorated, this.data.bigScreenMode);
    const activeTableId = engine.getActiveTableId(ds);

    let selectedSeatKey = '';
    let selectedSeatName = '';
    if (this._selectedSeat) {
      const st = ds.tables[this._selectedSeat.tableId];
      const ss = st && st.seats[this._selectedSeat.seatIdx];
      if (st && ss) {
        selectedSeatKey = `${this._selectedSeat.tableId}-${this._selectedSeat.seatIdx}`;
        selectedSeatName = ss.name || (hasLeaders && this._selectedSeat.seatIdx === 0 ? `${st.label}主位` : `${st.label}${this._selectedSeat.seatIdx}号位`);
      } else {
        this._selectedSeat = null;
      }
    }

    const qDone = qs.revealedIds.length;
    const qTotal = qs.questions.length;

    const payload = {
      subtitle: cfg.subtitle || 'CITIC BANK · 南七支行',
      title: cfg.title,
      soundEnabled: cfg.soundEnabled !== false,
      vibrateEnabled: cfg.vibrateEnabled !== false,
      drawMode: cfg.drawMode,
      hasLeaders,
      totalPeople,
      tableCount: ds.tables.length,
      drawProgressText: filledTotal >= totalPeople && totalPeople > 0 ? `已完成 ${filledTotal}/${totalPeople}` : `进度 ${filledTotal}/${totalPeople}`,
      drawProgressDone: filledTotal >= totalPeople && totalPeople > 0,
      quizProgressText: qDone >= qTotal ? `全部已公开 ${qDone}/${qTotal}` : `已公开 ${qDone}/${qTotal}`,
      quizProgressDone: qDone >= qTotal,
      tables: tablesDecorated,
      tableRows,
      tableSizeClass: getTableSizeClass(ds.tables.length, this.data.bigScreenMode),
      remainingLeadersCount: ds.remainingLeaders.length,
      remainingEmployeesCount: ds.remainingEmployees.length,
      phase: ds.phase,
      phaseText,
      drawBtnText,
      remainingHint,
      canUndo: ds.history.length > 0,
      activeTableId,
      selectedSeatKey,
      selectedSeatName,
      quizCards,
      quizRevealedCount: qDone,
      quizRemainingCount: qTotal - qDone,
      quizHeaderSummary: `已公开 ${qDone}/${qTotal} 题 · ${funCount}气氛 + ${bankCount}业务`
    };

    if (extra) Object.assign(payload, extra);
    this.setData(payload);
  },

  noop() {},

  // ===== Navigation =====
  enterDraw() {
    this.cancelRunningDraw();
    this._selectedSeat = null;
    this.setData({ activeView: 'draw', modalType: '' });
    this.syncViewData();
  },

  enterQuiz() {
    this.cancelRunningDraw();
    this._selectedSeat = null;
    this.setData({ activeView: 'quiz', modalType: '' });
    this.syncViewData();
  },

  backToHome() {
    this.cancelRunningDraw();
    this._selectedSeat = null;
    this.setData({ activeView: 'home', modalType: '' });
    this.syncViewData();
  },

  toggleSound() {
    this._drawState.config.soundEnabled = !this._drawState.config.soundEnabled;
    this.persistAll();
    this.syncViewData();
    wx.showToast({ title: this._drawState.config.soundEnabled ? '音效已开启' : '音效已静音', icon: 'none' });
  },

  toggleBigScreen() {
    const next = !this.data.bigScreenMode;
    this.setData({ bigScreenMode: next });
    this.syncViewData();
  },

  // ===== Seat Draw Actions =====
  handleDraw() {
    if (this._drawState.phase === 'done') {
      this.openSummary();
      return;
    }
    if (this.data.isAnimating) return;

    this._selectedSeat = null;
    const runId = ++this._drawRunId;
    const picked = engine.pickNextDraw(this._drawState);
    if (picked.ruleFallback) {
      wx.showToast({ title: '手动换座导致规则冲突，已自由抽取', icon: 'none', duration: 2000 });
    }

    const isLeaderPhase = picked.isLeaderPhase;
    const targetTable = this._drawState.tables[picked.targetTableId];
    const poolNames = isLeaderPhase
      ? this._drawState.remainingLeaders.map((l) => l.name)
      : this._drawState.remainingEmployees;

    this.setData({
      isAnimating: true,
      isRolling: true,
      selectedSeatKey: '',
      selectedSeatName: '',
      revealLabel: isLeaderPhase ? '正在抽取领导主位…' : '正在抽取员工座位…',
      revealDest: '抽签中…'
    });

    const rollCount = this.data.autoMode ? 4 : 8;
    const rollInterval = this.data.autoMode ? 45 : 65;
    let count = 0;

    this._rollInterval = setInterval(() => {
      if (runId !== this._drawRunId) {
        clearInterval(this._rollInterval);
        this._rollInterval = null;
        return;
      }
      count++;
      sound.playTick(this._drawState.config, count);
      this.setData({
        revealName: poolNames[Math.floor(Math.random() * poolNames.length)]
      });
      if (count >= rollCount) {
        clearInterval(this._rollInterval);
        this._rollInterval = null;

        const destTitle = isLeaderPhase
          ? `${targetTable.label} · 主位`
          : `${targetTable.leader ? targetTable.leader.tableTitle : targetTable.label} · ${this._drawState.config.leaders.length > 0 ? picked.targetSeatIdx : picked.targetSeatIdx + 1}号位`;

        this.setData({
          isRolling: false,
          revealLabel: isLeaderPhase ? '领导就座' : '员工就座',
          revealName: picked.displayLabel,
          revealDest: `飞往 → ${destTitle}`,
          targetKey: `${picked.targetTableId}-${picked.targetSeatIdx}`
        });

        this.scheduleTimer(() => {
          if (runId !== this._drawRunId) return;
          this.animateFlyAndCommit(picked, runId);
        }, this.data.autoMode ? 70 : 150);
      }
    }, rollInterval);
  },

  animateFlyAndCommit(picked, runId) {
    if (runId !== this._drawRunId) return;
    const query = wx.createSelectorQuery().in(this);
    query.select('#reveal-name').boundingClientRect();
    query.select(`#seat-${picked.targetTableId}-${picked.targetSeatIdx}`).boundingClientRect();
    query.exec((res) => {
      if (runId !== this._drawRunId) return;
      const fromRect = res && res[0];
      const toRect = res && res[1];
      const flyDuration = this.data.autoMode ? 440 : 700;

      if (fromRect && toRect) {
        const startX = fromRect.left + fromRect.width / 2;
        const startY = fromRect.top + fromRect.height / 2;
        const endX = toRect.left + toRect.width / 2;
        const endY = toRect.top + toRect.height / 2;
        const dx = endX - startX;
        const dy = endY - startY;

        sound.playWhoosh(this._drawState.config);
        this.setData({
          flying: {
            visible: true,
            text: picked.displayLabel,
            isLeader: picked.isLeaderPhase,
            style: `left:${startX}px;top:${startY}px;transform:translate(-50%,-50%) scale(1.15);opacity:1;transition:none;`
          }
        });

        this.scheduleTimer(() => {
          if (runId !== this._drawRunId) return;
          this.setData({
            'flying.style': `left:${startX}px;top:${startY}px;transform:translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(0.85);opacity:0.95;transition:transform ${flyDuration}ms cubic-bezier(0.22,1,0.36,1),opacity ${flyDuration}ms ease;`
          });
        }, 30);

        this.scheduleTimer(() => {
          if (runId !== this._drawRunId) return;
          this.setData({
            'flying.visible': false,
            ring: { visible: true, x: endX, y: endY }
          });
          this.commitSeat(picked, runId);
          this.scheduleTimer(() => {
            if (runId !== this._drawRunId) return;
            this.setData({ 'ring.visible': false });
          }, 600);
        }, flyDuration + 60);
      } else {
        this.commitSeat(picked, runId);
      }
    });
  },

  commitSeat(picked, runId) {
    if (runId !== this._drawRunId) return;
    this._drawState = engine.commitDrawState(this._drawState, picked);
    this.persistAll();

    const phase = this._drawState.phase;
    const isLeader = picked.isLeaderPhase;
    const extra = {
      isAnimating: false,
      targetKey: '',
      landedKey: `${picked.targetTableId}-${picked.targetSeatIdx}`,
      flashTableId: isLeader ? picked.targetTableId : -1,
      autoMode: phase === 'done' ? false : this.data.autoMode
    };

    if (isLeader) {
      extra.revealDest = `已设为 ${picked.person.tableTitle}`;
      if (phase === 'employee') {
        wx.showToast({ title: '领导已就座，开始抽员工', icon: 'none', duration: 1800 });
      }
    }
    if (phase === 'done') {
      extra.revealLabel = '全部落座完成';
      extra.revealName = '祝各位抽签顺利！';
      extra.revealDest = `${this._drawState.tables.length} 桌 · ${this._drawState.config.leaders.length + this._drawState.config.employees.length} 人`;
      sound.playFanfare(this._drawState.config);
      wx.showToast({ title: '全部抽签完成！', icon: 'success', duration: 2200 });
    } else {
      sound.playLand(this._drawState.config, isLeader);
    }

    this.syncViewData(extra);

    if (this.data.autoMode && phase !== 'done' && this.data.activeView === 'draw') {
      this.scheduleTimer(() => {
        if (runId === this._drawRunId && this.data.autoMode) this.handleDraw();
      }, 200);
    }
  },

  toggleAuto() {
    if (this._drawState.phase === 'done') return;
    if (this.data.autoMode) {
      this.cancelRunningDraw();
      this.syncViewData();
    } else {
      this.setData({ autoMode: true });
      if (!this.data.isAnimating) this.handleDraw();
    }
  },

  handleUndo() {
    this.cancelRunningDraw();
    this._selectedSeat = null;
    const res = engine.undoLastAction(this._drawState);
    if (!res) return;
    this._drawState = res.state;
    this.persistAll();
    sound.playUndo(this._drawState.config);
    this.syncViewData(this._getIdleRevealPatch());
    const label = res.action.type === 'swap' ? '已撤销上次换座' : `已撤销：${res.action.isLeader ? res.action.person.name : res.action.person}`;
    wx.showToast({ title: label, icon: 'none' });
  },

  handleReset() {
    wx.showModal({
      title: '重置抽签',
      content: '确定清空当前分桌抽签进度并重新开始吗？（有奖问答进度会保留）',
      success: (res) => {
        if (res.confirm) {
          this.cancelRunningDraw();
          this._selectedSeat = null;
          this._drawState = engine.createInitialState(this._drawState.config);
          this.persistAll();
          const hasLeaders = this._drawState.config.leaders.length > 0;
          this.syncViewData({
            landedKey: '',
            flashTableId: -1,
            revealLabel: hasLeaders ? '准备就绪 · 先抽领导座位' : '准备就绪 · 开始员工抽签',
            revealName: '点击下方开始抽签',
            revealDest: `共 ${this._drawState.tables.length} 桌 · ${this._drawState.config.leaders.length + this._drawState.config.employees.length} 人`
          });
          wx.showToast({ title: '已重置抽签', icon: 'none' });
        }
      }
    });
  },

  handleSeatTap(e) {
    if (this.data.isAnimating) {
      wx.showToast({ title: '动画进行中，请稍候', icon: 'none' });
      return;
    }
    const tableId = Number(e.currentTarget.dataset.tableId);
    const seatIdx = Number(e.currentTarget.dataset.seatIdx);
    const seat = this._drawState.tables[tableId] && this._drawState.tables[tableId].seats[seatIdx];
    if (!seat) return;

    if (!this._selectedSeat) {
      if (!seat.name) {
        wx.showToast({ title: '请先点击已落座的姓名', icon: 'none' });
        return;
      }
      this._selectedSeat = { tableId, seatIdx };
      this.syncViewData();
      return;
    }

    if (this._selectedSeat.tableId === tableId && this._selectedSeat.seatIdx === seatIdx) {
      this._selectedSeat = null;
      this.syncViewData();
      return;
    }

    const check = engine.canSwapSeats(this._drawState, this._selectedSeat, { tableId, seatIdx });
    if (!check.ok) {
      wx.showToast({ title: check.reason, icon: 'none', duration: 2200 });
      return;
    }

    this._drawState = engine.applySwapSeats(this._drawState, this._selectedSeat, { tableId, seatIdx });
    this._selectedSeat = null;
    this.persistAll();
    sound.playSwap(this._drawState.config);
    this.syncViewData({ landedKey: `${tableId}-${seatIdx}` });
    wx.showToast({ title: '已换座，可点撤销恢复', icon: 'none' });
  },

  cancelSwap() {
    this._selectedSeat = null;
    this.syncViewData();
  },

  // ===== Roster / Summary / Poster =====
  openRoster() {
    const ds = this._drawState;
    const cfg = ds.config;
    const rosterLeaders = cfg.leaders.map((l) => ({
      id: l.id,
      label: l.fullName ? `${l.name}（${l.fullName}）` : l.name,
      drawn: !ds.remainingLeaders.some((r) => r.name === l.name),
      tags: engine.getPersonRuleTags(cfg, l.name)
    }));
    const rosterEmployees = cfg.employees.map((name) => ({
      name,
      drawn: !ds.remainingEmployees.includes(name),
      tags: engine.getPersonRuleTags(cfg, name)
    }));
    this.setData({ modalType: 'roster', rosterLeaders, rosterEmployees });
  },

  openSummary() {
    const ds = this._drawState;
    const hasLeaders = ds.config.leaders.length > 0;
    const empStart = hasLeaders ? 1 : 0;
    const summaryCards = ds.tables.map((t) => ({
      id: t.id,
      title: t.leader ? t.leader.tableTitle : (hasLeaders ? `${t.label}（待定领导）` : t.label),
      countText: `${t.filledCount}/${t.seatCount} 人`,
      chips: t.seats.map((s, si) => ({
        text: hasLeaders && si === 0
          ? (s.name ? '★ ' + s.name : '主位待抽')
          : `${hasLeaders ? si : si + 1}. ${s.name || '待抽'}`,
        isLeader: hasLeaders && si === 0 && Boolean(s.name),
        pending: !s.name
      })).slice(0, t.seatCount)
    }));
    this.setData({ modalType: 'summary', summaryCards });
  },

  copySummary() {
    wx.setClipboardData({
      data: engine.buildSummaryText(this._drawState),
      success: () => {
        wx.showToast({ title: '已复制，快去微信群粘贴', icon: 'success' });
      }
    });
  },

  exportPoster() {
    wx.showLoading({ title: '正在生成海报…', mask: true });
    const query = wx.createSelectorQuery().in(this);
    query.select('#poster-canvas').fields({ node: true, size: true }).exec((res) => {
      const node = res && res[0] && res[0].node;
      if (!node) {
        wx.hideLoading();
        wx.showToast({ title: '画布初始化失败', icon: 'none' });
        return;
      }
      const layout = poster.computePosterLayout(this._drawState.tables);
      node.width = layout.width;
      node.height = layout.height;
      const ctx = node.getContext('2d');
      poster.renderPoster(ctx, this._drawState);

      wx.canvasToTempFilePath({
        canvas: node,
        fileType: 'png',
        destWidth: layout.width,
        destHeight: layout.height,
        success: (out) => {
          wx.hideLoading();
          this.setData({ modalType: 'poster', posterPath: out.tempFilePath });
        },
        fail: () => {
          wx.hideLoading();
          wx.showToast({ title: '导出海报失败', icon: 'none' });
        }
      });
    });
  },

  savePosterToAlbum() {
    if (!this.data.posterPath) return;
    wx.saveImageToPhotosAlbum({
      filePath: this.data.posterPath,
      success: () => {
        wx.showToast({ title: '已保存到手机相册', icon: 'success' });
      },
      fail: (err) => {
        const msg = (err && err.errMsg) || '';
        if (msg.indexOf('auth deny') > -1 || msg.indexOf('authorize no response') > -1) {
          wx.showModal({
            title: '需要相册权限',
            content: '请在设置中开启「保存到相册」权限后重试，或直接长按海报保存。',
            success: (m) => {
              if (m.confirm) wx.openSetting();
            }
          });
        } else {
          wx.showToast({ title: '可长按海报图片保存', icon: 'none' });
        }
      }
    });
  },

  closeModal() {
    this.setData({ modalType: '', settingsError: '' });
  },

  // ===== Prize Quiz Actions =====
  openQuizCard(e) {
    if (this.data.isAnimating) return;
    const qid = Number(e.currentTarget.dataset.qid);
    this._openQuizById(qid);
  },

  _openQuizById(qid) {
    const q = this._quizState.questions.find((x) => x.id === qid);
    if (!q) return;
    const isRevealed = this._quizState.revealedIds.includes(q.id);
    const savedOpt = this._quizState.selectedOptions[q.id];
    this.setData({
      modalType: 'quiz',
      currentQuiz: {
        ...q,
        isRevealed,
        categoryLabel: q.category === 'banking' ? '银行业务' : '活跃气氛',
        hasOptions: q.options && q.options.length > 0
      },
      currentQuizOptIdx: typeof savedOpt === 'number' ? savedOpt : -1
    });
  },

  selectQuizOption(e) {
    const idx = Number(e.currentTarget.dataset.optIdx);
    sound.playTick(this._drawState.config, idx);
    this.setData({ currentQuizOptIdx: idx });
    if (this.data.currentQuiz && this.data.currentQuiz.isRevealed) {
      this._quizState.selectedOptions[this.data.currentQuiz.id] = idx;
      this.persistAll();
    }
  },

  revealCurrentQuiz() {
    if (!this.data.currentQuiz) return;
    const qid = this.data.currentQuiz.id;
    this._quizState = quizMod.revealQuizQuestion(this._quizState, qid, this.data.currentQuizOptIdx);
    this.persistAll();
    sound.playFanfare(this._drawState.config);
    this.syncViewData({
      currentQuiz: { ...this.data.currentQuiz, isRevealed: true }
    });
    wx.showToast({ title: '已揭晓并公开本题', icon: 'none' });
  },

  hideCurrentQuiz() {
    if (!this.data.currentQuiz) return;
    const qid = this.data.currentQuiz.id;
    this._quizState = quizMod.hideQuizQuestion(this._quizState, qid);
    this.persistAll();
    this.syncViewData({
      currentQuiz: { ...this.data.currentQuiz, isRevealed: false },
      currentQuizOptIdx: -1
    });
    wx.showToast({ title: '已重新隐藏本题', icon: 'none' });
  },

  pickRandomQuiz() {
    if (this.data.isAnimating) return;
    const chosen = quizMod.pickRandomUnrevealedQuestion(this._quizState);
    if (!chosen) {
      this.resetQuizBoard();
      return;
    }
    const revealedSet = new Set(this._quizState.revealedIds);
    const pool = this._quizState.questions.filter((q) => !revealedSet.has(q.id));
    const runId = ++this._drawRunId;
    this.setData({ isAnimating: true });
    const hops = Math.min(pool.length === 1 ? 3 : 8, 9);
    let step = 0;

    const doHop = () => {
      if (runId !== this._drawRunId) return;
      const target = step === hops - 1 ? chosen : pool[Math.floor(Math.random() * pool.length)];
      this.setData({ rollingQuizId: target.id });
      sound.playTick(this._drawState.config, step);
      step++;
      if (step >= hops) {
        this.scheduleTimer(() => {
          if (runId !== this._drawRunId) return;
          this.setData({ isAnimating: false, rollingQuizId: -1 });
          this._openQuizById(chosen.id);
        }, 260);
      } else {
        this.scheduleTimer(doHop, 95);
      }
    };
    doHop();
  },

  resetQuizBoard() {
    wx.showModal({
      title: '重置题板',
      content: '确定将全部 10 道题目重置为「未开启」盲盒状态吗？（自定义题库文字保留）',
      success: (res) => {
        if (res.confirm) {
          this.cancelRunningDraw();
          this._quizState = quizMod.resetQuizState(this._quizState);
          this.persistAll();
          this.syncViewData();
          wx.showToast({ title: '题板已重置', icon: 'none' });
        }
      }
    });
  },

  openQuizEditor() {
    const labels = this._quizState.questions.map((q) => `第 ${q.id} 题（${q.category === 'banking' ? '银行业务' : '气氛题'}）`);
    this.setData({ modalType: 'quizEdit', editQuizIdx: 0, editQuizPickerLabels: labels });
    this._loadEditQuizDraft(0);
  },

  _loadEditQuizDraft(idx) {
    const q = this._quizState.questions[idx];
    if (!q) return;
    this.setData({
      editQuizIdx: idx,
      editQuizDraft: {
        category: q.category,
        tag: q.tag,
        question: q.question,
        optionsText: (q.options || []).join('\n'),
        answer: q.answer,
        explanation: q.explanation
      }
    });
  },

  onEditQuizPickerChange(e) {
    this._loadEditQuizDraft(Number(e.detail.value));
  },

  onEditQuizCatChange(e) {
    const cat = e.currentTarget.dataset.cat === 'banking' ? 'banking' : 'fun';
    this.setData({ 'editQuizDraft.category': cat });
  },

  onEditQuizFieldInput(e) {
    const field = e.currentTarget.dataset.field;
    this.setData({ [`editQuizDraft.${field}`]: e.detail.value });
  },

  saveQuizEdit() {
    const d = this.data.editQuizDraft;
    const question = String(d.question || '').trim();
    const answer = String(d.answer || '').trim();
    if (!question || !answer) {
      wx.showToast({ title: '题干与参考答案不能为空', icon: 'none' });
      return;
    }
    const idx = this.data.editQuizIdx;
    const category = d.category === 'banking' ? 'banking' : 'fun';
    const tag = String(d.tag || '').trim() || (category === 'banking' ? '银行业务' : '活跃气氛');
    const options = String(d.optionsText || '').split('\n').map((s) => s.trim()).filter(Boolean);
    const explanation = String(d.explanation || '').trim();
    this._quizState.questions[idx] = { id: idx + 1, category, tag, question, options, answer, explanation };
    this.persistAll();
    this.syncViewData({ modalType: '' });
    wx.showToast({ title: `第 ${idx + 1} 题已保存`, icon: 'success' });
  },

  restoreDefaultQuiz() {
    wx.showModal({
      title: '恢复默认题库',
      content: '确定恢复为默认的 10 道题目（8气氛 + 2银行业务）吗？',
      success: (res) => {
        if (res.confirm) {
          this._quizState = quizMod.createInitialQuizState(quizMod.DEFAULT_QUIZ_QUESTIONS);
          this.persistAll();
          this.syncViewData();
          this._loadEditQuizDraft(0);
          wx.showToast({ title: '已恢复默认 10 题', icon: 'none' });
        }
      }
    });
  },

  // ===== Settings Modal (3 Tabs) =====
  openSettings() {
    const draft = engine.cloneConfig(this._drawState.config);
    const draftLeadersText = formatLeadersText(draft.leaders);
    const draftEmployeesText = draft.employees.join('\n');
    this._draftCfg = draft;
    this.setData({
      modalType: 'settings',
      settingsTab: 'roster',
      settingsError: '',
      draftLeadersText,
      draftEmployeesText
    });
    this._syncSettingsView();
  },

  _syncSettingsView() {
    const d = this._draftCfg;
    d.leaders = engine.parseLeadersText(this.data.draftLeadersText);
    d.employees = engine.parseEmployeesText(this.data.draftEmployeesText);
    const totalSeats = d.tables.reduce((s, t) => s + Number(t.seatCount || 0), 0);
    const totalPeople = d.leaders.length + d.employees.length;
    const allPeopleNames = d.leaders.map((l) => l.name).concat(d.employees);
    const tableLabels = d.tables.map((t) => t.label);
    const draftPinLabels = d.rules.pins.map((p) => `${p.name} → ${d.tables[p.tableId] ? d.tables[p.tableId].label : (p.tableId + 1) + '桌'}`);
    const draftSameLabels = d.rules.sameTable.map(([a, b]) => `${a} 🤝 ${b}`);
    const draftAvoidLabels = d.rules.avoidTable.map(([a, b]) => `${a} 🚫 ${b}`);

    this.setData({
      settingsDraft: engine.cloneConfig(d),
      draftTotalSeats: totalSeats,
      draftTotalPeople: totalPeople,
      draftLeadersCount: d.leaders.length,
      draftEmployeesCount: d.employees.length,
      allPeopleNames,
      tableLabels,
      draftPinLabels,
      draftSameLabels,
      draftAvoidLabels,
      pinPersonIdx: Math.min(this.data.pinPersonIdx, Math.max(0, allPeopleNames.length - 1)),
      pinTableIdx: Math.min(this.data.pinTableIdx, Math.max(0, tableLabels.length - 1)),
      sameAIdx: Math.min(this.data.sameAIdx, Math.max(0, allPeopleNames.length - 1)),
      sameBIdx: Math.min(this.data.sameBIdx, Math.max(0, allPeopleNames.length - 1)),
      avoidAIdx: Math.min(this.data.avoidAIdx, Math.max(0, allPeopleNames.length - 1)),
      avoidBIdx: Math.min(this.data.avoidBIdx, Math.max(0, allPeopleNames.length - 1))
    });
  },

  switchSettingsTab(e) {
    this._syncSettingsView();
    this.setData({ settingsTab: e.currentTarget.dataset.tab, settingsError: '' });
  },

  onSettingsTitleInput(e) {
    this._draftCfg.title = e.detail.value;
    this.setData({ 'settingsDraft.title': e.detail.value });
  },

  onSettingsModeTap(e) {
    const mode = e.currentTarget.dataset.mode === 'random' ? 'random' : 'sequential';
    this._draftCfg.drawMode = mode;
    this.setData({ 'settingsDraft.drawMode': mode });
  },

  onTableLabelInput(e) {
    const idx = Number(e.currentTarget.dataset.idx);
    this._draftCfg.tables[idx].label = e.detail.value;
    this.setData({ [`settingsDraft.tables[${idx}].label`]: e.detail.value });
  },

  onTableSeatInput(e) {
    const idx = Number(e.currentTarget.dataset.idx);
    this._draftCfg.tables[idx].seatCount = Number(e.detail.value);
    this._syncSettingsView();
  },

  addSettingsTable() {
    if (this._draftCfg.tables.length >= 6) return;
    const n = this._draftCfg.tables.length + 1;
    const cn = ['一', '二', '三', '四', '五', '六'][n - 1] || String(n);
    this._draftCfg.tables.push({ id: n - 1, label: `${cn}号桌`, seatCount: 8 });
    this._syncSettingsView();
  },

  removeSettingsTable(e) {
    const idx = Number(e.currentTarget.dataset.idx);
    if (this._draftCfg.tables.length <= 1) return;
    this._draftCfg.tables.splice(idx, 1);
    this._draftCfg.tables.forEach((t, i) => { t.id = i; });
    this._draftCfg.rules.pins = this._draftCfg.rules.pins.filter((p) => p.tableId < this._draftCfg.tables.length);
    this._syncSettingsView();
  },

  onLeadersTextInput(e) {
    this.setData({ draftLeadersText: e.detail.value });
  },

  onEmployeesTextInput(e) {
    this.setData({ draftEmployeesText: e.detail.value });
  },

  onRulePickerChange(e) {
    const key = e.currentTarget.dataset.key;
    this.setData({ [key]: Number(e.detail.value) });
  },

  addPinRule() {
    this._syncSettingsView();
    const name = this.data.allPeopleNames[this.data.pinPersonIdx];
    const tableId = this.data.pinTableIdx;
    if (!name) return;
    this._draftCfg.rules.pins = this._draftCfg.rules.pins.filter((p) => p.name !== name);
    this._draftCfg.rules.pins.push({ name, tableId });
    this._syncSettingsView();
  },

  removePinRule(e) {
    this._draftCfg.rules.pins.splice(Number(e.currentTarget.dataset.idx), 1);
    this._syncSettingsView();
  },

  addSameRule() {
    this._syncSettingsView();
    const a = this.data.allPeopleNames[this.data.sameAIdx];
    const b = this.data.allPeopleNames[this.data.sameBIdx];
    if (!a || !b || a === b) {
      this.setData({ settingsError: '同桌规则请选择两位不同的成员' });
      return;
    }
    this.setData({ settingsError: '' });
    this._draftCfg.rules.sameTable.push([a, b]);
    this._syncSettingsView();
  },

  removeSameRule(e) {
    this._draftCfg.rules.sameTable.splice(Number(e.currentTarget.dataset.idx), 1);
    this._syncSettingsView();
  },

  addAvoidRule() {
    this._syncSettingsView();
    const a = this.data.allPeopleNames[this.data.avoidAIdx];
    const b = this.data.allPeopleNames[this.data.avoidBIdx];
    if (!a || !b || a === b) {
      this.setData({ settingsError: '避开规则请选择两位不同的成员' });
      return;
    }
    this.setData({ settingsError: '' });
    this._draftCfg.rules.avoidTable.push([a, b]);
    this._syncSettingsView();
  },

  removeAvoidRule(e) {
    this._draftCfg.rules.avoidTable.splice(Number(e.currentTarget.dataset.idx), 1);
    this._syncSettingsView();
  },

  onPrefSoundChange(e) {
    this._draftCfg.soundEnabled = Boolean(e.detail.value);
    this.setData({ 'settingsDraft.soundEnabled': this._draftCfg.soundEnabled });
  },

  onPrefVibrateChange(e) {
    this._draftCfg.vibrateEnabled = Boolean(e.detail.value);
    this.setData({ 'settingsDraft.vibrateEnabled': this._draftCfg.vibrateEnabled });
  },

  restoreDefaultConfig() {
    this._draftCfg = engine.cloneConfig(engine.DEFAULT_CONFIG);
    this.setData({
      draftLeadersText: formatLeadersText(this._draftCfg.leaders),
      draftEmployeesText: this._draftCfg.employees.join('\n'),
      settingsError: ''
    });
    this._syncSettingsView();
    wx.showToast({ title: '已载入默认配置，点保存生效', icon: 'none' });
  },

  saveSettings() {
    this._syncSettingsView();
    const check = engine.validateConfig(this._draftCfg);
    if (!check.ok) {
      this.setData({ settingsError: check.error });
      return;
    }
    const nextCfg = engine.cloneConfig(this._draftCfg);
    const prevCfg = this._drawState.config;
    const structuralChanged =
      JSON.stringify(nextCfg.tables) !== JSON.stringify(prevCfg.tables) ||
      JSON.stringify(nextCfg.leaders) !== JSON.stringify(prevCfg.leaders) ||
      JSON.stringify(nextCfg.employees) !== JSON.stringify(prevCfg.employees) ||
      JSON.stringify(nextCfg.rules) !== JSON.stringify(prevCfg.rules);

    const hasProgress = this._drawState.tables.some((t) => t.filledCount > 0);
    const commitSave = () => {
      this.cancelRunningDraw();
      this._selectedSeat = null;
      if (structuralChanged) {
        this._drawState = engine.createInitialState(nextCfg);
      } else {
        this._drawState.config = nextCfg;
      }
      this.persistAll();
      this.syncViewData(Object.assign({ modalType: '', settingsError: '' }, this._getIdleRevealPatch()));
      wx.showToast({ title: structuralChanged ? '新配置已生效' : '偏好已保存', icon: 'success' });
    };

    if (structuralChanged && hasProgress) {
      wx.showModal({
        title: '保存并重排',
        content: '名单、桌数或规则已变更，保存后将清空当前抽签进度并重新开始，确定继续吗？',
        success: (res) => { if (res.confirm) commitSave(); }
      });
    } else {
      commitSave();
    }
  }
});
