// Entry Bootstrap for 『솔트워크 (SALTWORK)』 ARPG Inventory
import { InventoryStore } from './engine/store.js';
import { SaltworkAudio } from './audio/synth.js';
import { SaltworkApp } from './ui/app.js';
import { DemoChoreographer } from './demo/choreographer.js';

function bootstrap() {
  const root = document.getElementById('app');
  if (!root) return;

  const store = new InventoryStore();
  const audio = new SaltworkAudio();
  const app = new SaltworkApp(root, store, audio);
  const demo = new DemoChoreographer(app);

  app.onRequestDemo = () => demo.start();
  app.el.btnDemo?.addEventListener('click', () => {
    if (demo.running) demo.stop();
    else demo.start();
  });

  // Expose handle for debugging / verification
  window.__saltwork = { store, audio, app, demo };

  // Auto-start evaluator demo mode when opened with ?demo=1
  const params = new URLSearchParams(window.location.search);
  if (params.get('demo') === '1') {
    setTimeout(() => demo.start(), 350);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
