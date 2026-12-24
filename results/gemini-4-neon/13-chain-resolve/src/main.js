// Entry point for AETHER CIRCUIT.
// Inspects URL search params (?demo=1, ?verify=1) and boots the corresponding mode.

import { AetherApp } from './ui/app.js';
import { runVerifyMode } from './verify/runner.js';

function boot() {
  const root = document.getElementById('app');
  if (!root) return;

  const params = new URLSearchParams(window.location.search);
  const isVerify = params.get('verify') === '1';
  const isDemo = params.get('demo') === '1';

  if (isVerify) {
    runVerifyMode(root);
    return;
  }

  const app = new AetherApp(root, { mode: isDemo ? 'demo' : 'run' });
  window.__aetherApp = app;
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
