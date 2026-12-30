'use strict';

function drawRoundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.arcTo(x + w, y, x + w, y + radius, radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius);
  ctx.lineTo(x + radius, y + h);
  ctx.arcTo(x, y + h, x, y + h - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}

function wrapTextLines(ctx, text, maxWidth) {
  const lines = [];
  let cur = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const test = cur + ch;
    if (ctx.measureText(test).width > maxWidth && cur.length > 0) {
      lines.push(cur);
      cur = ch;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function formatNow() {
  const d = new Date();
  const pad = (n) => (n < 10 ? '0' + n : '' + n);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function computePosterLayout(tables) {
  const count = tables.length;
  const width = 1080;
  let tableRows;
  if (count === 1) tableRows = [1];
  else if (count === 2) tableRows = [2];
  else if (count === 3) tableRows = [1, 2];
  else if (count === 4) tableRows = [2, 2];
  else if (count === 5) tableRows = [2, 3];
  else tableRows = [3, 3];

  const numRows = tableRows.length;
  const maxCols = Math.max.apply(null, tableRows);
  const cellSize = maxCols === 3 ? 306 : (maxCols === 2 ? 386 : 420);
  const rowGap = 28;
  const headerH = 264;
  const tablesH = numRows * cellSize + (numRows - 1) * rowGap;
  const cardGap = 20;
  const estimatedCardH = 148;
  const cardsH = count * estimatedCardH + (count - 1) * cardGap;
  const footerH = 112;
  const height = headerH + tablesH + 56 + cardsH + footerH;

  return {
    width,
    height,
    tableRows,
    cellSize,
    rowGap,
    headerH,
    tablesTop: headerH,
    cardsTop: headerH + tablesH + 56,
    estimatedCardH,
    cardGap,
    footerH
  };
}

function renderPoster(ctx, state) {
  const tables = state.tables;
  const cfg = state.config;
  const hasLeaders = cfg.leaders.length > 0;
  const layout = computePosterLayout(tables);
  const W = layout.width;
  const H = layout.height;

  // Crimson banquet background
  const bgGrad = ctx.createRadialGradient(W * 0.5, H * 0.16, 40, W * 0.5, H * 0.45, Math.max(W, H) * 0.85);
  bgGrad.addColorStop(0, '#B51722');
  bgGrad.addColorStop(0.45, '#7E0A12');
  bgGrad.addColorStop(1, '#420408');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle decorative dot texture
  ctx.fillStyle = 'rgba(242, 203, 116, 0.06)';
  for (let y = 36; y < H; y += 44) {
    for (let x = 36; x < W; x += 44) {
      ctx.beginPath();
      ctx.arc(x, y, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Double gold ornamental border
  ctx.strokeStyle = 'rgba(242, 203, 116, 0.72)';
  ctx.lineWidth = 4;
  drawRoundRect(ctx, 28, 28, W - 56, H - 56, 26);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(242, 203, 116, 0.34)';
  ctx.lineWidth = 1.5;
  drawRoundRect(ctx, 42, 42, W - 84, H - 84, 18);
  ctx.stroke();

  // Corner diamonds
  const corners = [
    [42, 42],
    [W - 42, 42],
    [42, H - 42],
    [W - 42, H - 42]
  ];
  ctx.fillStyle = '#F2CB74';
  corners.forEach(([cx, cy]) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 8);
    ctx.lineTo(cx + 8, cy);
    ctx.lineTo(cx, cy + 8);
    ctx.lineTo(cx - 8, cy);
    ctx.closePath();
    ctx.fill();
  });

  // Header
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#F2CB74';
  ctx.font = '600 22px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(cfg.subtitle || 'CITIC BANK · 南七支行', W / 2, 102);

  const titleGrad = ctx.createLinearGradient(0, 128, 0, 190);
  titleGrad.addColorStop(0, '#FFF7DA');
  titleGrad.addColorStop(0.55, '#F2CB74');
  titleGrad.addColorStop(1, '#D3962E');
  ctx.fillStyle = titleGrad;
  ctx.font = '800 50px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(cfg.title || '中信银行南七支行抽签', W / 2, 158);

  const totalPeople = cfg.leaders.length + cfg.employees.length;
  const totalFilled = tables.reduce((s, t) => s + t.filledCount, 0);
  const badgeText = `共 ${tables.length} 桌 · 已落座 ${totalFilled}/${totalPeople} 人`;
  const badgeW = 360;
  const badgeH = 44;
  ctx.fillStyle = 'rgba(54, 4, 8, 0.7)';
  drawRoundRect(ctx, W / 2 - badgeW / 2, 198, badgeW, badgeH, 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(242, 203, 116, 0.65)';
  ctx.lineWidth = 2;
  drawRoundRect(ctx, W / 2 - badgeW / 2, 198, badgeW, badgeH, 22);
  ctx.stroke();

  ctx.fillStyle = '#FFF2C6';
  ctx.font = '600 21px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(badgeText, W / 2, 220);

  // Round Table Diagrams
  let tableIdx = 0;
  const cellSize = layout.cellSize;
  const discR = cellSize * 0.235;
  const ringRx = cellSize * 0.375;
  const ringRy = cellSize * 0.385;

  layout.tableRows.forEach((colsInRow, rIdx) => {
    const colGap = colsInRow === 3 ? 34 : 52;
    const rowWidth = colsInRow * cellSize + (colsInRow - 1) * colGap;
    const startX = (W - rowWidth) / 2;
    const cy = layout.tablesTop + rIdx * (cellSize + layout.rowGap) + cellSize / 2;

    for (let c = 0; c < colsInRow; c++) {
      const table = tables[tableIdx++];
      if (!table) break;
      const cx = startX + c * (cellSize + colGap) + cellSize / 2;

      // Table disc shadow
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy + 8, discR + 4, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(20, 1, 3, 0.42)';
      ctx.fill();
      ctx.restore();

      // Table disc
      const dGrad = ctx.createRadialGradient(cx - discR * 0.25, cy - discR * 0.25, 6, cx, cy, discR);
      dGrad.addColorStop(0, '#C11C28');
      dGrad.addColorStop(0.55, '#99111B');
      dGrad.addColorStop(1, '#63070D');
      ctx.beginPath();
      ctx.arc(cx, cy, discR, 0, Math.PI * 2);
      ctx.fillStyle = dGrad;
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#F2CB74';
      ctx.stroke();

      // Inner dashed circle
      ctx.save();
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(cx, cy, discR - 10, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(242, 203, 116, 0.48)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();

      // Disc labels
      const discTitle = table.leader ? table.leader.tableTitle : (hasLeaders ? '待抽领导' : table.label);
      ctx.fillStyle = 'rgba(255, 236, 190, 0.8)';
      ctx.font = `600 ${Math.round(cellSize * 0.044)}px "PingFang SC", "Microsoft YaHei", sans-serif`;
      ctx.fillText(table.label, cx, cy - discR * 0.34);

      ctx.fillStyle = '#FFF2C6';
      ctx.font = `800 ${Math.round(cellSize * 0.056)}px "PingFang SC", "Microsoft YaHei", sans-serif`;
      ctx.fillText(discTitle, cx, cy + 2);

      ctx.fillStyle = 'rgba(255, 236, 190, 0.76)';
      ctx.font = `500 ${Math.round(cellSize * 0.042)}px "PingFang SC", "Microsoft YaHei", sans-serif`;
      ctx.fillText(`${table.filledCount}/${table.seatCount} 人`, cx, cy + discR * 0.38);

      // Seats around table
      const seatFont = Math.round(cellSize * (table.seatCount >= 10 ? 0.044 : 0.049));
      table.seats.forEach((seat, sIdx) => {
        const angleDeg = -90 + (360 / table.seatCount) * sIdx;
        const rad = (angleDeg * Math.PI) / 180;
        const sx = cx + ringRx * Math.cos(rad);
        const sy = cy + ringRy * Math.sin(rad);
        const isLeaderSeat = hasLeaders && sIdx === 0;
        const label = seat.name ? (isLeaderSeat ? '★' + seat.name : seat.name) : (isLeaderSeat ? '主位' : String(sIdx));

        ctx.font = `${seat.name ? '700' : '500'} ${seatFont}px "PingFang SC", "Microsoft YaHei", sans-serif`;
        const tw = ctx.measureText(label).width;
        const pw = Math.max(seat.name ? 58 : 34, tw + 20);
        const ph = seat.name ? (isLeaderSeat ? 34 : 30) : 26;

        drawRoundRect(ctx, sx - pw / 2, sy - ph / 2, pw, ph, ph / 2);
        if (seat.name && isLeaderSeat) {
          const lg = ctx.createLinearGradient(0, sy - ph / 2, 0, sy + ph / 2);
          lg.addColorStop(0, '#FFF4C8');
          lg.addColorStop(1, '#D79628');
          ctx.fillStyle = lg;
          ctx.fill();
          ctx.strokeStyle = '#FFF7DA';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = '#4A1900';
        } else if (seat.name) {
          ctx.fillStyle = '#FFF5D8';
          ctx.fill();
          ctx.strokeStyle = '#E3B353';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.fillStyle = '#5C070D';
        } else {
          ctx.fillStyle = 'rgba(54, 4, 8, 0.55)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(242, 203, 116, 0.42)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.fillStyle = 'rgba(255, 232, 185, 0.6)';
        }
        ctx.fillText(label, sx, sy + 1);
      });
    }
  });

  // Text List Cards
  let cardY = layout.cardsTop;
  const cardX = 68;
  const cardW = W - 136;
  const empStartIdx = hasLeaders ? 1 : 0;

  ctx.textAlign = 'left';
  tables.forEach((t) => {
    const title = t.leader ? t.leader.tableTitle : (hasLeaders ? `${t.label}（待定领导）` : t.label);
    const emps = t.seats.slice(empStartIdx).map((s) => s.name || '待抽');
    const empStr = '坐席：' + emps.join('、');

    ctx.font = '500 22px "PingFang SC", "Microsoft YaHei", sans-serif';
    const wrapped = wrapTextLines(ctx, empStr, cardW - 56);
    const cardH = Math.max(layout.estimatedCardH, 86 + wrapped.length * 32);

    ctx.fillStyle = 'rgba(42, 3, 6, 0.62)';
    drawRoundRect(ctx, cardX, cardY, cardW, cardH, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(242, 203, 116, 0.42)';
    ctx.lineWidth = 1.5;
    drawRoundRect(ctx, cardX, cardY, cardW, cardH, 18);
    ctx.stroke();

    ctx.fillStyle = '#F2CB74';
    ctx.font = '800 26px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(title, cardX + 28, cardY + 34);

    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255, 236, 190, 0.85)';
    ctx.font = '600 22px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(`${t.filledCount}/${t.seatCount} 人`, cardX + cardW - 28, cardY + 34);

    ctx.textAlign = 'left';
    if (hasLeaders) {
      ctx.fillStyle = '#FFF2C6';
      ctx.font = '700 22px "PingFang SC", "Microsoft YaHei", sans-serif';
      const leaderLine = t.leader ? `主位：★ ${t.leader.name}${t.leader.fullName ? '（' + t.leader.fullName + '）' : ''}` : '主位：待抽取';
      ctx.fillText(leaderLine, cardX + 28, cardY + 68);
    }

    ctx.fillStyle = '#FFF8EC';
    ctx.font = '500 22px "PingFang SC", "Microsoft YaHei", sans-serif';
    let ly = hasLeaders ? cardY + 102 : cardY + 74;
    wrapped.forEach((line) => {
      ctx.fillText(line, cardX + 28, ly);
      ly += 32;
    });

    cardY += cardH + layout.cardGap;
  });

  // Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255, 232, 185, 0.72)';
  ctx.font = '500 20px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(`${cfg.subtitle || 'CITIC BANK · 南七支行'} · 生成时间 ${formatNow()}`, W / 2, H - 62);
}

module.exports = {
  drawRoundRect,
  computePosterLayout,
  renderPoster
};
