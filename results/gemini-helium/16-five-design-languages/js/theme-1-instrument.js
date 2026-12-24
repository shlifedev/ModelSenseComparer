(function () {
  'use strict';

  window.ThemeDecorators = window.ThemeDecorators || {};
  let relayEl = null;

  function setRelayText(text) {
    if (relayEl) relayEl.textContent = text;
  }

  window.ThemeDecorators[1] = {
    onEnter(ctx) {
      const root = ctx.root;
      root.innerHTML = '';
      const led = document.createElement('div');
      led.className = 't1-led-pulse';
      relayEl = document.createElement('div');
      relayEl.className = 't1-relay-tag';
      const s = ctx.state || {};
      relayEl.textContent = `PWR OK · CH-01 · ACT ${s.activeDownloads || 0} · ERR ${s.errorDownloads || 0}`;
      root.appendChild(led);
      root.appendChild(relayEl);
    },

    onLeave(ctx) {
      ctx.root.innerHTML = '';
      relayEl = null;
    },

    renderTransition(overlay) {
      overlay.innerHTML = '<div class="t1-sweep-bg"></div><div class="t1-sweep-beam"></div>';
      return { swapAt: 180, duration: 540 };
    },

    onInteraction(type) {
      if (type === 'launch') setRelayText('RELAY ENGAGED · LAUNCHING');
      else if (type === 'view') setRelayText('BUS SWITCH · MODE OK');
      else if (type === 'toast') setRelayText('SIG ACK · STATUS LOGGED');
    },

    onStateChange(s) {
      if (!s) return;
      setRelayText(`PWR OK · ${s.view.toUpperCase()} · ACT ${s.activeDownloads} · ERR ${s.errorDownloads}`);
    }
  };
})();
