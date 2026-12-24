(function (global) {
  'use strict';

  const KILN = (global.KILN = global.KILN || {});

  function boot() {
    const initial = KILN.generator.generateInitialState(20261224);
    const store = KILN.store.createStore(initial);

    // Pre-select the showcase 2H Halberd so the very first screen shows a dramatic 2-second verdict!
    const halberd = Object.values(store.state.items).find((it) => it.icon === 'halberd');
    if (halberd) {
      store.state.selectedId = halberd.id;
    }

    const renderer = KILN.render.createRenderer(store);
    const input = KILN.input.initInput(store, renderer);
    const demo = KILN.demo.createDemoController(store, renderer, input);
    renderer.bindApis(input, demo);

    store.subscribe((_, reason) => {
      if (reason === 'carry' || reason === 'focus' || reason === 'hover' || reason === 'select' || reason === 'change' || reason === 'toast' || reason === 'demo' || reason === 'ui' || reason === 'modality' || reason === 'search' || reason === 'tab' || reason === 'compare' || reason === 'sort' || reason === 'place' || reason === 'swap' || reason === 'rotate' || reason === 'equip' || reason === 'unequip' || reason === 'transfer' || reason === 'discard' || reason === 'undo' || reason === 'socket' || reason === 'unsocket' || reason === 'multiselect' || reason === 'move_multi' || reason === 'loot' || reason === 'invalid') {
        renderer.render(reason);
        if (store.state.carried && store.state.carried.ghost) {
          renderer.renderGhost(store.state.carried.ghost);
        }
      }
    });

    renderer.render('init');

    // Expose clean handle for automated verification & demo inspection
    global.__KILN_APP__ = { store, renderer, input, demo };

    // Auto-start demo when opened with ?demo=1
    try {
      const params = new URLSearchParams(global.location.search);
      if (params.get('demo') === '1') {
        setTimeout(() => demo.start(), 420);
      }
    } catch {}
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);
