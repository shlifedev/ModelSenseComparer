(function (root) {
  'use strict';

  var P = root.Yeojung.physics;
  var audio = root.Yeojung.audio;
  var data = root.Yeojung.data;
  var art = root.Yeojung.artwork;

  var clamp = P.clamp;
  var lerp = P.lerp;
  var rubberBand = P.rubberBand;
  var unrubberBand = P.unrubberBand;
  var projectMomentum = P.projectMomentum;
  var Spring = P.Spring;
  var VelocityTracker = P.VelocityTracker;
  var PRESETS = P.PRESETS;

  // --- DOM REFERENCES ---
  var appEl = document.getElementById('app');
  var headerSub = document.getElementById('header-sub');
  var btnReduce = document.getElementById('btn-reduce');
  var btnSound = document.getElementById('btn-sound');

  var ptrIndicator = document.getElementById('ptr-indicator');
  var ptrArc = document.getElementById('ptr-arc');
  var ptrLabel = document.getElementById('ptr-label');

  var viewGrid = document.getElementById('view-grid');
  var viewDiary = document.getElementById('view-diary');
  var gridScroller = document.getElementById('grid-scroller');
  var gridContent = document.getElementById('grid-content');
  var gridSyncLabel = document.getElementById('grid-sync-label');
  var tripChipsEl = document.getElementById('trip-chips');
  var photoGrid = document.getElementById('photo-grid');

  var diaryScroller = document.getElementById('diary-scroller');
  var diaryContent = document.getElementById('diary-content');
  var diarySyncLabel = document.getElementById('diary-sync-label');
  var diaryList = document.getElementById('diary-list');
  var diaryEndNote = document.getElementById('diary-end-note');

  var tabIndicator = document.getElementById('tab-indicator');
  var tabGridBtn = document.getElementById('tab-grid');
  var tabDiaryBtn = document.getElementById('tab-diary');

  var reorderGhost = document.getElementById('reorder-ghost');
  var reorderGhostImg = document.getElementById('reorder-ghost-img');

  var detailOverlay = document.getElementById('detail-overlay');
  var detailBackdrop = document.getElementById('detail-backdrop');
  var pagerViewport = document.getElementById('pager-viewport');
  var pagerTrack = document.getElementById('pager-track');
  var slideEls = {
    prev: pagerTrack.querySelector('[data-slot="prev"]'),
    curr: pagerTrack.querySelector('[data-slot="curr"]'),
    next: pagerTrack.querySelector('[data-slot="next"]')
  };
  var slideImgs = {
    prev: slideEls.prev.querySelector('.slide-img'),
    curr: slideEls.curr.querySelector('.slide-img'),
    next: slideEls.next.querySelector('.slide-img')
  };
  var heroCard = document.getElementById('hero-card');
  var heroImg = document.getElementById('hero-img');
  var detailHeader = document.getElementById('detail-header');
  var btnCloseDetail = document.getElementById('btn-close-detail');
  var btnLikeDetail = document.getElementById('btn-like-detail');
  var detailTrip = document.getElementById('detail-trip');
  var detailIndex = document.getElementById('detail-index');

  var diarySheet = document.getElementById('diary-sheet');
  var sheetHandleArea = document.getElementById('sheet-handle-area');
  var sheetMetaLine = document.getElementById('sheet-meta-line');
  var sheetTitle = document.getElementById('sheet-title');
  var sheetDetentChip = document.getElementById('sheet-detent-chip');
  var sheetScrollViewport = document.getElementById('sheet-scroll-viewport');
  var sheetScrollInner = document.getElementById('sheet-scroll-inner');
  var sheetBadges = document.getElementById('sheet-badges');
  var sheetStory = document.getElementById('sheet-story');
  var sheetNotes = document.getElementById('sheet-notes');
  var sheetCamera = document.getElementById('sheet-camera');
  var sheetCoords = document.getElementById('sheet-coords');
  var sheetMood = document.getElementById('sheet-mood');
  var sheetTags = document.getElementById('sheet-tags');
  var sheetRelatedRow = document.getElementById('sheet-related-row');

  var toastEl = document.getElementById('toast');
  var toastMsg = document.getElementById('toast-msg');
  var toastAction = document.getElementById('toast-action');
  var toastProgress = document.getElementById('toast-progress');

  // --- STATE ---
  var entryById = new Map();
  data.ENTRIES.forEach(function (e) { entryById.set(e.id, e); });

  var photoOrder = data.ENTRIES.map(function (e) { return e.id; });
  var diaryOrder = data.DIARY_ORDER.slice();
  var deletedIds = new Set();
  var likedOverrides = {};
  var activeTripFilter = '전체';
  var activeTab = 'grid'; // 'grid' | 'diary'

  try {
    var savedOrder = JSON.parse(localStorage.getItem('yeojung_order') || 'null');
    if (Array.isArray(savedOrder) && savedOrder.length === photoOrder.length) {
      var valid = savedOrder.every(function (id) { return entryById.has(id); });
      if (valid) photoOrder = savedOrder;
    }
    var savedLikes = JSON.parse(localStorage.getItem('yeojung_likes') || 'null');
    if (savedLikes && typeof savedLikes === 'object') likedOverrides = savedLikes;
  } catch (e) {}

  function isLiked(entry) {
    return likedOverrides[entry.id] !== undefined ? !!likedOverrides[entry.id] : !!entry.liked;
  }

  function getVisibleEntries() {
    var list = [];
    for (var i = 0; i < photoOrder.length; i++) {
      var e = entryById.get(photoOrder[i]);
      if (e && (activeTripFilter === '전체' || e.trip === activeTripFilter)) list.push(e);
    }
    return list;
  }

  function getVisibleDiaryEntries() {
    var list = [];
    for (var i = 0; i < diaryOrder.length; i++) {
      var id = diaryOrder[i];
      if (!deletedIds.has(id)) {
        var e = entryById.get(id);
        if (e) list.push(e);
      }
    }
    return list;
  }

  // Viewport geometry (kept fresh on resize)
  var viewW = 390;
  var viewH = 844;
  var SLIDE_GAP = 18;
  var SLIDE_STEP = viewW + SLIDE_GAP;
  var PEEK_H = 108;
  var PTR_THRESHOLD = 68;
  var PTR_HOLD = 62;

  function sheetDetentY(name) {
    if (name === 'full') return Math.round(viewH * 0.10);
    if (name === 'half') return Math.round(viewH * 0.48);
    return Math.round(viewH - PEEK_H);
  }

  function updateMetrics() {
    var r = appEl.getBoundingClientRect();
    viewW = Math.max(280, Math.round(r.width));
    viewH = Math.max(420, Math.round(r.height));
    SLIDE_STEP = viewW + SLIDE_GAP;
    if (heroMode === 'open') {
      layoutDetailSlides();
      applySheetTransforms();
    }
  }

  function getHeroFitBox(entry) {
    var topPad = 62;
    var bottomPad = PEEK_H + 14;
    var availW = viewW;
    var availH = Math.max(200, viewH - topPad - bottomPad);
    var ar = entry ? entry.ar : 4 / 3;
    var fw, fh;
    if (availW / availH > ar) {
      fh = availH;
      fw = fh * ar;
    } else {
      fw = availW;
      fh = fw / ar;
    }
    var fx = (viewW - fw) / 2;
    var fy = topPad + (availH - fh) / 2;
    return { x: fx, y: fy, w: fw, h: fh, cx: fx + fw / 2, cy: fy + fh / 2 };
  }

  // --- GESTURE & PHYSICS STATE ---
  var gestureState = 'idle'; // idle | pending | grid-scroll | ptr-pull | reorder-drag | hero-open | hero-dismiss | hero-return | pager-swipe | photo-pan | photo-pinch | sheet-drag | sheet-scroll | row-swipe | row-delete
  var lockedAxis = 'none';
  var velTracker = new VelocityTracker(105);
  var liveVx = 0, liveVy = 0;

  // Springs
  var tabX = new Spring(0, PRESETS.pager);

  var heroTx = new Spring(0, PRESETS.heroOpen);
  var heroTy = new Spring(0, PRESETS.heroOpen);
  var heroScale = new Spring(1, PRESETS.heroScale);
  var heroCrop = new Spring(1, PRESETS.heroUnit); // 1 = square crop, 0 = full contain
  var heroBackdrop = new Spring(0, PRESETS.heroUnit);
  var heroAlpha = new Spring(0, PRESETS.heroUnit);
  var chromeOpacity = new Spring(1, PRESETS.heroUnit);
  var reducedFade = new Spring(0, PRESETS.heroUnit);

  var pagerOffset = new Spring(0, PRESETS.pager);
  var zoomScale = new Spring(1, PRESETS.zoom);
  var panX = new Spring(0, PRESETS.zoomPan);
  var panY = new Spring(0, PRESETS.zoomPan);

  var sheetY = new Spring(sheetDetentY('peek'), PRESETS.sheet);
  var innerScrollY = new Spring(0, PRESETS.sheetScroll);
  var innerMomentumVel = 0;
  var innerScrollMax = 0;
  var activeDetent = 'peek';

  var ptrPull = new Spring(0, PRESETS.ptr);
  var ptrRefreshing = false;
  var ptrThresholdCrossed = false;
  var ptrTimer = null;

  var toastY = new Spring(120, PRESETS.toast);
  var toastAlpha = new Spring(0, PRESETS.heroUnit);
  var toastOpen = false;
  var toastTimerStart = 0;
  var toastDuration = 0;
  var toastOnUndo = null;

  // Hero / Detail active state
  var heroMode = 'closed'; // 'closed' | 'opening' | 'open' | 'dragging' | 'closing'
  var activeEntries = getVisibleEntries();
  var currentIndex = 0;
  var activePhotoId = null;
  var hiddenTileId = null;
  var chromeVisible = true;
  var detailReturnFocusId = null;
  var lastTapTime = 0;
  var lastTapX = 0, lastTapY = 0;
  var singleTapTimer = null;

  // Seamless catch blend parameters when interrupting mid-flight hero open/close
  var heroCatchOffsetScale = 0;
  var heroCatchOffsetBackdrop = 0;
  var heroCatchOffsetCrop = 0;
  var heroCatchAnchorX = 0;
  var heroCatchAnchorY = 0;
  var heroCatchStartPtrX = 0;
  var heroCatchStartPtrY = 0;

  // Multi-touch pointer tracking in detail stage
  var detailPointers = new Map();
  var detailIntent = 'none'; // 'none' | 'pending' | 'pager' | 'pan' | 'pinch' | 'dismiss'
  var detailStartX = 0, detailStartY = 0;
  var detailLastX = 0, detailLastY = 0;
  var detailMoved = false;
  var detailDownTime = 0;
  var pinchRawScale = 1;
  var pinchPrevDist = 0;
  var pinchPrevMidX = 0, pinchPrevMidY = 0;
  var lastWheelPagerTimer = null;
  var wheelPagerActive = false;

  // Bottom sheet drag tracking
  var sheetPtrId = null;
  var sheetStartX = 0, sheetStartY = 0;
  var sheetPrevY = 0;
  var sheetForceDrag = false;
  var sheetLastPhase = 'drag'; // 'drag' | 'scroll'
  var sheetMoved = false;
  var sheetWheelTimer = null;

  // Reorder drag state
  var tileSprings = new Map(); // id -> { ox: Spring, oy: Spring }
  var tileEls = new Map();
  var reorderTimer = null;
  var reorderPressId = null;
  var reorderActive = false;
  var reorderId = null;
  var reorderStartX = 0, reorderStartY = 0;
  var reorderPtrId = null;
  var reorderLastPtrX = 0, reorderLastPtrY = 0;
  var reorderGrabOffsetX = 0, reorderGrabOffsetY = 0;
  var reorderScale = new Spring(1, PRESETS.reorder);
  var reorderX = new Spring(0, PRESETS.reorder);
  var reorderY = new Spring(0, PRESETS.reorder);
  var reorderAutoScrollVel = 0;
  var reorderKeyGrabId = null;
  var tileJustReordered = false;

  // Diary row swipe state
  var rowStates = new Map(); // id -> { el, wrap, delBtn, x: Spring, h: Spring, naturalH, open, removed, alpha: Spring }
  var openRowId = null;
  var swipePtrId = null;
  var swipeRowId = null;
  var swipeStartX = 0, swipeStartY = 0;
  var swipeStartOffset = 0;
  var swipeLocked = 'none'; // 'none' | 'x' | 'y'
  var undoStack = [];

  // Pull-to-refresh drag state
  var ptrPtrId = null;
  var ptrStartX = 0, ptrStartY = 0;
  var ptrStartPull = 0;
  var ptrDragging = false;
  var ptrScroller = null;

  // Frame loop & telemetry
  var rafId = null;
  var lastFrameTime = 0;
  var frameMsHistory = [];
  var lastFrameMs = 16.6;
  var maxFrameMs = 16.6;
  var frameHooks = [];
  var inspectActive = false;

  function reduced() {
    return P.prefersReducedMotion();
  }

  function updateReducedUi() {
    var r = reduced();
    appEl.classList.toggle('reduced-motion', r);
    btnReduce.setAttribute('aria-pressed', String(r));
  }

  function ensureLoop() {
    if (rafId !== null) return;
    lastFrameTime = performance.now();
    rafId = requestAnimationFrame(tick);
  }

  function setGestureState(st, axis) {
    gestureState = st;
    if (axis !== undefined) lockedAxis = axis;
    else if (st === 'idle') lockedAxis = 'none';
  }

  function localCoords(clientX, clientY) {
    var r = appEl.getBoundingClientRect();
    return { x: clientX - r.left, y: clientY - r.top };
  }

  function formatTimeNow() {
    var d = new Date();
    return String(d.getHours()).padStart(2, '0') + ':' +
      String(d.getMinutes()).padStart(2, '0') + ':' +
      String(d.getSeconds()).padStart(2, '0');
  }

  // --- BUILD INITIAL DOM ---
  function buildTripChips() {
    var trips = ['전체'];
    data.ENTRIES.forEach(function (e) {
      if (trips.indexOf(e.trip) === -1) trips.push(e.trip);
    });
    tripChipsEl.innerHTML = '';
    trips.forEach(function (trip) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'trip-chip' + (trip === activeTripFilter ? ' active' : '');
      btn.textContent = trip;
      btn.addEventListener('click', function () {
        if (activeTripFilter === trip) return;
        activeTripFilter = trip;
        audio.tick();
        Array.prototype.forEach.call(tripChipsEl.children, function (c) {
          c.classList.toggle('active', c.textContent === trip);
        });
        renderGrid();
      });
      tripChipsEl.appendChild(btn);
    });
  }

  function getOrCreateTileSpring(id) {
    if (!tileSprings.has(id)) {
      tileSprings.set(id, {
        ox: new Spring(0, PRESETS.slotShift),
        oy: new Spring(0, PRESETS.slotShift)
      });
    }
    return tileSprings.get(id);
  }

  function renderGrid() {
    activeEntries = getVisibleEntries();
    photoGrid.innerHTML = '';
    tileEls.clear();
    var frag = document.createDocumentFragment();
    activeEntries.forEach(function (entry) {
      var tile = document.createElement('div');
      tile.className = 'photo-tile' + (entry.id === hiddenTileId ? ' is-hero-hidden' : '');
      tile.setAttribute('role', 'listitem');
      tile.setAttribute('tabindex', '0');
      tile.setAttribute('data-id', entry.id);
      tile.setAttribute('aria-label', entry.location + ' · ' + entry.title);

      var img = document.createElement('img');
      img.alt = entry.title;
      img.decoding = 'async';
      img.src = art.getThumbnailUrl(entry);
      tile.appendChild(img);

      var loc = document.createElement('div');
      loc.className = 'tile-loc';
      loc.textContent = entry.location;
      tile.appendChild(loc);

      tileEls.set(entry.id, tile);
      getOrCreateTileSpring(entry.id);
      frag.appendChild(tile);
    });
    photoGrid.appendChild(frag);
    headerSub.textContent = '사진 ' + activeEntries.length + '장 · ' + (activeTripFilter === '전체' ? '8개의 여행' : activeTripFilter);
  }

  function renderDiaryList() {
    diaryList.innerHTML = '';
    rowStates.clear();
    var entries = getVisibleDiaryEntries();
    var frag = document.createDocumentFragment();
    entries.forEach(function (entry) {
      var wrap = document.createElement('div');
      wrap.className = 'diary-row-wrap';
      wrap.setAttribute('role', 'listitem');
      wrap.setAttribute('data-id', entry.id);

      var bg = document.createElement('div');
      bg.className = 'diary-row-bg';
      var delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'diary-delete-btn';
      delBtn.setAttribute('aria-label', entry.title + ' 삭제');
      delBtn.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 14H6L5 6"/></svg><span>삭제</span>';
      delBtn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        deleteDiaryRow(entry.id);
      });
      bg.appendChild(delBtn);

      var row = document.createElement('div');
      row.className = 'diary-row';
      row.setAttribute('tabindex', '0');
      row.setAttribute('data-id', entry.id);

      var img = document.createElement('img');
      img.className = 'diary-thumb';
      img.src = art.getThumbnailUrl(entry);
      img.alt = entry.title;
      row.appendChild(img);

      var body = document.createElement('div');
      body.className = 'diary-body';
      body.innerHTML =
        '<div class="diary-meta"><span class="diary-badge">' + entry.trip + '</span><span>·</span><span>' + entry.shortDate + '</span><span>·</span><span>' + entry.weatherLabel + '</span></div>' +
        '<h3 class="diary-title">' + entry.title + '</h3>' +
        '<p class="diary-excerpt">' + entry.excerpt + '</p>';
      row.appendChild(body);

      wrap.appendChild(bg);
      wrap.appendChild(row);
      frag.appendChild(wrap);

      rowStates.set(entry.id, {
        id: entry.id,
        wrap: wrap,
        el: row,
        delBtn: delBtn,
        x: new Spring(0, PRESETS.swipe),
        h: new Spring(104, PRESETS.collapse),
        alpha: new Spring(1, PRESETS.heroUnit),
        naturalH: 104,
        open: false,
        removed: false
      });
    });
    diaryList.appendChild(frag);
    updateDiaryEndNote();
    requestAnimationFrame(function () {
      rowStates.forEach(function (rs) {
        if (!rs.removed && rs.wrap.offsetHeight > 0) {
          rs.naturalH = rs.wrap.offsetHeight;
          rs.h.set(rs.naturalH);
        }
      });
    });
  }

  function updateDiaryEndNote() {
    var count = getVisibleDiaryEntries().length;
    diaryEndNote.textContent = count > 0 ? count + '편의 일기가 이어져 있어요.' : '모든 일기를 정리했어요. 되돌리기로 복구할 수 있어요.';
  }

  // --- TAB SWITCHING ---
  function switchTab(tab) {
    if (activeTab === tab) return;
    closeOpenSwipeRow(null);
    activeTab = tab;
    audio.tick();
    var isGrid = tab === 'grid';
    viewGrid.classList.toggle('view-active', isGrid);
    viewGrid.setAttribute('aria-hidden', String(!isGrid));
    viewDiary.classList.toggle('view-active', !isGrid);
    viewDiary.setAttribute('aria-hidden', String(isGrid));
    tabGridBtn.classList.toggle('active', isGrid);
    tabGridBtn.setAttribute('aria-selected', String(isGrid));
    tabDiaryBtn.classList.toggle('active', !isGrid);
    tabDiaryBtn.setAttribute('aria-selected', String(!isGrid));
    if (reduced()) {
      tabX.set(isGrid ? 0 : 98);
      applyTabTransform();
    } else {
      tabX.to(isGrid ? 0 : 98, { preset: PRESETS.pager });
      ensureLoop();
    }
    if (!isGrid) {
      requestAnimationFrame(function () {
        rowStates.forEach(function (rs) {
          if (!rs.removed && rs.wrap.offsetHeight > 20 && rs.naturalH !== rs.wrap.offsetHeight) {
            rs.naturalH = rs.wrap.offsetHeight;
            rs.h.set(rs.naturalH);
          }
        });
      });
    }
  }

  function applyTabTransform() {
    tabIndicator.style.transform = 'translate3d(' + tabX.value.toFixed(2) + 'px,0,0)';
  }

  tabGridBtn.addEventListener('click', function () { switchTab('grid'); });
  tabDiaryBtn.addEventListener('click', function () { switchTab('diary'); });

  // --- TOAST (Interruptible Spring + Progress Bar) ---
  function showToast(msg, opts) {
    opts = opts || {};
    toastMsg.textContent = msg;
    toastAction.textContent = opts.actionLabel || '실행 취소';
    toastAction.hidden = !opts.onAction;
    toastOnUndo = opts.onAction || null;
    toastDuration = opts.duration || 4200;
    toastTimerStart = performance.now();
    toastOpen = true;
    toastEl.classList.add('is-open');
    toastEl.setAttribute('aria-hidden', 'false');
    if (reduced()) {
      toastY.set(0);
      toastAlpha.set(1);
      applyToastTransform();
    } else {
      toastY.to(0, { preset: PRESETS.toast });
      toastAlpha.to(1, { preset: PRESETS.heroUnit });
    }
    ensureLoop();
  }

  function hideToast() {
    toastOpen = false;
    toastOnUndo = null;
    toastEl.classList.remove('is-open');
    toastEl.setAttribute('aria-hidden', 'true');
    if (reduced()) {
      toastY.set(120);
      toastAlpha.set(0);
      applyToastTransform();
    } else {
      toastY.to(120, { preset: PRESETS.heroClose });
      toastAlpha.to(0, { preset: PRESETS.heroUnit });
      ensureLoop();
    }
  }

  function applyToastTransform() {
    toastEl.style.transform = 'translate3d(0,' + toastY.value.toFixed(2) + 'px,0)';
    toastEl.style.opacity = clamp(toastAlpha.value, 0, 1).toFixed(3);
  }

  toastAction.addEventListener('click', function () {
    var fn = toastOnUndo;
    hideToast();
    if (fn) fn();
  });

  // --- HERO & DETAIL TRANSITION ---
  function getTileLocalRect(photoId) {
    var el = tileEls.get(photoId);
    if (!el) return null;
    var tr = el.getBoundingClientRect();
    var ar = appEl.getBoundingClientRect();
    var scRect = gridScroller.getBoundingClientRect();
    var visible =
      activeTab === 'grid' &&
      tr.width > 0 &&
      tr.height > 0 &&
      tr.bottom > scRect.top + 48 &&
      tr.top < scRect.bottom - 52;
    return {
      x: tr.left - ar.left,
      y: tr.top - ar.top,
      w: tr.width,
      h: tr.height,
      cx: tr.left - ar.left + tr.width / 2,
      cy: tr.top - ar.top + tr.height / 2,
      visible: visible,
      isAbove: tr.bottom <= scRect.top + 48
    };
  }

  function getHeroTargetForTile(entry, tileRect) {
    var fit = getHeroFitBox(entry);
    var scale = Math.max(tileRect.w / fit.w, tileRect.h / fit.h);
    return {
      tx: tileRect.cx - fit.cx,
      ty: tileRect.cy - fit.cy,
      scale: scale,
      fit: fit
    };
  }

  function setHiddenTile(id) {
    if (hiddenTileId && tileEls.has(hiddenTileId)) {
      tileEls.get(hiddenTileId).classList.remove('is-hero-hidden');
    }
    hiddenTileId = id;
    if (hiddenTileId && tileEls.has(hiddenTileId)) {
      tileEls.get(hiddenTileId).classList.add('is-hero-hidden');
    }
  }

  function setSlideImage(slot, entry) {
    var img = slideImgs[slot];
    if (!entry) {
      img.style.visibility = 'hidden';
      img.removeAttribute('src');
      return;
    }
    var fit = getHeroFitBox(entry);
    img.style.visibility = 'visible';
    img.style.width = fit.w.toFixed(1) + 'px';
    img.style.height = fit.h.toFixed(1) + 'px';
    img.style.left = fit.x.toFixed(1) + 'px';
    img.style.top = fit.y.toFixed(1) + 'px';
    img.alt = entry.title;
    var thumb = art.getThumbnailUrl(entry);
    if (img.getAttribute('data-id') !== entry.id) {
      img.setAttribute('data-id', entry.id);
      img.src = thumb;
      // Upgrade seamlessly to crisp 1080px canvas render
      setTimeout(function () {
        if (img.getAttribute('data-id') === entry.id) {
          img.src = art.getHiResUrl(entry);
        }
      }, slot === 'curr' ? 16 : 60);
    }
  }

  function updateHeroCardImage(entry) {
    var fit = getHeroFitBox(entry);
    heroCard.style.width = fit.w.toFixed(1) + 'px';
    heroCard.style.height = fit.h.toFixed(1) + 'px';
    heroCard.style.left = fit.x.toFixed(1) + 'px';
    heroCard.style.top = fit.y.toFixed(1) + 'px';
    if (heroImg.getAttribute('data-id') !== entry.id) {
      heroImg.setAttribute('data-id', entry.id);
      heroImg.src = art.getHiResUrl(entry);
    }
  }

  function refreshSlides() {
    var curr = activeEntries[currentIndex];
    var prev = currentIndex > 0 ? activeEntries[currentIndex - 1] : null;
    var next = currentIndex < activeEntries.length - 1 ? activeEntries[currentIndex + 1] : null;
    setSlideImage('prev', prev);
    setSlideImage('curr', curr);
    setSlideImage('next', next);
    if (curr) {
      activePhotoId = curr.id;
      updateDetailUI(curr);
      art.preloadNeighbors(activeEntries, currentIndex);
    }
  }

  function updateDetailUI(entry) {
    detailTrip.textContent = entry.trip;
    detailIndex.textContent = (currentIndex + 1) + ' / ' + activeEntries.length;
    var liked = isLiked(entry);
    btnLikeDetail.classList.toggle('is-liked', liked);
    btnLikeDetail.setAttribute('aria-pressed', String(liked));

    sheetMetaLine.textContent = entry.dateLabel + ' · ' + entry.location;
    sheetTitle.textContent = entry.title;
    sheetBadges.innerHTML =
      '<span class="sheet-badge">' + entry.region + '</span>' +
      '<span class="sheet-badge">' + entry.timeLabel + '</span>' +
      '<span class="sheet-badge">' + entry.weatherLabel + ' ' + entry.temp + '</span>' +
      '<span class="sheet-badge">' + entry.trip + '</span>';

    sheetStory.innerHTML = entry.story.map(function (p) {
      return '<p>' + p + '</p>';
    }).join('');
    sheetNotes.textContent = entry.notes;
    sheetCamera.textContent = entry.camera;
    sheetCoords.textContent = entry.coords;
    sheetMood.textContent = entry.mood;
    sheetTags.innerHTML = entry.tags.map(function (t) {
      return '<span class="sheet-tag">#' + t + '</span>';
    }).join('');

    // Same trip related memories
    var related = activeEntries.filter(function (e) {
      return e.trip === entry.trip && e.id !== entry.id;
    }).slice(0, 3);
    sheetRelatedRow.innerHTML = '';
    related.forEach(function (rel) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'related-thumb-btn';
      btn.innerHTML = '<img src="' + art.getThumbnailUrl(rel) + '" alt=""><span>' + rel.location + '</span>';
      btn.addEventListener('click', function () {
        var idx = activeEntries.findIndex(function (x) { return x.id === rel.id; });
        if (idx !== -1) jumpToPhotoIndex(idx);
      });
      sheetRelatedRow.appendChild(btn);
    });

    // Reset sheet inner scroll smoothly when switching photos
    innerScrollY.set(0);
    innerMomentumVel = 0;
    requestAnimationFrame(measureSheetScrollMax);
  }

  function measureSheetScrollMax() {
    var vpH = sheetScrollViewport.clientHeight;
    var inH = sheetScrollInner.scrollHeight;
    innerScrollMax = Math.max(0, inH - vpH);
  }

  function jumpToPhotoIndex(idx) {
    if (idx < 0 || idx >= activeEntries.length || idx === currentIndex) return;
    currentIndex = idx;
    zoomScale.set(1);
    panX.set(0);
    panY.set(0);
    pagerOffset.set(0);
    refreshSlides();
    layoutDetailSlides();
    if (heroMode === 'open') updateHeroCardImage(activeEntries[currentIndex]);
  }

  function openPhoto(photoId, fromList) {
    if (tileJustReordered) {
      tileJustReordered = false;
      return;
    }
    var list = fromList ? activeEntries : getVisibleEntries();
    if (!fromList) activeEntries = list;
    var idx = activeEntries.findIndex(function (e) { return e.id === photoId; });
    if (idx === -1) {
      activeTripFilter = '전체';
      buildTripChips();
      renderGrid();
      activeEntries = getVisibleEntries();
      idx = activeEntries.findIndex(function (e) { return e.id === photoId; });
      if (idx === -1) return;
    }

    var entry = activeEntries[idx];
    var catching = heroMode === 'closing' && activePhotoId === photoId;
    currentIndex = idx;
    activePhotoId = photoId;
    detailReturnFocusId = photoId;
    chromeVisible = true;
    activeDetent = 'peek';
    audio.open();
    audio.unlock();

    zoomScale.set(1);
    panX.set(0);
    panY.set(0);
    pagerOffset.set(0);
    innerScrollY.set(0);
    innerMomentumVel = 0;

    refreshSlides();
    updateHeroCardImage(entry);
    detailOverlay.classList.add('is-visible');
    detailOverlay.setAttribute('aria-hidden', 'false');

    if (reduced()) {
      setHiddenTile(null);
      heroMode = 'opening';
      heroTx.set(0);
      heroTy.set(0);
      heroScale.set(1);
      heroCrop.set(0);
      heroAlpha.set(1);
      heroBackdrop.set(0);
      heroBackdrop.to(1, { preset: { k: 500, c: 45, m: 1, precision: 0.005, vPrecision: 0.05 } });
      reducedFade.set(0);
      reducedFade.to(1, { preset: { k: 500, c: 45, m: 1, precision: 0.005, vPrecision: 0.05 } });
      chromeOpacity.set(0);
      chromeOpacity.to(1, { preset: PRESETS.heroUnit });
      sheetY.set(sheetDetentY('peek'));
      pagerViewport.style.opacity = '0';
      heroCard.style.opacity = '0';
      setGestureState('hero-open', 'none');
      applyAllDetailTransforms();
      ensureLoop();
      return;
    }

    setHiddenTile(photoId);
    pagerViewport.style.opacity = '0';
    heroCard.style.opacity = '1';
    heroAlpha.set(1);
    reducedFade.set(1);

    if (!catching) {
      var rect = getTileLocalRect(photoId);
      if (rect && rect.visible) {
        var start = getHeroTargetForTile(entry, rect);
        heroTx.set(start.tx, 0);
        heroTy.set(start.ty, 0);
        heroScale.set(start.scale, 0);
        heroCrop.set(1, 0);
        heroBackdrop.set(0, 0);
      } else {
        // Opening from Diary tab or offscreen tile: clean gentle zoom-in from center
        heroTx.set(0, 0);
        heroTy.set(36, 0);
        heroScale.set(0.84, 0);
        heroCrop.set(0, 0);
        heroBackdrop.set(0, 0);
      }
      sheetY.set(viewH + 30);
    }

    heroMode = 'opening';
    setGestureState('hero-open', 'none');
    heroTx.to(0, { preset: PRESETS.heroOpen });
    heroTy.to(0, { preset: PRESETS.heroOpen });
    heroScale.to(1, { preset: PRESETS.heroScale });
    heroCrop.to(0, { preset: PRESETS.heroUnit });
    heroBackdrop.to(1, { preset: PRESETS.heroUnit });
    chromeOpacity.to(1, { preset: PRESETS.heroUnit });
    sheetY.to(sheetDetentY('peek'), { preset: PRESETS.sheet });

    applyAllDetailTransforms();
    ensureLoop();
  }

  function closePhoto(vx, vy) {
    if (heroMode === 'closed') return;
    vx = vx || 0;
    vy = vy || 0;
    var entry = activeEntries[currentIndex];
    if (!entry) return;
    audio.close();

    // Collapse sheet away cleanly
    activeDetent = 'peek';
    diarySheet.dataset.detent = 'peek';
    diarySheet.setAttribute('aria-expanded', 'false');
    sheetDetentChip.textContent = '요약';

    if (reduced()) {
      heroMode = 'closing';
      setGestureState('hero-return', 'none');
      heroBackdrop.to(0, { preset: { k: 560, c: 48, m: 1, precision: 0.005, vPrecision: 0.05 } });
      reducedFade.to(0, { preset: { k: 560, c: 48, m: 1, precision: 0.005, vPrecision: 0.05 } });
      chromeOpacity.to(0, { preset: PRESETS.heroUnit });
      sheetY.set(viewH + 30);
      ensureLoop();
      return;
    }

    // Ensure hero card mirrors the current active slide's exact visual position
    if (heroMode === 'open') {
      updateHeroCardImage(entry);
      heroTx.set(pagerOffset.value + panX.value, vx);
      heroTy.set(panY.value, vy);
      heroScale.set(zoomScale.value, 0);
      heroCrop.set(0, 0);
      heroBackdrop.set(1, 0);
      heroAlpha.set(1, 0);
    } else {
      updateHeroCardImage(entry);
    }

    setHiddenTile(entry.id);
    pagerViewport.style.opacity = '0';
    heroCard.style.opacity = String(clamp(heroAlpha.value, 0, 1));
    heroMode = 'closing';
    setGestureState('hero-return', 'none');

    var rect = getTileLocalRect(entry.id);
    if (rect && rect.visible) {
      var target = getHeroTargetForTile(entry, rect);
      heroTx.to(target.tx, { velocity: vx, preset: PRESETS.heroClose });
      heroTy.to(target.ty, { velocity: vy, preset: PRESETS.heroClose });
      heroScale.to(target.scale, { preset: PRESETS.heroScale });
      heroCrop.to(1, { preset: PRESETS.heroUnit });
      heroAlpha.to(1, { preset: PRESETS.heroUnit });
    } else {
      // Original tile is offscreen (scrolled away or on diary tab): graceful bounded edge fade-out!
      var driftX = clamp(heroTx.value + vx * 0.08, -viewW * 0.25, viewW * 0.25);
      var edgeY = rect ? (rect.isAbove ? -viewH * 0.26 : viewH * 0.32) : viewH * 0.2;
      if (Math.abs(vy) > 400) edgeY = clamp(heroTy.value + vy * 0.16, -viewH * 0.36, viewH * 0.38);
      heroTx.to(driftX, { velocity: vx, preset: PRESETS.heroClose });
      heroTy.to(edgeY, { velocity: vy, preset: PRESETS.heroClose });
      heroScale.to(Math.min(heroScale.value, 0.56), { preset: PRESETS.heroScale });
      heroCrop.to(0.25, { preset: PRESETS.heroUnit });
      heroAlpha.to(0, { preset: { k: 340, c: 37, m: 1, precision: 0.005, vPrecision: 0.05 } });
    }

    heroBackdrop.to(0, { preset: { k: 420, c: 40, m: 1, precision: 0.004, vPrecision: 0.04 } });
    chromeOpacity.to(0, { preset: PRESETS.heroUnit });
    sheetY.to(viewH + 30, { velocity: Math.max(0, vy * 0.4), preset: PRESETS.heroClose });
    ensureLoop();
  }

  function finishClose() {
    heroMode = 'closed';
    setHiddenTile(null);
    detailOverlay.classList.remove('is-visible');
    detailOverlay.setAttribute('aria-hidden', 'true');
    heroCard.style.opacity = '0';
    pagerViewport.style.opacity = '0';
    heroTx.set(0);
    heroTy.set(0);
    heroScale.set(1);
    heroCrop.set(0);
    heroBackdrop.set(0);
    heroAlpha.set(0);
    zoomScale.set(1);
    panX.set(0);
    panY.set(0);
    pagerOffset.set(0);
    setGestureState('idle', 'none');
    if (detailReturnFocusId && tileEls.has(detailReturnFocusId) && activeTab === 'grid') {
      tileEls.get(detailReturnFocusId).focus({ preventScroll: true });
    }
  }

  function rebasePagerIfNeeded() {
    while (pagerOffset.value <= -SLIDE_STEP * 0.5 && currentIndex < activeEntries.length - 1) {
      currentIndex++;
      pagerOffset.value += SLIDE_STEP;
      pagerOffset.target += SLIDE_STEP;
      zoomScale.set(1);
      panX.set(0);
      panY.set(0);
      refreshSlides();
      if (heroMode === 'open') updateHeroCardImage(activeEntries[currentIndex]);
    }
    while (pagerOffset.value >= SLIDE_STEP * 0.5 && currentIndex > 0) {
      currentIndex--;
      pagerOffset.value -= SLIDE_STEP;
      pagerOffset.target -= SLIDE_STEP;
      zoomScale.set(1);
      panX.set(0);
      panY.set(0);
      refreshSlides();
      if (heroMode === 'open') updateHeroCardImage(activeEntries[currentIndex]);
    }
  }

  function getMaxPanBounds(entry, scale) {
    if (!entry || scale <= 1.001) return { maxX: 0, maxY: 0 };
    var fit = getHeroFitBox(entry);
    var overflowX = Math.max(0, (fit.w * scale - viewW) / 2);
    var overflowY = Math.max(0, (fit.h * scale - (viewH - 60)) / 2);
    return { maxX: overflowX, maxY: overflowY };
  }

  function toggleDoubleTapZoom(lx, ly) {
    var entry = activeEntries[currentIndex];
    if (!entry) return;
    var fit = getHeroFitBox(entry);
    if (zoomScale.target > 1.05 || zoomScale.value > 1.05) {
      if (reduced()) {
        zoomScale.set(1);
        panX.set(0);
        panY.set(0);
        layoutDetailSlides();
      } else {
        zoomScale.to(1, { preset: PRESETS.zoom });
        panX.to(0, { preset: PRESETS.zoomPan });
        panY.to(0, { preset: PRESETS.zoomPan });
        ensureLoop();
      }
      audio.tick();
    } else {
      var targetScale = 2.6;
      var fx = lx - fit.cx;
      var fy = ly - fit.cy;
      var bounds = getMaxPanBounds(entry, targetScale);
      var targetX = clamp(-fx * (targetScale - 1), -bounds.maxX, bounds.maxX);
      var targetY = clamp(-fy * (targetScale - 1), -bounds.maxY, bounds.maxY);
      if (reduced()) {
        zoomScale.set(targetScale);
        panX.set(targetX);
        panY.set(targetY);
        layoutDetailSlides();
      } else {
        zoomScale.to(targetScale, { preset: PRESETS.zoom });
        panX.to(targetX, { preset: PRESETS.zoomPan });
        panY.to(targetY, { preset: PRESETS.zoomPan });
        ensureLoop();
      }
      audio.open();
    }
  }

  function applyHeroCardTransform() {
    var entry = activeEntries[currentIndex];
    if (!entry) return;
    var fit = getHeroFitBox(entry);
    var s = Math.max(0.05, heroScale.value);
    var crop = clamp(heroCrop.value, 0, 1);
    var visW = lerp(fit.w, Math.min(fit.w, fit.h), crop);
    var visH = lerp(fit.h, Math.min(fit.w, fit.h), crop);
    var ix = Math.max(0, (fit.w - visW) / 2);
    var iy = Math.max(0, (fit.h - visH) / 2);
    var rad = lerp(0, 8 / s, crop);

    heroCard.style.transform =
      'translate3d(' + heroTx.value.toFixed(2) + 'px,' + heroTy.value.toFixed(2) + 'px,0) scale(' + s.toFixed(4) + ')';
    heroCard.style.clipPath =
      'inset(' + iy.toFixed(1) + 'px ' + ix.toFixed(1) + 'px ' + iy.toFixed(1) + 'px ' + ix.toFixed(1) + 'px round ' + rad.toFixed(1) + 'px)';
    heroCard.style.opacity = heroMode === 'open' ? '0' : clamp(heroAlpha.value, 0, 1).toFixed(3);
  }

  function layoutDetailSlides() {
    var ox = pagerOffset.value;
    slideEls.prev.style.transform = 'translate3d(' + (ox - SLIDE_STEP).toFixed(2) + 'px,0,0)';
    slideEls.curr.style.transform = 'translate3d(' + ox.toFixed(2) + 'px,0,0)';
    slideEls.next.style.transform = 'translate3d(' + (ox + SLIDE_STEP).toFixed(2) + 'px,0,0)';

    if (reduced() && heroMode === 'open') {
      pagerViewport.style.opacity = clamp(reducedFade.value, 0, 1).toFixed(3);
    }

    var zs = Math.max(0.5, zoomScale.value);
    slideImgs.curr.style.transform =
      'translate3d(' + panX.value.toFixed(2) + 'px,' + panY.value.toFixed(2) + 'px,0) scale(' + zs.toFixed(4) + ')';
    slideImgs.prev.style.transform = 'translate3d(0,0,0) scale(1)';
    slideImgs.next.style.transform = 'translate3d(0,0,0) scale(1)';
  }

  function applySheetTransforms() {
    var sy = sheetY.value;
    diarySheet.style.transform = 'translate3d(0,' + sy.toFixed(2) + 'px,0)';
    var fullY = sheetDetentY('full');
    var peekY = sheetDetentY('peek');
    var expandRatio = clamp((peekY - sy) / Math.max(1, peekY - fullY), 0, 1);
    diarySheet.style.opacity = heroMode === 'closed' ? '0' : (reduced() ? clamp(reducedFade.value, 0, 1).toFixed(3) : '1');
    sheetScrollInner.style.transform = 'translate3d(0,' + (-innerScrollY.value).toFixed(2) + 'px,0)';

    // Subtle photo dim when sheet expands over the photo
    if (heroMode === 'open') {
      pagerViewport.style.filter = expandRatio > 0.08
        ? 'brightness(' + (1 - expandRatio * 0.36).toFixed(3) + ')'
        : 'none';
    } else {
      pagerViewport.style.filter = 'none';
    }
  }

  function applyAllDetailTransforms() {
    detailBackdrop.style.opacity = clamp(heroBackdrop.value, 0, 1).toFixed(3);
    var headerAlpha = chromeVisible ? clamp(chromeOpacity.value, 0, 1) : 0;
    detailHeader.style.opacity = (heroMode === 'closed' ? 0 : headerAlpha).toFixed(3);
    if (reduced() && heroMode !== 'closed') {
      pagerViewport.style.opacity = clamp(reducedFade.value, 0, 1).toFixed(3);
    }
    applyHeroCardTransform();
    layoutDetailSlides();
    applySheetTransforms();
  }

  function setDetentLabel(name) {
    activeDetent = name;
    diarySheet.dataset.detent = name;
    diarySheet.setAttribute('aria-expanded', String(name !== 'peek'));
    sheetDetentChip.textContent = name === 'full' ? '전체' : name === 'half' ? '절반' : '요약';
  }

  function snapSheetToDetent(name, vy) {
    setDetentLabel(name);
    var targetY = sheetDetentY(name);
    if (reduced()) {
      sheetY.set(targetY);
      applySheetTransforms();
    } else {
      sheetY.to(targetY, { velocity: vy || 0, preset: PRESETS.sheet });
      ensureLoop();
    }
    audio.detent();
    if (name !== 'full' && innerScrollY.value > 0) {
      innerMomentumVel = 0;
      innerScrollY.to(0, { preset: PRESETS.sheetScroll });
      ensureLoop();
    }
  }

  // --- DETAIL VIEWER GESTURE HANDLERS ---
  function beginHeroCatch(pt, vxInit, vyInit) {
    var entry = activeEntries[currentIndex];
    if (!entry) return;
    heroTx.grab();
    heroTy.grab();
    heroScale.grab();
    heroCrop.grab();
    heroBackdrop.grab();
    heroAlpha.grab();
    var tx = heroTx.value;
    var ty = heroTy.value;
    var sc = heroScale.value;
    var cr = heroCrop.value;
    var bd = heroBackdrop.value;
    heroAlpha.set(1);

    setHiddenTile(entry.id);
    updateHeroCardImage(entry);
    pagerViewport.style.opacity = '0';
    heroCard.style.opacity = '1';

    heroMode = 'dragging';
    heroCatchAnchorX = tx;
    heroCatchAnchorY = ty;
    heroCatchStartPtrX = pt.x;
    heroCatchStartPtrY = pt.y;
    var baseScale = clamp(1 - Math.max(0, ty) / (viewH * 1.4), 0.42, 1);
    var baseBd = clamp(1 - Math.max(0, ty) / (viewH * 0.55), 0.08, 1);
    var baseCrop = clamp(Math.max(0, ty) / (viewH * 0.85), 0, 0.85);
    heroCatchOffsetScale = sc - baseScale;
    heroCatchOffsetBackdrop = bd - baseBd;
    heroCatchOffsetCrop = cr - baseCrop;
    setGestureState('hero-dismiss', 'y');
  }

  function updatePinchGeometry() {
    var pts = Array.from(detailPointers.values());
    if (pts.length < 2) return;
    var a = pts[0], b = pts[1];
    pinchPrevMidX = (a.x + b.x) / 2;
    pinchPrevMidY = (a.y + b.y) / 2;
    pinchPrevDist = Math.max(12, Math.hypot(b.x - a.x, b.y - a.y));
    pinchRawScale = zoomScale.value;
  }

  function onDetailPointerDown(e) {
    if (heroMode === 'closed') return;
    if (e.target.closest('#diary-sheet') || e.target.closest('#detail-header')) return;
    if (singleTapTimer) { clearTimeout(singleTapTimer); singleTapTimer = null; }
    audio.unlock();

    var pt = localCoords(e.clientX, e.clientY);
    detailPointers.set(e.pointerId, { x: pt.x, y: pt.y });
    try { pagerViewport.setPointerCapture(e.pointerId); } catch (err) {}

    // Escalate immediately to 2-finger pinch!
    if (detailPointers.size >= 2) {
      if (heroMode === 'opening' || heroMode === 'closing' || heroMode === 'dragging') {
        heroMode = 'open';
        heroCard.style.opacity = '0';
        pagerViewport.style.opacity = '1';
        heroTx.set(0); heroTy.set(0); heroScale.set(1); heroCrop.set(0); heroBackdrop.set(1);
        setHiddenTile(null);
      }
      pagerOffset.grab();
      zoomScale.grab();
      panX.grab();
      panY.grab();
      detailIntent = 'pinch';
      setGestureState('photo-pinch', 'pinch');
      updatePinchGeometry();
      applyAllDetailTransforms();
      return;
    }

    velTracker.reset();
    velTracker.add(pt.x, pt.y, e.timeStamp || performance.now());
    detailStartX = detailLastX = pt.x;
    detailStartY = detailLastY = pt.y;
    detailMoved = false;
    detailDownTime = e.timeStamp || performance.now();

    // Interrupt mid-flight hero transition instantly!
    if (heroMode === 'opening' || heroMode === 'closing') {
      beginHeroCatch(pt, heroTx.velocity, heroTy.velocity);
      detailIntent = 'dismiss';
      sheetY.to(viewH + 30, { preset: PRESETS.heroClose });
      ensureLoop();
      return;
    }

    // Interrupt mid-flight pager swipe instantly!
    var pagerWasMoving = pagerOffset.active && Math.abs(pagerOffset.value) > 1.5;
    if (pagerWasMoving) {
      pagerOffset.grab();
      rebasePagerIfNeeded();
      detailIntent = 'pager';
      setGestureState('pager-swipe', 'x');
    } else {
      zoomScale.grab();
      panX.grab();
      panY.grab();
      detailIntent = 'pending';
      setGestureState('pending', 'none');
    }
  }

  function onDetailPointerMove(e) {
    if (!detailPointers.has(e.pointerId)) return;
    var pt = localCoords(e.clientX, e.clientY);
    detailPointers.set(e.pointerId, { x: pt.x, y: pt.y });

    // Multi-touch pinch + focal-point pan
    if (detailIntent === 'pinch' && detailPointers.size >= 2) {
      var pts = Array.from(detailPointers.values());
      var midX = (pts[0].x + pts[1].x) / 2;
      var midY = (pts[0].y + pts[1].y) / 2;
      var dist = Math.max(12, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      var ratio = dist / pinchPrevDist;
      pinchRawScale *= ratio;
      var visScale = pinchRawScale < 1
        ? 1 + rubberBand(pinchRawScale - 1, 0.52, 0.55)
        : pinchRawScale > 4
          ? 4 + rubberBand(pinchRawScale - 4, 2.2, 0.55)
          : pinchRawScale;
      visScale = clamp(visScale, 0.55, 5.4);

      var entry = activeEntries[currentIndex];
      var fit = getHeroFitBox(entry);
      var prevScale = Math.max(0.5, zoomScale.value);
      var sRatio = visScale / prevScale;
      var fx = midX - fit.cx;
      var fy = midY - fit.cy;
      var nextPanX = (panX.value - fx) * sRatio + fx + (midX - pinchPrevMidX);
      var nextPanY = (panY.value - fy) * sRatio + fy + (midY - pinchPrevMidY);

      zoomScale.set(visScale);
      panX.set(nextPanX);
      panY.set(nextPanY);

      pinchPrevDist = dist;
      pinchPrevMidX = midX;
      pinchPrevMidY = midY;
      detailMoved = true;
      layoutDetailSlides();
      return;
    }

    var dx = pt.x - detailLastX;
    var dy = pt.y - detailLastY;
    var totalDx = pt.x - detailStartX;
    var totalDy = pt.y - detailStartY;
    detailLastX = pt.x;
    detailLastY = pt.y;

    var v = velTracker.add(pt.x, pt.y, e.timeStamp || performance.now());
    liveVx = v.vx; liveVy = v.vy;

    if (Math.hypot(totalDx, totalDy) > 6) detailMoved = true;

    if (detailIntent === 'pending') {
      if (Math.hypot(totalDx, totalDy) < 8) return;
      if (zoomScale.value > 1.03) {
        detailIntent = 'pan';
        setGestureState('photo-pan', 'xy');
      } else if (Math.abs(totalDx) > Math.abs(totalDy) * 1.15) {
        detailIntent = 'pager';
        setGestureState('pager-swipe', 'x');
      } else if (totalDy > 0 && activeDetent === 'peek') {
        beginHeroCatch({ x: detailStartX, y: detailStartY }, 0, 0);
        detailIntent = 'dismiss';
        sheetY.to(viewH + 30, { preset: PRESETS.heroClose });
        ensureLoop();
      } else if (totalDy < 0 && activeDetent !== 'full') {
        // Swiping up on photo peeks/expands sheet gently!
        detailIntent = 'pager';
        setGestureState('pager-swipe', 'x');
      } else {
        detailIntent = 'pager';
        setGestureState('pager-swipe', 'x');
      }
    }

    if (detailIntent === 'dismiss') {
      var dragDx = pt.x - heroCatchStartPtrX;
      var dragDy = pt.y - heroCatchStartPtrY;
      var rawY = heroCatchAnchorY + dragDy;
      var ty = rawY < 0 ? rubberBand(rawY, viewH * 0.65, 0.35) : rawY;
      var tx = heroCatchAnchorX + dragDx;
      var distBlend = Math.exp(-Math.hypot(dragDx, dragDy) / 140);

      heroTx.set(tx);
      heroTy.set(ty);
      heroScale.set(clamp(1 - Math.max(0, ty) / (viewH * 1.4), 0.42, 1) + heroCatchOffsetScale * distBlend);
      heroBackdrop.set(clamp(1 - Math.max(0, ty) / (viewH * 0.55), 0.08, 1) + heroCatchOffsetBackdrop * distBlend);
      heroCrop.set(clamp(Math.max(0, ty) / (viewH * 0.85), 0, 0.85) + heroCatchOffsetCrop * distBlend);
      applyAllDetailTransforms();
      return;
    }

    if (detailIntent === 'pager') {
      var nextOff = pagerOffset.value + dx;
      var atStart = currentIndex === 0 && nextOff > 0;
      var atEnd = currentIndex === activeEntries.length - 1 && nextOff < 0;
      if (atStart || atEnd) {
        var raw = unrubberBand(pagerOffset.value, viewW * 0.72, 0.55) + dx;
        pagerOffset.set(rubberBand(raw, viewW * 0.72, 0.55));
      } else {
        pagerOffset.set(nextOff);
      }
      rebasePagerIfNeeded();
      layoutDetailSlides();
      return;
    }

    if (detailIntent === 'pan') {
      var entry = activeEntries[currentIndex];
      var bounds = getMaxPanBounds(entry, zoomScale.value);

      // Vertical pan with rubber-band resistance at top/bottom bounds
      var rawPY = panY.value + dy;
      if (rawPY > bounds.maxY) {
        var uTop = unrubberBand(panY.value - bounds.maxY, 160, 0.55) + dy;
        panY.set(bounds.maxY + rubberBand(uTop, 160, 0.55));
      } else if (rawPY < -bounds.maxY) {
        var uBot = unrubberBand(panY.value + bounds.maxY, 160, 0.55) + dy;
        panY.set(-bounds.maxY + rubberBand(uBot, 160, 0.55));
      } else {
        panY.set(rawPY);
      }

      // Horizontal pan with SEAMLESS edge overflow into pagerOffset!
      if (Math.abs(pagerOffset.value) > 0.5) {
        var proposedOff = pagerOffset.value + dx;
        if ((pagerOffset.value > 0 && proposedOff <= 0) || (pagerOffset.value < 0 && proposedOff >= 0)) {
          var remain = proposedOff;
          pagerOffset.set(0);
          panX.set(clamp(panX.value + remain, -bounds.maxX, bounds.maxX));
        } else {
          var edgeA = currentIndex === 0 && proposedOff > 0;
          var edgeB = currentIndex === activeEntries.length - 1 && proposedOff < 0;
          pagerOffset.set(edgeA || edgeB ? rubberBand(unrubberBand(pagerOffset.value, viewW * 0.72, 0.55) + dx, viewW * 0.72, 0.55) : proposedOff);
        }
      } else {
        var rawPX = panX.value + dx;
        if (rawPX > bounds.maxX) {
          var overR = rawPX - bounds.maxX;
          panX.set(bounds.maxX);
          pagerOffset.set(currentIndex === 0 ? rubberBand(overR, viewW * 0.72, 0.55) : overR);
          setGestureState('pager-swipe', 'x');
        } else if (rawPX < -bounds.maxX) {
          var overL = rawPX + bounds.maxX;
          panX.set(-bounds.maxX);
          pagerOffset.set(currentIndex === activeEntries.length - 1 ? rubberBand(overL, viewW * 0.72, 0.55) : overL);
          setGestureState('pager-swipe', 'x');
        } else {
          panX.set(rawPX);
          setGestureState('photo-pan', 'xy');
        }
      }
      rebasePagerIfNeeded();
      layoutDetailSlides();
    }
  }

  function onDetailPointerUp(e) {
    if (!detailPointers.has(e.pointerId)) return;
    var pt = localCoords(e.clientX, e.clientY);
    detailPointers.delete(e.pointerId);

    // Dropping from 2 fingers to 1 seamlessly continues panning without jumping!
    if (detailIntent === 'pinch' && detailPointers.size === 1) {
      var remain = Array.from(detailPointers.values())[0];
      detailLastX = detailStartX = remain.x;
      detailLastY = detailStartY = remain.y;
      detailIntent = 'pan';
      setGestureState('photo-pan', 'xy');
      return;
    }

    if (detailPointers.size > 0) return;

    var v = velTracker.get(e.timeStamp || performance.now());
    var vx = v.vx, vy = v.vy;
    liveVx = vx; liveVy = vy;

    // Tap / double-tap detection
    if (!detailMoved && (detailIntent === 'pending' || detailIntent === 'dismiss') && (e.timeStamp - detailDownTime) < 280) {
      if (heroMode === 'dragging') {
        // Re-snap open cleanly if user just tapped mid-flight
        heroMode = 'opening';
        heroTx.to(0, { preset: PRESETS.heroOpen });
        heroTy.to(0, { preset: PRESETS.heroOpen });
        heroScale.to(1, { preset: PRESETS.heroScale });
        heroCrop.to(0, { preset: PRESETS.heroUnit });
        heroBackdrop.to(1, { preset: PRESETS.heroUnit });
        sheetY.to(sheetDetentY(activeDetent), { preset: PRESETS.sheet });
        detailIntent = 'none';
        ensureLoop();
        return;
      }
      var now = performance.now();
      if (now - lastTapTime < 260 && Math.hypot(pt.x - lastTapX, pt.y - lastTapY) < 38) {
        lastTapTime = 0;
        toggleDoubleTapZoom(pt.x, pt.y);
      } else {
        lastTapTime = now;
        lastTapX = pt.x;
        lastTapY = pt.y;
        singleTapTimer = setTimeout(function () {
          chromeVisible = !chromeVisible;
          chromeOpacity.to(chromeVisible ? 1 : 0, { preset: PRESETS.heroUnit });
          ensureLoop();
        }, 235);
      }
      setGestureState('idle', 'none');
      detailIntent = 'none';
      return;
    }

    if (detailIntent === 'pinch') {
      var clampedScale = clamp(zoomScale.value, 1, 4);
      var entryP = activeEntries[currentIndex];
      var bP = getMaxPanBounds(entryP, clampedScale);
      zoomScale.to(clampedScale, { preset: PRESETS.zoom });
      panX.to(clamp(panX.value, -bP.maxX, bP.maxX), { preset: PRESETS.zoomPan });
      panY.to(clamp(panY.value, -bP.maxY, bP.maxY), { preset: PRESETS.zoomPan });
      setGestureState('idle', 'none');
      detailIntent = 'none';
      ensureLoop();
      return;
    }

    if (detailIntent === 'dismiss') {
      var projY = heroTy.value + projectMomentum(vy, 0.992);
      var shouldClose =
        projY > viewH * 0.21 ||
        (vy > 580 && heroTy.value > 18) ||
        (heroScale.value < 0.72 && vy > -120);
      if (shouldClose) {
        closePhoto(vx, vy);
      } else {
        heroMode = 'opening';
        setGestureState('hero-open', 'none');
        heroTx.to(0, { velocity: vx, preset: PRESETS.heroOpen });
        heroTy.to(0, { velocity: vy, preset: PRESETS.heroOpen });
        heroScale.to(1, { preset: PRESETS.heroScale });
        heroCrop.to(0, { preset: PRESETS.heroUnit });
        heroBackdrop.to(1, { preset: PRESETS.heroUnit });
        chromeOpacity.to(chromeVisible ? 1 : 0, { preset: PRESETS.heroUnit });
        sheetY.to(sheetDetentY(activeDetent), { preset: PRESETS.sheet });
        ensureLoop();
      }
      detailIntent = 'none';
      return;
    }

    if (detailIntent === 'pager' || (detailIntent === 'pan' && Math.abs(pagerOffset.value) > 0.5)) {
      var projX = pagerOffset.value + projectMomentum(vx, 0.991);
      var targetOff = 0;
      if (projX < -SLIDE_STEP * 0.26 || (vx < -400 && pagerOffset.value < -16)) {
        if (currentIndex < activeEntries.length - 1) targetOff = -SLIDE_STEP;
      } else if (projX > SLIDE_STEP * 0.26 || (vx > 400 && pagerOffset.value > 16)) {
        if (currentIndex > 0) targetOff = SLIDE_STEP;
      }
      if (targetOff !== 0) audio.tick();
      pagerOffset.to(targetOff, { velocity: vx, preset: PRESETS.pager });

      if (detailIntent === 'pan') {
        var entryZ = activeEntries[currentIndex];
        var scZ = clamp(zoomScale.value, 1, 4);
        var bZ = getMaxPanBounds(entryZ, scZ);
        zoomScale.to(scZ, { preset: PRESETS.zoom });
        panX.to(clamp(panX.value, -bZ.maxX, bZ.maxX), { preset: PRESETS.zoomPan });
        panY.to(clamp(panY.value + projectMomentum(vy, 0.985), -bZ.maxY, bZ.maxY), { velocity: vy, preset: PRESETS.zoomPan });
      }
      detailIntent = 'none';
      setGestureState('idle', 'none');
      ensureLoop();
      return;
    }

    if (detailIntent === 'pan') {
      var entry = activeEntries[currentIndex];
      var sc = clamp(zoomScale.value, 1, 4);
      var b = getMaxPanBounds(entry, sc);
      zoomScale.to(sc, { preset: PRESETS.zoom });
      panX.to(clamp(panX.value + projectMomentum(vx, 0.988), -b.maxX, b.maxX), { velocity: vx, preset: PRESETS.zoomPan });
      panY.to(clamp(panY.value + projectMomentum(vy, 0.988), -b.maxY, b.maxY), { velocity: vy, preset: PRESETS.zoomPan });
      detailIntent = 'none';
      setGestureState('idle', 'none');
      ensureLoop();
    }
  }

  // --- BOTTOM SHEET SEAMLESS HANDOFF HANDLERS ---
  function applySheetDelta(dy) {
    var fullY = sheetDetentY('full');
    var peekY = sheetDetentY('peek');
    measureSheetScrollMax();

    if (sheetForceDrag && dy > 0) {
      // Grabbing the handle bar explicitly always drags the sheet downward immediately
      var raw = sheetY.value + dy;
      if (raw < fullY) sheetY.set(fullY + rubberBand(raw - fullY, 140, 0.55));
      else if (raw > peekY) sheetY.set(peekY + rubberBand(raw - peekY, 180, 0.55));
      else sheetY.set(raw);
      sheetLastPhase = 'drag';
      setGestureState('sheet-drag', 'y');
      applySheetTransforms();
      return;
    }

    if (dy < 0) {
      // Finger moving UP: raise sheet to full first, then feed exact leftover into innerScrollY!
      if (sheetY.value > fullY + 0.5) {
        var nextY = sheetY.value + dy;
        if (nextY >= fullY) {
          sheetY.set(nextY);
          sheetLastPhase = 'drag';
          setGestureState('sheet-drag', 'y');
        } else {
          var leftoverUp = nextY - fullY; // negative
          sheetY.set(fullY);
          innerScrollY.set(clamp(innerScrollY.value - leftoverUp, 0, innerScrollMax + 90));
          sheetLastPhase = 'scroll';
          setGestureState('sheet-scroll', 'y');
        }
      } else {
        var rawScroll = innerScrollY.value - dy;
        if (rawScroll > innerScrollMax) {
          var uBot = unrubberBand(innerScrollY.value - innerScrollMax, 130, 0.55) - dy;
          innerScrollY.set(innerScrollMax + rubberBand(uBot, 130, 0.55));
        } else {
          innerScrollY.set(rawScroll);
        }
        sheetLastPhase = 'scroll';
        setGestureState('sheet-scroll', 'y');
      }
    } else if (dy > 0) {
      // Finger moving DOWN: scroll inner content back to 0 first, then feed exact leftover into sheetY!
      if (innerScrollY.value > 0.5) {
        var nextScroll = innerScrollY.value - dy;
        if (nextScroll >= 0) {
          innerScrollY.set(nextScroll);
          sheetLastPhase = 'scroll';
          setGestureState('sheet-scroll', 'y');
        } else {
          var leftoverDown = -nextScroll; // positive
          innerScrollY.set(0);
          var rawSheet = sheetY.value + leftoverDown;
          sheetY.set(rawSheet > peekY ? peekY + rubberBand(rawSheet - peekY, 180, 0.55) : rawSheet);
          sheetLastPhase = 'drag';
          setGestureState('sheet-drag', 'y');
        }
      } else {
        innerScrollY.set(0);
        var rawY2 = sheetY.value + dy;
        sheetY.set(rawY2 > peekY ? peekY + rubberBand(rawY2 - peekY, 180, 0.55) : rawY2);
        sheetLastPhase = 'drag';
        setGestureState('sheet-drag', 'y');
      }
    }

    // Update live detent label visually while dragging
    var midFullHalf = (sheetDetentY('full') + sheetDetentY('half')) / 2;
    var midHalfPeek = (sheetDetentY('half') + sheetDetentY('peek')) / 2;
    if (sheetY.value < midFullHalf) setDetentLabel('full');
    else if (sheetY.value < midHalfPeek) setDetentLabel('half');
    else setDetentLabel('peek');

    applySheetTransforms();
  }

  function releaseSheet(vy) {
    var fullY = sheetDetentY('full');
    var halfY = sheetDetentY('half');
    var peekY = sheetDetentY('peek');

    if (sheetLastPhase === 'scroll' && innerScrollY.value > 0.5 && sheetY.value <= fullY + 1) {
      if (innerScrollY.value > innerScrollMax) {
        innerMomentumVel = 0;
        innerScrollY.to(innerScrollMax, { preset: PRESETS.sheetScroll });
      } else {
        innerMomentumVel = -vy;
      }
      ensureLoop();
    } else {
      innerMomentumVel = 0;
      if (innerScrollY.value < 0) innerScrollY.to(0, { preset: PRESETS.sheetScroll });
      if (innerScrollY.value > innerScrollMax) innerScrollY.to(innerScrollMax, { preset: PRESETS.sheetScroll });
      var proj = sheetY.value + projectMomentum(vy, 0.990);
      var candidates = [
        { name: 'full', y: fullY },
        { name: 'half', y: halfY },
        { name: 'peek', y: peekY }
      ];
      var best = candidates[0];
      var bestDist = Math.abs(proj - best.y);
      for (var i = 1; i < candidates.length; i++) {
        var d = Math.abs(proj - candidates[i].y);
        if (d < bestDist) { best = candidates[i]; bestDist = d; }
      }
      snapSheetToDetent(best.name, vy);
    }
    setGestureState('idle', 'none');
  }

  function onSheetPointerDown(e) {
    if (heroMode !== 'open') return;
    if (e.target.closest('button')) return;
    audio.unlock();
    var pt = localCoords(e.clientX, e.clientY);
    sheetPtrId = e.pointerId;
    sheetStartX = pt.x;
    sheetStartY = sheetPrevY = pt.y;
    sheetMoved = false;
    sheetForceDrag = !!e.target.closest('#sheet-handle-area');
    sheetY.grab();
    innerScrollY.grab();
    innerMomentumVel = 0;
    measureSheetScrollMax();
    velTracker.reset();
    velTracker.add(pt.x, pt.y, e.timeStamp || performance.now());
    try { diarySheet.setPointerCapture(e.pointerId); } catch (err) {}
    e.stopPropagation();
  }

  function onSheetPointerMove(e) {
    if (e.pointerId !== sheetPtrId) return;
    var pt = localCoords(e.clientX, e.clientY);
    var dy = pt.y - sheetPrevY;
    sheetPrevY = pt.y;
    if (Math.hypot(pt.x - sheetStartX, pt.y - sheetStartY) > 6) sheetMoved = true;
    var v = velTracker.add(pt.x, pt.y, e.timeStamp || performance.now());
    liveVx = v.vx; liveVy = v.vy;
    applySheetDelta(dy);
    e.stopPropagation();
  }

  function onSheetPointerUp(e) {
    if (e.pointerId !== sheetPtrId) return;
    var wasHandleTap = sheetForceDrag && !sheetMoved;
    sheetPtrId = null;
    if (wasHandleTap) {
      var next = activeDetent === 'peek' ? 'half' : activeDetent === 'half' ? 'full' : 'peek';
      snapSheetToDetent(next, 0);
      return;
    }
    var v = velTracker.get(e.timeStamp || performance.now());
    liveVx = v.vx; liveVy = v.vy;
    releaseSheet(v.vy);
  }

  diarySheet.addEventListener('pointerdown', onSheetPointerDown);
  diarySheet.addEventListener('wheel', function (e) {
    if (heroMode !== 'open') return;
    e.preventDefault();
    e.stopPropagation();
    sheetForceDrag = false;
    sheetY.grab();
    innerScrollY.grab();
    innerMomentumVel = 0;
    applySheetDelta(-e.deltaY);
    clearTimeout(sheetWheelTimer);
    sheetWheelTimer = setTimeout(function () {
      releaseSheet(0);
    }, 140);
  }, { passive: false });

  // --- GRID LONG-PRESS REORDER + FLIP SPRINGS + AUTO EDGE-SCROLL ---
  function clearReorderTimer() {
    if (reorderTimer) { clearTimeout(reorderTimer); reorderTimer = null; }
    if (reorderPressId && tileEls.has(reorderPressId)) {
      tileEls.get(reorderPressId).classList.remove('is-pressing');
    }
    reorderPressId = null;
  }

  function activateReorder(id, clientX, clientY) {
    var tile = tileEls.get(id);
    if (!tile) return;
    tile.classList.remove('is-pressing');
    tile.classList.add('is-drag-source');
    reorderActive = true;
    reorderId = id;
    reorderLastPtrX = clientX;
    reorderLastPtrY = clientY;
    var tr = tile.getBoundingClientRect();
    reorderGrabOffsetX = clientX - (tr.left + tr.width / 2);
    reorderGrabOffsetY = clientY - (tr.top + tr.height / 2);

    var entry = entryById.get(id);
    reorderGhostImg.src = art.getThumbnailUrl(entry);
    reorderGhost.style.width = tr.width.toFixed(1) + 'px';
    reorderGhost.style.height = tr.height.toFixed(1) + 'px';
    reorderGhost.style.opacity = '1';
    reorderX.set(tr.left);
    reorderY.set(tr.top);
    reorderScale.set(1);
    reorderScale.to(1.09, { preset: PRESETS.reorder });
    setGestureState('reorder-drag', 'xy');
    audio.lift();
    if (navigator.vibrate) try { navigator.vibrate(14); } catch (err) {}
    ensureLoop();
  }

  function checkReorderSwap(clientX, clientY) {
    if (!reorderActive || !reorderId) return;
    var sourceEl = tileEls.get(reorderId);
    if (!sourceEl) return;

    var targetEl = null;
    var minDist = Infinity;
    tileEls.forEach(function (el, id) {
      if (id === reorderId) return;
      var r = el.getBoundingClientRect();
      var cx = r.left + r.width / 2;
      var cy = r.top + r.height / 2;
      var d = Math.hypot(clientX - cx, clientY - cy);
      if (clientX >= r.left - 4 && clientX <= r.right + 4 && clientY >= r.top - 4 && clientY <= r.bottom + 4) {
        targetEl = el;
        minDist = -1;
      } else if (minDist >= 0 && d < minDist && d < r.width * 0.7) {
        minDist = d;
        targetEl = el;
      }
    });
    if (!targetEl) return;

    var targetId = targetEl.getAttribute('data-id');
    if (!targetId || targetId === reorderId) return;

    // FLIP capture before DOM swap
    var beforeRects = new Map();
    tileEls.forEach(function (el, id) {
      beforeRects.set(id, el.getBoundingClientRect());
    });

    var children = Array.prototype.slice.call(photoGrid.children);
    var srcIdx = children.indexOf(sourceEl);
    var dstIdx = children.indexOf(targetEl);
    if (srcIdx === -1 || dstIdx === -1) return;

    if (srcIdx < dstIdx) photoGrid.insertBefore(sourceEl, targetEl.nextSibling);
    else photoGrid.insertBefore(sourceEl, targetEl);

    // Sync underlying photoOrder array
    var pSrc = photoOrder.indexOf(reorderId);
    var pDst = photoOrder.indexOf(targetId);
    if (pSrc !== -1 && pDst !== -1) {
      photoOrder.splice(pSrc, 1);
      photoOrder.splice(pDst, 0, reorderId);
      activeEntries = getVisibleEntries();
      try { localStorage.setItem('yeojung_order', JSON.stringify(photoOrder)); } catch (err) {}
    }

    audio.tick();
    // Apply FLIP spring offsets to neighboring tiles so they wave smoothly
    if (!reduced()) {
      tileEls.forEach(function (el, id) {
        if (id === reorderId) return;
        var prev = beforeRects.get(id);
        var next = el.getBoundingClientRect();
        var dx = prev.left - next.left;
        var dy = prev.top - next.top;
        if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
          var sp = getOrCreateTileSpring(id);
          sp.ox.set(sp.ox.value + dx);
          sp.oy.set(sp.oy.value + dy);
          sp.ox.to(0, { preset: PRESETS.slotShift });
          sp.oy.to(0, { preset: PRESETS.slotShift });
        }
      });
      ensureLoop();
    }
  }

  function finishReorder() {
    if (!reorderActive || !reorderId) return;
    var el = tileEls.get(reorderId);
    var r = el ? el.getBoundingClientRect() : null;
    reorderActive = false;
    reorderAutoScrollVel = 0;
    tileJustReordered = true;
    setTimeout(function () { tileJustReordered = false; }, 120);
    audio.drop();
    if (r && !reduced()) {
      var idDone = reorderId;
      reorderScale.to(1, { preset: PRESETS.reorder });
      reorderX.to(r.left, { preset: PRESETS.reorder });
      reorderY.to(r.top, { preset: PRESETS.reorder });
      setTimeout(function () {
        if (!reorderActive) {
          reorderGhost.style.opacity = '0';
          if (tileEls.has(idDone)) tileEls.get(idDone).classList.remove('is-drag-source');
        }
      }, 240);
      ensureLoop();
    } else {
      reorderGhost.style.opacity = '0';
      if (el) el.classList.remove('is-drag-source');
    }
    reorderId = null;
    reorderPtrId = null;
    setGestureState('idle', 'none');
  }

  photoGrid.addEventListener('pointerdown', function (e) {
    var tile = e.target.closest('.photo-tile');
    if (!tile || heroMode !== 'closed') return;
    audio.unlock();
    var id = tile.getAttribute('data-id');
    reorderPressId = id;
    reorderPtrId = e.pointerId;
    reorderStartX = reorderLastPtrX = e.clientX;
    reorderStartY = reorderLastPtrY = e.clientY;
    tile.classList.add('is-pressing');
    clearTimeout(reorderTimer);
    reorderTimer = setTimeout(function () {
      if (reorderPressId === id) {
        activateReorder(id, reorderLastPtrX, reorderLastPtrY);
      }
    }, 340);
  });

  photoGrid.addEventListener('click', function (e) {
    var tile = e.target.closest('.photo-tile');
    if (!tile || reorderActive || heroMode !== 'closed') return;
    openPhoto(tile.getAttribute('data-id'), false);
  });

  // --- DIARY ROW SWIPE-TO-DELETE + UNDO ---
  function closeOpenSwipeRow(exceptId) {
    if (openRowId && openRowId !== exceptId && rowStates.has(openRowId)) {
      var prev = rowStates.get(openRowId);
      prev.open = false;
      prev.x.to(0, { preset: PRESETS.swipe });
      ensureLoop();
      openRowId = null;
    }
  }

  function applyRowTransform(rs) {
    rs.el.style.transform = 'translate3d(' + rs.x.value.toFixed(2) + 'px,0,0)';
    var ratio = clamp(-rs.x.value / 88, 0, 1.35);
    rs.delBtn.style.transform = 'scale(' + (0.84 + Math.min(ratio, 1.15) * 0.22).toFixed(3) + ')';
    if (rs.removed || rs.h.active || rs.h.value < rs.naturalH - 0.5) {
      rs.wrap.style.height = Math.max(0, rs.h.value).toFixed(1) + 'px';
      rs.wrap.style.marginBottom = (clamp(rs.h.value / Math.max(1, rs.naturalH), 0, 1) * 10).toFixed(1) + 'px';
      rs.wrap.style.opacity = clamp(rs.alpha.value, 0, 1).toFixed(3);
    } else {
      rs.wrap.style.height = '';
      rs.wrap.style.marginBottom = '';
      rs.wrap.style.opacity = '';
    }
  }

  function deleteDiaryRow(id) {
    var rs = rowStates.get(id);
    if (!rs || rs.removed) return;
    rs.removed = true;
    rs.open = false;
    if (openRowId === id) openRowId = null;
    deletedIds.add(id);
    var entry = entryById.get(id);
    undoStack.push(id);
    audio.remove();

    var rowW = rs.wrap.offsetWidth || 340;
    if (reduced()) {
      rs.h.set(0);
      rs.alpha.set(0);
      rs.x.set(-rowW);
      rs.wrap.style.display = 'none';
    } else {
      rs.x.to(-rowW - 20, { preset: PRESETS.swipe });
      rs.alpha.to(0, { preset: PRESETS.heroUnit });
      rs.h.to(0, { preset: PRESETS.collapse });
      ensureLoop();
    }
    updateDiaryEndNote();
    showToast('"' + entry.title + '" 일기를 삭제했어요.', {
      actionLabel: '실행 취소',
      duration: 5500,
      onAction: function () { undoDelete(id); }
    });
  }

  function undoDelete(specificId) {
    var id = specificId || undoStack.pop();
    if (!id || !deletedIds.has(id)) return;
    var idx = undoStack.indexOf(id);
    if (idx !== -1) undoStack.splice(idx, 1);
    deletedIds.delete(id);
    var rs = rowStates.get(id);
    if (!rs) return;
    rs.removed = false;
    rs.wrap.style.display = '';
    audio.undo();
    if (reduced()) {
      rs.x.set(0);
      rs.h.set(rs.naturalH);
      rs.alpha.set(1);
      applyRowTransform(rs);
    } else {
      rs.x.set(-40);
      rs.x.to(0, { preset: PRESETS.swipe });
      rs.alpha.to(1, { preset: PRESETS.heroUnit });
      rs.h.to(rs.naturalH, { preset: PRESETS.collapse });
      ensureLoop();
    }
    rs.wrap.classList.add('is-restored');
    setTimeout(function () { rs.wrap.classList.remove('is-restored'); }, 900);
    updateDiaryEndNote();
  }

  diaryList.addEventListener('pointerdown', function (e) {
    if (e.target.closest('.diary-delete-btn')) return;
    var row = e.target.closest('.diary-row');
    if (!row || heroMode !== 'closed') return;
    var id = row.getAttribute('data-id');
    var rs = rowStates.get(id);
    if (!rs || rs.removed) return;
    audio.unlock();
    closeOpenSwipeRow(id);
    swipePtrId = e.pointerId;
    swipeRowId = id;
    swipeStartX = e.clientX;
    swipeStartY = e.clientY;
    swipeStartOffset = rs.x.value;
    rs.x.grab();
    swipeLocked = 'none';
    velTracker.reset();
    velTracker.add(e.clientX, e.clientY, e.timeStamp || performance.now());
  });

  // --- PULL-TO-REFRESH (Both Grid & Diary) ---
  function triggerRefresh() {
    if (ptrRefreshing) return;
    ptrRefreshing = true;
    ptrIndicator.classList.add('is-refreshing');
    ptrLabel.textContent = '여행 기록 정리 중…';
    ptrPull.to(PTR_HOLD, { preset: PRESETS.ptr });
    ensureLoop();
    clearTimeout(ptrTimer);
    ptrTimer = setTimeout(function () {
      ptrRefreshing = false;
      ptrThresholdCrossed = false;
      ptrIndicator.classList.remove('is-refreshing');
      var stamp = formatTimeNow();
      gridSyncLabel.textContent = '방금 새로고침됨 (' + stamp + ') · 길게 눌러 순서 변경';
      diarySyncLabel.textContent = '방금 새로고침됨 (' + stamp + ') · 왼쪽으로 밀어 삭제';
      audio.refresh();
      ptrPull.to(0, { preset: PRESETS.ptr });
      ensureLoop();
      showToast('여행 기록을 최신 상태로 맞췄어요.', { duration: 2200 });
    }, 700);
  }

  function applyPtrTransform() {
    var py = Math.max(0, ptrPull.value);
    var offsetStr = py > 0.2 ? 'translate3d(0,' + py.toFixed(2) + 'px,0)' : '';
    if (activeTab === 'grid') {
      gridContent.style.transform = offsetStr;
      diaryContent.style.transform = '';
    } else {
      diaryContent.style.transform = offsetStr;
      gridContent.style.transform = '';
    }
    var prog = clamp(py / PTR_THRESHOLD, 0, 1);
    ptrIndicator.style.opacity = py > 4 ? clamp(prog * 1.15, 0, 1).toFixed(3) : '0';
    ptrIndicator.style.transform = 'translate3d(0,' + (-16 + prog * 18).toFixed(1) + 'px,0)';
    var circ = 81.68;
    ptrArc.style.strokeDashoffset = (circ * (1 - prog)).toFixed(2);
    if (!ptrRefreshing) {
      ptrLabel.textContent = py >= PTR_THRESHOLD ? '놓으면 새로고침' : '당겨서 새로고침';
    }
  }

  function attachPtr(scroller) {
    scroller.addEventListener('pointerdown', function (e) {
      if (heroMode !== 'closed' || reorderActive) return;
      if (scroller.scrollTop > 1) return;
      if (e.target.closest('button')) return;
      ptrPtrId = e.pointerId;
      ptrScroller = scroller;
      ptrStartX = e.clientX;
      ptrStartY = e.clientY;
      ptrStartPull = ptrPull.value;
      ptrDragging = false;
    });
  }
  attachPtr(gridScroller);
  attachPtr(diaryScroller);

  // Desktop wheel pull-to-refresh gentle support when already at scrollTop=0
  var wheelPtrReset = null;
  [gridScroller, diaryScroller].forEach(function (sc) {
    sc.addEventListener('wheel', function (e) {
      if (heroMode !== 'closed' || sc.scrollTop > 0) return;
      if (e.deltaY < -4 && !ptrRefreshing && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        var next = unrubberBand(ptrPull.value, 180, 0.55) + Math.min(36, -e.deltaY * 0.45);
        var banded = rubberBand(next, 180, 0.55);
        ptrPull.set(banded);
        if (banded >= PTR_THRESHOLD && !ptrThresholdCrossed) {
          ptrThresholdCrossed = true;
          audio.tick();
        }
        applyPtrTransform();
        clearTimeout(wheelPtrReset);
        wheelPtrReset = setTimeout(function () {
          if (ptrPull.value >= PTR_THRESHOLD) triggerRefresh();
          else { ptrThresholdCrossed = false; ptrPull.to(0, { preset: PRESETS.ptr }); ensureLoop(); }
        }, 160);
      }
    }, { passive: true });
  });

  // --- GLOBAL POINTER LISTENERS (works seamlessly for hardware & synthetic events!) ---
  pagerViewport.addEventListener('pointerdown', onDetailPointerDown);

  // Desktop trackpad / mouse wheel inside detail viewer
  pagerViewport.addEventListener('wheel', function (e) {
    if (heroMode !== 'open') return;
    e.preventDefault();
    var entry = activeEntries[currentIndex];
    if (!entry) return;

    // macOS trackpad pinch emits ctrlKey + wheel
    if (e.ctrlKey || e.metaKey) {
      var pt = localCoords(e.clientX, e.clientY);
      var fit = getHeroFitBox(entry);
      var prev = zoomScale.value;
      var factor = Math.exp(-e.deltaY * 0.012);
      var next = clamp(prev * factor, 1, 4);
      var sRatio = next / Math.max(0.5, prev);
      var fx = pt.x - fit.cx, fy = pt.y - fit.cy;
      var b = getMaxPanBounds(entry, next);
      zoomScale.set(next);
      panX.set(clamp((panX.value - fx) * sRatio + fx, -b.maxX, b.maxX));
      panY.set(clamp((panY.value - fy) * sRatio + fy, -b.maxY, b.maxY));
      layoutDetailSlides();
      return;
    }

    if (zoomScale.value > 1.03) {
      var b2 = getMaxPanBounds(entry, zoomScale.value);
      panX.set(clamp(panX.value - e.deltaX, -b2.maxX, b2.maxX));
      panY.set(clamp(panY.value - e.deltaY, -b2.maxY, b2.maxY));
      layoutDetailSlides();
      return;
    }

    // Trackpad 2-finger horizontal swipe
    if (Math.abs(e.deltaX) >= Math.abs(e.deltaY)) {
      pagerOffset.grab();
      var nextOff = pagerOffset.value - e.deltaX;
      var edgeA = currentIndex === 0 && nextOff > 0;
      var edgeB = currentIndex === activeEntries.length - 1 && nextOff < 0;
      pagerOffset.set(edgeA || edgeB ? rubberBand(nextOff, viewW * 0.72, 0.55) : nextOff);
      wheelPagerActive = true;
      setGestureState('pager-swipe', 'x');
      rebasePagerIfNeeded();
      layoutDetailSlides();
      clearTimeout(lastWheelPagerTimer);
      lastWheelPagerTimer = setTimeout(function () {
        wheelPagerActive = false;
        var tgt = 0;
        if (pagerOffset.value < -SLIDE_STEP * 0.24 && currentIndex < activeEntries.length - 1) tgt = -SLIDE_STEP;
        else if (pagerOffset.value > SLIDE_STEP * 0.24 && currentIndex > 0) tgt = SLIDE_STEP;
        pagerOffset.to(tgt, { preset: PRESETS.pager });
        setGestureState('idle', 'none');
        ensureLoop();
      }, 110);
    }
  }, { passive: false });

  window.addEventListener('pointermove', function (e) {
    // 1. Detail viewer
    if (detailPointers.has(e.pointerId)) {
      onDetailPointerMove(e);
      return;
    }
    // 2. Bottom sheet
    if (e.pointerId === sheetPtrId) {
      onSheetPointerMove(e);
      return;
    }
    // 3. Reorder drag / long-press cancel on scroll
    if (reorderActive && e.pointerId === reorderPtrId) {
      reorderLastPtrX = e.clientX;
      reorderLastPtrY = e.clientY;
      var trW = reorderGhost.offsetWidth || 100;
      var trH = reorderGhost.offsetHeight || 100;
      reorderX.set(e.clientX - reorderGrabOffsetX - trW / 2);
      reorderY.set(e.clientY - reorderGrabOffsetY - trH / 2);
      reorderGhost.style.transform =
        'translate3d(' + reorderX.value.toFixed(1) + 'px,' + reorderY.value.toFixed(1) + 'px,0) scale(' + reorderScale.value.toFixed(3) + ')';
      checkReorderSwap(e.clientX, e.clientY);

      // Compute edge auto-scroll velocity
      var scRect = gridScroller.getBoundingClientRect();
      var relY = e.clientY - scRect.top;
      var zone = 96;
      if (relY < zone) {
        var dTop = clamp((zone - relY) / zone, 0, 1);
        reorderAutoScrollVel = -(dTop * dTop) * 760;
      } else if (relY > scRect.height - zone) {
        var dBot = clamp((relY - (scRect.height - zone)) / zone, 0, 1);
        reorderAutoScrollVel = (dBot * dBot) * 760;
      } else {
        reorderAutoScrollVel = 0;
      }
      ensureLoop();
      return;
    }
    if (reorderPressId && e.pointerId === reorderPtrId) {
      reorderLastPtrX = e.clientX;
      reorderLastPtrY = e.clientY;
      if (Math.hypot(e.clientX - reorderStartX, e.clientY - reorderStartY) > 8) {
        clearReorderTimer();
      }
    }
    // 4. Diary row swipe-to-delete
    if (e.pointerId === swipePtrId && swipeRowId) {
      var rs = rowStates.get(swipeRowId);
      if (rs && !rs.removed) {
        var dxR = e.clientX - swipeStartX;
        var dyR = e.clientY - swipeStartY;
        if (swipeLocked === 'none' && Math.hypot(dxR, dyR) > 8) {
          if (Math.abs(dxR) > Math.abs(dyR) * 1.15) {
            swipeLocked = 'x';
            setGestureState('row-swipe', 'x');
            ptrPtrId = null; // disambiguate against PTR
          } else {
            swipeLocked = 'y';
            swipeRowId = null;
            swipePtrId = null;
            return;
          }
        }
        if (swipeLocked === 'x') {
          var vR = velTracker.add(e.clientX, e.clientY, e.timeStamp || performance.now());
          liveVx = vR.vx; liveVy = vR.vy;
          var rawX = swipeStartOffset + dxR;
          if (rawX > 0) rs.x.set(rubberBand(rawX, 80, 0.45));
          else rs.x.set(rawX);
          applyRowTransform(rs);
          return;
        }
      }
    }
    // 5. Pull-to-refresh
    if (e.pointerId === ptrPtrId && ptrScroller && heroMode === 'closed' && !reorderActive) {
      var dyP = e.clientY - ptrStartY;
      var dxP = e.clientX - ptrStartX;
      if (!ptrDragging && dyP > 10 && dyP > Math.abs(dxP) * 1.1 && ptrScroller.scrollTop <= 1) {
        ptrDragging = true;
        ptrPull.grab();
        setGestureState('ptr-pull', 'y');
      }
      if (ptrDragging) {
        if (e.cancelable) e.preventDefault();
        var rawPull = Math.max(0, unrubberBand(ptrStartPull, 180, 0.55) + dyP);
        var banded = rubberBand(rawPull, 180, 0.55);
        ptrPull.set(banded);
        liveVy = velTracker.add(e.clientX, e.clientY, e.timeStamp || performance.now()).vy;
        if (banded >= PTR_THRESHOLD && !ptrThresholdCrossed) {
          ptrThresholdCrossed = true;
          audio.tick();
        } else if (banded < PTR_THRESHOLD) {
          ptrThresholdCrossed = false;
        }
        applyPtrTransform();
      }
    }
  }, { passive: false });

  function onGlobalPointerEnd(e) {
    if (detailPointers.has(e.pointerId)) onDetailPointerUp(e);
    if (e.pointerId === sheetPtrId) onSheetPointerUp(e);
    if (reorderPressId && e.pointerId === reorderPtrId && !reorderActive) {
      clearReorderTimer();
    }
    if (reorderActive && e.pointerId === reorderPtrId) {
      finishReorder();
    }
    if (e.pointerId === swipePtrId) {
      var id = swipeRowId;
      var wasLockedX = swipeLocked === 'x';
      swipePtrId = null;
      swipeRowId = null;
      swipeLocked = 'none';
      if (id && rowStates.has(id)) {
        var rs = rowStates.get(id);
        var dist = Math.hypot(e.clientX - swipeStartX, e.clientY - swipeStartY);
        if (!wasLockedX && dist < 8) {
          if (rs.open) {
            rs.open = false;
            rs.x.to(0, { preset: PRESETS.swipe });
            openRowId = null;
            ensureLoop();
          } else {
            openPhoto(id, false);
          }
        } else if (wasLockedX && !rs.removed) {
          var vS = velTracker.get(e.timeStamp || performance.now());
          var projX = rs.x.value + projectMomentum(vS.vx, 0.990);
          var rowW = rs.wrap.offsetWidth || 340;
          if (projX < -rowW * 0.56 || (vS.vx < -720 && rs.x.value < -36)) {
            deleteDiaryRow(id);
          } else if (projX < -48) {
            rs.open = true;
            openRowId = id;
            rs.x.to(-88, { velocity: vS.vx, preset: PRESETS.swipe });
            ensureLoop();
          } else {
            rs.open = false;
            if (openRowId === id) openRowId = null;
            rs.x.to(0, { velocity: vS.vx, preset: PRESETS.swipe });
            ensureLoop();
          }
          setGestureState('idle', 'none');
        }
      }
    }
    if (e.pointerId === ptrPtrId) {
      ptrPtrId = null;
      if (ptrDragging) {
        ptrDragging = false;
        if (ptrPull.value >= PTR_THRESHOLD) triggerRefresh();
        else {
          ptrThresholdCrossed = false;
          ptrPull.to(0, { preset: PRESETS.ptr });
          ensureLoop();
        }
        setGestureState('idle', 'none');
      }
    }
  }
  window.addEventListener('pointerup', onGlobalPointerEnd);
  window.addEventListener('pointercancel', onGlobalPointerEnd);

  // --- BUTTON CONTROLS ---
  btnCloseDetail.addEventListener('click', function () { closePhoto(0, 0); });
  btnLikeDetail.addEventListener('click', function () {
    var entry = activeEntries[currentIndex];
    if (!entry) return;
    var next = !isLiked(entry);
    likedOverrides[entry.id] = next;
    btnLikeDetail.classList.toggle('is-liked', next);
    btnLikeDetail.setAttribute('aria-pressed', String(next));
    audio.tick();
    try { localStorage.setItem('yeojung_likes', JSON.stringify(likedOverrides)); } catch (e) {}
  });
  btnSound.addEventListener('click', function () {
    var muted = audio.setMuted(!audio.isMuted());
    btnSound.classList.toggle('is-muted', muted);
    btnSound.setAttribute('aria-pressed', String(!muted));
    if (!muted) audio.tick();
  });
  btnReduce.addEventListener('click', function () {
    P.setForcedReducedMotion(!reduced());
    updateReducedUi();
    audio.tick();
  });

  // --- FULL KEYBOARD SUPPORT ---
  window.addEventListener('keydown', function (e) {
    if (e.key === 'z' && (e.metaKey || e.ctrlKey)) {
      if (undoStack.length > 0) { e.preventDefault(); undoDelete(); }
      return;
    }

    if (heroMode !== 'closed') {
      if (e.key === 'Escape') { e.preventDefault(); closePhoto(0, 0); }
      else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (currentIndex < activeEntries.length - 1) {
          audio.tick();
          pagerOffset.to(pagerOffset.target - SLIDE_STEP, { preset: PRESETS.pager });
          ensureLoop();
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (currentIndex > 0) {
          audio.tick();
          pagerOffset.to(pagerOffset.target + SLIDE_STEP, { preset: PRESETS.pager });
          ensureLoop();
        }
      } else if (e.key === 'ArrowDown' && zoomScale.value <= 1.05 && activeDetent === 'peek') {
        e.preventDefault();
        closePhoto(0, 120);
      } else if (e.key === 'z' || e.key === 'Z' || e.key === 'Enter') {
        e.preventDefault();
        var fit = getHeroFitBox(activeEntries[currentIndex]);
        toggleDoubleTapZoom(fit.cx, fit.cy);
      } else if (e.key === '1') { e.preventDefault(); snapSheetToDetent('peek'); }
      else if (e.key === '2') { e.preventDefault(); snapSheetToDetent('half'); }
      else if (e.key === '3') { e.preventDefault(); snapSheetToDetent('full'); }
      else if (e.key === 'ArrowUp' && zoomScale.value <= 1.05) {
        e.preventDefault();
        snapSheetToDetent(activeDetent === 'peek' ? 'half' : 'full');
      }
      return;
    }

    // Grid keyboard navigation & Space reorder
    var focusedTile = document.activeElement && document.activeElement.closest('.photo-tile');
    if (focusedTile && activeTab === 'grid') {
      var tid = focusedTile.getAttribute('data-id');
      if (e.key === 'Enter') { e.preventDefault(); openPhoto(tid, false); }
      else if (e.key === ' ') {
        e.preventDefault();
        if (reorderKeyGrabId === tid) {
          reorderKeyGrabId = null;
          focusedTile.style.outline = '';
          audio.drop();
          showToast('사진 순서를 저장했어요.', { duration: 1500 });
        } else {
          reorderKeyGrabId = tid;
          focusedTile.style.outline = '3px solid #c85a32';
          audio.lift();
          showToast('방향키로 옮기고 Space로 놓아요.', { duration: 2200 });
        }
      } else if (reorderKeyGrabId === tid && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].indexOf(e.key) !== -1) {
        e.preventDefault();
        var idx = photoOrder.indexOf(tid);
        var step = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' ? -3 : 3;
        var nextIdx = clamp(idx + step, 0, photoOrder.length - 1);
        if (nextIdx !== idx) {
          var targetId = photoOrder[nextIdx];
          photoOrder.splice(idx, 1);
          photoOrder.splice(nextIdx, 0, tid);
          renderGrid();
          var newEl = tileEls.get(tid);
          if (newEl) { newEl.focus(); newEl.style.outline = '3px solid #c85a32'; }
          audio.tick();
        }
      }
      return;
    }

    // Diary list keyboard delete/open
    var focusedRow = document.activeElement && document.activeElement.closest('.diary-row');
    if (focusedRow && activeTab === 'diary') {
      var rid = focusedRow.getAttribute('data-id');
      if (e.key === 'Enter') { e.preventDefault(); openPhoto(rid, false); }
      else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteDiaryRow(rid); }
    }
  });

  // --- SINGLE UNIFIED rAF PHYSICS TICK ---
  function tick(now) {
    rafId = null;
    var rawDtMs = Math.max(0.5, now - lastFrameTime);
    lastFrameTime = now;
    var dt = clamp(rawDtMs / 1000, 0.001, 0.05);

    lastFrameMs = rawDtMs;
    frameMsHistory.push(rawDtMs);
    if (frameMsHistory.length > 72) frameMsHistory.shift();
    if (rawDtMs > maxFrameMs && frameMsHistory.length > 8) maxFrameMs = rawDtMs;

    var alive = false;

    // Tab indicator spring
    if (tabX.step(dt)) alive = true;
    applyTabTransform();

    // Hero & detail springs
    var heroMoving = false;
    if (heroMode === 'opening' || heroMode === 'closing') {
      // Dynamic live tracking of target grid tile while closing!
      if (heroMode === 'closing' && !reduced()) {
        var cEntry = activeEntries[currentIndex];
        var cRect = cEntry ? getTileLocalRect(cEntry.id) : null;
        if (cRect && cRect.visible) {
          var tgt = getHeroTargetForTile(cEntry, cRect);
          heroTx.target = tgt.tx;
          heroTy.target = tgt.ty;
          heroScale.target = tgt.scale;
        }
      }
      if (heroTx.step(dt)) heroMoving = true;
      if (heroTy.step(dt)) heroMoving = true;
      if (heroScale.step(dt)) heroMoving = true;
      if (heroCrop.step(dt)) heroMoving = true;
      if (heroBackdrop.step(dt)) heroMoving = true;
      if (heroAlpha.step(dt)) heroMoving = true;
      if (reducedFade.step(dt)) heroMoving = true;
      if (heroMoving) alive = true;

      if (!heroMoving) {
        if (heroMode === 'opening') {
          heroMode = 'open';
          setHiddenTile(null);
          heroCard.style.opacity = '0';
          pagerViewport.style.opacity = '1';
          if (gestureState === 'hero-open') setGestureState('idle', 'none');
        } else if (heroMode === 'closing') {
          finishClose();
        }
      }
    }

    if (chromeOpacity.step(dt)) alive = true;

    // Pager & zoom springs
    if (pagerOffset.step(dt)) {
      rebasePagerIfNeeded();
      alive = true;
    } else if (!wheelPagerActive && Math.abs(pagerOffset.value) > 0.25 && detailIntent === 'none') {
      rebasePagerIfNeeded();
    }
    if (zoomScale.step(dt)) alive = true;
    if (panX.step(dt)) alive = true;
    if (panY.step(dt)) alive = true;

    // Sheet & inner scroll momentum
    if (sheetY.step(dt)) alive = true;
    if (Math.abs(innerMomentumVel) > 6) {
      var nextS = innerScrollY.value + innerMomentumVel * dt;
      innerMomentumVel *= Math.pow(0.998, dt * 1000);
      if (nextS < 0) {
        innerScrollY.set(0);
        innerMomentumVel = 0;
      } else if (nextS > innerScrollMax) {
        innerScrollY.set(innerScrollMax);
        innerMomentumVel = 0;
      } else {
        innerScrollY.set(nextS);
      }
      alive = true;
    } else {
      innerMomentumVel = 0;
    }
    if (innerScrollY.step(dt)) alive = true;

    if (heroMode !== 'closed') applyAllDetailTransforms();

    // Reorder ghost & auto edge-scroll
    if (reorderActive && Math.abs(reorderAutoScrollVel) > 1) {
      var prevTop = gridScroller.scrollTop;
      gridScroller.scrollTop += reorderAutoScrollVel * dt;
      if (Math.abs(gridScroller.scrollTop - prevTop) > 0.1) {
        checkReorderSwap(reorderLastPtrX, reorderLastPtrY);
      }
      alive = true;
    }
    if (reorderScale.step(dt)) alive = true;
    if (reorderX.step(dt)) alive = true;
    if (reorderY.step(dt)) alive = true;
    if (reorderActive || reorderX.active || reorderY.active || reorderScale.active) {
      reorderGhost.style.transform =
        'translate3d(' + reorderX.value.toFixed(1) + 'px,' + reorderY.value.toFixed(1) + 'px,0) scale(' + reorderScale.value.toFixed(3) + ')';
    }

    // Tile FLIP slot springs
    tileSprings.forEach(function (sp, id) {
      var mx = sp.ox.step(dt);
      var my = sp.oy.step(dt);
      var el = tileEls.get(id);
      if (el) {
        if (mx || my || Math.abs(sp.ox.value) > 0.2 || Math.abs(sp.oy.value) > 0.2) {
          el.style.transform = 'translate3d(' + sp.ox.value.toFixed(2) + 'px,' + sp.oy.value.toFixed(2) + 'px,0)';
          alive = true;
        } else {
          el.style.transform = '';
        }
      }
    });

    // Diary swipe rows
    rowStates.forEach(function (rs) {
      var rx = rs.x.step(dt);
      var rh = rs.h.step(dt);
      var ra = rs.alpha.step(dt);
      if (rx || rh || ra) {
        applyRowTransform(rs);
        alive = true;
        if (!rh && rs.removed && rs.h.value <= 0.5) {
          rs.wrap.style.display = 'none';
        }
      }
    });

    // Pull-to-refresh spring
    if (ptrPull.step(dt)) alive = true;
    applyPtrTransform();

    // Toast spring + progress countdown
    if (toastY.step(dt)) alive = true;
    if (toastAlpha.step(dt)) alive = true;
    applyToastTransform();
    if (toastOpen) {
      var elapsed = now - toastTimerStart;
      var rem = clamp(1 - elapsed / toastDuration, 0, 1);
      toastProgress.style.transform = 'scaleX(' + rem.toFixed(3) + ')';
      if (elapsed >= toastDuration) hideToast();
      alive = true;
    }

    // Notify inspect / verify hooks
    for (var h = 0; h < frameHooks.length; h++) {
      frameHooks[h](now, dt);
    }

    if (inspectActive || frameHooks.length > 0 || alive) {
      rafId = requestAnimationFrame(tick);
    }
  }

  // --- INIT ---
  updateMetrics();
  updateReducedUi();
  btnSound.classList.toggle('is-muted', audio.isMuted());
  btnSound.setAttribute('aria-pressed', String(!audio.isMuted()));
  buildTripChips();
  renderGrid();
  renderDiaryList();
  applyTabTransform();
  applyToastTransform();
  window.addEventListener('resize', updateMetrics);
  P.onReducedMotionChange(updateReducedUi);

  // Public inspection / demo / verify API
  root.Yeojung.app = {
    getState: function () {
      return {
        gestureState: gestureState,
        lockedAxis: lockedAxis,
        pointerCount: detailPointers.size + (sheetPtrId !== null ? 1 : 0) + (reorderActive ? 1 : 0) + (swipePtrId !== null ? 1 : 0) + (ptrDragging ? 1 : 0),
        activeTab: activeTab,
        heroMode: heroMode,
        currentIndex: currentIndex,
        activePhotoId: activePhotoId,
        activeDetent: activeDetent,
        photoCount: activeEntries.length,
        photoOrder: photoOrder.slice(),
        deletedCount: deletedIds.size,
        deletedIds: Array.from(deletedIds),
        gridScrollTop: gridScroller.scrollTop,
        viewW: viewW,
        viewH: viewH,
        reducedMotion: reduced(),
        vx: liveVx,
        vy: liveVy,
        hero: {
          tx: heroTx.value, ty: heroTy.value, scale: heroScale.value,
          crop: heroCrop.value, backdrop: heroBackdrop.value, alpha: heroAlpha.value,
          vx: heroTx.velocity, vy: heroTy.velocity, zeta: heroTx.zeta(), active: heroTx.active || heroTy.active
        },
        pager: {
          offset: pagerOffset.value, target: pagerOffset.target, velocity: pagerOffset.velocity,
          zeta: pagerOffset.zeta(), active: pagerOffset.active
        },
        zoom: {
          scale: zoomScale.value, panX: panX.value, panY: panY.value,
          velocity: zoomScale.velocity, zeta: zoomScale.zeta(), active: zoomScale.active || panX.active
        },
        sheet: {
          y: sheetY.value, target: sheetY.target, velocity: sheetY.velocity,
          innerScrollY: innerScrollY.value, innerScrollMax: innerScrollMax,
          detentY: { peek: sheetDetentY('peek'), half: sheetDetentY('half'), full: sheetDetentY('full') },
          zeta: sheetY.zeta(), active: sheetY.active || innerScrollY.active
        },
        ptr: {
          pull: ptrPull.value, refreshing: ptrRefreshing, velocity: ptrPull.velocity,
          zeta: ptrPull.zeta(), active: ptrPull.active
        },
        reorder: {
          active: reorderActive, id: reorderId, scrollTop: gridScroller.scrollTop,
          autoScrollVel: reorderAutoScrollVel, scale: reorderScale.value
        },
        toast: { open: toastOpen },
        frameMs: lastFrameMs,
        maxFrameMs: maxFrameMs,
        frameMsHistory: frameMsHistory.slice()
      };
    },
    elements: {
      app: appEl,
      gridScroller: gridScroller,
      photoGrid: photoGrid,
      diaryScroller: diaryScroller,
      diaryList: diaryList,
      pagerViewport: pagerViewport,
      diarySheet: diarySheet,
      sheetHandleArea: sheetHandleArea,
      sheetScrollViewport: sheetScrollViewport,
      tabGridBtn: tabGridBtn,
      tabDiaryBtn: tabDiaryBtn,
      toastAction: toastAction
    },
    getTileEl: function (id) { return tileEls.get(id) || null; },
    getTileRect: function (id) { return getTileLocalRect(id); },
    getRowEl: function (id) { var rs = rowStates.get(id); return rs ? rs.el : null; },
    getRowWrapEl: function (id) { var rs = rowStates.get(id); return rs ? rs.wrap : null; },
    openPhoto: openPhoto,
    closePhoto: closePhoto,
    switchTab: switchTab,
    snapSheetToDetent: snapSheetToDetent,
    jumpToPhotoIndex: jumpToPhotoIndex,
    toggleDoubleTapZoom: toggleDoubleTapZoom,
    undoDelete: undoDelete,
    setInspectActive: function (on) { inspectActive = !!on; if (on) ensureLoop(); },
    addFrameHook: function (fn) { frameHooks.push(fn); ensureLoop(); },
    removeFrameHook: function (fn) {
      var i = frameHooks.indexOf(fn);
      if (i !== -1) frameHooks.splice(i, 1);
    },
    resetForVerify: function () {
      if (heroMode !== 'closed') finishClose();
      switchTab('grid');
      gridScroller.scrollTop = 0;
      diaryScroller.scrollTop = 0;
      while (undoStack.length) undoDelete();
      deletedIds.clear();
      photoOrder = data.ENTRIES.map(function (e) { return e.id; });
      try { localStorage.removeItem('yeojung_order'); } catch (e) {}
      activeTripFilter = '전체';
      buildTripChips();
      renderGrid();
      renderDiaryList();
      hideToast();
      P.setForcedReducedMotion(false);
      updateReducedUi();
    },
    localToClient: function (lx, ly) {
      var r = appEl.getBoundingClientRect();
      return { x: r.left + lx, y: r.top + ly };
    }
  };
})(window);
