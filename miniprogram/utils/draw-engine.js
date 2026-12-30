'use strict';

const STORAGE_KEY = 'citic_nanqi_draw_v2';

const DEFAULT_CONFIG = {
  title: '中信银行南七支行抽签',
  subtitle: 'CITIC BANK · 南七支行',
  drawMode: 'sequential', // 'sequential' | 'random'
  soundEnabled: true,
  vibrateEnabled: true,
  tables: [
    { id: 0, label: '一号桌', seatCount: 9 },
    { id: 1, label: '二号桌', seatCount: 9 },
    { id: 2, label: '三号桌', seatCount: 8 }
  ],
  leaders: [
    { id: 'zhou', name: '周纲行长', shortName: '周纲行长', tableTitle: '周纲行长桌' },
    { id: 'zu', name: '祖行长', fullName: '祖国恒', shortName: '祖行长', tableTitle: '祖行长桌' },
    { id: 'xu', name: '许行长', fullName: '许璐璐', shortName: '许行长', tableTitle: '许行长桌' }
  ],
  employees: [
    '钱坤', '刘静静', '王艳', '梁晶晶', '焦朋林',
    '刘娟娟', '邱琛玮', '刘加陈', '汪瑾', '李鲍',
    '张雨枫', '储嘉惠', '杨阳', '魏正康', '秦祖龙',
    '卫娇龙', '杨晓月', '张若彤', '王婧',
    '何师傅', '盛师傅', '金大姐', '顾冰彦'
  ],
  rules: {
    pins: [{ name: '周纲行长', tableId: 0 }],
    sameTable: [],
    avoidTable: []
  }
};

function cloneConfig(config) {
  const src = config || DEFAULT_CONFIG;
  return {
    title: typeof src.title === 'string' ? src.title : DEFAULT_CONFIG.title,
    subtitle: typeof src.subtitle === 'string' ? src.subtitle : DEFAULT_CONFIG.subtitle,
    drawMode: src.drawMode === 'random' ? 'random' : 'sequential',
    soundEnabled: src.soundEnabled !== false,
    vibrateEnabled: src.vibrateEnabled !== false,
    tables: (src.tables || []).map((t, idx) => ({
      id: idx,
      label: String(t.label || '').trim(),
      seatCount: Number(t.seatCount)
    })),
    leaders: (src.leaders || []).map((l, idx) => {
      const name = String(l.name || '').trim();
      const fullName = l.fullName ? String(l.fullName).trim() : '';
      return {
        id: l.id || ('leader_' + idx + '_' + name),
        name,
        ...(fullName ? { fullName } : {}),
        shortName: l.shortName ? String(l.shortName).trim() : name,
        tableTitle: l.tableTitle ? String(l.tableTitle).trim() : (name.endsWith('桌') ? name : name + '桌')
      };
    }),
    employees: (src.employees || []).map((e) => String(e || '').trim()),
    rules: {
      pins: ((src.rules && src.rules.pins) || []).map((p) => ({
        name: String(p.name || '').trim(),
        tableId: Number(p.tableId)
      })),
      sameTable: ((src.rules && src.rules.sameTable) || []).map((pair) => [
        String(pair[0] || '').trim(),
        String(pair[1] || '').trim()
      ]),
      avoidTable: ((src.rules && src.rules.avoidTable) || []).map((pair) => [
        String(pair[0] || '').trim(),
        String(pair[1] || '').trim()
      ])
    }
  };
}

