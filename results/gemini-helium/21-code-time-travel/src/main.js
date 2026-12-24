// Entry point
import { bootApp } from './ui/app.js';

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => { bootApp(); });
} else {
  bootApp();
}
