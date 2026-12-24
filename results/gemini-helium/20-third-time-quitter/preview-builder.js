/* 네 번째 밤 — 샌드박스 미리보기 & 혼자 열리는 HTML 파일 생성기 */
(function () {
  "use strict";

  function escapeClosingScript(code) {
    return String(code || "").replace(/<\/script/gi, "<\\/script");
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // Shared head script injected BEFORE user code so console.log & syntax errors are captured live.
  function makeBridgeScript(lineOffsetFn) {
    return [
      "<script>",
      "(function(){",
      "  window.__fnFailed = false;",
      "  window.__fnOffset = 0;",
      "  function send(payload){ try { parent.postMessage(Object.assign({ __fourthNight: true }, payload), '*'); } catch(e){} }",
      "  function fmt(v){",
      "    if (typeof v === 'string') return v;",
      "    try { return JSON.stringify(v); } catch(e){ return String(v); }",
      "  }",
      "  const origLog = console.log;",
      "  console.log = function(){",
      "    var parts = [];",
      "    for (var i = 0; i < arguments.length; i++) parts.push(fmt(arguments[i]));",
      "    send({ type: 'log', text: parts.join(' ') });",
      "    if (origLog) try { origLog.apply(console, arguments); } catch(e){}",
      "  };",
      "  window.addEventListener('error', function(ev){",
      "    window.__fnFailed = true;",
      "    var rawLine = ev && ev.lineno ? Number(ev.lineno) : 1;",
      "    var relLine = rawLine > window.__fnOffset ? (rawLine - window.__fnOffset) : 1;",
      "    var errObj = ev && ev.error ? ev.error : null;",
      "    var msg = (errObj && errObj.message) || (ev && ev.message) || 'Unknown error';",
      "    var name = (errObj && errObj.name) || '';",
      "    msg = String(msg).replace(/^Uncaught\\s+/i, '');",
      "    if (!name && msg.indexOf(':') > 0) {",
      "      var head = msg.split(':')[0].trim();",
      "      if (/Error$/.test(head)) { name = head; msg = msg.slice(msg.indexOf(':') + 1).trim(); }",
      "    }",
      "    send({ type: 'error', name: name || 'Error', message: msg, line: relLine });",
      "  });",
      "  window.__fnErrLine = function(err){",
      "    var s = err && err.stack ? String(err.stack) : '';",
      "    var m = s.match(/(?:about:srcdoc|<anonymous>):(\\d+):(\\d+)/);",
      "    if (m) {",
      "      var ln = Number(m[1]);",
      "      return ln > window.__fnOffset ? (ln - window.__fnOffset) : 1;",
      "    }",
      "    return 1;",
      "  };",
      "  window.__fnSend = send;",
      "  window.__fnSetOffset = function(n){ window.__fnOffset = n; };",
      "  window.__fnSetHighlight = function(zone){",
      "    document.querySelectorAll('[data-zone]').forEach(function(el){",
      "      el.classList.toggle('is-zone-lit', Boolean(zone) && el.getAttribute('data-zone') === zone);",
      "    });",
      "  };",
      "  window.addEventListener('message', function(ev){",
      "    var d = ev && ev.data;",
      "    if (!d || !d.__fnParent) return;",
      "    if (d.type === 'highlight') window.__fnSetHighlight(d.zone);",
      "  });",
      "})();",
      "<\/script>"
    ].join("\n");
  }

  function injectOffset(htmlPrefix) {
    // Count exact newlines right before user code starts so lineno - offset === 1-indexed editor line.
    const lines = htmlPrefix.split("\n").length - 1;
    return htmlPrefix.replace("__OFFSET_PLACEHOLDER__", String(lines));
  }

  function counterStyles() {
    return [
      ":root { --accent: #2f7d6d; }",
      "* { box-sizing: border-box; }",
      "html, body { margin: 0; padding: 0; min-height: 100%; font-family: -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', sans-serif; background: #f2ece1; color: #24201b; }",
      "body { display: grid; place-items: center; padding: 22px; }",
      ".card { width: min(390px, 100%); background: #fffdf9; border: 1px solid #dfd6c7; border-radius: 20px; padding: 22px 24px 18px; box-shadow: 0 18px 40px rgba(45,34,20,0.10); text-align: center; position: relative; }",
      ".card.is-zone-lit { outline: 2px dashed var(--accent); outline-offset: 4px; }",
      ".eyebrow { font-size: 12px; letter-spacing: 0.04em; color: #8b8072; margin-bottom: 4px; }",
      ".title-wrap { margin: 0 0 2px; }",
      ".title { margin: 0; font-size: 22px; font-weight: 700; letter-spacing: -0.02em; display: inline-block; padding: 2px 10px; border-radius: 8px; transition: box-shadow 180ms ease, background 180ms ease; }",
      ".count-row { margin: 10px 0 4px; display: inline-flex; align-items: baseline; justify-content: center; gap: 6px; padding: 4px 12px; border-radius: 12px; }",
      ".count-num { font-size: 48px; font-weight: 800; line-height: 1; font-variant-numeric: tabular-nums; color: var(--accent); }",
      ".unit { font-size: 18px; font-weight: 600; color: #5b5247; padding: 1px 4px; border-radius: 6px; }",
      ".goal-text { font-size: 13px; color: #7a7063; margin: 0 0 10px; display: inline-block; padding: 2px 8px; border-radius: 8px; }",
      ".dots { display: flex; justify-content: center; flex-wrap: wrap; gap: 6px; margin: 0 auto 10px; max-width: 280px; }",
      ".dot { width: 12px; height: 12px; border-radius: 50%; border: 2px solid color-mix(in srgb, var(--accent) 42%, #d4cab9); background: transparent; transition: transform 180ms ease, background 180ms ease, border-color 180ms ease; }",
      ".dot.is-filled { background: var(--accent); border-color: var(--accent); transform: scale(1.06); }",
      ".bar-wrap { height: 7px; border-radius: 999px; background: #ede6da; overflow: hidden; margin-bottom: 12px; }",
      ".bar-fill { height: 100%; width: 0%; background: var(--accent); border-radius: 999px; transition: width 260ms ease; }",
      ".status { min-height: 24px; margin: 0 0 14px; font-size: 14px; font-weight: 600; color: #3d362d; padding: 4px 10px; border-radius: 9px; display: inline-block; }",
      ".status.is-done { background: color-mix(in srgb, var(--accent) 14%, transparent); color: var(--accent); }",
      ".btns { display: flex; justify-content: center; flex-wrap: wrap; gap: 8px; padding: 4px; border-radius: 14px; }",
      ".btn { min-width: 68px; padding: 10px 15px; border-radius: 12px; border: 1px solid color-mix(in srgb, var(--accent) 26%, transparent); background: var(--accent); color: #ffffff; font-size: 14.5px; font-weight: 700; cursor: pointer; transition: transform 120ms ease, filter 120ms ease; }",
      ".btn:hover { filter: brightness(1.07); }",
      ".btn:active { transform: translateY(1px) scale(0.98); }",
      ".btn.is-minus { background: #f3ede3; color: #4a4238; border-color: #d6cbb9; }",
      ".sub-row { margin-top: 12px; display: flex; align-items: center; justify-content: space-between; gap: 10px; padding-top: 10px; border-top: 1px dashed #e2d9cb; font-size: 12px; color: #8b8072; }",
      ".reset-btn { background: none; border: none; color: #7a7063; font-size: 12px; cursor: pointer; text-decoration: underline; text-underline-offset: 2px; padding: 2px 4px; }",
      ".reset-btn:hover { color: #24201b; }",
      ".footer-msg { text-align: left; flex: 1; padding: 2px 6px; border-radius: 6px; }",
      ".is-zone-lit { outline: 2px dashed var(--accent); outline-offset: 3px; background: color-mix(in srgb, var(--accent) 10%, transparent); }",
      ".card.is-zone-lit { background: #fffdf9; outline-offset: 4px; }",
      ".save-badge { font-size: 11px; color: #7a7063; }"
    ].join("\n");
  }

  function buildCounterSrcdoc(userCode) {
    const safeUser = escapeClosingScript(userCode);
    const prefix = [
      "<!doctype html>",
      '<html lang="ko">',
      "<head>",
      '<meta charset="utf-8">',
      "<style>" + counterStyles() + "</style>",
      makeBridgeScript(),
      "<script>window.__fnSetOffset(__OFFSET_PLACEHOLDER__);<\/script>",
      "</head>",
      "<body>",
      '<main class="card" data-zone="theme">',
      '  <div class="eyebrow">오늘의 기록</div>',
      '  <div class="title-wrap"><h1 class="title" id="titleEl" data-zone="title">오늘 마신 물</h1></div>',
      '  <div class="count-row" data-zone="count">',
      '    <span class="count-num" id="countEl">0</span>',
      '    <span class="unit" id="unitEl" data-zone="unit">잔</span>',
      "  </div>",
      '  <div><p class="goal-text" id="goalEl" data-zone="goal">목표 5잔</p></div>',
      '  <div class="dots" id="dotsEl"></div>',
      '  <div class="bar-wrap"><div class="bar-fill" id="barEl"></div></div>',
      '  <div><p class="status" id="statusEl" data-zone="status"></p></div>',
      '  <div class="btns" id="btnsEl" data-zone="buttons"></div>',
      '  <div class="sub-row">',
      '    <span class="footer-msg" id="footerEl" data-zone="footer"></span>',
      '    <button type="button" class="reset-btn" id="resetBtn">0으로 돌리기</button>',
      "  </div>",
      "</main>",
      "<script>"
    ].join("\n") + "\n";

    const realPrefix = injectOffset(prefix);
    const suffix = [
      "",
      "<\/script>",
      "<script>",
      "(function(){",
      "  if (window.__fnFailed) return;",
      "  var send = window.__fnSend;",
      "  function safeRead(fn, fb){ try { var v = fn(); return v === undefined ? fb : v; } catch(e){ return fb; } }",
      "  function validColor(v){ var s = String(v||'').trim(); return (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(s) || /^rgb\\(\\s*\\d+\\s*,\\s*\\d+\\s*,\\s*\\d+\\s*\\)$/.test(s)) ? s : '#2f7d6d'; }",
      "  if (typeof 제목 === 'undefined') {",
      "    send({ type: 'contract', message: '제목 이름표가 보이지 않아요', explanation: '화면 맨 위에 적을 제목이 사라졌어요. const 제목 = \"오늘 마신 물\"; 처럼 다시 적어 주세요.', hint: '1번 줄에 제목 이름표가 있는지 확인해 보세요.' });",
      "    return;",
      "  }",
      "  var cfgTitle = String(제목);",
      "  var cfgUnit = String(safeRead(function(){ return 단위; }, '회'));",
      "  var rawGoal = Number(safeRead(function(){ return 목표; }, 5));",
      "  var cfgGoal = (Number.isFinite(rawGoal) && rawGoal > 0) ? Math.round(rawGoal) : 5;",
      "  var cfgColor = validColor(safeRead(function(){ return 강조색; }, '#2f7d6d'));",
      "  var cfgButtons = safeRead(function(){ return Array.isArray(더하기버튼) ? 더하기버튼 : [1, 2]; }, [1, 2]);",
      "  cfgButtons = cfgButtons.map(function(n){ return Number(n); }).filter(function(n){ return Number.isFinite(n) && n !== 0; }).slice(0, 6);",
      "  if (!cfgButtons.length) cfgButtons = [1];",
      "  var cfgPersist = Boolean(safeRead(function(){ return 새로고침해도남기기; }, true));",
      "  var cfgFooter = String(safeRead(function(){ return 꼬리말; }, '오늘도 한 번이면 충분해요.'));",
      "  var hasCustomStatus = typeof 상태문구 === 'function';",
      "  var hasCustomClick = typeof 눌렀을때 === 'function';",
      "  function calcStatus(c, g){",
      "    if (window.__fnFailed) return '';",
      "    if (hasCustomStatus) {",
      "      try { return String(상태문구(c, g)); } catch(err){ send({ type:'error', name: err.name || 'Error', message: err.message || String(err), line: window.__fnErrLine(err) }); window.__fnFailed = true; return ''; }",
      "    }",
      "    if (c === 0) return '아직 시작 전이에요';",
      "    if (c >= g) return '오늘 목표를 채웠어요!';",
      "    return (g - c) + cfgUnit + ' 남았어요';",
      "  }",
      "  function calcNext(c, d){",
      "    if (hasCustomClick) {",
      "      try { var r = Number(눌렀을때(c, d)); return Number.isFinite(r) ? r : c; } catch(err){ send({ type:'error', name: err.name || 'Error', message: err.message || String(err), line: window.__fnErrLine(err) }); window.__fnFailed = true; return c; }",
      "    }",
      "    var n = c + d;",
      "    return n < 0 ? 0 : n;",
      "  }",
      "  var count = 0;",
      "  var lastEvent = null;",
      "  document.documentElement.style.setProperty('--accent', cfgColor);",
      "  document.getElementById('titleEl').textContent = cfgTitle;",
      "  document.getElementById('unitEl').textContent = cfgUnit;",
      "  document.getElementById('goalEl').textContent = '목표 ' + cfgGoal + cfgUnit;",
      "  document.getElementById('footerEl').textContent = cfgFooter + (cfgPersist ? ' · 저장 켜짐' : ' · 저장 꺼짐');",
      "  function samples(){",
      "    var mid = Math.max(1, Math.ceil(cfgGoal / 2));",
      "    if (cfgGoal === 1) mid = 1;",
      "    return [",
      "      { label: '0' + cfgUnit + ' (시작 전)', input: 0, text: calcStatus(0, cfgGoal) },",
      "      { label: mid + cfgUnit + ' (중간)', input: mid, text: calcStatus(mid, cfgGoal) },",
      "      { label: cfgGoal + cfgUnit + ' (목표)', input: cfgGoal, text: calcStatus(cfgGoal, cfgGoal) }",
      "    ];",
      "  }",
      "  function render(sourceEvent){",
      "    document.getElementById('countEl').textContent = String(count);",
      "    var pct = Math.max(0, Math.min(100, (count / cfgGoal) * 100));",
      "    document.getElementById('barEl').style.width = pct + '%';",
      "    var dotsEl = document.getElementById('dotsEl');",
      "    dotsEl.innerHTML = '';",
      "    if (cfgGoal <= 20) {",
      "      for (var i = 1; i <= cfgGoal; i++) {",
      "        var d = document.createElement('span');",
      "        d.className = 'dot' + (i <= count ? ' is-filled' : '');",
      "        dotsEl.appendChild(d);",
      "      }",
      "    }",
      "    var stText = calcStatus(count, cfgGoal);",
      "    var nextSamples = samples();",
      "    if (window.__fnFailed) return;",
      "    var stEl = document.getElementById('statusEl');",
      "    stEl.textContent = stText;",
      "    stEl.classList.toggle('is-done', count >= cfgGoal);",
      "    send({",
      "      type: 'state',",
      "      toolId: 'counter',",
      "      sourceEvent: sourceEvent || 'init',",
      "      state: {",
      "        title: cfgTitle,",
      "        unit: cfgUnit,",
      "        goal: cfgGoal,",
      "        color: cfgColor,",
      "        buttons: cfgButtons,",
      "        persist: cfgPersist,",
      "        footer: cfgFooter,",
      "        count: count,",
      "        statusText: stText,",
      "        statusSamples: nextSamples,",
      "        lastEvent: lastEvent",
      "      }",
      "    });",
      "  }",
      "  var btnsEl = document.getElementById('btnsEl');",
      "  cfgButtons.forEach(function(delta){",
      "    var b = document.createElement('button');",
      "    b.type = 'button';",
      "    b.className = 'btn' + (delta < 0 ? ' is-minus' : '');",
      "    b.textContent = (delta > 0 ? '+' : '') + delta + cfgUnit;",
      "    b.addEventListener('click', function(){",
      "      var prev = count;",
      "      count = calcNext(count, delta);",
      "      lastEvent = { prev: prev, delta: delta, next: count, clamped: (prev + delta < 0 && count === 0) };",
      "      render('click');",
      "    });",
      "    btnsEl.appendChild(b);",
      "  });",
      "  document.getElementById('resetBtn').addEventListener('click', function(){",
      "    lastEvent = { prev: count, delta: 0, next: 0, reset: true };",
      "    count = 0;",
      "    render('reset');",
      "  });",
      "  render('init');",
      "})();",
      "<\/script>",
      "</body></html>"
    ].join("\n");

    return realPrefix + safeUser + suffix;
  }

  function receiptStyles() {
    return [
      "* { box-sizing: border-box; }",
      "html, body { margin: 0; padding: 0; min-height: 100%; font-family: -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif; background: #e9e2d6; color: #26221d; }",
      "body { display: grid; place-items: center; padding: 20px; }",
      ".receipt { width: min(370px, 100%); background: #fffdf8; border: 1px solid #d9cfc0; border-radius: 6px; padding: 22px 20px 18px; box-shadow: 0 18px 36px rgba(42,32,20,0.14); font-family: ui-monospace, SFMono-Regular, Menlo, 'Apple SD Gothic Neo', 'Malgun Gothic', monospace; }",
      ".shop { text-align: center; font-size: 16px; font-weight: 700; margin: 0 0 4px; }",
      ".meta { text-align: center; font-size: 11.5px; color: #7e7466; margin-bottom: 14px; }",
      ".divider { border-top: 1px dashed #bfb3a1; margin: 12px 0; }",
      ".rows { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 7px; max-height: 155px; overflow: auto; }",
      ".row { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 13px; }",
      ".row-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }",
      ".row-price { font-variant-numeric: tabular-nums; }",
      ".row-del { background: none; border: none; color: #a19688; cursor: pointer; font-size: 13px; padding: 0 2px; }",
      ".row-del:hover { color: #b84b47; }",
      ".total-row { display: flex; justify-content: space-between; font-size: 16px; font-weight: 800; }",
      ".budget-msg { margin-top: 8px; padding: 7px 10px; border-radius: 6px; font-size: 12.5px; font-weight: 700; text-align: center; background: #e8f3ee; color: #266b51; font-family: -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', sans-serif; }",
      ".budget-msg.is-over { background: #fbeae9; color: #a63d39; }",
      ".bar { height: 6px; background: #ede6da; border-radius: 999px; overflow: hidden; margin-top: 8px; }",
      ".bar-fill { height: 100%; background: #2b7a5b; transition: width 220ms ease; }",
      ".bar-fill.is-over { background: #b84b47; }",
      ".add-form { display: grid; grid-template-columns: 1fr 92px auto; gap: 6px; margin-top: 12px; font-family: -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', sans-serif; }",
      ".add-form input { min-width: 0; padding: 7px 8px; border-radius: 6px; border: 1px solid #d4cab9; background: #faf7f0; font-size: 12.5px; }",
      ".add-form button { padding: 7px 10px; border-radius: 6px; border: 0; background: #26221d; color: #fff; font-size: 12.5px; font-weight: 600; cursor: pointer; }"
    ].join("\n");
  }

  function buildReceiptSrcdoc(userCode) {
    const safeUser = escapeClosingScript(userCode);
    const prefix = [
      "<!doctype html>",
      '<html lang="ko">',
      "<head>",
      '<meta charset="utf-8">',
      "<style>" + receiptStyles() + "</style>",
      makeBridgeScript(),
      "<script>window.__fnSetOffset(__OFFSET_PLACEHOLDER__);<\/script>",
      "</head>",
      "<body>",
      '<article class="receipt">',
      '  <h1 class="shop" id="shopEl">영수증</h1>',
      '  <div class="meta" id="metaEl">예산 15,000원</div>',
      '  <div class="divider"></div>',
      '  <ul class="rows" id="rowsEl"></ul>',
      '  <div class="divider"></div>',
      '  <div class="total-row"><span>합계</span><span id="totalEl">0원</span></div>',
      '  <div class="bar"><div class="bar-fill" id="barEl"></div></div>',
      '  <div class="budget-msg" id="msgEl"></div>',
      '  <form class="add-form" id="addForm">',
      '    <input type="text" id="inName" placeholder="항목 이름" required />',
      '    <input type="number" id="inPrice" placeholder="금액" min="0" step="100" required />',
      '    <button type="submit">추가</button>',
      "  </form>",
      "</article>",
      "<script>"
    ].join("\n") + "\n";

    const realPrefix = injectOffset(prefix);
    const suffix = [
      "",
      "<\/script>",
      "<script>",
      "(function(){",
      "  if (window.__fnFailed) return;",
      "  var send = window.__fnSend;",
      "  function safeRead(fn, fb){ try { var v = fn(); return v === undefined ? fb : v; } catch(e){ return fb; } }",
      "  var shop = String(safeRead(function(){ return 가게이름; }, '오늘의 영수증'));",
      "  var budget = Number(safeRead(function(){ return 오늘예산; }, 15000));",
      "  if (!Number.isFinite(budget) || budget <= 0) budget = 15000;",
      "  var items = safeRead(function(){ return Array.isArray(항목들) ? 항목들.map(function(it){ return { 이름: String(it.이름||'항목'), 금액: Number(it.금액||0) }; }) : []; }, []);",
      "  document.getElementById('shopEl').textContent = shop;",
      "  document.getElementById('metaEl').textContent = '오늘 예산 ' + budget.toLocaleString() + '원';",
      "  function calcSum(list){",
      "    if (typeof 합계구하기 === 'function') {",
      "      try { return Number(합계구하기(list)) || 0; } catch(err){ send({ type:'error', name: err.name||'Error', message: err.message||String(err), line: window.__fnErrLine(err) }); window.__fnFailed = true; return 0; }",
      "    }",
      "    return list.reduce(function(s, x){ return s + Number(x.금액||0); }, 0);",
      "  }",
      "  function calcMsg(sum, b){",
      "    if (typeof 예산메시지 === 'function') {",
      "      try { return String(예산메시지(sum, b)); } catch(err){ send({ type:'error', name: err.name||'Error', message: err.message||String(err), line: window.__fnErrLine(err) }); window.__fnFailed = true; return ''; }",
      "    }",
      "    return sum > b ? (sum-b).toLocaleString() + '원 넘었어요' : (b-sum).toLocaleString() + '원 여유 있어요';",
      "  }",
      "  function render(evName){",
      "    var ul = document.getElementById('rowsEl'); ul.innerHTML = '';",
      "    items.forEach(function(it, idx){",
      "      var li = document.createElement('li'); li.className = 'row';",
      "      var n = document.createElement('span'); n.className = 'row-name'; n.textContent = it.이름;",
      "      var p = document.createElement('span'); p.className = 'row-price'; p.textContent = Number(it.금액||0).toLocaleString() + '원';",
      "      var del = document.createElement('button'); del.type = 'button'; del.className = 'row-del'; del.textContent = '×'; del.title = '삭제';",
      "      del.addEventListener('click', function(){ items.splice(idx, 1); render('remove'); });",
      "      li.appendChild(n); li.appendChild(p); li.appendChild(del); ul.appendChild(li);",
      "    });",
      "    var total = calcSum(items);",
      "    var msg = calcMsg(total, budget);",
      "    var over = total > budget;",
      "    document.getElementById('totalEl').textContent = total.toLocaleString() + '원';",
      "    var msgEl = document.getElementById('msgEl'); msgEl.textContent = msg; msgEl.classList.toggle('is-over', over);",
      "    var bar = document.getElementById('barEl'); bar.style.width = Math.min(100, (total / budget) * 100) + '%'; bar.classList.toggle('is-over', over);",
      "    if (window.__fnFailed) return;",
      "    send({ type: 'state', toolId: 'receipt', sourceEvent: evName || 'init', state: { shop: shop, budget: budget, count: items.length, total: total, message: msg, over: over } });",
      "  }",
      "  document.getElementById('addForm').addEventListener('submit', function(e){",
      "    e.preventDefault();",
      "    var n = document.getElementById('inName').value.trim();",
      "    var p = Number(document.getElementById('inPrice').value);",
      "    if (!n || !Number.isFinite(p)) return;",
      "    items.push({ 이름: n, 금액: p });",
      "    document.getElementById('inName').value = '';",
      "    document.getElementById('inPrice').value = '';",
      "    render('add');",
      "  });",
      "  render('init');",
      "})();",
      "<\/script>",
      "</body></html>"
    ].join("\n");

    return realPrefix + safeUser + suffix;
  }

  function pickerStyles() {
    return [
      ":root { --accent: #b86427; }",
      "* { box-sizing: border-box; }",
      "html, body { margin: 0; padding: 0; min-height: 100%; font-family: -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif; background: #efe8dc; color: #24201b; }",
      "body { display: grid; place-items: center; padding: 20px; }",
      ".board { width: min(390px, 100%); background: #fffdf9; border: 1px solid #ddd3c3; border-radius: 20px; padding: 24px 22px 20px; box-shadow: 0 18px 40px rgba(45,34,20,0.10); text-align: center; }",
      ".title { margin: 0 0 14px; font-size: 20px; font-weight: 700; }",
      ".result-card { min-height: 92px; display: grid; place-items: center; padding: 16px; border-radius: 14px; background: #f8f2e8; border: 1.5px dashed color-mix(in srgb, var(--accent) 45%, #d6cbb9); font-size: 18px; font-weight: 700; color: #24201b; margin-bottom: 14px; transition: transform 180ms ease; }",
      ".result-card.is-pop { transform: scale(1.03); border-style: solid; border-color: var(--accent); }",
      ".pick-btn { width: 100%; padding: 12px 16px; border: 0; border-radius: 12px; background: var(--accent); color: #fff; font-size: 15px; font-weight: 700; cursor: pointer; }",
      ".pick-btn:hover { filter: brightness(1.07); }",
      ".chips { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; margin-top: 14px; }",
      ".chip { font-size: 12px; padding: 4px 9px; border-radius: 999px; background: #f3ece1; color: #5b5247; border: 1px solid #dfd6c7; }",
      ".chip.is-picked { background: color-mix(in srgb, var(--accent) 16%, #fff); border-color: var(--accent); color: var(--accent); font-weight: 700; }",
      ".history { margin-top: 12px; padding-top: 10px; border-top: 1px dashed #e2d9cb; font-size: 12px; color: #7e7466; text-align: left; }"
    ].join("\n");
  }

  function buildPickerSrcdoc(userCode) {
    const safeUser = escapeClosingScript(userCode);
    const prefix = [
      "<!doctype html>",
      '<html lang="ko">',
      "<head>",
      '<meta charset="utf-8">',
      "<style>" + pickerStyles() + "</style>",
      makeBridgeScript(),
      "<script>window.__fnSetOffset(__OFFSET_PLACEHOLDER__);<\/script>",
      "</head>",
      "<body>",
      '<main class="board">',
      '  <h1 class="title" id="titleEl">오늘 밤 뭐 할까</h1>',
      '  <div class="result-card" id="resultEl">버튼을 눌러 하나만 골라 봐요</div>',
      '  <button type="button" class="pick-btn" id="pickBtn">하나 뽑기</button>',
      '  <div class="chips" id="chipsEl"></div>',
      '  <div class="history" id="historyEl">아직 뽑은 기록이 없어요.</div>',
      "</main>",
      "<script>"
    ].join("\n") + "\n";

    const realPrefix = injectOffset(prefix);
    const suffix = [
      "",
      "<\/script>",
      "<script>",
      "(function(){",
      "  if (window.__fnFailed) return;",
      "  var send = window.__fnSend;",
      "  function safeRead(fn, fb){ try { var v = fn(); return v === undefined ? fb : v; } catch(e){ return fb; } }",
      "  function validColor(v){ var s = String(v||'').trim(); return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(s) ? s : '#b86427'; }",
      "  var title = String(safeRead(function(){ return 제목; }, '오늘 밤 뭐 할까'));",
      "  var accent = validColor(safeRead(function(){ return 강조색; }, '#b86427'));",
      "  var list = safeRead(function(){ return Array.isArray(후보) ? 후보.map(String) : []; }, []);",
      "  document.documentElement.style.setProperty('--accent', accent);",
      "  document.getElementById('titleEl').textContent = title;",
      "  var last = ''; var history = [];",
      "  function render(evName){",
      "    var chips = document.getElementById('chipsEl'); chips.innerHTML = '';",
      "    list.forEach(function(item){",
      "      var s = document.createElement('span'); s.className = 'chip' + (item === last ? ' is-picked' : ''); s.textContent = item; chips.appendChild(s);",
      "    });",
      "    var hEl = document.getElementById('historyEl');",
      "    hEl.textContent = history.length ? '최근 뽑은 것: ' + history.slice(0, 3).join(' → ') : '아직 뽑은 기록이 없어요.';",
      "    send({ type: 'state', toolId: 'picker', sourceEvent: evName || 'init', state: { title: title, count: list.length, last: last, history: history.slice(0, 4) } });",
      "  }",
      "  document.getElementById('pickBtn').addEventListener('click', function(){",
      "    var picked = '';",
      "    if (typeof 하나뽑기 === 'function') {",
      "      try { picked = String(하나뽑기(list.slice(), last)); } catch(err){ send({ type:'error', name: err.name||'Error', message: err.message||String(err), line: window.__fnErrLine(err) }); window.__fnFailed = true; return; }",
      "    } else {",
      "      picked = list.length ? list[Math.floor(Math.random()*list.length)] : '후보가 없어요';",
      "    }",
      "    last = picked;",
      "    history.unshift(picked);",
      "    var rEl = document.getElementById('resultEl');",
      "    rEl.textContent = picked;",
      "    rEl.classList.remove('is-pop'); void rEl.offsetWidth; rEl.classList.add('is-pop');",
      "    render('pick');",
      "  });",
      "  render('init');",
      "})();",
      "<\/script>",
      "</body></html>"
    ].join("\n");

    return realPrefix + safeUser + suffix;
  }

  function buildRawHtmlSrcdoc(rawHtml) {
    const bridge = makeBridgeScript() + "<script>window.__fnSetOffset(0);<\/script>";
    let src = String(rawHtml || "");
    // Inject bridge right after <head> (or prepend) keeping line offset 0 for body errors as much as possible.
    if (/<head[^>]*>/i.test(src)) {
      const m = src.match(/<head[^>]*>/i);
      const idx = m.index + m[0].length;
      const before = src.slice(0, idx);
      const bridgeLines = bridge.split("\n").length - 1;
      const patchedBridge = bridge.replace("window.__fnSetOffset(0);", "window.__fnSetOffset(" + bridgeLines + ");");
      return before + patchedBridge + src.slice(idx);
    }
    const bridgeLines = bridge.split("\n").length - 1;
    const patchedBridge = bridge.replace("window.__fnSetOffset(0);", "window.__fnSetOffset(" + bridgeLines + ");");
    return patchedBridge + src;
  }

  function buildPreviewSrcdoc(toolId, userCode) {
    if (toolId === "receipt") return buildReceiptSrcdoc(userCode);
    if (toolId === "picker") return buildPickerSrcdoc(userCode);
    if (toolId === "rawhtml") return buildRawHtmlSrcdoc(userCode);
    return buildCounterSrcdoc(userCode);
  }

  // Standalone offline HTML file export (with real localStorage persistence, zero external requests!).
  function buildStandaloneSections(toolId, userCode, runtimeTitle) {
    const safeUser = escapeClosingScript(userCode).trim();
    if (toolId === "rawhtml") {
      return {
        filename: "my-first-page.html",
        fullText: String(userCode || ""),
        sections: [{ kind: "html", text: String(userCode || "") }]
      };
    }

    if (toolId === "receipt") {
      const htmlHead = [
        "<!doctype html>",
        '<html lang="ko">',
        "<head>",
        '  <meta charset="utf-8">',
        '  <meta name="viewport" content="width=device-width, initial-scale=1">',
        "  <title>오늘의 작은 영수증</title>"
      ].join("\n");
      const cssPart = "  <style>\n" + receiptStyles() + "\n  </style>\n</head>";
      const bodyPart = [
        "<body>",
        '  <article class="receipt">',
        '    <h1 class="shop" id="shopEl">영수증</h1>',
        '    <div class="meta" id="metaEl"></div>',
        '    <div class="divider"></div>',
        '    <ul class="rows" id="rowsEl"></ul>',
        '    <div class="divider"></div>',
        '    <div class="total-row"><span>합계</span><span id="totalEl">0원</span></div>',
        '    <div class="bar"><div class="bar-fill" id="barEl"></div></div>',
        '    <div class="budget-msg" id="msgEl"></div>',
        '    <form class="add-form" id="addForm">',
        '      <input type="text" id="inName" placeholder="항목 이름" required>',
        '      <input type="number" id="inPrice" placeholder="금액" min="0" step="100" required>',
        '      <button type="submit">추가</button>',
        "    </form>",
        "  </article>"
      ].join("\n");
      const userJsPart = "  <script>\n    // --- 내가 고친 규칙 ---\n" + safeUser + "\n  <\/script>";
      const runtimeJs = [
        "  <script>",
        "    (function(){",
        "      var KEY = 'fourth_night_receipt_items_v1';",
        "      var budget = Number(typeof 오늘예산 !== 'undefined' ? 오늘예산 : 15000);",
        "      var shop = String(typeof 가게이름 !== 'undefined' ? 가게이름 : '오늘의 영수증');",
        "      document.title = shop;",
        "      document.getElementById('shopEl').textContent = shop;",
        "      document.getElementById('metaEl').textContent = '오늘 예산 ' + budget.toLocaleString() + '원';",
        "      var items = Array.isArray(typeof 항목들 !== 'undefined' ? 항목들 : null) ? 항목들.slice() : [];",
        "      try { var saved = JSON.parse(localStorage.getItem(KEY) || 'null'); if (Array.isArray(saved) && saved.length) items = saved; } catch(e){}",
        "      function save(){ try { localStorage.setItem(KEY, JSON.stringify(items)); } catch(e){} }",
        "      function render(){",
        "        var ul = document.getElementById('rowsEl'); ul.innerHTML = '';",
        "        items.forEach(function(it, idx){",
        "          var li = document.createElement('li'); li.className = 'row';",
        "          var n = document.createElement('span'); n.className = 'row-name'; n.textContent = it.이름;",
        "          var p = document.createElement('span'); p.className = 'row-price'; p.textContent = Number(it.금액||0).toLocaleString() + '원';",
        "          var del = document.createElement('button'); del.type = 'button'; del.className = 'row-del'; del.textContent = '×';",
        "          del.addEventListener('click', function(){ items.splice(idx, 1); save(); render(); });",
        "          li.appendChild(n); li.appendChild(p); li.appendChild(del); ul.appendChild(li);",
        "        });",
        "        var total = typeof 합계구하기 === 'function' ? Number(합계구하기(items)) : items.reduce(function(s,x){return s+Number(x.금액||0);},0);",
        "        var msg = typeof 예산메시지 === 'function' ? String(예산메시지(total, budget)) : (total>budget ? (total-budget).toLocaleString()+'원 넘었어요' : (budget-total).toLocaleString()+'원 여유 있어요');",
        "        document.getElementById('totalEl').textContent = total.toLocaleString() + '원';",
        "        var msgEl = document.getElementById('msgEl'); msgEl.textContent = msg; msgEl.classList.toggle('is-over', total > budget);",
        "        var bar = document.getElementById('barEl'); bar.style.width = Math.min(100, (total / budget) * 100) + '%'; bar.classList.toggle('is-over', total > budget);",
        "      }",
        "      document.getElementById('addForm').addEventListener('submit', function(e){",
        "        e.preventDefault();",
        "        var n = document.getElementById('inName').value.trim();",
        "        var p = Number(document.getElementById('inPrice').value);",
        "        if (!n || !Number.isFinite(p)) return;",
        "        items.push({ 이름: n, 금액: p }); save();",
        "        document.getElementById('inName').value = ''; document.getElementById('inPrice').value = ''; render();",
        "      });",
        "      render();",
        "    })();",
        "  <\/script>",
        "</body>",
        "</html>"
      ].join("\n");
      const sections = [
        { kind: "html", text: htmlHead },
        { kind: "css", text: cssPart },
        { kind: "html", text: bodyPart },
        { kind: "js", text: userJsPart },
        { kind: "html", text: runtimeJs }
      ];
      return { filename: "my-receipt.html", sections, fullText: sections.map((s) => s.text).join("\n") };
    }

    if (toolId === "picker") {
      const htmlHead = [
        "<!doctype html>",
        '<html lang="ko">',
        "<head>",
        '  <meta charset="utf-8">',
        '  <meta name="viewport" content="width=device-width, initial-scale=1">',
        "  <title>오늘 밤 뽑기판</title>"
      ].join("\n");
      const cssPart = "  <style>\n" + pickerStyles() + "\n  </style>\n</head>";
      const bodyPart = [
        "<body>",
        '  <main class="board">',
        '    <h1 class="title" id="titleEl">오늘 밤 뭐 할까</h1>',
        '    <div class="result-card" id="resultEl">버튼을 눌러 하나만 골라 봐요</div>',
        '    <button type="button" class="pick-btn" id="pickBtn">하나 뽑기</button>',
        '    <div class="chips" id="chipsEl"></div>',
        '    <div class="history" id="historyEl">아직 뽑은 기록이 없어요.</div>',
        "  </main>"
      ].join("\n");
      const userJsPart = "  <script>\n    // --- 내가 고친 규칙 ---\n" + safeUser + "\n  <\/script>";
      const runtimeJs = [
        "  <script>",
        "    (function(){",
        "      var title = typeof 제목 !== 'undefined' ? String(제목) : '오늘 밤 뭐 할까';",
        "      var accent = typeof 강조색 !== 'undefined' ? String(강조색) : '#b86427';",
        "      var list = Array.isArray(typeof 후보 !== 'undefined' ? 후보 : null) ? 후보.map(String) : [];",
        "      document.title = title;",
        "      document.documentElement.style.setProperty('--accent', accent);",
        "      document.getElementById('titleEl').textContent = title;",
        "      var last = ''; var history = [];",
        "      function render(){",
        "        var chips = document.getElementById('chipsEl'); chips.innerHTML = '';",
        "        list.forEach(function(item){ var s = document.createElement('span'); s.className = 'chip' + (item === last ? ' is-picked' : ''); s.textContent = item; chips.appendChild(s); });",
        "        document.getElementById('historyEl').textContent = history.length ? '최근 뽑은 것: ' + history.slice(0, 3).join(' → ') : '아직 뽑은 기록이 없어요.';",
        "      }",
        "      document.getElementById('pickBtn').addEventListener('click', function(){",
        "        var picked = typeof 하나뽑기 === 'function' ? String(하나뽑기(list.slice(), last)) : (list[Math.floor(Math.random()*list.length)] || '');",
        "        last = picked; history.unshift(picked);",
        "        document.getElementById('resultEl').textContent = picked;",
        "        render();",
        "      });",
        "      render();",
        "    })();",
        "  <\/script>",
        "</body>",
        "</html>"
      ].join("\n");
      const sections = [
        { kind: "html", text: htmlHead },
        { kind: "css", text: cssPart },
        { kind: "html", text: bodyPart },
        { kind: "js", text: userJsPart },
        { kind: "html", text: runtimeJs }
      ];
      return { filename: "my-picker.html", sections, fullText: sections.map((s) => s.text).join("\n") };
    }

    // Default: counter (with real localStorage persistence!)
    const titleMatch = safeUser.match(/const\s+제목\s*=\s*["']([^"']+)["']/);
    const exportTitle = runtimeTitle || (titleMatch ? titleMatch[1] : "나의 작은 카운터");
    const slug = exportTitle
      .replace(/[^\p{L}\p{N}\s-]/gu, "")
      .trim()
      .replace(/\s+/g, "-")
      .slice(0, 28) || "my-counter";

    const htmlHead = [
      "<!doctype html>",
      '<html lang="ko">',
      "<head>",
      '  <meta charset="utf-8">',
      '  <meta name="viewport" content="width=device-width, initial-scale=1">',
      "  <title>" + escapeHtml(exportTitle) + "</title>"
    ].join("\n");

    const cssPart = "  <style>\n" + counterStyles() + "\n  </style>\n</head>";

    const bodyPart = [
      "<body>",
      '  <main class="card">',
      '    <div class="eyebrow">오늘의 기록</div>',
      '    <div class="title-wrap"><h1 class="title" id="titleEl"></h1></div>',
      '    <div class="count-row">',
      '      <span class="count-num" id="countEl">0</span>',
      '      <span class="unit" id="unitEl"></span>',
      "    </div>",
      '    <div><p class="goal-text" id="goalEl"></p></div>',
      '    <div class="dots" id="dotsEl"></div>',
      '    <div class="bar-wrap"><div class="bar-fill" id="barEl"></div></div>',
      '    <div><p class="status" id="statusEl"></p></div>',
      '    <div class="btns" id="btnsEl"></div>',
      '    <div class="sub-row">',
      '      <span class="footer-msg" id="footerEl"></span>',
      '      <button type="button" class="reset-btn" id="resetBtn">0으로 돌리기</button>',
      "    </div>",
      "  </main>"
    ].join("\n");

    const userJsPart = "  <script>\n    // --- 오늘 밤 내가 직접 고친 코드 ---\n" + safeUser + "\n  <\/script>";

    const runtimeJs = [
      "  <script>",
      "    (function(){",
      "      var cfgTitle = typeof 제목 !== 'undefined' ? String(제목) : '오늘의 기록';",
      "      var cfgUnit = typeof 단위 !== 'undefined' ? String(단위) : '회';",
      "      var cfgGoal = typeof 목표 !== 'undefined' ? Math.max(1, Math.round(Number(목표)||5)) : 5;",
      "      var cfgColor = (function(v){ var s = String(v||'').trim(); return (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(s) || /^rgb\\(\\s*\\d+\\s*,\\s*\\d+\\s*,\\s*\\d+\\s*\\)$/.test(s)) ? s : '#2f7d6d'; })(typeof 강조색 !== 'undefined' ? 강조색 : '#2f7d6d');",
      "      var cfgButtons = Array.isArray(typeof 더하기버튼 !== 'undefined' ? 더하기버튼 : null) ? 더하기버튼 : [1, 2];",
      "      var cfgPersist = typeof 새로고침해도남기기 !== 'undefined' ? Boolean(새로고침해도남기기) : true;",
      "      var cfgFooter = typeof 꼬리말 !== 'undefined' ? String(꼬리말) : '';",
      "      var storageKey = 'my_counter_' + cfgTitle;",
      "      var count = 0;",
      "      if (cfgPersist) { try { var s = Number(localStorage.getItem(storageKey)); if (Number.isFinite(s) && s >= 0) count = s; } catch(e){} }",
      "      document.title = cfgTitle;",
      "      document.documentElement.style.setProperty('--accent', cfgColor);",
      "      document.getElementById('titleEl').textContent = cfgTitle;",
      "      document.getElementById('unitEl').textContent = cfgUnit;",
      "      document.getElementById('goalEl').textContent = '목표 ' + cfgGoal + cfgUnit;",
      "      document.getElementById('footerEl').textContent = cfgFooter;",
      "      function save(){ if (cfgPersist) { try { localStorage.setItem(storageKey, String(count)); } catch(e){} } }",
      "      function render(){",
      "        document.getElementById('countEl').textContent = String(count);",
      "        document.getElementById('barEl').style.width = Math.max(0, Math.min(100, (count / cfgGoal) * 100)) + '%';",
      "        var dots = document.getElementById('dotsEl'); dots.innerHTML = '';",
      "        if (cfgGoal <= 20) { for (var i = 1; i <= cfgGoal; i++) { var d = document.createElement('span'); d.className = 'dot' + (i <= count ? ' is-filled' : ''); dots.appendChild(d); } }",
      "        var st = typeof 상태문구 === 'function' ? String(상태문구(count, cfgGoal)) : (count >= cfgGoal ? '오늘 목표를 채웠어요!' : (cfgGoal - count) + cfgUnit + ' 남았어요');",
      "        var stEl = document.getElementById('statusEl'); stEl.textContent = st; stEl.classList.toggle('is-done', count >= cfgGoal);",
      "      }",
      "      var btns = document.getElementById('btnsEl');",
      "      cfgButtons.forEach(function(delta){",
      "        var b = document.createElement('button'); b.type = 'button'; b.className = 'btn' + (delta < 0 ? ' is-minus' : '');",
      "        b.textContent = (delta > 0 ? '+' : '') + delta + cfgUnit;",
      "        b.addEventListener('click', function(){",
      "          count = typeof 눌렀을때 === 'function' ? Number(눌렀을때(count, delta)) : Math.max(0, count + delta);",
      "          save(); render();",
      "        });",
      "        btns.appendChild(b);",
      "      });",
      "      document.getElementById('resetBtn').addEventListener('click', function(){ count = 0; save(); render(); });",
      "      render();",
      "    })();",
      "  <\/script>",
      "</body>",
      "</html>"
    ].join("\n");

    const sections = [
      { kind: "html", text: htmlHead },
      { kind: "css", text: cssPart },
      { kind: "html", text: bodyPart },
      { kind: "js", text: userJsPart },
      { kind: "html", text: runtimeJs }
    ];
    return {
      filename: slug + ".html",
      sections,
      fullText: sections.map((s) => s.text).join("\n")
    };
  }

  window.FourthNightBuilder = {
    buildPreviewSrcdoc,
    buildStandaloneSections
  };
})();
