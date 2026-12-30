const LEADERS = [
  { id: 'zhou', name: '周纲行长', shortName: '周纲行长', tableTitle: '周纲行长桌' },
  { id: 'zu', name: '祖行长', fullName: '祖国恒', shortName: '祖行长', tableTitle: '祖行长桌' },
  { id: 'xu', name: '许行长', fullName: '许璐璐', shortName: '许行长', tableTitle: '许行长桌' }
];

const EMPLOYEES = [
  '钱坤', '刘静静', '王艳', '梁晶晶', '焦朋林',
  '刘娟娟', '邱琛玮', '刘加陈', '汪瑾', '李鲍',
  '张雨枫', '储嘉惠', '杨阳', '魏正康', '秦祖龙',
  '卫娇龙', '杨晓月', '张若彤', '王婧',
  '何师傅', '盛师傅', '金大姐', '顾冰彦'
];

const TABLE_CONFIGS = [
  { id: 0, label: '一号桌', seatCount: 9, rx: 38.5, ry: 39.5, cy: 52 },
  { id: 1, label: '二号桌', seatCount: 9, rx: 38.5, ry: 39.5, cy: 52 },
  { id: 2, label: '三号桌', seatCount: 8, rx: 38.5, ry: 39.5, cy: 52 }
];

function buildInitialTables() {
  return TABLE_CONFIGS.map((cfg) => {
    const seats = [];
    for (let i = 0; i < cfg.seatCount; i++) {
      const angleDeg = -90 + (360 / cfg.seatCount) * i;
      const rad = (angleDeg * Math.PI) / 180;
      seats.push({
        x: (50 + cfg.rx * Math.cos(rad)).toFixed(2),
        y: (cfg.cy + cfg.ry * Math.sin(rad)).toFixed(2),
        name: ''
      });
    }
    return {
      ...cfg,
      leader: null,
      filledCount: 0,
      seats
    };
  });
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

Page({
  data: {
    tables: [],
    bottomTables: [],
    remainingLeaders: [],
    remainingEmployees: [],
    phase: 'leader', // 'leader' | 'employee' | 'done'
    phaseText: '第一阶段：领导抽签 0/3',
    drawBtnText: '抽取领导座位',
    remainingHint: '',
    revealLabel: '准备就绪 · 先抽领导座位',
    revealName: '点击下方开始抽签',
    revealDest: '共 3 桌 · 26 人',
    isAnimating: false,
    isRolling: false,
    autoMode: false,
    targetKey: '',
    landedKey: '',
    flashTableId: -1,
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
    modalType: '',
    rosterLeaders: [],
    rosterEmployees: []
  },

  onLoad() {
    this._autoTimer = null;
    this._rollTimer = null;
    this.initState();
  },

  onUnload() {
    this.clearTimers();
  },

  onShareAppMessage() {
    return {
      title: '中信银行南七支行抽签',
      path: '/pages/index/index'
    };
  },

  onShareTimeline() {
    return {
      title: '中信银行南七支行抽签'
    };
  },

  clearTimers() {
    if (this._autoTimer) {
      clearTimeout(this._autoTimer);
      this._autoTimer = null;
    }
    if (this._rollTimer) {
      clearInterval(this._rollTimer);
      this._rollTimer = null;
    }
  },

  initState() {
    this.clearTimers();
    const tables = buildInitialTables();
    this.setData({
      tables,
      bottomTables: [tables[1], tables[2]],
      remainingLeaders: [...LEADERS],
      remainingEmployees: [...EMPLOYEES],
      phase: 'leader',
      isAnimating: false,
      isRolling: false,
      autoMode: false,
      targetKey: '',
      landedKey: '',
      flashTableId: -1,
      revealLabel: '准备就绪 · 先抽领导座位',
      revealName: '点击下方开始抽签',
      revealDest: '共 3 桌 · 26 人',
      flying: { visible: false, text: '', isLeader: false, style: '' },
      ring: { visible: false, x: 0, y: 0 },
      modalType: ''
    });
    this.syncStatusUI();
  },

  syncStatusUI() {
    const { phase, remainingLeaders, remainingEmployees } = this.data;
    const leadersDone = LEADERS.length - remainingLeaders.length;
    const empDone = EMPLOYEES.length - remainingEmployees.length;

    let phaseText = '';
    let drawBtnText = '';
    let remainingHint = '';

    if (phase === 'leader') {
      const nextTable = this.data.tables.find((t) => !t.leader) || this.data.tables[0];
      phaseText = `第一阶段：领导抽签 ${leadersDone}/${LEADERS.length}`;
      drawBtnText = `抽取${nextTable.label}领导`;
      remainingHint = `待抽领导：${remainingLeaders.map((l) => l.name).join('、')}`;
    } else if (phase === 'employee') {
      const nextTable = this.data.tables.find((t) => t.seats.some((s, i) => i >= 1 && !s.name)) || this.data.tables[0];
      phaseText = `第二阶段：员工抽签 ${empDone}/${EMPLOYEES.length}`;
      drawBtnText = `抽取${nextTable.label}员工（剩 ${remainingEmployees.length} 人）`;
      const preview = remainingEmployees.slice(0, 6).join('、');
      remainingHint = `待抽员工：${preview}${remainingEmployees.length > 6 ? ` 等 ${remainingEmployees.length} 人` : ''}`;
    } else {
      phaseText = '抽签完成 · 共 26 人已全部落座';
      drawBtnText = '全部抽签完成（点击看总览）';
      remainingHint = '可点击右上角「总览」复制结果发送到微信群';
    }

    this.setData({ phaseText, drawBtnText, remainingHint });
  },

  noop() {},

  handleDraw() {
    if (this.data.phase === 'done') {
      this.openSummary();
      return;
    }
    if (this.data.isAnimating) return;

    this.setData({ isAnimating: true });
    const isLeaderPhase = this.data.phase === 'leader';
    const tables = this.data.tables;

    let person = null;
    let displayLabel = '';
    let targetTable = null;
    let targetSeatIdx = 0;

    if (isLeaderPhase) {
      targetTable = tables.find((t) => !t.leader);
      if (targetTable.id === 0) {
        person = this.data.remainingLeaders.find((l) => l.id === 'zhou') || pickRandom(this.data.remainingLeaders);
      } else {
        person = pickRandom(this.data.remainingLeaders);
      }
      displayLabel = person.name;
      targetSeatIdx = 0;
    } else {
      person = pickRandom(this.data.remainingEmployees);
      displayLabel = person;
      for (const t of tables) {
        const idx = t.seats.findIndex((s, i) => i >= 1 && !s.name);
        if (idx !== -1) {
          targetTable = t;
          targetSeatIdx = idx;
          break;
        }
      }
    }

    const poolNames = isLeaderPhase
      ? this.data.remainingLeaders.map((l) => l.name)
      : this.data.remainingEmployees;

    this.setData({
      isRolling: true,
      revealLabel: isLeaderPhase ? '正在抽取领导主位…' : '正在抽取员工座位…',
      revealDest: '抽签中…'
    });

    const rollCount = this.data.autoMode ? 4 : 8;
    const rollInterval = this.data.autoMode ? 45 : 65;
    let count = 0;

    this._rollTimer = setInterval(() => {
      count++;
      this.setData({
        revealName: pickRandom(poolNames)
      });
      if (count >= rollCount) {
        clearInterval(this._rollTimer);
        this._rollTimer = null;

        const destTitle = isLeaderPhase
          ? `${targetTable.label} · 主位`
          : `${targetTable.leader.tableTitle} · ${targetSeatIdx}号位`;

        this.setData({
          isRolling: false,
          revealLabel: isLeaderPhase ? '领导就座' : '员工就座',
          revealName: displayLabel,
          revealDest: `飞往 → ${destTitle}`,
          targetKey: `${targetTable.id}-${targetSeatIdx}`
        });

        setTimeout(() => {
          this.animateFlyAndCommit({
            isLeaderPhase,
            person,
            displayLabel,
            targetTableId: targetTable.id,
            targetSeatIdx
          });
        }, this.data.autoMode ? 70 : 150);
      }
    }, rollInterval);
  },

  animateFlyAndCommit({ isLeaderPhase, person, displayLabel, targetTableId, targetSeatIdx }) {
    const query = wx.createSelectorQuery().in(this);
    query.select('#reveal-name').boundingClientRect();
    query.select(`#seat-${targetTableId}-${targetSeatIdx}`).boundingClientRect();
    query.exec((res) => {
      const fromRect = res && res[0];
      const toRect = res && res[1];
      const flyDuration = this.data.autoMode ? 450 : 720;

      if (fromRect && toRect) {
        const startX = fromRect.left + fromRect.width / 2;
        const startY = fromRect.top + fromRect.height / 2;
        const endX = toRect.left + toRect.width / 2;
        const endY = toRect.top + toRect.height / 2;
        const dx = endX - startX;
        const dy = endY - startY;

        this.setData({
          flying: {
            visible: true,
            text: displayLabel,
            isLeader: isLeaderPhase,
            style: `left:${startX}px;top:${startY}px;transform:translate(-50%,-50%) scale(1.15);opacity:1;transition:none;`
          }
        });

        setTimeout(() => {
          this.setData({
            'flying.style': `left:${startX}px;top:${startY}px;transform:translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(0.85);opacity:0.95;transition:transform ${flyDuration}ms cubic-bezier(0.22,1,0.36,1),opacity ${flyDuration}ms ease;`
          });
        }, 30);

        setTimeout(() => {
          this.setData({
            'flying.visible': false,
            ring: { visible: true, x: endX, y: endY }
          });
          this.commitSeat({ isLeaderPhase, person, targetTableId, targetSeatIdx });
          setTimeout(() => {
            this.setData({ 'ring.visible': false });
          }, 620);
        }, flyDuration + 60);
      } else {
        this.commitSeat({ isLeaderPhase, person, targetTableId, targetSeatIdx });
      }
    });
  },

  commitSeat({ isLeaderPhase, person, targetTableId, targetSeatIdx }) {
    const tables = this.data.tables.map((t) => ({
      ...t,
      seats: t.seats.map((s) => ({ ...s }))
    }));
    const target = tables[targetTableId];

    let remainingLeaders = [...this.data.remainingLeaders];
    let remainingEmployees = [...this.data.remainingEmployees];
    let phase = this.data.phase;
    let revealDest = this.data.revealDest;

    if (isLeaderPhase) {
      target.leader = person;
      target.seats[0].name = person.shortName;
      remainingLeaders = remainingLeaders.filter((l) => l.id !== person.id);
      revealDest = `已设为 ${person.tableTitle}`;
      if (remainingLeaders.length === 0) {
        phase = 'employee';
        wx.showToast({ title: '领导已就座，开始抽员工', icon: 'none', duration: 1800 });
      }
    } else {
      target.seats[targetSeatIdx].name = person;
      const idx = remainingEmployees.indexOf(person);
      if (idx > -1) remainingEmployees.splice(idx, 1);
      if (remainingEmployees.length === 0) {
        phase = 'done';
      }
    }

    target.filledCount = target.seats.filter((s) => Boolean(s.name)).length;

    this.setData({
      tables,
      bottomTables: [tables[1], tables[2]],
      remainingLeaders,
      remainingEmployees,
      phase,
      isAnimating: false,
      targetKey: '',
      landedKey: `${targetTableId}-${targetSeatIdx}`,
      flashTableId: isLeaderPhase ? targetTableId : -1,
      revealDest,
      autoMode: phase === 'done' ? false : this.data.autoMode
    });

    if (phase === 'done') {
      this.setData({
        revealLabel: '全部落座完成',
        revealName: '祝各位抽签顺利！',
        revealDest: '3 桌 · 26 人'
      });
      wx.showToast({ title: '全部26位抽签完成！', icon: 'success', duration: 2200 });
    }

    this.syncStatusUI();

    if (this.data.autoMode && phase !== 'done') {
      this._autoTimer = setTimeout(() => {
        this.handleDraw();
      }, 200);
    }
  },

  toggleAuto() {
    if (this.data.phase === 'done') return;
    if (this.data.autoMode) {
      this.clearTimers();
      this.setData({ autoMode: false });
    } else {
      this.setData({ autoMode: true });
      if (!this.data.isAnimating) {
        this.handleDraw();
      }
    }
  },

  handleReset() {
    wx.showModal({
      title: '重置抽签',
      content: '确定清空所有抽签结果，重新开始吗？',
      success: (res) => {
        if (res.confirm) {
          this.initState();
          wx.showToast({ title: '已重置', icon: 'none' });
        }
      }
    });
  },

  openRoster() {
    const rosterLeaders = LEADERS.map((l) => ({
      id: l.id,
      label: l.fullName ? `${l.name}（${l.fullName}）` : l.name,
      drawn: !this.data.remainingLeaders.some((r) => r.id === l.id)
    }));
    const rosterEmployees = EMPLOYEES.map((name) => ({
      name,
      drawn: !this.data.remainingEmployees.includes(name)
    }));
    this.setData({
      modalType: 'roster',
      rosterLeaders,
      rosterEmployees
    });
  },

  openSummary() {
    this.setData({ modalType: 'summary' });
  },

  closeModal() {
    this.setData({ modalType: '' });
  },

  copySummary() {
    const lines = ['【中信银行南七支行抽签结果】'];
    this.data.tables.forEach((t) => {
      const title = t.leader ? t.leader.tableTitle : `${t.label}（待定领导）`;
      const emps = t.seats.slice(1).map((s) => s.name).filter(Boolean);
      lines.push('');
      lines.push(`▸ ${title}（${t.filledCount}/${t.seatCount}人）`);
      if (t.leader) lines.push(`  主位：${t.leader.name}`);
      lines.push(`  坐席：${emps.length ? emps.join('、') : '待抽取'}`);
    });

    wx.setClipboardData({
      data: lines.join('\n'),
      success: () => {
        wx.showToast({ title: '已复制，快去微信群粘贴', icon: 'success' });
      }
    });
  }
});
