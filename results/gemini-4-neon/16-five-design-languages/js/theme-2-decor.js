/* Theme 2 Decorative Script — Newsprint Fiber Grain, Broadsheet Edition Dateline & Press Roller Transition */
(function () {
  'use strict';

  var registry = (window.ThemeDecor = window.ThemeDecor || {});

  function createPaperCanvas() {
    var canvas = document.createElement('canvas');
    canvas.width = 240;
    canvas.height = 240;
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;opacity:0.22;';
    var ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 240, 240);
    for (var i = 0; i < 1100; i++) {
      var x = (i * 73) % 240;
      var y = (i * 137) % 240;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(60,48,30,0.09)' : 'rgba(20,18,14,0.05)';
      ctx.fillRect(x, y, (i % 4) + 1, 1);
    }
    return canvas;
  }

  registry[2] = {
    mount: function (slots) {
      slots.bg.appendChild(createPaperCanvas());
      slots.header.innerHTML =
        '<div class="t2-dateline">2026년 12월 24일 목요일 · 조간 제48호 · 정가 무료(로컬 판본)</div>';
      slots.footer.innerHTML =
        '<span class="t2-dateline">편집·발행: 아케이드 볼트 조판국 · 무단 전재 허용</span>';
    },
    playTransition: function (stage) {
      stage.innerHTML =
        '<div class="t2-press-wipe">' +
          '<div class="t2-press-stamp">유희일보 · EDITION II</div>' +
        '</div>';
      setTimeout(function () { stage.innerHTML = ''; }, 400);
    },
    unmount: function () {}
  };
})();
