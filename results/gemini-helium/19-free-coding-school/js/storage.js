/* 기기 저장소 (localStorage) 안전 래퍼 + JSON 내보내기/불러오기
 * 외부 서버 통신 없음. 저장소가 막힌 브라우저에서도 메모리로 안전하게 동작합니다.
 */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'modu-coding-notebook:v1';
  var SCHEMA_VERSION = 1;

  var memoryFallback = null;

  function defaultState() {
    return {
      version: SCHEMA_VERSION,
      currentLesson: 1,
      completed: {}, // { "1": true, ... }
      codes: {}, // { "1": "...", ... }
      hintsOpened: {}, // { "1": 2, ... }
      carriedFrom: {}, // { "2": true, ... }
      settings: {
        theme: 'light', // 'light' | 'dark'
        fontSize: 'md', // 'md' | 'lg'
        muted: false,
        showTouchPad: 'auto' // 'auto' | 'on' | 'off'
      },
      updatedAt: null
    };
  }

  function sanitizeState(raw) {
    var base = defaultState();
    if (!raw || typeof raw !== 'object') return base;

    if (typeof raw.currentLesson === 'number' && isFinite(raw.currentLesson)) {
      base.currentLesson = Math.max(1, Math.min(14, Math.floor(raw.currentLesson)));
    }
    if (raw.completed && typeof raw.completed === 'object') {
      Object.keys(raw.completed).forEach(function (k) {
        if (raw.completed[k] === true && /^\d+$/.test(k)) {
          base.completed[k] = true;
        }
      });
    }
    if (raw.codes && typeof raw.codes === 'object') {
      Object.keys(raw.codes).forEach(function (k) {
        if (typeof raw.codes[k] === 'string' && /^\d+$/.test(k)) {
          base.codes[k] = raw.codes[k].slice(0, 120000);
        }
      });
    }
    if (raw.hintsOpened && typeof raw.hintsOpened === 'object') {
      Object.keys(raw.hintsOpened).forEach(function (k) {
        var n = raw.hintsOpened[k];
        if (typeof n === 'number' && isFinite(n) && /^\d+$/.test(k)) {
          base.hintsOpened[k] = Math.max(0, Math.min(4, Math.floor(n)));
        }
      });
    }
    if (raw.carriedFrom && typeof raw.carriedFrom === 'object') {
      Object.keys(raw.carriedFrom).forEach(function (k) {
        if (raw.carriedFrom[k] === true && /^\d+$/.test(k)) {
          base.carriedFrom[k] = true;
        }
      });
    }
    if (raw.settings && typeof raw.settings === 'object') {
      if (raw.settings.theme === 'dark' || raw.settings.theme === 'light') {
        base.settings.theme = raw.settings.theme;
      }
      if (raw.settings.fontSize === 'md' || raw.settings.fontSize === 'lg') {
        base.settings.fontSize = raw.settings.fontSize;
      }
      if (typeof raw.settings.muted === 'boolean') {
        base.settings.muted = raw.settings.muted;
      }
      if (
        raw.settings.showTouchPad === 'auto' ||
        raw.settings.showTouchPad === 'on' ||
        raw.settings.showTouchPad === 'off'
      ) {
        base.settings.showTouchPad = raw.settings.showTouchPad;
      }
    }
    if (typeof raw.updatedAt === 'string') {
      base.updatedAt = raw.updatedAt;
    }
    return base;
  }

  function isStorageAvailable() {
    try {
      var probe = '__fcs_probe__';
      global.localStorage.setItem(probe, '1');
      global.localStorage.removeItem(probe);
      return true;
    } catch (e) {
      return false;
    }
  }

  function load() {
    if (isStorageAvailable()) {
      try {
        var text = global.localStorage.getItem(STORAGE_KEY);
        if (!text) return defaultState();
        return sanitizeState(JSON.parse(text));
      } catch (e) {
        return defaultState();
      }
    }
    return memoryFallback ? sanitizeState(memoryFallback) : defaultState();
  }

  function save(state) {
    var clean = sanitizeState(state);
    clean.updatedAt = new Date().toISOString();
    memoryFallback = clean;
    if (isStorageAvailable()) {
      try {
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
        return { ok: true, persistent: true };
      } catch (e) {
        return { ok: false, persistent: false, reason: 'quota' };
      }
    }
    return { ok: true, persistent: false };
  }

  function exportJson(state) {
    var payload = {
      app: 'modu-coding-notebook',
      version: SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      data: sanitizeState(state)
    };
    return JSON.stringify(payload, null, 2);
  }

  function parseImportJson(text) {
    var parsed;
    try {
      parsed = JSON.parse(text);
    } catch (e) {
      return {
        ok: false,
        error: 'JSON 형식이 올바르지 않아요. 이 사이트에서 내보낸 백업 파일인지 확인해 주세요.'
      };
    }
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: '파일 내용이 비어 있거나 알 수 없는 형식이에요.' };
    }
    var candidate = parsed.data && typeof parsed.data === 'object' ? parsed.data : parsed;
    if (
      !candidate.codes &&
      !candidate.completed &&
      typeof candidate.currentLesson !== 'number'
    ) {
      return {
        ok: false,
        error: '진도나 코드 정보를 찾을 수 없어요. 백업 파일이 맞는지 확인해 주세요.'
      };
    }
    return { ok: true, state: sanitizeState(candidate) };
  }

  function downloadFile(filename, content, mimeType) {
    var blob = new Blob([content], { type: mimeType || 'application/octet-stream' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
  }

  global.FCSStorage = {
    STORAGE_KEY: STORAGE_KEY,
    defaultState: defaultState,
    isStorageAvailable: isStorageAvailable,
    load: load,
    save: save,
    exportJson: exportJson,
    parseImportJson: parseImportJson,
    downloadFile: downloadFile
  };
})(window);
