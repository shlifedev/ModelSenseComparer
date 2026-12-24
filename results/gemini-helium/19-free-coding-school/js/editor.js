/* 가볍고 접근성 좋은 코드 편집기 (<textarea> + 줄 번호 + 에러 줄 표시 + 모바일 기호 바) */
(function (global) {
  'use strict';

  function createEditor(opts) {
    var textarea = opts.textarea;
    var gutter = opts.gutter;
    var highlight = opts.highlight;
    var onChange = opts.onChange || function () {};
    var onRun = opts.onRun || function () {};
    var onCheck = opts.onCheck || function () {};

    var errorLine = null;
    var undoStack = [];
    var lastSavedValue = textarea.value;
    var changeTimer = null;

    function countLines(text) {
      return String(text || '').split('\n').length;
    }

    function renderGutterAndHighlight() {
      var total = countLines(textarea.value);
      var gHtml = '';
      var hHtml = '';
      for (var i = 1; i <= total; i++) {
        var cls = i === errorLine ? ' is-error' : '';
        gHtml += '<div class="gutter-line' + cls + '">' + i + '</div>';
        hHtml += '<div class="hl-line' + cls + '"></div>';
      }
      gutter.innerHTML = gHtml;
      highlight.innerHTML = hHtml;
      syncScroll();
    }

    function syncScroll() {
      gutter.scrollTop = textarea.scrollTop;
      highlight.scrollTop = textarea.scrollTop;
      highlight.scrollLeft = textarea.scrollLeft;
    }

    function pushUndo(val) {
      if (undoStack[undoStack.length - 1] !== val) {
        undoStack.push(val);
        if (undoStack.length > 40) undoStack.shift();
      }
    }

    function insertText(snippet) {
      textarea.focus();
      var start = textarea.selectionStart;
      var end = textarea.selectionEnd;
      var val = textarea.value;
      pushUndo(val);

      var cursorShift = snippet.length;
      if (snippet === '()' || snippet === '{}' || snippet === '[]' || snippet === "''") {
        cursorShift = 1;
      }
      textarea.value = val.slice(0, start) + snippet + val.slice(end);
      textarea.selectionStart = textarea.selectionEnd = start + cursorShift;
      setErrorLine(null);
      renderGutterAndHighlight();
      emitChange();
    }

    function emitChange() {
      if (changeTimer) clearTimeout(changeTimer);
      changeTimer = setTimeout(function () {
        lastSavedValue = textarea.value;
        onChange(textarea.value);
      }, 120);
    }

    textarea.addEventListener('input', function () {
      pushUndo(lastSavedValue);
      lastSavedValue = textarea.value;
      setErrorLine(null);
      renderGutterAndHighlight();
      onChange(textarea.value);
    });

    textarea.addEventListener('scroll', syncScroll);

    textarea.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        if (e.shiftKey) onCheck();
        else onRun();
        return;
      }

      // Esc로 편집기 포커스 해제 (키보드 트랩 방지)
      if (e.key === 'Escape') {
        return;
      }

      if (e.key === 'Tab') {
        e.preventDefault();
        var start = textarea.selectionStart;
        var end = textarea.selectionEnd;
        var val = textarea.value;
        pushUndo(val);
        if (e.shiftKey) {
          var lineStart = val.lastIndexOf('\n', start - 1) + 1;
          if (val.slice(lineStart, lineStart + 2) === '  ') {
            textarea.value = val.slice(0, lineStart) + val.slice(lineStart + 2);
            textarea.selectionStart = Math.max(lineStart, start - 2);
            textarea.selectionEnd = Math.max(lineStart, end - 2);
          }
        } else {
          textarea.value = val.slice(0, start) + '  ' + val.slice(end);
          textarea.selectionStart = textarea.selectionEnd = start + 2;
        }
        renderGutterAndHighlight();
        onChange(textarea.value);
        return;
      }

      if (e.key === 'Enter') {
        var pos = textarea.selectionStart;
        var text = textarea.value;
        var ls = text.lastIndexOf('\n', pos - 1) + 1;
        var currentLine = text.slice(ls, pos);
        var indentMatch = currentLine.match(/^(\s*)/);
        var indent = indentMatch ? indentMatch[1] : '';
        if (/\{\s*$/.test(currentLine)) indent += '  ';
        if (indent.length > 0) {
          e.preventDefault();
          pushUndo(text);
          var endPos = textarea.selectionEnd;
          textarea.value = text.slice(0, pos) + '\n' + indent + text.slice(endPos);
          textarea.selectionStart = textarea.selectionEnd = pos + 1 + indent.length;
          renderGutterAndHighlight();
          onChange(textarea.value);
        }
      }
    });

    function setValue(val, resetUndo) {
      textarea.value = String(val || '');
      lastSavedValue = textarea.value;
      if (resetUndo) undoStack = [textarea.value];
      setErrorLine(null);
      renderGutterAndHighlight();
    }

    function getValue() {
      return textarea.value;
    }

    function setErrorLine(lineNum) {
      errorLine = (typeof lineNum === 'number' && lineNum > 0) ? lineNum : null;
      renderGutterAndHighlight();
    }

    function jumpToLine(lineNum) {
      var target = Math.max(1, Math.min(countLines(textarea.value), lineNum || 1));
      var lines = textarea.value.split('\n');
      var offset = 0;
      for (var i = 0; i < target - 1; i++) {
        offset += lines[i].length + 1;
      }
      textarea.focus();
      textarea.selectionStart = offset;
      textarea.selectionEnd = offset + (lines[target - 1] ? lines[target - 1].length : 0);
      var cs = parseFloat(global.getComputedStyle(textarea).fontSize) || 14;
      textarea.scrollTop = Math.max(0, (target - 3) * cs * 1.6);
      syncScroll();
    }

    function undo() {
      if (undoStack.length <= 1) return false;
      var prev = undoStack.pop();
      if (prev === textarea.value && undoStack.length > 0) prev = undoStack.pop();
      textarea.value = prev;
      lastSavedValue = prev;
      setErrorLine(null);
      renderGutterAndHighlight();
      onChange(prev);
      return true;
    }

    renderGutterAndHighlight();

    return {
      setValue: setValue,
      getValue: getValue,
      setErrorLine: setErrorLine,
      jumpToLine: jumpToLine,
      insertText: insertText,
      undo: undo,
      refresh: renderGutterAndHighlight
    };
  }

  global.FCSEditor = {
    createEditor: createEditor
  };
})(window);