function splitEntries(text) {
  return String(text || '')
    .split(/[\n,，、;；]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseLeadersText(text) {
  return splitEntries(text).map((entry, idx) => {
    const match = entry.match(/^(.+?)[（(]([^）)]+)[）)]\s*$/);
    const name = match ? match[1].trim() : entry;
    const fullName = match ? match[2].trim() : '';
    const obj = {
      id: 'leader_' + idx + '_' + name,
      name,
      shortName: name,
      tableTitle: name.endsWith('桌') ? name : name + '桌'
    };
    if (fullName) obj.fullName = fullName;
    return obj;
  });
}

function parseEmployeesText(text) {
  return splitEntries(text);
}

function computeSeatCoords(seatCount) {
  const rx = seatCount >= 10 ? 41 : 38.5;
  const ry = seatCount >= 10 ? 41.5 : 39.5;
  const cy = 52;
  const coords = [];
  for (let i = 0; i < seatCount; i++) {
    const angleDeg = -90 + (360 / seatCount) * i;
    const rad = (angleDeg * Math.PI) / 180;
    coords.push({
      x: (50 + rx * Math.cos(rad)).toFixed(2),
      y: (cy + ry * Math.sin(rad)).toFixed(2)
    });
  }
  return coords;
}

function buildInitialTables(config) {
  const cfg = config || DEFAULT_CONFIG;
  return cfg.tables.map((t, idx) => {
    const coords = computeSeatCoords(t.seatCount);
    const seats = coords.map((c) => ({
      x: c.x,
      y: c.y,
      name: ''
    }));
    return {
      id: idx,
      label: t.label,
      seatCount: t.seatCount,
      leader: null,
      filledCount: 0,
      seats
    };
  });
}

function computePhase(remainingLeaders, remainingEmployees) {
  if (remainingLeaders.length > 0) return 'leader';
  if (remainingEmployees.length > 0) return 'employee';
  return 'done';
}

function createInitialState(config) {
  const cfg = cloneConfig(config || DEFAULT_CONFIG);
  const tables = buildInitialTables(cfg);
  const remainingLeaders = cfg.leaders.map((l) => ({ ...l }));
  const remainingEmployees = [...cfg.employees];
  return {
    config: cfg,
    tables,
    remainingLeaders,
    remainingEmployees,
    phase: computePhase(remainingLeaders, remainingEmployees),
    history: []
  };
}

function cloneTables(tables) {
  return tables.map((t) => ({
    ...t,
    leader: t.leader ? { ...t.leader } : null,
    seats: t.seats.map((s) => ({ ...s }))
  }));
}

function cloneState(state) {
  return {
    config: cloneConfig(state.config),
    tables: cloneTables(state.tables),
    remainingLeaders: state.remainingLeaders.map((l) => ({ ...l })),
    remainingEmployees: [...state.remainingEmployees],
    phase: state.phase,
    history: (state.history || []).map((h) => {
      if (h.type === 'draw') {
        return {
          type: 'draw',
          isLeader: Boolean(h.isLeader),
          person: h.isLeader ? { ...h.person } : h.person,
          tableId: h.tableId,
          seatIdx: h.seatIdx
        };
      }
      return {
        type: 'swap',
        a: { tableId: h.a.tableId, seatIdx: h.a.seatIdx },
        b: { tableId: h.b.tableId, seatIdx: h.b.seatIdx }
      };
    })
  };
}

function shuffleArray(arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

function weightedOrder(candidates, weights) {
  const pool = candidates.slice();
  const result = [];
  while (pool.length > 0) {
    let total = 0;
    for (let i = 0; i < pool.length; i++) {
      const w = weights[pool[i]];
      total += w > 0 ? w : 1;
    }
    let r = Math.random() * total;
    let pickIdx = 0;
    for (let i = 0; i < pool.length; i++) {
      const w = weights[pool[i]];
      r -= w > 0 ? w : 1;
      if (r <= 0) {
        pickIdx = i;
        break;
      }
    }
    result.push(pool.splice(pickIdx, 1)[0]);
  }
  return result;
}

function solveCompleteAssignment(tables, remainingLeaders, remainingEmployees, config) {
  const hasLeaders = config.leaders.length > 0;
  const empStartIdx = hasLeaders ? 1 : 0;
  const leaderMap = {};
  config.leaders.forEach((l) => {
    leaderMap[l.name] = l;
  });

  const allPeople = [];
  const personSet = new Set();
  config.leaders.forEach((l) => {
    if (!personSet.has(l.name)) {
      personSet.add(l.name);
      allPeople.push(l.name);
    }
  });
  config.employees.forEach((e) => {
    if (!personSet.has(e)) {
      personSet.add(e);
      allPeople.push(e);
    }
  });

  // Union-Find
  const parent = {};
  allPeople.forEach((p) => {
    parent[p] = p;
  });
  function find(x) {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  }
  function union(a, b) {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  }

  const samePairs = (config.rules && config.rules.sameTable) || [];
  for (let i = 0; i < samePairs.length; i++) {
    const a = samePairs[i][0];
    const b = samePairs[i][1];
    if (!personSet.has(a) || !personSet.has(b)) return null;
    union(a, b);
  }

  // Group people by Union-Find root
  const compMap = {};
  allPeople.forEach((name) => {
    const root = find(name);
    if (!compMap[root]) {
      compMap[root] = {
        id: root,
        members: [],
        leadersInGroup: [],
        employeesInGroup: [],
        unseatedLeaders: [],
        unseatedEmployees: [],
        fixedTableIds: new Set(),
        avoidGroups: new Set(),
        assignedTable: -1
      };
    }
    const g = compMap[root];
    g.members.push(name);
    if (leaderMap[name]) {
      g.leadersInGroup.push(name);
    } else {
      g.employeesInGroup.push(name);
    }
  });

  // Track already seated occupants
  const seatedTableByName = {};
  const remLeaderSlots = tables.map((t) => (hasLeaders && !t.leader ? 1 : 0));
  const remEmpSlots = tables.map((t) => {
    let open = 0;
    for (let s = empStartIdx; s < t.seats.length; s++) {
      if (!t.seats[s].name) open++;
    }
    return open;
  });

  for (let ti = 0; ti < tables.length; ti++) {
    const t = tables[ti];
    for (let si = 0; si < t.seats.length; si++) {
      const occ = t.seats[si].name;
      if (occ) {
        if (!personSet.has(occ)) return null;
        seatedTableByName[occ] = ti;
        compMap[find(occ)].fixedTableIds.add(ti);
      }
    }
  }

  // Determine unseated members
  const remainingLeaderNames = new Set(remainingLeaders.map((l) => l.name));
  const remainingEmployeeNames = new Set(remainingEmployees);

  Object.keys(compMap).forEach((root) => {
    const g = compMap[root];
    g.leadersInGroup.forEach((name) => {
      if (seatedTableByName[name] === undefined && remainingLeaderNames.has(name)) {
        g.unseatedLeaders.push(name);
      }
    });
    g.employeesInGroup.forEach((name) => {
      if (seatedTableByName[name] === undefined && remainingEmployeeNames.has(name)) {
        g.unseatedEmployees.push(name);
      }
    });
  });

  // Apply pin rules
  const pins = (config.rules && config.rules.pins) || [];
  for (let i = 0; i < pins.length; i++) {
    const p = pins[i];
    if (!personSet.has(p.name)) return null;
    if (p.tableId < 0 || p.tableId >= tables.length || !Number.isInteger(p.tableId)) return null;
    compMap[find(p.name)].fixedTableIds.add(p.tableId);
  }

  // Validate avoid rules & build adjacency
  const avoidPairs = (config.rules && config.rules.avoidTable) || [];
  for (let i = 0; i < avoidPairs.length; i++) {
    const a = avoidPairs[i][0];
    const b = avoidPairs[i][1];
    if (!personSet.has(a) || !personSet.has(b)) return null;
    const ra = find(a);
    const rb = find(b);
    if (ra === rb) return null; // sameTable + avoidTable contradiction
    compMap[ra].avoidGroups.add(rb);
    compMap[rb].avoidGroups.add(ra);
  }

  // Validate component internal consistency
  const comps = Object.keys(compMap).map((k) => compMap[k]);
  for (let i = 0; i < comps.length; i++) {
    const g = comps[i];
    if (g.leadersInGroup.length > 1) return null;
    if (g.fixedTableIds.size > 1) return null;
    if (g.fixedTableIds.size === 1) {
      const fixedTid = Array.from(g.fixedTableIds)[0];
      // Check if already seated members violate the pin (or if unseated cannot fit)
      for (let m = 0; m < g.members.length; m++) {
        const mn = g.members[m];
        if (seatedTableByName[mn] !== undefined && seatedTableByName[mn] !== fixedTid) {
          return null;
        }
      }
      g.pinnedTable = fixedTid;
    } else {
      g.pinnedTable = -1;
    }
  }

  // Check avoid conflicts among already-seated / pinned components
  const tableCount = tables.length;
  const tableAvoidSets = Array.from({ length: tableCount }, () => new Set());
  const toPlace = [];

  for (let i = 0; i < comps.length; i++) {
    const g = comps[i];
    const hasUnseated = g.unseatedLeaders.length > 0 || g.unseatedEmployees.length > 0;
    if (!hasUnseated) {
      // Already fully seated (or ignored if not in remaining/seated)
      if (g.pinnedTable !== -1) {
        g.assignedTable = g.pinnedTable;
        if (tableAvoidSets[g.pinnedTable].has(g.id)) return null;
        g.avoidGroups.forEach((otherId) => tableAvoidSets[g.pinnedTable].add(otherId));
      }
    } else {
      toPlace.push(g);
    }
  }

  // MRV sort: pinned first, then leader-bearing, then largest unseated size, then highest avoid degree
  toPlace.sort((a, b) => {
    const ap = a.pinnedTable !== -1 ? 1 : 0;
    const bp = b.pinnedTable !== -1 ? 1 : 0;
    if (ap !== bp) return bp - ap;
    const al = a.unseatedLeaders.length > 0 ? 1 : 0;
    const bl = b.unseatedLeaders.length > 0 ? 1 : 0;
    if (al !== bl) return bl - al;
    const asz = a.unseatedEmployees.length + a.unseatedLeaders.length;
    const bsz = b.unseatedEmployees.length + b.unseatedLeaders.length;
    if (asz !== bsz) return bsz - asz;
    return b.avoidGroups.size - a.avoidGroups.size;
  });

  // Backtracking with budget
  const NODE_BUDGET = 6000;
  let nodesVisited = 0;
  const tableIds = tables.map((t) => t.id);

  function backtrack(idx) {
    if (idx === toPlace.length) return true;
    if (++nodesVisited > NODE_BUDGET) return false;

    const g = toPlace[idx];
    const needLeader = g.unseatedLeaders.length;
    const needEmp = g.unseatedEmployees.length;

    let candidates;
    if (g.pinnedTable !== -1) {
      candidates = [g.pinnedTable];
    } else {
      const valid = [];
      for (let i = 0; i < tableIds.length; i++) {
        const tid = tableIds[i];
        if (remLeaderSlots[tid] >= needLeader && remEmpSlots[tid] >= needEmp && !tableAvoidSets[tid].has(g.id)) {
          valid.push(tid);
        }
      }
      if (valid.length === 0) return false;
      candidates = needEmp > 0 ? weightedOrder(valid, remEmpSlots) : shuffleArray(valid);
    }

    for (let i = 0; i < candidates.length; i++) {
      const tid = candidates[i];
      if (remLeaderSlots[tid] < needLeader || remEmpSlots[tid] < needEmp) continue;
      if (tableAvoidSets[tid].has(g.id)) continue;

      // Save newly added avoid markers so undo is exact
      const addedAvoids = [];
      g.avoidGroups.forEach((otherId) => {
        if (!tableAvoidSets[tid].has(otherId)) {
          tableAvoidSets[tid].add(otherId);
          addedAvoids.push(otherId);
        }
      });

      g.assignedTable = tid;
      remLeaderSlots[tid] -= needLeader;
      remEmpSlots[tid] -= needEmp;

      if (backtrack(idx + 1)) return true;

      remLeaderSlots[tid] += needLeader;
      remEmpSlots[tid] += needEmp;
      g.assignedTable = -1;
      for (let j = 0; j < addedAvoids.length; j++) {
        tableAvoidSets[tid].delete(addedAvoids[j]);
      }
    }

    return false;
  }

  if (!backtrack(0)) return null;

  const tableByName = {};
  const leaderByTable = {};

  comps.forEach((g) => {
    const tid = g.assignedTable;
    if (tid === -1) return;
    g.members.forEach((name) => {
      tableByName[name] = tid;
      if (leaderMap[name]) {
        leaderByTable[tid] = leaderMap[name];
      }
    });
  });

  // Ensure already-seated leaders are included even if not in remaining
  tables.forEach((t, tid) => {
    if (t.leader) {
      leaderByTable[tid] = t.leader;
      tableByName[t.leader.name] = tid;
    }
  });

  return { tableByName, leaderByTable };
}

function validateConfig(rawConfig) {
  const cfg = cloneConfig(rawConfig);
  if (!cfg.title.trim()) {
    return { ok: false, error: '活动标题不能为空。' };
  }
  if (!Array.isArray(cfg.tables) || cfg.tables.length < 1 || cfg.tables.length > 6) {
    return { ok: false, error: '桌数必须在 1 到 6 桌之间。' };
  }

  const tableLabels = new Set();
  for (let i = 0; i < cfg.tables.length; i++) {
    const t = cfg.tables[i];
    if (!t.label) {
      return { ok: false, error: `第 ${i + 1} 桌的名称不能为空。` };
    }
    if (tableLabels.has(t.label)) {
      return { ok: false, error: `桌名「${t.label}」重复，请修改为唯一名称。` };
    }
    tableLabels.add(t.label);
    if (!Number.isInteger(t.seatCount) || t.seatCount < 2 || t.seatCount > 12) {
      return { ok: false, error: `「${t.label}」的座位数必须在 2 到 12 之间。` };
    }
  }

  const nameSet = new Set();
  for (let i = 0; i < cfg.leaders.length; i++) {
    const name = cfg.leaders[i].name;
    if (!name) return { ok: false, error: '领导名单中存在空名称。' };
    if (nameSet.has(name)) {
      return { ok: false, error: `名单中存在重复姓名「${name}」，请保持唯一。` };
    }
    nameSet.add(name);
  }
  for (let i = 0; i < cfg.employees.length; i++) {
    const name = cfg.employees[i];
    if (!name) return { ok: false, error: '员工名单中存在空名称。' };
    if (nameSet.has(name)) {
      return { ok: false, error: `名单中存在重复姓名「${name}」，请保持唯一。` };
    }
    nameSet.add(name);
  }

  if (cfg.leaders.length + cfg.employees.length === 0) {
    return { ok: false, error: '领导与员工名单不能同时为空。' };
  }
  if (cfg.leaders.length > cfg.tables.length) {
    return {
      ok: false,
      error: `领导人数（${cfg.leaders.length} 人）不能超过总桌数（${cfg.tables.length} 桌）。`
    };
  }

  const hasLeaders = cfg.leaders.length > 0;
  const totalEmpCapacity = cfg.tables.reduce((sum, t) => sum + (t.seatCount - (hasLeaders ? 1 : 0)), 0);
  if (cfg.employees.length > totalEmpCapacity) {
    return {
      ok: false,
      error: `员工人数（${cfg.employees.length} 人）超过可用员工席位（${totalEmpCapacity} 席），请增加桌数或每桌座位数。`
    };
  }

  // Rules validation
  for (let i = 0; i < cfg.rules.pins.length; i++) {
    const p = cfg.rules.pins[i];
    if (!nameSet.has(p.name)) {
      return { ok: false, error: `固定桌次规则中的「${p.name}」不在当前名单中。` };
    }
    if (!Number.isInteger(p.tableId) || p.tableId < 0 || p.tableId >= cfg.tables.length) {
      return { ok: false, error: `固定桌次规则中的目标桌号无效（${p.name}）。` };
    }
  }
  for (let i = 0; i < cfg.rules.sameTable.length; i++) {
    const [a, b] = cfg.rules.sameTable[i];
    if (!nameSet.has(a) || !nameSet.has(b)) {
      return { ok: false, error: `同桌规则「${a} / ${b}」包含不在名单中的姓名。` };
    }
    if (a === b) {
      return { ok: false, error: `同桌规则不能选择同一个人（${a}）。` };
    }
  }
  for (let i = 0; i < cfg.rules.avoidTable.length; i++) {
    const [a, b] = cfg.rules.avoidTable[i];
    if (!nameSet.has(a) || !nameSet.has(b)) {
      return { ok: false, error: `避开规则「${a} / ${b}」包含不在名单中的姓名。` };
    }
    if (a === b) {
      return { ok: false, error: `避开规则不能选择同一个人（${a}）。` };
    }
  }

  const emptyTables = buildInitialTables(cfg);
  const sol = solveCompleteAssignment(emptyTables, cfg.leaders, cfg.employees, cfg);
  if (!sol) {
    return {
      ok: false,
      error: '当前约束规则无法同时满足（例如：两位领导同桌、同一组人固定到不同桌、同桌与避开冲突，或避开关系超过桌数上限），请调整规则后重试。'
    };
  }

  return { ok: true };
}

function pickRandomItem(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function pickNextDraw(state) {
  const cfg = state.config;
  const tables = state.tables;
  const hasLeaders = cfg.leaders.length > 0;
  const empStartIdx = hasLeaders ? 1 : 0;
  const isLeaderPhase = state.phase === 'leader';
  const mode = cfg.drawMode === 'random' ? 'random' : 'sequential';

  const solution = solveCompleteAssignment(
    tables,
    state.remainingLeaders,
    state.remainingEmployees,
    cfg
  );

  let ruleFallback = false;
  let person = null;
  let targetTable = null;
  let targetSeatIdx = 0;

  if (isLeaderPhase) {
    if (solution) {
      if (mode === 'sequential') {
        const emptyLeaderTables = tables.filter((t) => !t.leader);
        targetTable = emptyLeaderTables.find((t) => {
          const cand = solution.leaderByTable[t.id];
          return cand && state.remainingLeaders.some((rl) => rl.name === cand.name);
        });
        if (targetTable) {
          const targetLeaderName = solution.leaderByTable[targetTable.id].name;
          person = state.remainingLeaders.find((rl) => rl.name === targetLeaderName);
        }
      } else {
        person = pickRandomItem(state.remainingLeaders);
        const tid = solution.tableByName[person.name];
        targetTable = tables[tid];
      }
      targetSeatIdx = 0;
    }

    if (!person || !targetTable) {
      ruleFallback = solution === null;
      const openTables = tables.filter((t) => !t.leader);
      targetTable = mode === 'sequential' ? openTables[0] : pickRandomItem(openTables);
      person = pickRandomItem(state.remainingLeaders);
      targetSeatIdx = 0;
    }

    return {
      isLeaderPhase: true,
      person: { ...person },
      displayLabel: person.name,
      targetTableId: targetTable.id,
      targetSeatIdx: 0,
      ruleFallback
    };
  }

  // Employee phase
  if (solution) {
    if (mode === 'sequential') {
      for (let ti = 0; ti < tables.length; ti++) {
        const t = tables[ti];
        const openSeatIdx = t.seats.findIndex((s, si) => si >= empStartIdx && !s.name);
        if (openSeatIdx === -1) continue;
        const assignedHere = state.remainingEmployees.filter(
          (emp) => solution.tableByName[emp] === t.id
        );
        if (assignedHere.length > 0) {
          targetTable = t;
          targetSeatIdx = openSeatIdx;
          person = pickRandomItem(assignedHere);
          break;
        }
      }
    } else {
      person = pickRandomItem(state.remainingEmployees);
      const tid = solution.tableByName[person];
      targetTable = tables[tid];
      if (targetTable) {
        const openSeats = [];
        for (let si = empStartIdx; si < targetTable.seats.length; si++) {
          if (!targetTable.seats[si].name) openSeats.push(si);
        }
        if (openSeats.length > 0) {
          targetSeatIdx = pickRandomItem(openSeats);
        } else {
          targetTable = null;
        }
      }
    }
  }

  if (!person || !targetTable) {
    ruleFallback = solution === null;
    if (mode === 'sequential') {
      for (let ti = 0; ti < tables.length; ti++) {
        const idx = tables[ti].seats.findIndex((s, si) => si >= empStartIdx && !s.name);
        if (idx !== -1) {
          targetTable = tables[ti];
          targetSeatIdx = idx;
          break;
        }
      }
    } else {
      const openPairs = [];
      for (let ti = 0; ti < tables.length; ti++) {
        for (let si = empStartIdx; si < tables[ti].seats.length; si++) {
          if (!tables[ti].seats[si].name) {
            openPairs.push({ table: tables[ti], seatIdx: si });
          }
        }
      }
      const chosen = pickRandomItem(openPairs);
      targetTable = chosen.table;
      targetSeatIdx = chosen.seatIdx;
    }
    person = pickRandomItem(state.remainingEmployees);
  }

  return {
    isLeaderPhase: false,
    person,
    displayLabel: person,
    targetTableId: targetTable.id,
    targetSeatIdx,
    ruleFallback
  };
}

function updateFilledCount(table) {
  table.filledCount = table.seats.filter((s) => Boolean(s.name)).length;
}

function commitDrawState(state, drawResult) {
  const next = cloneState(state);
  const target = next.tables[drawResult.targetTableId];

  if (drawResult.isLeaderPhase) {
    target.leader = { ...drawResult.person };
    target.seats[0].name = drawResult.person.shortName || drawResult.person.name;
    next.remainingLeaders = next.remainingLeaders.filter((l) => l.name !== drawResult.person.name);
    next.history.push({
      type: 'draw',
      isLeader: true,
      person: { ...drawResult.person },
      tableId: drawResult.targetTableId,
      seatIdx: 0
    });
  } else {
    target.seats[drawResult.targetSeatIdx].name = drawResult.person;
    const idx = next.remainingEmployees.indexOf(drawResult.person);
    if (idx > -1) next.remainingEmployees.splice(idx, 1);
    next.history.push({
      type: 'draw',
      isLeader: false,
      person: drawResult.person,
      tableId: drawResult.targetTableId,
      seatIdx: drawResult.targetSeatIdx
    });
  }

  updateFilledCount(target);
  next.phase = computePhase(next.remainingLeaders, next.remainingEmployees);
  return next;
}

function undoLastAction(state) {
  if (!state.history || state.history.length === 0) return null;
  const next = cloneState(state);
  const last = next.history.pop();

  if (last.type === 'swap') {
    swapRawSeats(next, last.a, last.b);
    return { state: next, action: last };
  }

  const target = next.tables[last.tableId];
  if (last.isLeader) {
    target.leader = null;
    target.seats[last.seatIdx].name = '';
    const exists = next.remainingLeaders.some((l) => l.name === last.person.name);
    if (!exists) {
      next.remainingLeaders.push({ ...last.person });
      const orderMap = {};
      next.config.leaders.forEach((l, i) => {
        orderMap[l.name] = i;
      });
      next.remainingLeaders.sort((a, b) => (orderMap[a.name] ?? 999) - (orderMap[b.name] ?? 999));
    }
  } else {
    target.seats[last.seatIdx].name = '';
    if (!next.remainingEmployees.includes(last.person)) {
      next.remainingEmployees.push(last.person);
      const orderMap = {};
      next.config.employees.forEach((e, i) => {
        orderMap[e] = i;
      });
      next.remainingEmployees.sort((a, b) => (orderMap[a] ?? 999) - (orderMap[b] ?? 999));
    }
  }

  updateFilledCount(target);
  next.phase = computePhase(next.remainingLeaders, next.remainingEmployees);
  return { state: next, action: last };
}

function canSwapSeats(state, a, b) {
  if (!a || !b) return { ok: false, reason: '请选择有效座位' };
  const ta = state.tables[a.tableId];
  const tb = state.tables[b.tableId];
  if (!ta || !tb) return { ok: false, reason: '桌号无效' };
  if (a.seatIdx < 0 || a.seatIdx >= ta.seats.length || b.seatIdx < 0 || b.seatIdx >= tb.seats.length) {
    return { ok: false, reason: '座位号无效' };
  }
  if (a.tableId === b.tableId && a.seatIdx === b.seatIdx) {
    return { ok: false, reason: '已取消选中' };
  }
  const hasLeaders = state.config.leaders.length > 0;
  const aIsLeaderSeat = hasLeaders && a.seatIdx === 0;
  const bIsLeaderSeat = hasLeaders && b.seatIdx === 0;
  if (aIsLeaderSeat !== bIsLeaderSeat) {
    return { ok: false, reason: '领导主位仅可与其他桌领导主位互换，员工席位仅可与员工席位互换' };
  }
  const aName = ta.seats[a.seatIdx].name;
  const bName = tb.seats[b.seatIdx].name;
  if (!aName && !bName) {
    return { ok: false, reason: '两个空座位无需互换' };
  }
  return { ok: true };
}

function swapRawSeats(state, a, b) {
  const ta = state.tables[a.tableId];
  const tb = state.tables[b.tableId];
  const hasLeaders = state.config.leaders.length > 0;

  const tmpName = ta.seats[a.seatIdx].name;
  ta.seats[a.seatIdx].name = tb.seats[b.seatIdx].name;
  tb.seats[b.seatIdx].name = tmpName;

  if (hasLeaders && a.seatIdx === 0 && b.seatIdx === 0) {
    const tmpLeader = ta.leader;
    ta.leader = tb.leader;
    tb.leader = tmpLeader;
  }

  updateFilledCount(ta);
  if (tb !== ta) updateFilledCount(tb);
}

function applySwapSeats(state, a, b) {
  const check = canSwapSeats(state, a, b);
  if (!check.ok) return null;
  const next = cloneState(state);
  swapRawSeats(next, a, b);
  next.history.push({
    type: 'swap',
    a: { tableId: a.tableId, seatIdx: a.seatIdx },
    b: { tableId: b.tableId, seatIdx: b.seatIdx }
  });
  return next;
}

function getPersonRuleTags(config, name) {
  const tags = [];
  const rules = (config && config.rules) || {};
  (rules.pins || []).forEach((p) => {
    if (p.name === name) {
      const t = config.tables[p.tableId];
      tags.push(`固定${t ? t.label : (p.tableId + 1) + '桌'}`);
    }
  });
  (rules.sameTable || []).forEach(([a, b]) => {
    if (a === name) tags.push(`同桌:${b}`);
    else if (b === name) tags.push(`同桌:${a}`);
  });
  (rules.avoidTable || []).forEach(([a, b]) => {
    if (a === name) tags.push(`避开:${b}`);
    else if (b === name) tags.push(`避开:${a}`);
  });
  return tags;
}

function getActiveTableId(state) {
  if (!state || state.phase === 'done') return -1;
  if (state.config.drawMode === 'random') return -1;
  if (state.phase === 'leader') {
    const t = state.tables.find((tb) => !tb.leader);
    return t ? t.id : -1;
  }
  const empStartIdx = state.config.leaders.length > 0 ? 1 : 0;
  const t = state.tables.find((tb) => tb.seats.some((s, i) => i >= empStartIdx && !s.name));
  return t ? t.id : -1;
}

function buildSummaryText(state) {
  const hasLeaders = state.config.leaders.length > 0;
  const lines = [`【${state.config.title} · 分桌结果】`];
  state.tables.forEach((t) => {
    const title = t.leader ? t.leader.tableTitle : (hasLeaders ? `${t.label}（待定领导）` : t.label);
    const empStartIdx = hasLeaders ? 1 : 0;
    const emps = t.seats.slice(empStartIdx).map((s) => s.name).filter(Boolean);
    lines.push('');
    lines.push(`▸ ${title}（${t.filledCount}/${t.seatCount}人）`);
    if (hasLeaders && t.leader) lines.push(`  主位：${t.leader.name}`);
    lines.push(`  坐席：${emps.length ? emps.join('、') : '待抽取'}`);
  });
  return lines.join('\n');
}

function serializeState(state, quizState) {
  return JSON.stringify({
    version: 2,
    savedAt: Date.now(),
    draw: {
      config: cloneConfig(state.config),
      tables: state.tables.map((t) => ({
        id: t.id,
        label: t.label,
        seatCount: t.seatCount,
        leader: t.leader ? { ...t.leader } : null,
        filledCount: t.filledCount,
        seats: t.seats.map((s) => ({ x: s.x, y: s.y, name: s.name || '' }))
      })),
      remainingLeaders: state.remainingLeaders.map((l) => ({ ...l })),
      remainingEmployees: [...state.remainingEmployees],
      phase: state.phase,
      history: (state.history || []).slice(-100)
    },
    quiz: quizState || null
  });
}

function hydrateState(raw) {
  if (!raw) return null;
  let parsed = raw;
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }
  if (!parsed || typeof parsed !== 'object' || parsed.version !== 2 || !parsed.draw) {
    return null;
  }
  const d = parsed.draw;
  if (!d.config || !Array.isArray(d.tables) || !Array.isArray(d.remainingLeaders) || !Array.isArray(d.remainingEmployees)) {
    return null;
  }
  const check = validateConfig(d.config);
  if (!check.ok) return null;

  const cfg = cloneConfig(d.config);
  if (d.tables.length !== cfg.tables.length) return null;

  const tables = [];
  for (let i = 0; i < cfg.tables.length; i++) {
    const srcT = d.tables[i];
    const cfgT = cfg.tables[i];
    if (!srcT || !Array.isArray(srcT.seats) || srcT.seats.length !== cfgT.seatCount) {
      return null;
    }
    const coords = computeSeatCoords(cfgT.seatCount);
    const seats = coords.map((c, si) => ({
      x: c.x,
      y: c.y,
      name: srcT.seats[si] && typeof srcT.seats[si].name === 'string' ? srcT.seats[si].name : ''
    }));
    const leaderObj = srcT.leader && srcT.leader.name
      ? (cfg.leaders.find((l) => l.name === srcT.leader.name) || null)
      : null;
    const filledCount = seats.filter((s) => Boolean(s.name)).length;
    tables.push({
      id: i,
      label: cfgT.label,
      seatCount: cfgT.seatCount,
      leader: leaderObj ? { ...leaderObj } : null,
      filledCount,
      seats
    });
  }

  const remainingLeaders = d.remainingLeaders
    .map((rl) => cfg.leaders.find((l) => l.name === (rl && rl.name)))
    .filter(Boolean)
    .map((l) => ({ ...l }));

  const empSet = new Set(cfg.employees);
  const remainingEmployees = d.remainingEmployees.filter((e) => typeof e === 'string' && empSet.has(e));

  const validHistory = Array.isArray(d.history)
    ? d.history.filter((h) => h && (h.type === 'draw' || h.type === 'swap'))
    : [];

  const drawState = {
    config: cfg,
    tables,
    remainingLeaders,
    remainingEmployees,
    phase: computePhase(remainingLeaders, remainingEmployees),
    history: validHistory
  };

  return {
    draw: drawState,
    quiz: parsed.quiz || null
  };
}

module.exports = {
  STORAGE_KEY,
  DEFAULT_CONFIG,
  cloneConfig,
  parseLeadersText,
  parseEmployeesText,
  computeSeatCoords,
  buildInitialTables,
  createInitialState,
  solveCompleteAssignment,
  validateConfig,
  pickNextDraw,
  commitDrawState,
  undoLastAction,
  canSwapSeats,
  applySwapSeats,
  getPersonRuleTags,
  getActiveTableId,
  buildSummaryText,
  serializeState,
  hydrateState
};
