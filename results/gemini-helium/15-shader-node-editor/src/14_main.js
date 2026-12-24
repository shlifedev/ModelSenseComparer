/* =====================================================================
 * 14_main.js — Application bootstrap
 * ===================================================================== */
(function (SGE) {
  'use strict';

  function boot() {
    const params = new URLSearchParams(window.location.search);
    window.__app = new SGE.ShaderEditorApp(params);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})((window.SGE = window.SGE || {}));
