// Browser Entry Point: routes Normal Play, ?demo=1, and ?verify=1 cleanly.

import { createRegistry } from './data/registry.js';
import { ChronoSpireApp } from './ui/app.js';
import { mountVerifyMode } from './ui/verifyView.js';

function boot() {
  const root = document.getElementById('app');
  if (!root) return;
  const registry = createRegistry();
  const params = new URLSearchParams(window.location.search);

  if (params.get('verify') === '1') {
    mountVerifyMode(root, registry);
    return;
  }

  const isDemo = params.get('demo') === '1';
  const seed = params.get('seed') || null;
  window.__app = new ChronoSpireApp(root, registry, { isDemo, seed });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
