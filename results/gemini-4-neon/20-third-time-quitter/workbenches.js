/* FourthDeskWorkbenches — Six hands-on living workbenches, behavioral checks & standalone HTML exporter */
(function (globalScope) {
  'use strict';

  const Engine = globalScope.FourthDeskEngine || (typeof require === 'function' ? require('./engine.js') : null);

  function fmtWon(n) {
    if (typeof n !== 'number' || Number.isNaN(n)) return '계산 오류';
    return Math.round(n).toLocaleString('ko-KR') + '원';
  }

  function escHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function safeEmbedScript(code) {
    return String(code || '').replace(/<\/script>/gi, '<\\/script>');
  }

  function findLineMatching(code, regex, fallbackLine) {
    const lines = code.split('\n');
    for (let i = 0; i < lines.length; i++) {
      if (regex.test(lines[i])) return i + 1;
    }
    return fallbackLine || 1;
  }

  function wrapStandaloneHtml(title, bodyHtml, styleCss, scriptCode) {
    return [
      '<!DOCTYPE html>',
      '<html lang="ko">',
      '<head>',
      '  <meta charset="UTF-8">',
      '  <meta name="viewport" content="width=device-width, initial-scale=1.0">',
      '  <title>' + escHtml(title) + '</title>',
      '  <!-- 네 번째 책상에서 직접 고쳐 만든 파일이에요. 아무 편집기로 열어서 계속 바꿔 볼 수 있어요. -->',
      '  <style>',
      '    :root { color-scheme: light; }',
      '    * { box-sizing: border-box; }',
      '    body {',
      '      margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px;',
      '      background: #f7f3eb; color: #1f2421;',
      "      font-family: 'Apple SD Gothic Neo', 'Malgun Gothic', -apple-system, BlinkMacSystemFont, sans-serif;",
      '    }',
      '    .card {',
      '      width: 100%; max-width: 420px; background: #fffdf9; border: 1px solid #e4dccf;',
      '      border-radius: 18px; padding: 24px; box-shadow: 0 12px 32px rgba(31, 36, 33, 0.07);',
      '    }',
      '    button { font: inherit; cursor: pointer; }',
      '    input { font: inherit; }',
      '    .credit { margin-top: 18px; text-align: center; font-size: 12px; color: #837a6c; }',
      styleCss || '',
      '  </style>',
      '</head>',
      '<body>',
      '  <div class="card">',
      bodyHtml,
      '    <div class="credit">네 번째 책상에서 직접 고쳐 만든 작은 도구</div>',
      '  </div>',
      '  <script>',
      safeEmbedScript(scriptCode),
      '  </script>',
      '</body>',
      '</html>'
    ].join('\n');
  }

  // =========================================================================
  // 1. 늦은 밤 카페 영수증 (값과 계산)
  // =========================================================================
  const CAFE_FOOTER = [
    'return {',
    '  cafeName: typeof cafeName !== "undefined" ? cafeName : "",',
    '  americanoPrice: typeof americanoPrice !== "undefined" ? americanoPrice : 0,',
    '  tumblerDiscount: typeof tumblerDiscount !== "undefined" ? tumblerDiscount : 0,',
    '  makeReceipt: typeof makeReceipt === "function" ? makeReceipt : null',
    '};'
  ].join('\n');

  const CAFE_WORKBENCH = {
    id: 'cafe',
    order: 1,
    shortTitle: '1 영수증',
    title: '늦은 밤 카페 영수증',
    concept: '값과 계산',
    fileName: '01-cafe.js',
    intro: '이미 돌아가는 영수증 계산기에 이상한 값이 섞여 있어요. 숫자 하나만 바꿔도 오른쪽 영수증이 바로 반응해요.',
    knownNames: ['cafeName', 'americanoPrice', 'tumblerDiscount', 'makeReceipt', 'cups', 'hasTumbler', 'drinkTotal', 'discount', 'finalPrice', 'points'],
    bridgeTitle: '영수증 화면은 코드와 이렇게 연결돼 있어요',
    bridgeDesc: '오른쪽 화면에서 잔 수(+/-)를 바꾸거나 텀블러 스위치를 누를 때마다, 여러분이 고친 makeReceipt(cups, hasTumbler) 함수를 불러서 돌려받은 값으로 영수증 글자를 다시 그려요.',
    bridgeCode: [
      '// 화면이 버튼을 누를 때마다 내부에서 하는 일:',
      'const receipt = makeReceipt(현재잔수, 텀블러체크여부);',
      '영수증_가게이름.textContent = receipt.cafeName;',
      '영수증_최종금액.textContent = receipt.finalPrice + "원";'
    ].join('\n'),
    starterCode: [
      '// 1. 가게 이름과 메뉴 가격을 정해 두는 곳이에요',
      'const cafeName = "이름 없는 카페";',
      'const americanoPrice = 45000;',
      'const tumblerDiscount = 500;',
      '',
      '// 2. 손님이 선택한 옵션으로 영수증을 계산해요',
      'function makeReceipt(cups, hasTumbler) {',
      '  const drinkTotal = americanoPrice * cups;',
      '',
      '  // 텀블러를 가져왔을 때만 할인이 들어가요',
      '  const discount = hasTumbler ? tumblerDiscount : 0;',
      '',
      '  // 어라? 텀블러 할인이 빼기(-)가 아니라 더하기(+)로 되어 있어요!',
      '  const finalPrice = drinkTotal + discount;',
      '',
      '  // 최종 금액의 10%를 적립 포인트로 계산해 볼까요?',
      '  const points = 0;',
      '',
      '  return {',
      '    cafeName,',
      '    cups,',
      '    drinkTotal,',
      '    discount,',
      '    finalPrice,',
      '    points',
      '  };',
      '}'
    ].join('\n'),
    tasks: [
      {
        id: 'cafe-price',
        title: '커피값과 가게 이름 현실화하기',
        description: '아메리카노가 45,000원이나 해요! cafeName을 마음에 드는 이름으로 바꾸고, americanoPrice를 1만 원 이하로 고쳐 보세요.',
        hint: '2번째 줄 따옴표 안의 가게 이름과 3번째 줄의 45000을 예: 4500 으로 바꿔 보세요.',
        findLine: function (code) { return findLineMatching(code, /americanoPrice\s*=/, 3); },
        solutionPreview: 'const cafeName = "밤샘 커피";\nconst americanoPrice = 4500;',
        applyFix: function (code) {
          return code
            .replace(/const\s+cafeName\s*=\s*["'`][^"'`]*["'`]\s*;/, 'const cafeName = "밤샘 커피";')
            .replace(/const\s+americanoPrice\s*=\s*45000\s*;/, 'const americanoPrice = 4500;');
        },
        verify: function (code) {
          const api = runSandboxOnce(code, CAFE_FOOTER);
          if (!api || !api.makeReceipt) return false;
          const r = api.makeReceipt(1, false);
          return r && typeof r.cafeName === 'string' && r.cafeName.trim() !== '' &&
            r.cafeName.trim() !== '이름 없는 카페' &&
            typeof r.drinkTotal === 'number' && r.drinkTotal > 0 && r.drinkTotal <= 10000;
        }
      },
      {
        id: 'cafe-discount',
        title: '텀블러 할인이 빼기(-)가 되게 고치기',
        description: '오른쪽에서 "개인 텀블러 사용"을 켜면 오히려 500원이 비싸져요. finalPrice 계산의 + 를 - 로 고쳐 보세요.',
        hint: 'finalPrice = drinkTotal + discount; 에서 + 기호를 - 로 바꾸면 돼요.',
        findLine: function (code) { return findLineMatching(code, /finalPrice\s*=/, 14); },
        solutionPreview: 'const finalPrice = drinkTotal - discount;',
        applyFix: function (code) {
          return code.replace(/const\s+finalPrice\s*=\s*drinkTotal\s*\+\s*discount\s*;/, 'const finalPrice = drinkTotal - discount;');
        },
        verify: function (code) {
          const api = runSandboxOnce(code, CAFE_FOOTER);
          if (!api || !api.makeReceipt) return false;
          const rNo = api.makeReceipt(2, false);
          const rYes = api.makeReceipt(2, true);
          return rNo && rYes && rYes.discount > 0 && rYes.finalPrice === rNo.finalPrice - rYes.discount;
        }
      },
      {
        id: 'cafe-points',
        title: '10% 적립 포인트 계산 넣기',
        description: '적립 포인트가 계속 0P예요. points에 최종 금액(finalPrice)의 10%가 들어가게 계산해 보세요.',
        hint: 'Math.floor(finalPrice * 0.1) 또는 finalPrice * 0.1 을 넣어 보세요.',
        findLine: function (code) { return findLineMatching(code, /const\s+points\s*=/, 17); },
        solutionPreview: 'const points = Math.floor(finalPrice * 0.1);',
        applyFix: function (code) {
          return code.replace(/const\s+points\s*=\s*0\s*;/, 'const points = Math.floor(finalPrice * 0.1);');
        },
        verify: function (code) {
          const api = runSandboxOnce(code, CAFE_FOOTER);
          if (!api || !api.makeReceipt) return false;
          const r = api.makeReceipt(2, false);
          return r && typeof r.finalPrice === 'number' && r.finalPrice > 0 &&
            typeof r.points === 'number' && r.points > 0 &&
            Math.abs(r.points - r.finalPrice * 0.1) <= 1;
        }
      }
    ],
    mount: function (stageEl, code, callbacks, stateBag) {
      const compiled = Engine.compileSafe(code, [], CAFE_FOOTER);
      if (!compiled.ok) {
        callbacks.onError(Engine.diagnoseError(code, compiled.error, CAFE_WORKBENCH.knownNames));
        return null;
      }

      const tracer = Engine.createTracer();
      let api;
      try {
        tracer.beginTurn();
        api = compiled.fn(tracer.hooks);
      } catch (err) {
        callbacks.onError(Engine.diagnoseError(code, err, CAFE_WORKBENCH.knownNames));
        return null;
      }

      if (!api || typeof api.makeReceipt !== 'function') {
        callbacks.onError({
          line: 7,
          kind: 'runtime',
          title: 'makeReceipt 함수를 찾지 못했어요',
          explanation: '영수증을 계산하는 makeReceipt 함수 이름이 바뀌었거나 지워진 것 같아요.',
          tip: 'function makeReceipt(cups, hasTumbler) 이름을 그대로 유지해 주세요.'
        });
        return null;
      }

      const uiState = stateBag.cafe || (stateBag.cafe = { cups: 2, hasTumbler: true });

      stageEl.innerHTML = [
        '<div class="pw-cafe">',
        '  <div class="pw-controls">',
        '    <div class="pw-stepper">',
        '      <span class="pw-label">아메리카노 잔 수</span>',
        '      <div class="pw-stepper-btns">',
        '        <button type="button" class="pw-mini-btn" data-act="minus" aria-label="한 잔 줄이기">−</button>',
        '        <strong class="pw-count" data-el="cups"></strong>',
        '        <button type="button" class="pw-mini-btn" data-act="plus" aria-label="한 잔 늘리기">+</button>',
        '      </div>',
        '    </div>',
        '    <label class="pw-toggle-row">',
        '      <input type="checkbox" data-el="tumbler" />',
        '      <span>개인 텀블러 사용</span>',
        '    </label>',
        '  </div>',
        '  <div class="pw-receipt">',
        '    <div class="pw-receipt-shop" data-el="shop"></div>',
        '    <div class="pw-receipt-sub">영수증 · 오늘 밤 주문</div>',
        '    <div class="pw-receipt-line"><span>아메리카노 × <em data-el="rcups"></em></span><span data-el="drinkTotal"></span></div>',
        '    <div class="pw-receipt-line" data-el="discountRow"><span>텀블러 할인</span><span data-el="discount"></span></div>',
        '    <div class="pw-receipt-sep"></div>',
        '    <div class="pw-receipt-total"><span>결제 금액</span><strong data-el="finalPrice"></strong></div>',
        '    <div class="pw-receipt-points"><span>적립 예정 포인트</span><span data-el="points"></span></div>',
        '  </div>',
        '</div>'
      ].join('');

      const els = {
        cups: stageEl.querySelector('[data-el="cups"]'),
        tumbler: stageEl.querySelector('[data-el="tumbler"]'),
        shop: stageEl.querySelector('[data-el="shop"]'),
        rcups: stageEl.querySelector('[data-el="rcups"]'),
        drinkTotal: stageEl.querySelector('[data-el="drinkTotal"]'),
        discountRow: stageEl.querySelector('[data-el="discountRow"]'),
        discount: stageEl.querySelector('[data-el="discount"]'),
        finalPrice: stageEl.querySelector('[data-el="finalPrice"]'),
        points: stageEl.querySelector('[data-el="points"]')
      };

      els.tumbler.checked = uiState.hasTumbler;

      function render(isInitial) {
        if (!isInitial) tracer.beginTurn();
        let receipt;
        try {
          receipt = api.makeReceipt(uiState.cups, uiState.hasTumbler);
        } catch (err) {
          callbacks.onError(Engine.diagnoseError(code, err, CAFE_WORKBENCH.knownNames));
          return;
        }
        if (!receipt || typeof receipt !== 'object') {
          callbacks.onError({
            line: 19,
            kind: 'runtime',
            title: '영수증 결과가 비어 있어요',
            explanation: 'makeReceipt 함수가 영수증 정보 객체({ cafeName, finalPrice, ... })를 돌려주지 않았어요.',
            tip: '함수 끝의 return { ... } 부분을 확인해 보세요.'
          });
          return;
        }
        els.cups.textContent = uiState.cups + '잔';
        els.shop.textContent = receipt.cafeName || '(이름 없음)';
        els.rcups.textContent = String(receipt.cups != null ? receipt.cups : uiState.cups);
        els.drinkTotal.textContent = fmtWon(receipt.drinkTotal);
        els.discountRow.classList.toggle('is-muted', !receipt.discount);
        const wrongDirection = receipt.discount > 0 && receipt.finalPrice > receipt.drinkTotal;
        els.discount.textContent = receipt.discount
          ? (wrongDirection ? '+' : '−') + fmtWon(receipt.discount)
          : '0원';
        els.discount.classList.toggle('is-warn', wrongDirection);
        els.finalPrice.textContent = fmtWon(receipt.finalPrice);
        els.points.textContent = (typeof receipt.points === 'number' && !Number.isNaN(receipt.points) ? Math.round(receipt.points).toLocaleString('ko-KR') : '0') + ' P';

        callbacks.onTrace(tracer.getSummary());
      }

      const onMinus = function () {
        if (uiState.cups > 1) {
          uiState.cups--;
          render(false);
        }
      };
      const onPlus = function () {
        if (uiState.cups < 20) {
          uiState.cups++;
          render(false);
        }
      };
      const onTumbler = function () {
        uiState.hasTumbler = els.tumbler.checked;
        render(false);
      };

      stageEl.querySelector('[data-act="minus"]').addEventListener('click', onMinus);
      stageEl.querySelector('[data-act="plus"]').addEventListener('click', onPlus);
      els.tumbler.addEventListener('change', onTumbler);

      render(true);
      return { cleanup: function () {} };
    },
    exportHtml: function (code) {
      const css = [
        '    .row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }',
        '    .btns { display: flex; align-items: center; gap: 10px; }',
        '    .btns button { width: 32px; height: 32px; border-radius: 8px; border: 1px solid #d8cfc0; background: #fff; }',
        '    .receipt { margin-top: 16px; padding: 18px; border-radius: 12px; background: #fbf8f1; border: 1px dashed #cfc5b4; }',
        '    .shop { text-align: center; font-size: 18px; font-weight: 700; margin-bottom: 12px; }',
        '    .sep { border-top: 1px dashed #d3c9b9; margin: 12px 0; }',
        '    .total { display: flex; justify-content: space-between; font-size: 18px; font-weight: 700; }'
      ].join('\n');
      const body = [
        '    <div class="row">',
        '      <span>아메리카노 잔 수</span>',
        '      <div class="btns"><button id="m">−</button><strong id="c">2잔</strong><button id="p">+</button></div>',
        '    </div>',
        '    <label class="row" style="justify-content:flex-start;gap:8px;cursor:pointer;">',
        '      <input type="checkbox" id="t" checked /> 개인 텀블러 사용',
        '    </label>',
        '    <div class="receipt">',
        '      <div class="shop" id="shop"></div>',
        '      <div class="row"><span>음료 금액</span><span id="dt"></span></div>',
        '      <div class="row"><span>텀블러 할인</span><span id="dc"></span></div>',
        '      <div class="sep"></div>',
        '      <div class="total"><span>결제 금액</span><span id="fp"></span></div>',
        '      <div class="row" style="margin-top:8px;margin-bottom:0;color:#6e6559;font-size:14px;"><span>적립 포인트</span><span id="pt"></span></div>',
        '    </div>'
      ].join('\n');
      const script = [
        code,
        '',
        'let cups = 2;',
        'const t = document.getElementById("t");',
        'function draw() {',
        '  const r = makeReceipt(cups, t.checked);',
        '  document.getElementById("c").textContent = cups + "잔";',
        '  document.getElementById("shop").textContent = r.cafeName;',
        '  document.getElementById("dt").textContent = r.drinkTotal.toLocaleString("ko-KR") + "원";',
        '  document.getElementById("dc").textContent = (r.discount ? "-" : "") + r.discount.toLocaleString("ko-KR") + "원";',
        '  document.getElementById("fp").textContent = r.finalPrice.toLocaleString("ko-KR") + "원";',
        '  document.getElementById("pt").textContent = Math.round(r.points).toLocaleString("ko-KR") + " P";',
        '}',
        'document.getElementById("m").onclick = () => { if (cups > 1) { cups--; draw(); } };',
        'document.getElementById("p").onclick = () => { cups++; draw(); };',
        't.onchange = draw;',
        'draw();'
      ].join('\n');
      return { filename: 'my-cafe-receipt.html', html: wrapStandaloneHtml('내 카페 영수증', body, css, script) };
    }
  };

  // =========================================================================
  // 2. 물 8잔 카운터 (조건문 if / else + 상태 기억)
  // =========================================================================
  const WATER_FOOTER = [
    'return {',
    '  getGoal: function() { return typeof goal !== "undefined" ? goal : 8; },',
    '  getCups: function() { return typeof cups !== "undefined" ? cups : 0; },',
    '  setCups: function(v) { if (typeof cups !== "undefined") cups = v; },',
    '  addCup: typeof addCup === "function" ? addCup : null,',
    '  removeCup: typeof removeCup === "function" ? removeCup : null,',
    '  getStatus: typeof getStatus === "function" ? getStatus : null',
    '};'
  ].join('\n');

  const WATER_WORKBENCH = {
    id: 'water',
    order: 2,
    shortTitle: '2 물 8잔',
    title: '물 8잔 카운터',
    concept: '조건문과 상태',
    fileName: '02-water.js',
    intro: '버튼을 누를 때마다 왼쪽 코드에서 어느 줄이 실행되는지 보세요. 조건문(if)으로 규칙을 세우는 연습이에요.',
    knownNames: ['goal', 'cups', 'addCup', 'removeCup', 'getStatus'],
    bridgeTitle: '물 카운터는 코드와 이렇게 연결돼 있어요',
    bridgeDesc: '버튼을 누르면 addCup()이나 removeCup()이 먼저 실행되어 바깥 변수 cups를 바꾸고, 이어서 getStatus()가 돌려준 문장을 화면에 띄워요.',
    bridgeCode: [
      '플러스버튼.onclick = () => { addCup(); 화면다시그리기(); };',
      '마이너스버튼.onclick = () => { removeCup(); 화면다시그리기(); };',
      '상태글자.textContent = getStatus();'
    ].join('\n'),
    starterCode: [
      '// 바깥에 둔 변수는 버튼을 여러 번 눌러도 값을 기억해요',
      'const goal = 8;',
      'let cups = 2;',
      '',
      '// "+ 한 잔" 버튼을 누를 때마다 실행돼요',
      'function addCup() {',
      '  cups = cups + 1;',
      '}',
      '',
      '// "- 잘못 누름" 버튼을 누를 때마다 실행돼요',
      'function removeCup() {',
      '  // 0잔일 때도 계속 빼고 있어서 마이너스(-1잔)가 돼요!',
      '  cups = cups - 1;',
      '}',
      '',
      '// 지금 마신 잔 수에 따라 화면에 보여 줄 문장을 정해요',
      'function getStatus() {',
      '  if (cups > 100) {',
      '    return "오늘 목표 달성! 잘 챙겨 마셨어요";',
      '  }',
      '',
      '  return "조금 더 마셔 보세요";',
      '}'
    ].join('\n'),
    tasks: [
      {
        id: 'water-no-neg',
        title: '마이너스(-1잔) 내려가지 않게 막기',
        description: '"- 잘못 누름"을 계속 누르면 -1잔, -2잔이 돼요. removeCup() 안에서 cups가 0보다 클 때만 빼도록 if문을 넣어 보세요.',
        hint: 'removeCup() 안을 if (cups > 0) { cups = cups - 1; } 로 감싸 보세요.',
        findLine: function (code) { return findLineMatching(code, /function\s+removeCup/, 11); },
        solutionPreview: 'function removeCup() {\n  if (cups > 0) {\n    cups = cups - 1;\n  }\n}',
        applyFix: function (code) {
          return code.replace(
            /function\s+removeCup\s*\(\)\s*\{[\s\S]*?\n\}/,
            'function removeCup() {\n  if (cups > 0) {\n    cups = cups - 1;\n  }\n}'
          );
        },
        verify: function (code) {
          const api = runSandboxOnce(code, WATER_FOOTER);
          if (!api || !api.removeCup || !api.addCup) return false;
          api.setCups(1);
          api.removeCup();
          if (api.getCups() !== 0) return false;
          api.removeCup();
          api.removeCup();
          return api.getCups() === 0;
        }
      },
      {
        id: 'water-goal',
        title: '목표(goal) 채웠을 때 달성 문장 띄우기',
        description: '8잔을 다 마셔도 달성 문장이 안 나와요. getStatus()의 조건이 cups > 100 으로 되어 있기 때문이에요.',
        hint: 'if (cups > 100) 을 if (cups >= goal) 로 고쳐 보세요.',
        findLine: function (code) { return findLineMatching(code, /if\s*\(\s*cups/, 18); },
        solutionPreview: '  if (cups >= goal) {',
        applyFix: function (code) {
          return code.replace(/if\s*\(\s*cups\s*>\s*100\s*\)/, 'if (cups >= goal)');
        },
        verify: function (code) {
          const api = runSandboxOnce(code, WATER_FOOTER);
          if (!api || !api.getStatus) return false;
          const g = api.getGoal();
          if (typeof g !== 'number' || g < 2) return false;
          api.setCups(0);
          const low = api.getStatus();
          api.setCups(g);
          const done = api.getStatus();
          return typeof low === 'string' && typeof done === 'string' &&
            done.trim() !== '' && low.trim() !== '' && done !== low;
        }
      },
      {
        id: 'water-half',
        title: '절반 넘었을 때 중간 응원 문장 넣기',
        description: 'getStatus()에 else if 를 추가해서 목표의 절반(예: cups >= goal / 2) 이상 마셨을 때 중간 응원 문장을 보여 주세요.',
        hint: 'if (cups >= goal) { ... } 바로 아래에 else if (cups >= goal / 2) { return "절반 넘겼어요!"; } 를 붙여 보세요.',
        findLine: function (code) { return findLineMatching(code, /function\s+getStatus/, 17); },
        solutionPreview: '  } else if (cups >= goal / 2) {\n    return "절반 넘겼어요! 조금만 더요";\n  }',
        applyFix: function (code) {
          if (/else\s+if/.test(code)) return code;
          return code.replace(
            /(if\s*\([\s\S]*?\)\s*\{\s*return[\s\S]*?;\s*\})/,
            '$1 else if (cups >= goal / 2) {\n    return "절반 넘겼어요! 조금만 더요";\n  }'
          );
        },
        verify: function (code) {
          const api = runSandboxOnce(code, WATER_FOOTER);
          if (!api || !api.getStatus) return false;
          const g = api.getGoal();
          if (typeof g !== 'number' || g < 2) return false;
          const mid = Math.ceil(g / 2);
          if (mid >= g) return false;
          api.setCups(0);
          const s0 = api.getStatus();
          api.setCups(mid);
          const sMid = api.getStatus();
          api.setCups(g);
          const sDone = api.getStatus();
          return Boolean(s0 && sMid && sDone && s0 !== sMid && sMid !== sDone && s0 !== sDone);
        }
      }
    ],
    mount: function (stageEl, code, callbacks) {
      const compiled = Engine.compileSafe(code, [], WATER_FOOTER);
      if (!compiled.ok) {
        callbacks.onError(Engine.diagnoseError(code, compiled.error, WATER_WORKBENCH.knownNames));
        return null;
      }

      const tracer = Engine.createTracer();
      let api;
      try {
        tracer.beginTurn();
        api = compiled.fn(tracer.hooks);
      } catch (err) {
        callbacks.onError(Engine.diagnoseError(code, err, WATER_WORKBENCH.knownNames));
        return null;
      }

      if (!api || !api.addCup || !api.removeCup || !api.getStatus) {
        callbacks.onError({
          line: 6,
          kind: 'runtime',
          title: '필요한 함수가 보이지 않아요',
          explanation: 'addCup, removeCup, getStatus 중 하나가 지워졌거나 이름이 바뀐 것 같아요.',
          tip: '함수 이름은 그대로 두고 안쪽 내용만 수정해 보세요.'
        });
        return null;
      }

      stageEl.innerHTML = [
        '<div class="pw-water">',
        '  <div class="pw-glass-wrap">',
        '    <div class="pw-glass">',
        '      <div class="pw-water-fill" data-el="fill"></div>',
        '      <div class="pw-glass-num"><strong data-el="cups"></strong><span data-el="goal"></span></div>',
        '    </div>',
        '  </div>',
        '  <div class="pw-status-bubble" data-el="status"></div>',
        '  <div class="pw-water-actions">',
        '    <button type="button" class="pw-btn-secondary" data-act="remove">− 잘못 누름</button>',
        '    <button type="button" class="pw-btn-primary" data-act="add">+ 한 잔 마셨어요</button>',
        '  </div>',
        '  <button type="button" class="pw-text-btn" data-act="zero">0잔으로 비우기</button>',
        '</div>'
      ].join('');

      const els = {
        fill: stageEl.querySelector('[data-el="fill"]'),
        cups: stageEl.querySelector('[data-el="cups"]'),
        goal: stageEl.querySelector('[data-el="goal"]'),
        status: stageEl.querySelector('[data-el="status"]')
      };

      function render(isInitial) {
        let statusText;
        try {
          statusText = api.getStatus();
        } catch (err) {
          callbacks.onError(Engine.diagnoseError(code, err, WATER_WORKBENCH.knownNames));
          return;
        }
        const c = api.getCups();
        const g = Math.max(1, Number(api.getGoal()) || 8);
        const pct = Math.max(0, Math.min(100, (c / g) * 100));
        els.fill.style.height = pct + '%';
        els.cups.textContent = String(c);
        els.cups.classList.toggle('is-warn', c < 0);
        els.goal.textContent = '/ ' + g + '잔';
        els.status.textContent = statusText == null ? '' : String(statusText);
        els.status.classList.toggle('is-done', c >= g && pct >= 100);
        callbacks.onTrace(tracer.getSummary());
      }

      stageEl.querySelector('[data-act="add"]').addEventListener('click', function () {
        tracer.beginTurn();
        try {
          api.addCup();
        } catch (err) {
          callbacks.onError(Engine.diagnoseError(code, err, WATER_WORKBENCH.knownNames));
          return;
        }
        render(false);
      });

      stageEl.querySelector('[data-act="remove"]').addEventListener('click', function () {
        tracer.beginTurn();
        try {
          api.removeCup();
        } catch (err) {
          callbacks.onError(Engine.diagnoseError(code, err, WATER_WORKBENCH.knownNames));
          return;
        }
        render(false);
      });

      stageEl.querySelector('[data-act="zero"]').addEventListener('click', function () {
        tracer.beginTurn();
        api.setCups(0);
        render(false);
      });

      render(true);
      return { cleanup: function () {} };
    },
    exportHtml: function (code) {
      const css = [
        '    .glass { position: relative; width: 136px; height: 170px; margin: 8px auto 16px; border: 3px solid #c6beb0; border-top: 0; border-radius: 0 0 26px 26px; overflow: hidden; display: grid; place-items: center; background: #fbfaf6; }',
        '    .fill { position: absolute; left: 0; right: 0; bottom: 0; background: #7ab8c9; transition: height .25s ease; opacity: .45; }',
        '    .num { position: relative; z-index: 1; text-align: center; }',
        '    .num strong { display: block; font-size: 36px; }',
        '    .msg { text-align: center; background: #f4efe6; padding: 12px 14px; border-radius: 12px; margin-bottom: 16px; font-size: 15px; }',
        '    .actions { display: grid; grid-template-columns: 1fr 1.4fr; gap: 10px; }',
        '    .actions button { padding: 12px; border-radius: 10px; border: 1px solid #d5ccbc; background: #fff; font-weight: 600; }',
        '    .actions button.p { background: #2b6e57; color: #fff; border-color: #2b6e57; }'
      ].join('\n');
      const body = [
        '    <h2 style="margin:0 0 12px;text-align:center;font-size:19px;">오늘 마신 물</h2>',
        '    <div class="glass"><div class="fill" id="fill"></div><div class="num"><strong id="c">0</strong><span id="g"></span></div></div>',
        '    <div class="msg" id="msg"></div>',
        '    <div class="actions"><button id="rem">− 잘못 누름</button><button id="add" class="p">+ 한 잔 마셨어요</button></div>'
      ].join('\n');
      const script = [
        code,
        '',
        'function draw() {',
        '  const pct = Math.max(0, Math.min(100, (cups / Math.max(1, goal)) * 100));',
        '  document.getElementById("fill").style.height = pct + "%";',
        '  document.getElementById("c").textContent = cups;',
        '  document.getElementById("g").textContent = "/ " + goal + "잔";',
        '  document.getElementById("msg").textContent = getStatus();',
        '}',
        'document.getElementById("add").onclick = () => { addCup(); draw(); };',
        'document.getElementById("rem").onclick = () => { removeCup(); draw(); };',
        'draw();'
      ].join('\n');
      return { filename: 'my-water-counter.html', html: wrapStandaloneHtml('내 물 마시기 카운터', body, css, script) };
    }
  };

  // =========================================================================
  // 3. 오늘 뭐 먹지? 결정기 (배열과 랜덤)
  // =========================================================================
  const MENU_FOOTER = [
    'return {',
    '  menus: typeof menus !== "undefined" ? menus : [],',
    '  history: typeof history !== "undefined" ? history : [],',
    '  pickMenu: typeof pickMenu === "function" ? pickMenu : null',
    '};'
  ].join('\n');

  const MENU_WORKBENCH = {
    id: 'menu',
    order: 3,
    shortTitle: '3 뭐 먹지',
    title: '오늘 뭐 먹지? 결정기',
    concept: '목록(배열)과 랜덤',
    fileName: '03-menu.js',
    intro: '여러 개를 묶어 두는 목록(배열)을 만져 볼 차례예요. 지금은 버튼이 매번 0번 메뉴만 고르고 있어요.',
    knownNames: ['menus', 'history', 'pickMenu', 'index', 'picked', 'Math'],
    bridgeTitle: '메뉴 결정기는 코드와 이렇게 연결돼 있어요',
    bridgeDesc: '배열 menus에 들어 있는 항목을 화면에 칩으로 보여 주고, "골라 줘!"를 누를 때마다 pickMenu()가 돌려준 메뉴와 history 목록을 그려요.',
    bridgeCode: [
      '골라줘버튼.onclick = () => {',
      '  const 오늘의메뉴 = pickMenu();',
      '  결과카드.textContent = 오늘의메뉴;',
      '  기록목록.textContent = history.join(" → ");',
      '};'
    ].join('\n'),
    starterCode: [
      '// 먹고 싶은 메뉴들을 목록(배열)에 넣어 뒀어요',
      'const menus = [',
      '  "김치찌개",',
      '  "돈가스",',
      '  "초밥",',
      '  "쌀국수"',
      '];',
      '',
      '// 지금까지 뽑힌 메뉴를 쌓아 둘 빈 목록이에요',
      'const history = [];',
      '',
      '// "골라 줘!" 버튼을 누를 때마다 실행돼요',
      'function pickMenu() {',
      '  // 지금은 항상 0번(첫 번째 메뉴)만 고르고 있어요',
      '  const index = 0;',
      '  const picked = menus[index];',
      '',
      '  // 뽑힌 메뉴를 history 목록에 추가해 볼까요?',
      '  // 힌트: history.push(picked);',
      '',
      '  return picked;',
      '}'
    ].join('\n'),
    tasks: [
      {
        id: 'menu-random',
        title: '항상 0번 대신 랜덤으로 뽑히게 고치기',
        description: '버튼을 몇 번 눌러도 "김치찌개"만 나와요. index를 무작위 번호로 뽑게 바꿔 보세요.',
        hint: 'const index = Math.floor(Math.random() * menus.length); 로 바꿔 보세요.',
        findLine: function (code) { return findLineMatching(code, /const\s+index\s*=/, 15); },
        solutionPreview: '  const index = Math.floor(Math.random() * menus.length);',
        applyFix: function (code) {
          return code.replace(/const\s+index\s*=\s*0\s*;/, 'const index = Math.floor(Math.random() * menus.length);');
        },
        verify: function (code) {
          const api = runSandboxOnce(code, MENU_FOOTER);
          if (!api || !api.pickMenu || !Array.isArray(api.menus) || api.menus.length < 2) return false;
          const seen = new Set();
          for (let i = 0; i < 30; i++) {
            const p = api.pickMenu();
            if (api.menus.indexOf(p) === -1) return false;
            seen.add(p);
          }
          return seen.size >= 2;
        }
      },
      {
        id: 'menu-add-mine',
        title: '내가 좋아하는 메뉴 하나 이상 넣기',
        description: 'menus 목록에 오늘 당기는 음식을 1개 이상 추가해 보세요. 쉼표(,)와 따옴표를 잊지 마세요!',
        hint: '"쌀국수" 뒤에 쉼표(,)를 찍고 다음 줄에 "라멘" 처럼 원하는 메뉴를 추가해 보세요.',
        findLine: function (code) { return findLineMatching(code, /"쌀국수"/, 6); },
        solutionPreview: '  "쌀국수",\n  "라멘"',
        applyFix: function (code) {
          if (/"쌀국수"\s*,/.test(code)) return code;
          return code.replace(/"쌀국수"/, '"쌀국수",\n  "라멘"');
        },
        verify: function (code) {
          const api = runSandboxOnce(code, MENU_FOOTER);
          if (!api || !Array.isArray(api.menus)) return false;
          return api.menus.length >= 5 && api.menus.every(function (m) { return typeof m === 'string' && m.trim().length > 0; });
        }
      },
      {
        id: 'menu-history',
        title: '뽑힌 기록이 아래에 쌓이게 만들기',
        description: '버튼을 누를 때마다 뽑힌 메뉴가 history 목록에 저장되도록 history.push(picked); 를 넣어 보세요.',
        hint: '19번째 줄의 // 힌트: 아래에 history.push(picked); 를 적어 주세요.',
        findLine: function (code) { return findLineMatching(code, /history\.push/, 19); },
        solutionPreview: '  history.push(picked);',
        applyFix: function (code) {
          return code.replace(/\/\/\s*힌트:\s*history\.push\(picked\);/, 'history.push(picked);');
        },
        verify: function (code) {
          const api = runSandboxOnce(code, MENU_FOOTER);
          if (!api || !api.pickMenu || !Array.isArray(api.history)) return false;
          const before = api.history.length;
          const p1 = api.pickMenu();
          const p2 = api.pickMenu();
          const p3 = api.pickMenu();
          return api.history.length === before + 3 &&
            api.history[api.history.length - 3] === p1 &&
            api.history[api.history.length - 2] === p2 &&
            api.history[api.history.length - 1] === p3;
        }
      }
    ],
    mount: function (stageEl, code, callbacks) {
      const compiled = Engine.compileSafe(code, [], MENU_FOOTER);
      if (!compiled.ok) {
        callbacks.onError(Engine.diagnoseError(code, compiled.error, MENU_WORKBENCH.knownNames));
        return null;
      }

      const tracer = Engine.createTracer();
      let api;
      try {
        tracer.beginTurn();
        api = compiled.fn(tracer.hooks);
      } catch (err) {
        callbacks.onError(Engine.diagnoseError(code, err, MENU_WORKBENCH.knownNames));
        return null;
      }

      if (!api || !Array.isArray(api.menus) || typeof api.pickMenu !== 'function') {
        callbacks.onError({
          line: 2,
          kind: 'runtime',
          title: 'menus 목록이나 pickMenu 함수를 찾지 못했어요',
          explanation: 'menus는 대괄호 [ ]로 만든 배열이어야 하고, pickMenu 함수가 필요해요.',
          tip: 'const menus = [ ... ]; 와 function pickMenu() 이름을 그대로 유지해 주세요.'
        });
        return null;
      }

      stageEl.innerHTML = [
        '<div class="pw-menu">',
        '  <div class="pw-menu-result" data-el="result">',
        '    <span class="pw-menu-kicker">오늘의 추천</span>',
        '    <strong class="pw-menu-picked" data-el="picked">버튼을 눌러 골라 보세요</strong>',
        '  </div>',
        '  <button type="button" class="pw-btn-primary pw-btn-wide" data-act="pick">오늘 뭐 먹지? 골라 줘!</button>',
        '  <div class="pw-menu-section">',
        '    <div class="pw-subhead">후보 목록 <span class="pw-muted">(번호는 0부터 시작해요)</span></div>',
        '    <div class="pw-chips" data-el="chips"></div>',
        '  </div>',
        '  <div class="pw-menu-section">',
        '    <div class="pw-subhead">최근 뽑힌 기록 (<span data-el="histCount">0</span>)</div>',
        '    <div class="pw-history" data-el="history"></div>',
        '  </div>',
        '</div>'
      ].join('');

      const els = {
        picked: stageEl.querySelector('[data-el="picked"]'),
        chips: stageEl.querySelector('[data-el="chips"]'),
        history: stageEl.querySelector('[data-el="history"]'),
        histCount: stageEl.querySelector('[data-el="histCount"]')
      };

      let lastPicked = null;

      function renderLists() {
        els.chips.innerHTML = api.menus.map(function (item, idx) {
          const active = item === lastPicked ? ' is-active' : '';
          return '<span class="pw-chip' + active + '"><small>' + idx + '</small>' + escHtml(item) + '</span>';
        }).join('');

        const hist = Array.isArray(api.history) ? api.history : [];
        els.histCount.textContent = String(hist.length);
        if (hist.length === 0) {
          els.history.innerHTML = '<span class="pw-empty-note">아직 기록이 비어 있어요</span>';
        } else {
          els.history.innerHTML = hist.slice(-6).reverse().map(function (item) {
            return '<span class="pw-hist-pill">' + escHtml(item) + '</span>';
          }).join('');
        }
      }

      stageEl.querySelector('[data-act="pick"]').addEventListener('click', function () {
        tracer.beginTurn();
        let chosen;
        try {
          chosen = api.pickMenu();
        } catch (err) {
          callbacks.onError(Engine.diagnoseError(code, err, MENU_WORKBENCH.knownNames));
          return;
        }
        lastPicked = chosen;
        els.picked.textContent = chosen == null ? '(비어 있음)' : String(chosen);
        els.picked.classList.remove('pop');
        void els.picked.offsetWidth;
        els.picked.classList.add('pop');
        renderLists();
        callbacks.onTrace(tracer.getSummary());
      });

      renderLists();
      callbacks.onTrace(tracer.getSummary());
      return { cleanup: function () {} };
    },
    exportHtml: function (code) {
      const css = [
        '    .box { text-align: center; padding: 26px 16px; border-radius: 14px; background: #f5f0e7; margin-bottom: 14px; }',
        '    .box strong { font-size: 28px; display: block; margin-top: 6px; }',
        '    .go { width: 100%; padding: 13px; border-radius: 10px; border: 0; background: #2b6e57; color: #fff; font-weight: 700; font-size: 16px; }',
        '    .chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 14px; }',
        '    .chip { padding: 5px 10px; border-radius: 999px; background: #f2ece2; font-size: 13px; }',
        '    .hist { margin-top: 14px; font-size: 13px; color: #6e6559; }'
      ].join('\n');
      const body = [
        '    <div class="box"><span style="font-size:13px;color:#766d5f;">오늘의 추천</span><strong id="out">눌러서 골라 보세요</strong></div>',
        '    <button class="go" id="go">오늘 뭐 먹지? 골라 줘!</button>',
        '    <div class="chips" id="chips"></div>',
        '    <div class="hist" id="hist"></div>'
      ].join('\n');
      const script = [
        code,
        '',
        'const chipsEl = document.getElementById("chips");',
        'chipsEl.innerHTML = menus.map(m => `<span class="chip">${m}</span>`).join("");',
        'document.getElementById("go").onclick = () => {',
        '  const chosen = pickMenu();',
        '  document.getElementById("out").textContent = chosen;',
        '  document.getElementById("hist").textContent = history.length ? "최근 기록: " + history.slice(-5).join(" · ") : "";',
        '};'
      ].join('\n');
      return { filename: 'my-menu-picker.html', html: wrapStandaloneHtml('오늘 뭐 먹지?', body, css, script) };
    }
  };

  // =========================================================================
  // 4. 집중 25분 타이머 (시간 계산과 반복)
  // =========================================================================
  const TIMER_FOOTER = [
    'return {',
    '  getStartSeconds: function() { return typeof startSeconds !== "undefined" ? startSeconds : 1500; },',
    '  getSecondsLeft: function() { return typeof secondsLeft !== "undefined" ? secondsLeft : 0; },',
    '  setSecondsLeft: function(v) { if (typeof secondsLeft !== "undefined") secondsLeft = v; },',
    '  getRunning: function() { return typeof running !== "undefined" ? running : false; },',
    '  setRunning: function(v) { if (typeof running !== "undefined") running = v; },',
    '  getDoneCount: function() { return typeof doneCount !== "undefined" ? doneCount : 0; },',
    '  setDoneCount: function(v) { if (typeof doneCount !== "undefined") doneCount = v; },',
    '  onTick: typeof onTick === "function" ? onTick : null,',
    '  formatTime: typeof formatTime === "function" ? formatTime : null',
    '};'
  ].join('\n');

  const TIMER_WORKBENCH = {
    id: 'timer',
    order: 4,
    shortTitle: '4 타이머',
    title: '집중 25분 타이머',
    concept: '시간 계산과 경계 조건',
    fileName: '04-timer.js',
    intro: '타이머도 사실 1초마다 숫자 하나를 바꾸는 코드예요. "5초 남기기" 버튼으로 0초 순간을 바로 시험해 볼 수 있어요.',
    knownNames: ['startSeconds', 'secondsLeft', 'running', 'doneCount', 'onTick', 'formatTime', 'totalSeconds', 'min', 'sec', 'minText', 'secText', 'Math', 'String'],
    bridgeTitle: '타이머는 코드와 이렇게 연결돼 있어요',
    bridgeDesc: '시작 버튼을 누르면 running이 true가 되고, 1초마다 여러분의 onTick()을 부른 뒤 formatTime(secondsLeft) 결과를 큰 시계 글자로 보여 줘요.',
    bridgeCode: [
      'setInterval(() => {',
      '  if (running) {',
      '    onTick();',
      '    시계화면.textContent = formatTime(secondsLeft);',
      '  }',
      '}, 1000);'
    ].join('\n'),
    starterCode: [
      '// 처음 시작 시간 (25분 = 1500초)',
      'const startSeconds = 25 * 60;',
      'let secondsLeft = startSeconds;',
      'let running = false;',
      'let doneCount = 0;',
      '',
      '// 1초마다 한 번씩 자동으로 실행돼요',
      'function onTick() {',
      '  // 어라? 시간이 줄어들어야 하는데 늘어나고 있어요!',
      '  secondsLeft = secondsLeft + 1;',
      '',
      '  // 0초가 되면 멈추고(running = false) 완료 횟수를 1 올려 보세요',
      '}',
      '',
      '// 초(예: 65)를 "01:05" 같은 글자로 바꿔 줘요',
      'function formatTime(totalSeconds) {',
      '  const min = Math.floor(totalSeconds / 60);',
      '  const sec = totalSeconds % 60;',
      '',
      '  // 10보다 작을 때 앞에 "0"을 붙여 두 자리로 맞춰 보세요',
      '  const minText = String(min);',
      '  const secText = String(sec);',
      '',
      '  return minText + ":" + secText;',
      '}'
    ].join('\n'),
    tasks: [
      {
        id: 'timer-down',
        title: '시간이 1초씩 줄어들게 고치기',
        description: '시작을 누르면 25:00에서 25:01, 25:02로 늘어나고 있어요. onTick()에서 1을 빼도록 고쳐 보세요.',
        hint: 'secondsLeft = secondsLeft + 1; 을 secondsLeft = secondsLeft - 1; 로 바꿔 보세요.',
        findLine: function (code) { return findLineMatching(code, /secondsLeft\s*=/, 10); },
        solutionPreview: '  secondsLeft = secondsLeft - 1;',
        applyFix: function (code) {
          return code.replace(/secondsLeft\s*=\s*secondsLeft\s*\+\s*1\s*;/, 'secondsLeft = secondsLeft - 1;');
        },
        verify: function (code) {
          const api = runSandboxOnce(code, TIMER_FOOTER);
          if (!api || !api.onTick) return false;
          api.setSecondsLeft(100);
          api.setRunning(true);
          api.onTick();
          return api.getSecondsLeft() === 99;
        }
      },
      {
        id: 'timer-pad',
        title: '두 자리 시계("00:05")로 맞추기',
        description: '"5초 남기기"를 누르면 "0:5"처럼 한 자리로 나와요. 10보다 작을 때 앞에 "0"이 붙게 고쳐 보세요.',
        hint: 'String(min).padStart(2, "0") 또는 (min < 10 ? "0" + min : String(min)) 를 써 보세요.',
        findLine: function (code) { return findLineMatching(code, /minText\s*=/, 21); },
        solutionPreview: '  const minText = String(min).padStart(2, "0");\n  const secText = String(sec).padStart(2, "0");',
        applyFix: function (code) {
          return code
            .replace(/const\s+minText\s*=\s*String\(min\)\s*;/, 'const minText = String(min).padStart(2, "0");')
            .replace(/const\s+secText\s*=\s*String\(sec\)\s*;/, 'const secText = String(sec).padStart(2, "0");');
        },
        verify: function (code) {
          const api = runSandboxOnce(code, TIMER_FOOTER);
          if (!api || !api.formatTime) return false;
          return api.formatTime(65) === '01:05' && api.formatTime(0) === '00:00' && api.formatTime(609) === '10:09';
        }
      },
      {
        id: 'timer-stop',
        title: '0초에서 멈추고 완료 횟수 올리기',
        description: '0초가 지나도 마이너스로 계속 내려가요. secondsLeft <= 0 이 되면 0으로 고정하고, running = false, doneCount = doneCount + 1 을 실행해 보세요.',
        hint: 'onTick() 안에 if (secondsLeft <= 0) { secondsLeft = 0; running = false; doneCount = doneCount + 1; } 를 넣어 보세요.',
        findLine: function (code) { return findLineMatching(code, /0초가 되면/, 12); },
        solutionPreview: '  if (secondsLeft <= 0) {\n    secondsLeft = 0;\n    running = false;\n    doneCount = doneCount + 1;\n  }',
        applyFix: function (code) {
          if (/secondsLeft\s*<=\s*0/.test(code)) return code;
          return code.replace(
            /\/\/\s*0초가 되면[^\n]*/,
            'if (secondsLeft <= 0) {\n    secondsLeft = 0;\n    running = false;\n    doneCount = doneCount + 1;\n  }'
          );
        },
        verify: function (code) {
          const api = runSandboxOnce(code, TIMER_FOOTER);
          if (!api || !api.onTick) return false;
          api.setSecondsLeft(1);
          api.setRunning(true);
          api.setDoneCount(0);
          api.onTick();
          return api.getSecondsLeft() === 0 && api.getRunning() === false && api.getDoneCount() === 1;
        }
      }
    ],
    mount: function (stageEl, code, callbacks) {
      const compiled = Engine.compileSafe(code, [], TIMER_FOOTER);
      if (!compiled.ok) {
        callbacks.onError(Engine.diagnoseError(code, compiled.error, TIMER_WORKBENCH.knownNames));
        return null;
      }

      const tracer = Engine.createTracer();
      let api;
      try {
        tracer.beginTurn();
        api = compiled.fn(tracer.hooks);
      } catch (err) {
        callbacks.onError(Engine.diagnoseError(code, err, TIMER_WORKBENCH.knownNames));
        return null;
      }

      if (!api || !api.onTick || !api.formatTime) {
        callbacks.onError({
          line: 8,
          kind: 'runtime',
          title: 'onTick 또는 formatTime 함수를 찾지 못했어요',
          explanation: '타이머를 돌리려면 onTick()과 formatTime() 함수가 필요해요.',
          tip: '두 함수의 이름을 원래대로 유지해 주세요.'
        });
        return null;
      }

      const CIRC = 2 * Math.PI * 76;

      stageEl.innerHTML = [
        '<div class="pw-timer">',
        '  <div class="pw-ring-wrap">',
        '    <svg class="pw-ring" viewBox="0 0 180 180" aria-hidden="true">',
        '      <circle class="pw-ring-bg" cx="90" cy="90" r="76" />',
        '      <circle class="pw-ring-fg" data-el="arc" cx="90" cy="90" r="76" stroke-dasharray="' + CIRC.toFixed(1) + '" stroke-dashoffset="0" />',
        '    </svg>',
        '    <div class="pw-timer-readout">',
        '      <strong data-el="clock">25:00</strong>',
        '      <span data-el="state">준비됨</span>',
        '    </div>',
        '  </div>',
        '  <div class="pw-timer-actions">',
        '    <button type="button" class="pw-btn-primary" data-act="toggle">시작</button>',
        '    <button type="button" class="pw-btn-secondary" data-act="reset">처음부터</button>',
        '  </div>',
        '  <div class="pw-timer-meta">',
        '    <span>완료한 집중: <strong data-el="done">0</strong>회</span>',
        '    <button type="button" class="pw-text-btn" data-act="five">테스트용: 5초 남기기</button>',
        '  </div>',
        '</div>'
      ].join('');

      const els = {
        arc: stageEl.querySelector('[data-el="arc"]'),
        clock: stageEl.querySelector('[data-el="clock"]'),
        state: stageEl.querySelector('[data-el="state"]'),
        done: stageEl.querySelector('[data-el="done"]'),
        toggleBtn: stageEl.querySelector('[data-act="toggle"]')
      };

      let intervalId = null;

      function render(emitTrace) {
        const secs = api.getSecondsLeft();
        const start = Math.max(1, api.getStartSeconds());
        const isRunning = Boolean(api.getRunning());
        const done = api.getDoneCount();

        let text = '';
        try {
          text = api.formatTime(secs);
        } catch (err) {
          stopInterval();
          callbacks.onError(Engine.diagnoseError(code, err, TIMER_WORKBENCH.knownNames));
          return;
        }

        const ratio = Math.max(0, Math.min(1, secs / start));
        els.arc.style.strokeDashoffset = (CIRC * (1 - ratio)).toFixed(1);
        els.clock.textContent = String(text);
        els.clock.classList.toggle('is-warn', secs < 0);
        els.done.textContent = String(done);
        els.toggleBtn.textContent = isRunning ? '일시정지' : '시작';
        if (secs === 0 && !isRunning && done > 0) {
          els.state.textContent = '집중 끝! 잠깐 쉬세요';
        } else {
          els.state.textContent = isRunning ? '집중하는 중…' : '잠시 멈춤';
        }

        if (emitTrace) {
          callbacks.onTrace(tracer.getSummary());
        }
      }

      function stopInterval() {
        if (intervalId !== null) {
          clearInterval(intervalId);
          intervalId = null;
        }
      }

      function ensureInterval() {
        stopInterval();
        if (!api.getRunning()) return;
        intervalId = setInterval(function () {
          if (!api.getRunning()) {
            stopInterval();
            render(false);
            return;
          }
          tracer.beginTurn();
          try {
            api.onTick();
          } catch (err) {
            stopInterval();
            callbacks.onError(Engine.diagnoseError(code, err, TIMER_WORKBENCH.knownNames));
            return;
          }
          if (!api.getRunning()) stopInterval();
          render(true);
        }, 1000);
      }

      els.toggleBtn.addEventListener('click', function () {
        tracer.beginTurn();
        const next = !api.getRunning();
        if (next && api.getSecondsLeft() <= 0) {
          api.setSecondsLeft(api.getStartSeconds());
        }
        api.setRunning(next);
        render(true);
        ensureInterval();
      });

      stageEl.querySelector('[data-act="reset"]').addEventListener('click', function () {
        stopInterval();
        tracer.beginTurn();
        api.setRunning(false);
        api.setSecondsLeft(api.getStartSeconds());
        render(true);
      });

      stageEl.querySelector('[data-act="five"]').addEventListener('click', function () {
        tracer.beginTurn();
        api.setSecondsLeft(5);
        render(true);
      });

      render(true);
      return { cleanup: stopInterval };
    },
    exportHtml: function (code) {
      const css = [
        '    .clock { text-align: center; font-size: 56px; font-weight: 700; font-variant-numeric: tabular-nums; margin: 18px 0 8px; }',
        '    .sub { text-align: center; color: #756c5e; margin-bottom: 18px; }',
        '    .btns { display: flex; gap: 10px; justify-content: center; }',
        '    .btns button { padding: 11px 20px; border-radius: 10px; border: 1px solid #d5ccbc; background: #fff; font-weight: 600; }',
        '    .btns button.p { background: #2b6e57; color: #fff; border-color: #2b6e57; }'
      ].join('\n');
      const body = [
        '    <h2 style="margin:0;text-align:center;font-size:18px;">집중 타이머</h2>',
        '    <div class="clock" id="clk">25:00</div>',
        '    <div class="sub" id="sub">완료 0회</div>',
        '    <div class="btns"><button class="p" id="go">시작</button><button id="rs">처음부터</button></div>'
      ].join('\n');
      const script = [
        code,
        '',
        'let iv = null;',
        'function draw() {',
        '  document.getElementById("clk").textContent = formatTime(secondsLeft);',
        '  document.getElementById("sub").textContent = (running ? "집중 중 · " : "") + "완료 " + doneCount + "회";',
        '  document.getElementById("go").textContent = running ? "일시정지" : "시작";',
        '}',
        'document.getElementById("go").onclick = () => {',
        '  running = !running;',
        '  if (running && secondsLeft <= 0) secondsLeft = startSeconds;',
        '  clearInterval(iv);',
        '  if (running) iv = setInterval(() => { if (running) { onTick(); draw(); } if (!running) clearInterval(iv); }, 1000);',
        '  draw();',
        '};',
        'document.getElementById("rs").onclick = () => { running = false; clearInterval(iv); secondsLeft = startSeconds; draw(); };',
        'draw();'
      ].join('\n');
      return { filename: 'my-focus-timer.html', html: wrapStandaloneHtml('내 집중 타이머', body, css, script) };
    }
  };

  // =========================================================================
  // 5. 나만의 지출 메모장 (반복문 for와 필터링)
  // =========================================================================
  const EXPENSES_FOOTER = [
    'return {',
    '  budget: typeof budget !== "undefined" ? budget : 30000,',
    '  items: typeof items !== "undefined" ? items : [],',
    '  calcTotal: typeof calcTotal === "function" ? calcTotal : null,',
    '  getBigItems: typeof getBigItems === "function" ? getBigItems : null,',
    '  getBudgetMessage: typeof getBudgetMessage === "function" ? getBudgetMessage : null',
    '};'
  ].join('\n');

  const EXPENSES_WORKBENCH = {
    id: 'expenses',
    order: 5,
    shortTitle: '5 지출장',
    title: '나만의 지출 메모장',
    concept: '반복문과 목록 걸러내기',
    fileName: '05-expenses.js',
    intro: '반복문은 별표(*)를 찍으려고 배우는 게 아니에요. 내 지출 목록을 전부 더하거나 조건에 맞는 것만 골라낼 때 씁니다.',
    knownNames: ['budget', 'items', 'calcTotal', 'getBigItems', 'getBudgetMessage', 'list', 'total', 'item', 'result'],
    bridgeTitle: '지출 메모장은 코드와 이렇게 연결돼 있어요',
    bridgeDesc: '화면에서 새 지출을 적고 추가하면 items 배열에 넣고, 여러분의 calcTotal(items)와 getBigItems(items), getBudgetMessage(total) 결과를 바로 보여 줘요.',
    bridgeCode: [
      'const 총액 = calcTotal(items);',
      'const 보여줄목록 = 큰지출만보기 ? getBigItems(items) : items;',
      '예산안내.textContent = getBudgetMessage(총액);'
    ].join('\n'),
    starterCode: [
      '// 오늘의 목표 예산이에요',
      'const budget = 30000;',
      '',
      '// 처음 들어 있는 지출 목록이에요 (오른쪽에서 직접 추가할 수도 있어요)',
      'const items = [',
      '  { name: "아침 커피", price: 4500 },',
      '  { name: "점심 백반", price: 11000 },',
      '  { name: "편의점 간식", price: 3200 }',
      '];',
      '',
      '// 목록에 있는 모든 금액을 더해 총 지출을 구해요',
      'function calcTotal(list) {',
      '  let total = 0;',
      '',
      '  for (const item of list) {',
      '    // 여기서 total에 item.price를 더해 주세요!',
      '  }',
      '',
      '  return total;',
      '}',
      '',
      '// 1만 원 이상 쓴 큰 지출만 골라내는 함수예요',
      'function getBigItems(list) {',
      '  const result = [];',
      '',
      '  for (const item of list) {',
      '    // item.price가 10000 이상일 때만 result에 넣어 보세요',
      '  }',
      '',
      '  return result;',
      '}',
      '',
      '// 예산 대비 지금 상태를 한 줄로 알려 줘요',
      'function getBudgetMessage(total) {',
      '  if (total > budget) {',
      '    return "예산을 넘겼어요";',
      '  }',
      '  return "아직 예산 안쪽이에요";',
      '}'
    ].join('\n'),
    tasks: [
      {
        id: 'exp-total',
        title: '반복문으로 총 지출 합계 구하기',
        description: '항목이 3개나 있는데 총 지출이 0원이에요. calcTotal의 for 반복문 안에서 total에 item.price를 더해 보세요.',
        hint: 'for (const item of list) { ... } 안에 total = total + item.price; 를 적어 주세요.',
        findLine: function (code) { return findLineMatching(code, /여기서 total에/, 16); },
        solutionPreview: '    total = total + item.price;',
        applyFix: function (code) {
          return code.replace(/\/\/\s*여기서 total에[^\n]*/, 'total = total + item.price;');
        },
        verify: function (code) {
          const api = runSandboxOnce(code, EXPENSES_FOOTER);
          if (!api || !api.calcTotal) return false;
          return api.calcTotal([{ name: 'a', price: 3000 }, { name: 'b', price: 4500 }]) === 7500 &&
            api.calcTotal([]) === 0;
        }
      },
      {
        id: 'exp-big',
        title: '1만 원 이상 큰 지출만 골라내기',
        description: '오른쪽 "1만 원 이상만 보기" 버튼을 눌러도 목록이 비어 있어요. getBigItems 안에서 조건에 맞는 항목만 result.push(item) 해 보세요.',
        hint: 'if (item.price >= 10000) { result.push(item); } 를 넣어 보세요.',
        findLine: function (code) { return findLineMatching(code, /10000 이상일 때만/, 27); },
        solutionPreview: '    if (item.price >= 10000) {\n      result.push(item);\n    }',
        applyFix: function (code) {
          return code.replace(
            /\/\/\s*item\.price가 10000 이상일 때만[^\n]*/,
            'if (item.price >= 10000) {\n      result.push(item);\n    }'
          );
        },
        verify: function (code) {
          const api = runSandboxOnce(code, EXPENSES_FOOTER);
          if (!api || !api.getBigItems) return false;
          const res = api.getBigItems([
            { name: 'a', price: 4000 },
            { name: 'b', price: 10000 },
            { name: 'c', price: 15000 }
          ]);
          return Array.isArray(res) && res.length === 2 && res[0].price === 10000 && res[1].price === 15000;
        }
      },
      {
        id: 'exp-left',
        title: '남은 예산을 숫자로 알려 주기',
        description: 'getBudgetMessage(total)에서 그냥 "아직 예산 안쪽이에요" 대신, 정확히 얼마가 남았는지(budget - total) 문장에 넣어 보세요.',
        hint: 'const left = budget - total; return left.toLocaleString() + "원 남았어요"; 처럼 바꿔 보세요.',
        findLine: function (code) { return findLineMatching(code, /function\s+getBudgetMessage/, 34); },
        solutionPreview: '  const left = budget - total;\n  return left.toLocaleString() + "원 남았어요";',
        applyFix: function (code) {
          return code.replace(
            /return\s+"아직 예산 안쪽이에요"\s*;/,
            'const left = budget - total;\n  return left.toLocaleString() + "원 남았어요";'
          );
        },
        verify: function (code) {
          const api = runSandboxOnce(code, EXPENSES_FOOTER);
          if (!api || !api.getBudgetMessage) return false;
          const b = api.budget;
          if (typeof b !== 'number' || b <= 10000) return false;
          const under = String(api.getBudgetMessage(10000));
          const over = String(api.getBudgetMessage(b + 5000));
          const left = b - 10000;
          const hasNum = under.indexOf(String(left)) !== -1 || under.indexOf(left.toLocaleString('ko-KR')) !== -1;
          return hasNum && under !== over;
        }
      }
    ],
    mount: function (stageEl, code, callbacks, stateBag) {
      const compiled = Engine.compileSafe(code, [], EXPENSES_FOOTER);
      if (!compiled.ok) {
        callbacks.onError(Engine.diagnoseError(code, compiled.error, EXPENSES_WORKBENCH.knownNames));
        return null;
      }

      const tracer = Engine.createTracer();
      let api;
      try {
        tracer.beginTurn();
        api = compiled.fn(tracer.hooks);
      } catch (err) {
        callbacks.onError(Engine.diagnoseError(code, err, EXPENSES_WORKBENCH.knownNames));
        return null;
      }

      if (!api || !Array.isArray(api.items) || !api.calcTotal || !api.getBigItems || !api.getBudgetMessage) {
        callbacks.onError({
          line: 5,
          kind: 'runtime',
          title: '지출장에 필요한 이름들이 빠져 있어요',
          explanation: 'items, calcTotal, getBigItems, getBudgetMessage가 모두 필요해요.',
          tip: '함수와 목록 이름은 유지하고 안쪽만 고쳐 보세요.'
        });
        return null;
      }

      const uiState = stateBag.expenses || (stateBag.expenses = { bigOnly: false });

      stageEl.innerHTML = [
        '<div class="pw-exp">',
        '  <div class="pw-exp-summary">',
        '    <div class="pw-exp-top">',
        '      <div><span class="pw-label">오늘 총 지출</span><strong class="pw-exp-total" data-el="total">0원</strong></div>',
        '      <div class="pw-exp-budget">예산 <span data-el="budget"></span></div>',
        '    </div>',
        '    <div class="pw-bar"><div class="pw-bar-fill" data-el="bar"></div></div>',
        '    <div class="pw-exp-msg" data-el="msg"></div>',
        '  </div>',
        '  <form class="pw-exp-form" data-el="form">',
        '    <input type="text" data-el="name" placeholder="무엇을 샀나요?" aria-label="항목 이름" />',
        '    <input type="number" data-el="price" placeholder="금액" min="0" step="100" aria-label="금액" />',
        '    <button type="submit" class="pw-btn-primary">추가</button>',
        '  </form>',
        '  <div class="pw-exp-filter">',
        '    <button type="button" class="pw-pill-tab" data-filter="all">전체 보기</button>',
        '    <button type="button" class="pw-pill-tab" data-filter="big">1만 원 이상만 보기</button>',
        '  </div>',
        '  <ul class="pw-exp-list" data-el="list"></ul>',
        '</div>'
      ].join('');

      const els = {
        total: stageEl.querySelector('[data-el="total"]'),
        budget: stageEl.querySelector('[data-el="budget"]'),
        bar: stageEl.querySelector('[data-el="bar"]'),
        msg: stageEl.querySelector('[data-el="msg"]'),
        form: stageEl.querySelector('[data-el="form"]'),
        name: stageEl.querySelector('[data-el="name"]'),
        price: stageEl.querySelector('[data-el="price"]'),
        list: stageEl.querySelector('[data-el="list"]'),
        btnAll: stageEl.querySelector('[data-filter="all"]'),
        btnBig: stageEl.querySelector('[data-filter="big"]')
      };

      function render(isInitial) {
        if (!isInitial) tracer.beginTurn();
        let total, visible, msg;
        try {
          total = api.calcTotal(api.items);
          visible = uiState.bigOnly ? api.getBigItems(api.items) : api.items;
          msg = api.getBudgetMessage(total);
        } catch (err) {
          callbacks.onError(Engine.diagnoseError(code, err, EXPENSES_WORKBENCH.knownNames));
          return;
        }

        const b = Math.max(1, Number(api.budget) || 30000);
        const pct = Math.max(0, Math.min(100, ((Number(total) || 0) / b) * 100));
        const over = Number(total) > b;

        els.total.textContent = fmtWon(Number(total));
        els.budget.textContent = fmtWon(b);
        els.bar.style.width = pct + '%';
        els.bar.classList.toggle('is-over', over);
        els.msg.textContent = msg == null ? '' : String(msg);
        els.msg.classList.toggle('is-over', over);
        els.btnAll.classList.toggle('is-active', !uiState.bigOnly);
        els.btnBig.classList.toggle('is-active', uiState.bigOnly);

        const safeList = Array.isArray(visible) ? visible : [];
        if (safeList.length === 0) {
          els.list.innerHTML = '<li class="pw-empty-li">' + (uiState.bigOnly ? '조건에 맞는 큰 지출이 없어요' : '지출 내역이 비어 있어요') + '</li>';
        } else {
          els.list.innerHTML = safeList.map(function (it) {
            const origIdx = api.items.indexOf(it);
            return '<li><span>' + escHtml(it.name) + '</span><span class="pw-li-right"><strong>' + fmtWon(Number(it.price)) + '</strong><button type="button" class="pw-del-btn" data-del="' + origIdx + '" aria-label="삭제">×</button></span></li>';
          }).join('');
        }

        callbacks.onTrace(tracer.getSummary());
      }

      els.form.addEventListener('submit', function (e) {
        e.preventDefault();
        const nm = els.name.value.trim();
        const pr = Number(els.price.value);
        if (!nm || !pr || pr < 0) return;
        api.items.push({ name: nm, price: pr });
        els.name.value = '';
        els.price.value = '';
        render(false);
      });

      els.btnAll.addEventListener('click', function () {
        uiState.bigOnly = false;
        render(false);
      });
      els.btnBig.addEventListener('click', function () {
        uiState.bigOnly = true;
        render(false);
      });
      els.list.addEventListener('click', function (e) {
        const btn = e.target.closest('[data-del]');
        if (!btn) return;
        const idx = Number(btn.getAttribute('data-del'));
        if (idx >= 0 && idx < api.items.length) {
          api.items.splice(idx, 1);
          render(false);
        }
      });

      render(true);
      return { cleanup: function () {} };
    },
    exportHtml: function (code) {
      const css = [
        '    .sum { background: #f6f1e8; padding: 14px; border-radius: 12px; margin-bottom: 14px; }',
        '    .tot { font-size: 24px; font-weight: 700; }',
        '    form { display: grid; grid-template-columns: 1.4fr 1fr auto; gap: 6px; margin-bottom: 12px; }',
        '    form input { padding: 8px 10px; border-radius: 8px; border: 1px solid #d5ccbc; width: 100%; }',
        '    form button { padding: 8px 12px; border-radius: 8px; border: 0; background: #2b6e57; color: #fff; font-weight: 600; }',
        '    .tabs { display: flex; gap: 6px; margin-bottom: 10px; }',
        '    .tabs button { padding: 6px 10px; border-radius: 999px; border: 1px solid #d5ccbc; background: #fff; font-size: 13px; }',
        '    .tabs button.on { background: #1f2421; color: #fff; border-color: #1f2421; }',
        '    ul { list-style: none; padding: 0; margin: 0; }',
        '    li { display: flex; justify-content: space-between; padding: 9px 2px; border-bottom: 1px solid #ece5d9; }'
      ].join('\n');
      const body = [
        '    <div class="sum"><div class="tot" id="tot">0원</div><div id="msg" style="font-size:13px;color:#685f52;margin-top:4px;"></div></div>',
        '    <form id="f"><input id="nm" placeholder="항목" /><input id="pr" type="number" placeholder="금액" /><button>추가</button></form>',
        '    <div class="tabs"><button type="button" id="all" class="on">전체</button><button type="button" id="big">1만 원 이상</button></div>',
        '    <ul id="ul"></ul>'
      ].join('\n');
      const script = [
        code,
        '',
        'let bigOnly = false;',
        'function draw() {',
        '  const t = calcTotal(items);',
        '  document.getElementById("tot").textContent = t.toLocaleString("ko-KR") + "원 / 예산 " + budget.toLocaleString("ko-KR") + "원";',
        '  document.getElementById("msg").textContent = getBudgetMessage(t);',
        '  const list = bigOnly ? getBigItems(items) : items;',
        '  document.getElementById("ul").innerHTML = list.map(x => `<li><span>${x.name}</span><strong>${x.price.toLocaleString("ko-KR")}원</strong></li>`).join("");',
        '  document.getElementById("all").className = bigOnly ? "" : "on";',
        '  document.getElementById("big").className = bigOnly ? "on" : "";',
        '}',
        'document.getElementById("f").onsubmit = (e) => { e.preventDefault(); const n = nm.value.trim(), p = Number(pr.value); if (n && p) { items.push({ name: n, price: p }); nm.value = ""; pr.value = ""; draw(); } };',
        'document.getElementById("all").onclick = () => { bigOnly = false; draw(); };',
        'document.getElementById("big").onclick = () => { bigOnly = true; draw(); };',
        'draw();'
      ].join('\n');
      return { filename: 'my-expenses.html', html: wrapStandaloneHtml('내 지출 메모장', body, css, script) };
    }
  };

  // =========================================================================
  // 6. 자유 작업대 (실제 HTML + DOM 자바스크립트 · 뼈대 3종)
  // =========================================================================
  const MAKER_TEMPLATES = [
    {
      id: 'mood',
      label: '한 줄 기분 기록장',
      html: [
        '<div class="m-wrap">',
        '  <h3 class="m-title">오늘 밤 한 줄</h3>',
        '  <div class="m-moods">',
        '    <button type="button" class="m-mood is-on" data-mood="😌">😌 차분함</button>',
        '    <button type="button" class="m-mood" data-mood="🙂">🙂 괜찮음</button>',
        '    <button type="button" class="m-mood" data-mood="😮‍💨">😮‍💨 피곤함</button>',
        '  </div>',
        '  <div class="m-row">',
        '    <input id="note-input" type="text" placeholder="오늘 있었던 일 한 줄" />',
        '    <button type="button" id="save-btn" class="m-primary">남기기</button>',
        '  </div>',
        '  <ul id="note-list" class="m-list"></ul>',
        '</div>'
      ].join('\n'),
      js: [
        '// 화면(HTML)의 요소들을 코드로 불러와요',
        'const input = document.querySelector("#note-input");',
        'const saveBtn = document.querySelector("#save-btn");',
        'const list = document.querySelector("#note-list");',
        'const moodBtns = document.querySelectorAll(".m-mood");',
        '',
        'let currentMood = "😌";',
        'const notes = [];',
        '',
        '// 기분 버튼을 누르면 선택된 이모지를 바꿔요',
        'for (const btn of moodBtns) {',
        '  btn.addEventListener("click", function () {',
        '    currentMood = btn.dataset.mood;',
        '    for (const b of moodBtns) {',
        '      b.classList.toggle("is-on", b === btn);',
        '    }',
        '  });',
        '}',
        '',
        '// "남기기" 버튼을 누르면 목록에 새 카드를 그려요',
        'saveBtn.addEventListener("click", function () {',
        '  const text = input.value.trim();',
        '  if (!text) return;',
        '',
        '  notes.unshift(currentMood + " " + text);',
        '  input.value = "";',
        '',
        '  list.innerHTML = "";',
        '  for (const item of notes) {',
        '    const li = document.createElement("li");',
        '    li.textContent = item;',
        '    list.appendChild(li);',
        '  }',
        '});'
      ].join('\n')
    },
    {
      id: 'dday',
      label: 'D-Day 카운터',
      html: [
        '<div class="m-wrap">',
        '  <h3 class="m-title">기다리는 날 계산기</h3>',
        '  <div class="m-stack">',
        '    <input id="event-name" type="text" value="다음 여행" placeholder="무슨 날인가요?" />',
        '    <input id="event-date" type="date" value="2027-01-01" />',
        '  </div>',
        '  <div class="m-dday-card">',
        '    <div id="dday-label" class="m-sub"></div>',
        '    <strong id="dday-num" class="m-big">D-?</strong>',
        '  </div>',
        '</div>'
      ].join('\n'),
      js: [
        'const nameInput = document.querySelector("#event-name");',
        'const dateInput = document.querySelector("#event-date");',
        'const labelEl = document.querySelector("#dday-label");',
        'const numEl = document.querySelector("#dday-num");',
        '',
        'function updateDday() {',
        '  const title = nameInput.value.trim() || "그날";',
        '  const target = new Date(dateInput.value + "T00:00:00");',
        '  const today = new Date();',
        '  today.setHours(0, 0, 0, 0);',
        '',
        '  const diffDays = Math.round((target - today) / (1000 * 60 * 60 * 24));',
        '  labelEl.textContent = title + "까지";',
        '',
        '  if (Number.isNaN(diffDays)) {',
        '    numEl.textContent = "날짜를 골라 주세요";',
        '  } else if (diffDays > 0) {',
        '    numEl.textContent = "D-" + diffDays;',
        '  } else if (diffDays === 0) {',
        '    numEl.textContent = "D-Day! 오늘이에요";',
        '  } else {',
        '    numEl.textContent = "D+" + Math.abs(diffDays);',
        '  }',
        '}',
        '',
        'nameInput.addEventListener("input", updateDday);',
        'dateInput.addEventListener("change", updateDday);',
        'updateDday();'
      ].join('\n')
    },
    {
      id: 'cheer',
      label: '랜덤 응원 뽑기',
      html: [
        '<div class="m-wrap">',
        '  <h3 class="m-title">늦은 밤 한 마디</h3>',
        '  <div class="m-dday-card">',
        '    <strong id="cheer-text" class="m-cheer">버튼을 눌러 한 마디 뽑아 보세요</strong>',
        '  </div>',
        '  <button type="button" id="cheer-btn" class="m-primary m-full">다른 말 뽑기</button>',
        '</div>'
      ].join('\n'),
      js: [
        'const openers = [',
        '  "오늘 여기까지 온 것만으로도",',
        '  "속도가 조금 느려도 괜찮아요,",',
        '  "세 번 멈췄다가 다시 앉았다는 건",',
        '  "오늘 밤 고친 한 줄이"',
        '];',
        '',
        'const closers = [',
        '  "이미 전보다 훨씬 가까워졌어요.",',
        '  "내일은 빈 화면이 덜 무서울 거예요.",',
        '  "포기하지 않았다는 뜻이기도 해요.",',
        '  "분명 자기 손에 남아 있어요."',
        '];',
        '',
        'const textEl = document.querySelector("#cheer-text");',
        'const btn = document.querySelector("#cheer-btn");',
        '',
        'function pickCheer() {',
        '  const a = openers[Math.floor(Math.random() * openers.length)];',
        '  const b = closers[Math.floor(Math.random() * closers.length)];',
        '  textEl.textContent = a + " " + b;',
        '}',
        '',
        'btn.addEventListener("click", pickCheer);',
        'pickCheer();'
      ].join('\n')
    }
  ];

  const MAKER_WIDGET_CSS = [
    '    .m-wrap { display: flex; flex-direction: column; gap: 12px; }',
    '    .m-title { margin: 0; font-size: 18px; }',
    '    .m-moods { display: flex; gap: 6px; flex-wrap: wrap; }',
    '    .m-mood { padding: 6px 11px; border-radius: 999px; border: 1px solid #d5ccbc; background: #fff; font-size: 13px; color: #1f2421; }',
    '    .m-mood.is-on { background: #2b6e57; color: #fff; border-color: #2b6e57; }',
    '    .m-row { display: flex; gap: 8px; }',
    '    .m-stack { display: flex; flex-direction: column; gap: 8px; }',
    '    .m-wrap input { flex: 1; padding: 9px 11px; border-radius: 9px; border: 1px solid #d5ccbc; background: #fff; color: #1f2421; }',
    '    .m-primary { padding: 9px 14px; border-radius: 9px; border: 0; background: #2b6e57; color: #fff; font-weight: 600; }',
    '    .m-full { width: 100%; padding: 11px; }',
    '    .m-list { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 6px; }',
    '    .m-list li { padding: 10px 12px; border-radius: 10px; background: #f5f0e7; font-size: 14px; }',
    '    .m-dday-card { padding: 22px 16px; border-radius: 14px; background: #f5f0e7; text-align: center; }',
    '    .m-sub { font-size: 14px; color: #6e6559; margin-bottom: 6px; }',
    '    .m-big { font-size: 34px; display: block; }',
    '    .m-cheer { font-size: 16px; line-height: 1.55; font-weight: 600; display: block; }'
  ].join('\n');

  const MAKER_WORKBENCH = {
    id: 'maker',
    order: 6,
    shortTitle: '6 자유 작업대',
    title: '자유 작업대 (HTML + JS)',
    concept: '화면과 코드 직접 잇기',
    fileName: '06-maker.js',
    isMaker: true,
    templates: MAKER_TEMPLATES,
    intro: '빈 화면에서 시작하지 마세요. 뼈대 하나를 골라 HTML과 JS를 직접 고쳐 보고, 마음에 들면 .html 파일로 저장해 소장해 보세요.',
    knownNames: ['document', 'querySelector', 'querySelectorAll', 'addEventListener', 'createElement', 'Math', 'Date'],
    bridgeTitle: '자유 작업대에는 숨겨진 연결 코드가 없어요',
    bridgeDesc: '여기는 실제 웹페이지와 똑같아요. HTML 탭의 태그와 JS 탭의 document.querySelector 코드가 그대로 만나서 동작하고, .html로 저장하면 브라우저에서 혼자 실행돼요.',
    bridgeCode: [
      '// 여러분이 쓴 HTML이 바로 화면이 되고,',
      '// 여러분이 쓴 JS의 document.querySelector(...)가 그 화면을 직접 다뤄요.'
    ].join('\n'),
    starterCode: MAKER_TEMPLATES[0].js,
    starterHtml: MAKER_TEMPLATES[0].html,
    tasks: [
      {
        id: 'maker-html',
        title: '화면(HTML) 탭에서 제목이나 버튼 글자 바꿔 보기',
        description: '에디터 위의 "화면 (HTML)" 탭을 눌러 제목이나 버튼 문구를 내 취향대로 바꿔 보세요.',
        hint: '<h3>오늘 밤 한 줄</h3> 안의 글자나 새 기분 버튼을 하나 추가해 보세요.',
        findLine: function () { return 2; },
        solutionPreview: '<h3 class="m-title">나만의 밤 기록장</h3>',
        applyFix: null,
        verify: function (_code, ctx) {
          if (!ctx) return false;
          const tpl = MAKER_TEMPLATES.find(function (t) { return t.id === ctx.templateId; }) || MAKER_TEMPLATES[0];
          return Boolean(ctx.html && ctx.html.trim() !== tpl.html.trim() && !ctx.hasError);
        }
      },
      {
        id: 'maker-js',
        title: '동작(JS) 탭에서 코드 한 군데 고쳐 보기',
        description: '동작(JS) 탭에서 문구를 추가하거나 기본값을 바꿔 보고, 오른쪽 화면에서 직접 눌러 확인해 보세요.',
        hint: '배열에 내 문장을 하나 더 넣거나 기본 기분 이모지를 바꿔 보세요.',
        findLine: function () { return 7; },
        solutionPreview: 'let currentMood = "🙂";',
        applyFix: null,
        verify: function (code, ctx) {
          if (!ctx) return false;
          const tpl = MAKER_TEMPLATES.find(function (t) { return t.id === ctx.templateId; }) || MAKER_TEMPLATES[0];
          return Boolean(code && code.trim() !== tpl.js.trim() && !ctx.hasError);
        }
      },
      {
        id: 'maker-export',
        title: '내 컴퓨터에 .html 파일로 저장해 보기',
        description: '오른쪽 위의 ".html로 저장" 버튼을 눌러 방금 만든 도구를 내 컴퓨터에 파일로 내려받아 보세요.',
        hint: '내려받은 .html 파일을 더블클릭하면 이 사이트 없이도 혼자 열려요.',
        findLine: function () { return 1; },
        solutionPreview: '오른쪽 미리보기 상단의 ".html로 저장" 버튼을 눌러 보세요.',
        applyFix: null,
        verify: function (_code, ctx) {
          return Boolean(ctx && ctx.hasExported);
        }
      }
    ],
    mount: function (stageEl, code, callbacks, _stateBag, extra) {
      const htmlSrc = (extra && typeof extra.html === 'string') ? extra.html : MAKER_TEMPLATES[0].html;
      // Strip <script> tags from HTML pane so JS runs cleanly only via our safe compiler
      const cleanHtml = htmlSrc.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');

      const compiled = Engine.compileSafe(code, ['document', 'setTimeout', 'setInterval', 'clearTimeout', 'clearInterval'], '');
      if (!compiled.ok) {
        callbacks.onError(Engine.diagnoseError(code, compiled.error, MAKER_WORKBENCH.knownNames));
        return null;
      }

      stageEl.innerHTML = '<div class="maker-sandbox"></div>';
      const sandboxRoot = stageEl.querySelector('.maker-sandbox');
      sandboxRoot.innerHTML = cleanHtml;

      const timers = [];
      const intervals = [];
      const safeSetTimeout = function (fn, ms) {
        const id = setTimeout(function () {
          try { fn(); } catch (err) { callbacks.onError(Engine.diagnoseError(code, err, MAKER_WORKBENCH.knownNames)); }
        }, ms);
        timers.push(id);
        return id;
      };
      const safeSetInterval = function (fn, ms) {
        const id = setInterval(function () {
          try { fn(); } catch (err) {
            clearInterval(id);
            callbacks.onError(Engine.diagnoseError(code, err, MAKER_WORKBENCH.knownNames));
          }
        }, Math.max(50, Number(ms) || 1000));
        intervals.push(id);
        return id;
      };

      // Safe scoped document proxy: never lets user code touch outside sandboxRoot!
      const scopedDoc = {
        querySelector: function (sel) { return sandboxRoot.querySelector(sel); },
        querySelectorAll: function (sel) { return sandboxRoot.querySelectorAll(sel); },
        getElementById: function (id) {
          const escaped = String(id).replace(/"/g, '\\"');
          return sandboxRoot.querySelector('[id="' + escaped + '"]');
        },
        createElement: function (tag) { return document.createElement(tag); },
        createTextNode: function (txt) { return document.createTextNode(txt); }
      };

      const tracer = Engine.createTracer();

      // Track user interactions inside sandbox to update X-ray trace
      let traceScheduled = false;
      function onInteractCapture() {
        tracer.beginTurn();
      }
      function onInteractBubble() {
        if (traceScheduled) return;
        traceScheduled = true;
        setTimeout(function () {
          traceScheduled = false;
          const summary = tracer.getSummary();
          if (summary.steps.length > 0) {
            callbacks.onTrace(summary);
          }
        }, 0);
      }

      const events = ['click', 'input', 'change', 'submit'];
      events.forEach(function (ev) {
        sandboxRoot.addEventListener(ev, onInteractCapture, true);
        sandboxRoot.addEventListener(ev, onInteractBubble, false);
      });

      // Catch runtime errors thrown inside user DOM event callbacks cleanly
      function onWindowError(ev) {
        if (ev && ev.error && (!ev.filename || ev.filename === '' || ev.filename.indexOf('index.html') !== -1)) {
          ev.preventDefault();
          callbacks.onError(Engine.diagnoseError(code, ev.error, MAKER_WORKBENCH.knownNames));
        }
      }
      window.addEventListener('error', onWindowError);

      try {
        tracer.beginTurn();
        compiled.fn(tracer.hooks, scopedDoc, safeSetTimeout, safeSetInterval, clearTimeout, clearInterval);
      } catch (err) {
        window.removeEventListener('error', onWindowError);
        callbacks.onError(Engine.diagnoseError(code, err, MAKER_WORKBENCH.knownNames));
        return null;
      }

      callbacks.onTrace(tracer.getSummary());

      return {
        cleanup: function () {
          timers.forEach(clearTimeout);
          intervals.forEach(clearInterval);
          window.removeEventListener('error', onWindowError);
        }
      };
    },
    exportHtml: function (code, extra) {
      const htmlSrc = (extra && typeof extra.html === 'string') ? extra.html : MAKER_TEMPLATES[0].html;
      const cleanHtml = htmlSrc.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
      return {
        filename: 'my-mini-tool.html',
        html: wrapStandaloneHtml('직접 만든 작은 도구', cleanHtml, MAKER_WIDGET_CSS, code)
      };
    }
  };

  function runSandboxOnce(code, footer) {
    const compiled = Engine.compileSafe(code, [], footer);
    if (!compiled.ok) return null;
    const tracer = Engine.createTracer(1500);
    try {
      tracer.beginTurn();
      return compiled.fn(tracer.hooks);
    } catch (_) {
      return null;
    }
  }

  const WORKBENCHES = [
    CAFE_WORKBENCH,
    WATER_WORKBENCH,
    MENU_WORKBENCH,
    TIMER_WORKBENCH,
    EXPENSES_WORKBENCH,
    MAKER_WORKBENCH
  ];

  const API = {
    WORKBENCHES,
    MAKER_TEMPLATES,
    getById: function (id) {
      return WORKBENCHES.find(function (w) { return w.id === id; }) || WORKBENCHES[0];
    }
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = API;
  }
  if (globalScope) {
    globalScope.FourthDeskWorkbenches = API;
  }
})(typeof window !== 'undefined' ? window : globalThis);
