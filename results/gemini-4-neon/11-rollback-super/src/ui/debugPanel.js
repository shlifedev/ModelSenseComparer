// Debug Telemetry Drawer:
//   - Live Frame Data Inspector (move phase strip: startup/active/recovery/hitstop, guard, cancels, frame advantage)
//   - Dual Rollback Depth Graphs (Client A & Client B, 0..8f rolling bar graph)
//   - Reconciled SFX / VFX / SUPER Event Log (Predicted / Confirmed / Cancelled / Deduped / Catch-up)

import { MAX_ROLLBACK, STATE_NAMES } from '../core/constants.js';
import { getCharacter, getMove, getMoveTotalFrames, getGuardLabel, getCancelLabels } from '../sim/frameData.js';
import { estimateFrameAdvantage, getMovePhaseLabel, getComboScalePct } from '../sim/fighter.js';

export class DebugPanel {
  constructor(rootEl) {
    this.root = rootEl;
    this.eventLogs = [];
    this.maxLogs = 160;
    this.filter = 'ALL'; // ALL | SFX | VFX | SUPER | CANCELLED | DEDUPED
    this.lastRenderTime = 0;

    this.elFrameData = rootEl.querySelector('#dbg-framedata');
    this.elGraphA = rootEl.querySelector('#dbg-graph-a');
    this.elGraphB = rootEl.querySelector('#dbg-graph-b');
    this.elStatsA = rootEl.querySelector('#dbg-stats-a');
    this.elStatsB = rootEl.querySelector('#dbg-stats-b');
    this.elLogList = rootEl.querySelector('#dbg-event-log');
    this.elLogCounters = rootEl.querySelector('#dbg-log-counters');

    const filterBtns = rootEl.querySelectorAll('[data-log-filter]');
    filterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.filter = btn.getAttribute('data-log-filter') || 'ALL';
        filterBtns.forEach((b) => b.classList.toggle('active', b === btn));
        this.renderEventLog();
      });
    });
  }

  clear() {
    this.eventLogs = [];
    this.renderEventLog();
  }

  pushEvent(entry) {
    this.eventLogs.push(entry);
    if (this.eventLogs.length > this.maxLogs) {
      this.eventLogs.shift();
    }
  }

  update(clientA, clientB, reconA, reconB, nowMs) {
    // Throttle DOM updates slightly to 15-20Hz while keeping canvas graphs silky smooth!
    this.drawRollbackGraph(this.elGraphA, clientA, '#f87171');
    this.drawRollbackGraph(this.elGraphB, clientB, '#38bdf8');

    if (nowMs - this.lastRenderTime < 65) return;
    this.lastRenderTime = nowMs;

    this.renderFrameData(clientA.state);
    this.renderClientStats(this.elStatsA, clientA, reconA);
    this.renderClientStats(this.elStatsB, clientB, reconB);
    this.renderCounters(reconA, reconB);
    this.renderEventLog();
  }

  renderFrameData(simState) {
    if (!this.elFrameData) return;
    const f0 = simState.fighters[0];
    const f1 = simState.fighters[1];
    const adv0 = estimateFrameAdvantage(f0, f1);
    const adv1 = estimateFrameAdvantage(f1, f0);

    this.elFrameData.innerHTML =
      this.renderFighterCard(f0, f1, adv0, simState.hitstop, 'P1') +
      this.renderFighterCard(f1, f0, adv1, simState.hitstop, 'P2');
  }

  renderFighterCard(f, opp, adv, hitstop, tag) {
    const ch = getCharacter(f.charId);
    const move = f.moveId ? getMove(f.charId, f.moveId) : null;
    const stateLabel = STATE_NAMES[f.state] || '?';
    const total = move ? getMoveTotalFrames(move) : 0;
    const phase = getMovePhaseLabel(f);

    // Build visual frame timeline strip (startup = yellow, active = red, recovery = blue)
    let stripHtml = '<div class="fd-strip-empty">Neutral / Movement</div>';
    if (move && total > 0) {
      const sPct = (move.startup / total) * 100;
      const aPct = (move.active / total) * 100;
      const rPct = (move.recovery / total) * 100;
      const curPct = Math.min(100, (f.moveFrame / total) * 100);
      stripHtml = `
        <div class="fd-strip">
          <span class="fd-seg start" style="width:${sPct.toFixed(1)}%"></span>
          <span class="fd-seg active" style="width:${aPct.toFixed(1)}%"></span>
          <span class="fd-seg rec" style="width:${rPct.toFixed(1)}%"></span>
          <span class="fd-cursor" style="left:${curPct.toFixed(1)}%"></span>
        </div>`;
    }

    const advStr = adv > 0 ? `+${adv}f` : `${adv}f`;
    const advCls = adv > 0 ? 'pos' : adv < 0 ? 'neg' : '';

    return `
      <div class="fd-card">
        <div class="fd-head">
          <span class="fd-tag ${tag === 'P1' ? 'p1' : 'p2'}">${tag} ${ch.name}</span>
          <span class="fd-state">${move ? `${move.id} ${move.name}` : stateLabel}</span>
          <span class="fd-adv ${advCls}">Adv ${advStr}</span>
        </div>
        ${stripHtml}
        <div class="fd-grid">
          <div><span>Phase</span><b>${move ? `${phase} (${f.moveFrame}/${total}f)` : `${stateLabel} (${f.stateFrame}f)`}</b></div>
          <div><span>S / A / R</span><b>${move ? `${move.startup} / ${move.active} / ${move.recovery}` : '-'}</b></div>
          <div><span>Guard / Hitstop</span><b>${move ? `${getGuardLabel(move.guard)} / ${move.hitstop}f` : `- / ${hitstop}f`}</b></div>
          <div><span>Hit / Blk Stun</span><b>${move ? `${move.hitstun}f / ${move.blockstun}f` : `${f.stunFrames}f`}</b></div>
          <div><span>Cancels</span><b>${move ? getCancelLabels(move.cancel) : '-'}</b></div>
          <div><span>Combo / Scale</span><b>${opp.comboCount} hits (${getComboScalePct(opp)}%)</b></div>
        </div>
      </div>`;
  }

  drawRollbackGraph(canvas, client, accentColor) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = '#0a101f';
    ctx.fillRect(0, 0, w, h);

    // Horizontal grid lines (2, 4, 6, 8 frames)
    ctx.font = '9px ui-monospace, SFMono-Regular, Menlo, monospace';
    for (let d = 2; d <= MAX_ROLLBACK; d += 2) {
      const y = h - 4 - (d / MAX_ROLLBACK) * (h - 14);
      ctx.strokeStyle = d === MAX_ROLLBACK ? 'rgba(248, 113, 113, 0.45)' : 'rgba(148, 163, 184, 0.14)';
      ctx.beginPath();
      ctx.moveTo(22, y);
      ctx.lineTo(w - 4, y);
      ctx.stroke();
      ctx.fillStyle = d === MAX_ROLLBACK ? '#f87171' : '#64748b';
      ctx.fillText(`${d}f`, 2, y + 3);
    }

    const hist = client.rollbackHistory;
    if (!hist.length) return;

    const plotW = w - 28;
    const barW = Math.max(1.2, plotW / 180);
    const startIdx = Math.max(0, hist.length - 180);

    // Subtle unconfirmed horizon area
    ctx.beginPath();
    for (let i = startIdx; i < hist.length; i++) {
      const x = 24 + (i - startIdx) * barW;
      const u = Math.min(MAX_ROLLBACK, hist[i].unconfirmed);
      const y = h - 4 - (u / MAX_ROLLBACK) * (h - 14);
      if (i === startIdx) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Rollback depth spikes (crisp luminous bars)
    for (let i = startIdx; i < hist.length; i++) {
      const depth = hist[i].depth;
      if (depth <= 0) continue;
      const x = 24 + (i - startIdx) * barW;
      const bh = Math.max(4, (Math.min(MAX_ROLLBACK, depth) / MAX_ROLLBACK) * (h - 14));
      ctx.fillStyle = depth >= 7 ? '#ef4444' : depth >= 4 ? '#f59e0b' : accentColor;
      ctx.fillRect(x, h - 4 - bh, Math.max(2.4, barW + 0.8), bh);
    }

    // Tiny legend top-right
    ctx.textAlign = 'right';
    ctx.font = '8.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('bars=RB depth | line=unconfirmed | red=8f cap', w - 6, 10);
    ctx.textAlign = 'left';
  }

  renderClientStats(el, client, recon) {
    if (!el) return;
    const t = client.getTelemetry();
    const sStats = recon.superCin.getStats();
    el.innerHTML =
      `RB: <b>${t.totalRollbacks}</b> (max <b>${t.maxRollbackDepth}f</b>) · ` +
      `Delay: <b>${t.inputDelay}f</b> · Pace: <b>${t.effectiveHz.toFixed(1)}Hz</b> · ` +
      `RTT: <b>${t.rttMs.toFixed(0)}ms</b> · ` +
      `Super Catch-ups: <b>${sStats.lateCatchups}</b> (Δ=${sStats.phaseDelta.toFixed(1)}f)`;
  }

  renderCounters(reconA, reconB) {
    if (!this.elLogCounters) return;
    const aSfx = reconA.audio.getStats();
    const bSfx = reconB.audio.getStats();
    const aVfx = reconA.vfx.getStats();
    const bVfx = reconB.vfx.getStats();
    const aSup = reconA.superCin.getStats();
    const bSup = reconB.superCin.getStats();

    this.elLogCounters.innerHTML =
      `<span class="pill ok">SFX Confirmed: ${aSfx.confirmed + bSfx.confirmed}</span>` +
      `<span class="pill info">SFX Deduped: ${aSfx.deduped + bSfx.deduped}</span>` +
      `<span class="pill warn">SFX Cancelled: ${aSfx.cancelled + bSfx.cancelled}</span>` +
      `<span class="pill warn">VFX Dissolved: ${aVfx.dissolved + bVfx.dissolved}</span>` +
      `<span class="pill super">Super Catch-ups: ${aSup.lateCatchups + bSup.lateCatchups}</span>`;
  }

  renderEventLog() {
    if (!this.elLogList) return;
    const filtered = [];
    for (let i = this.eventLogs.length - 1; i >= 0 && filtered.length < 40; i--) {
      const item = this.eventLogs[i];
      if (
        this.filter === 'ALL' ||
        item.category === this.filter ||
        item.status === this.filter
      ) {
        filtered.push(item);
      }
    }

    if (filtered.length === 0) {
      this.elLogList.innerHTML = '<div class="log-empty">No matching reconciliation events yet...</div>';
      return;
    }

    let html = '';
    for (let i = 0; i < filtered.length; i++) {
      const e = filtered[i];
      const stCls = e.status.toLowerCase();
      html += `<div class="log-row">
        <span class="log-f">F${e.frame}</span>
        <span class="log-c ${e.clientId === 0 ? 'ca' : 'cb'}">${e.clientId === 0 ? 'A' : 'B'}</span>
        <span class="log-cat">${e.category}</span>
        <span class="log-st ${stCls}">${e.status}</span>
        <span class="log-type">${e.type}</span>
        <span class="log-det">${e.detail}</span>
      </div>`;
    }
    this.elLogList.innerHTML = html;
  }
}
