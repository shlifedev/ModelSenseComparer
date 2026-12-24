/* Core PC Game Launcher Controller — Single DOM, Five Design Languages */
(function () {
  'use strict';

  const Data = window.LauncherData;
  const Covers = window.LauncherCovers;
  const DecorRegistry = (window.ThemeDecor = window.ThemeDecor || {});

  const STATUS_LABELS = {
    installed: '설치됨',
    update: '업데이트 필요',
    'not-installed': '미설치'
  };

  const DL_STATE_LABELS = {
    downloading: '받는 중',
    paused: '멈춤',
    error: '오류'
  };

  const FRIEND_STATUS_LABELS = {
    'in-game': '게임 중',
    online: '온라인',
    away: '자리 비움',
    offline: '오프라인'
  };

  const state = {
    theme: Number(document.documentElement.getAttribute('data-theme')) || 1,
    view: document.documentElement.getAttribute('data-view') || 'library',
    selectedGameId: Data.GAMES[0].id,
    searchQuery: '',
    genreFilter: 'all',
    statusFilter: 'all',
    sortBy: 'code',
    emptyLibraryMode: false,
    friendFilter: 'all',
    patchFilter: 'all',
    downloads: Data.DOWNLOADS.map(function (d) { return Object.assign({}, d); }),
    runningGameId: null,
    demo: {
      active: false,
      paused: false,
      stepIndex: 0,
      timerId: null
    }
  };

  const els = {
    html: document.documentElement,
    brandEdition: document.getElementById('brand-edition'),
    brandCountLabel: document.getElementById('brand-count-label'),
    themeButtons: Array.prototype.slice.call(document.querySelectorAll('[data-theme-select]')),
    navButtons: Array.prototype.slice.call(document.querySelectorAll('[data-view-btn]')),
    viewPanels: Array.prototype.slice.call(document.querySelectorAll('[data-view-panel]')),
    searchInput: document.getElementById('global-search'),
    searchClear: document.getElementById('search-clear'),
    genreFilter: document.getElementById('genre-filter'),
    statusFilter: document.getElementById('status-filter'),
    sortSelect: document.getElementById('sort-select'),
    toggleEmptyMode: document.getElementById('toggle-empty-mode'),
    navCountLibrary: document.getElementById('nav-count-library'),
    navCountDetail: document.getElementById('nav-count-detail'),
    navCountDownloads: document.getElementById('nav-count-downloads'),
    navCountFriends: document.getElementById('nav-count-friends'),
    navCountPatches: document.getElementById('nav-count-patches'),
    // Spotlight
    spotlightIndex: document.getElementById('spotlight-index'),
    spotlightCode: document.getElementById('spotlight-code'),
    spotlightStatus: document.getElementById('spotlight-status'),
    spotlightCover: document.getElementById('spotlight-cover'),
    spotlightTitle: document.getElementById('spotlight-title'),
    spotlightEn: document.getElementById('spotlight-en'),
    spotlightTagline: document.getElementById('spotlight-tagline'),
    spotlightStudio: document.getElementById('spotlight-studio'),
    spotlightGenre: document.getElementById('spotlight-genre'),
    spotlightPlaytime: document.getElementById('spotlight-playtime'),
    spotlightSize: document.getElementById('spotlight-size'),
    spotlightLaunch: document.getElementById('spotlight-launch'),
    spotlightDetail: document.getElementById('spotlight-detail'),
    // Library
    librarySummary: document.getElementById('library-summary'),
    gameList: document.getElementById('game-list'),
    stateNoResults: document.getElementById('state-no-results'),
    noResultsQuery: document.getElementById('no-results-query'),
    resetSearchBtn: document.getElementById('reset-search-btn'),
    stateEmptyLibrary: document.getElementById('state-empty-library'),
    restoreLibraryBtn: document.getElementById('restore-library-btn'),
    emptyGotoDownloads: document.getElementById('empty-goto-downloads'),
    // Detail
    detailKicker: document.getElementById('detail-kicker'),
    detailTitle: document.getElementById('detail-title'),
    detailBackBtn: document.getElementById('detail-back-btn'),
    detailPrevBtn: document.getElementById('detail-prev-btn'),
    detailNextBtn: document.getElementById('detail-next-btn'),
    detailCover: document.getElementById('detail-cover'),
    detailCoverCaption: document.getElementById('detail-cover-caption'),
    detailPrimaryAction: document.getElementById('detail-primary-action'),
    detailVerifyAction: document.getElementById('detail-verify-action'),
    detailActionFeedback: document.getElementById('detail-action-feedback'),
    detailEnTitle: document.getElementById('detail-en-title'),
    detailStatusBadge: document.getElementById('detail-status-badge'),
    detailTagline: document.getElementById('detail-tagline'),
    detailDescription: document.getElementById('detail-description'),
    detailTags: document.getElementById('detail-tags'),
    detailStudio: document.getElementById('detail-studio'),
    detailYear: document.getElementById('detail-year'),
    detailGenre: document.getElementById('detail-genre'),
    detailVersion: document.getElementById('detail-version'),
    detailSize: document.getElementById('detail-size'),
    detailPlaytime: document.getElementById('detail-playtime'),
    detailLastPlayed: document.getElementById('detail-last-played'),
    detailRating: document.getElementById('detail-rating'),
    detailAchBar: document.getElementById('detail-ach-bar'),
    detailAchFill: document.getElementById('detail-ach-fill'),
    detailAchLabel: document.getElementById('detail-ach-label'),
    detailSpecMin: document.getElementById('detail-spec-min'),
    detailSpecRec: document.getElementById('detail-spec-rec'),
    detailRelatedFriends: document.getElementById('detail-related-friends'),
    detailRelatedPatches: document.getElementById('detail-related-patches'),
    // Downloads
    dlPauseAll: document.getElementById('dl-pause-all'),
    dlResumeAll: document.getElementById('dl-resume-all'),
    dlTotalSpeed: document.getElementById('dl-total-speed'),
    dlDiskSpeed: document.getElementById('dl-disk-speed'),
    dlCountActive: document.getElementById('dl-count-active'),
    dlCountPaused: document.getElementById('dl-count-paused'),
    dlCountError: document.getElementById('dl-count-error'),
    downloadList: document.getElementById('download-list'),
    // Friends
    friendsFeedback: document.getElementById('friends-feedback'),
    friendsList: document.getElementById('friends-list'),
    friendFilterBtns: Array.prototype.slice.call(document.querySelectorAll('[data-friend-filter]')),
    // Patches
    patchesList: document.getElementById('patches-list'),
    patchFilterBtns: Array.prototype.slice.call(document.querySelectorAll('[data-patch-filter]')),
    // Footer & Decor
    footerStatus: document.getElementById('footer-status'),
    decorBg: document.getElementById('theme-decor-bg'),
    transitionStage: document.getElementById('theme-transition-stage'),
    headerDecorSlot: document.getElementById('header-decor-slot'),
    navDecorSlot: document.getElementById('nav-decor-slot'),
    spotlightDecorSlot: document.getElementById('spotlight-decor-slot'),
    downloadDecorSlot: document.getElementById('download-decor-slot'),
    footerDecorSlot: document.getElementById('footer-decor-slot'),
    // Demo HUD
    demoHud: document.getElementById('demo-hud'),
    demoStepLabel: document.getElementById('demo-step-label'),
    demoPrev: document.getElementById('demo-prev'),
    demoToggle: document.getElementById('demo-toggle'),
    demoNext: document.getElementById('demo-next'),
    demoExit: document.getElementById('demo-exit'),
    srAnnouncer: document.getElementById('sr-announcer')
  };

  const gameById = Object.create(null);
  const gameIndexById = Object.create(null);
  Data.GAMES.forEach(function (g, i) {
    gameById[g.id] = g;
    gameIndexById[g.id] = i;
  });

  function announce(msg) {
    els.srAnnouncer.textContent = '';
    setTimeout(function () {
      els.srAnnouncer.textContent = msg;
    }, 20);
  }

  function formatPlaytime(hrs) {
    return hrs.toFixed(1) + '시간';
  }

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getDecorSlots() {
    return {
      bg: els.decorBg,
      transition: els.transitionStage,
      header: els.headerDecorSlot,
      nav: els.navDecorSlot,
      spotlight: els.spotlightDecorSlot,
      downloads: els.downloadDecorSlot,
      footer: els.footerDecorSlot
    };
  }

  function clearDecorSlots() {
    var slots = getDecorSlots();
    slots.bg.innerHTML = '';
    slots.header.innerHTML = '';
    slots.nav.innerHTML = '';
    slots.spotlight.innerHTML = '';
    slots.downloads.innerHTML = '';
    slots.footer.innerHTML = '';
  }

  /* Populate Genre Options */
  function initGenreOptions() {
    var seen = Object.create(null);
    Data.GAMES.forEach(function (g) {
      seen[g.genre] = true;
    });
    Object.keys(seen).sort().forEach(function (genre) {
      var opt = document.createElement('option');
      opt.value = genre;
      opt.textContent = genre;
      els.genreFilter.appendChild(opt);
    });
  }

  /* Build the 48-Game DOM ONCE (Single HTML Structure across all 5 Themes) */
  const gameItemMap = Object.create(null);

  function buildLibraryListOnce() {
    var frag = document.createDocumentFragment();
    Data.GAMES.forEach(function (game, idx) {
      var li = document.createElement('li');
      li.className = 'game-item';
      li.dataset.gameId = game.id;
      li.dataset.status = game.status;
      li.dataset.index = pad2(idx + 1);

      var coverUrl = Covers.getCoverDataUrl(game, idx);

      li.innerHTML =
        '<article class="game-card">' +
          '<button type="button" class="game-select-btn" data-select-game="' + game.id + '" aria-pressed="false">' +
            '<span class="game-idx">' + pad2(idx + 1) + '</span>' +
            '<span class="game-cover-box">' +
              '<img class="game-cover-img" src="' + coverUrl + '" alt="' + escapeHtml(game.title) + ' 표지" width="400" height="500">' +
            '</span>' +
            '<span class="game-info">' +
              '<span class="game-code-row">' +
                '<span class="game-code">' + escapeHtml(game.code) + '</span>' +
                '<span class="game-year">' + game.year + '</span>' +
                '<span class="game-status-tag" data-status="' + game.status + '">' + STATUS_LABELS[game.status] + '</span>' +
              '</span>' +
              '<strong class="game-title">' + escapeHtml(game.title) + '</strong>' +
              '<span class="game-en-title">' + escapeHtml(game.enTitle) + '</span>' +
              '<span class="game-tagline">' + escapeHtml(game.tagline) + '</span>' +
              '<span class="game-meta-row">' +
                '<span class="game-studio">' + escapeHtml(game.studio) + '</span>' +
                '<span class="game-genre">' + escapeHtml(game.genre) + '</span>' +
                '<span class="game-size">' + game.sizeGb.toFixed(1) + ' GB</span>' +
                '<span class="game-hours">' + formatPlaytime(game.playtimeHrs) + '</span>' +
                '<span class="game-rating">★ ' + game.rating + '</span>' +
              '</span>' +
            '</span>' +
          '</button>' +
          '<div class="game-quick-actions">' +
            '<button type="button" class="game-action-btn" data-quick-action="' + game.id + '">' +
              (game.status === 'installed' ? '실행' : (game.status === 'update' ? '업데이트' : '설치')) +
            '</button>' +
            '<button type="button" class="game-open-btn" data-open-detail="' + game.id + '">상세</button>' +
          '</div>' +
        '</article>';

      gameItemMap[game.id] = li;
      frag.appendChild(li);
    });
    els.gameList.appendChild(frag);
  }

  /* Filter, Sort & Empty-State Visibility (without destroying DOM nodes!) */
  function updateLibraryDisplay() {
    var totalCount = state.emptyLibraryMode ? 0 : Data.GAMES.length;
    els.navCountLibrary.textContent = String(totalCount);
    els.brandCountLabel.textContent = '보관함 ' + totalCount + '종';
    els.toggleEmptyMode.setAttribute('aria-pressed', state.emptyLibraryMode ? 'true' : 'false');
    els.toggleEmptyMode.textContent = state.emptyLibraryMode ? '보관함 복원 (48)' : '빈 보관함 보기';

    if (state.emptyLibraryMode) {
      els.gameList.hidden = true;
      els.stateNoResults.hidden = true;
      els.stateEmptyLibrary.hidden = false;
      els.librarySummary.textContent = '등록된 게임 0개 (빈 보관함 상태)';
      return;
    }

    els.stateEmptyLibrary.hidden = true;

    var q = state.searchQuery.trim().toLowerCase();
    var filtered = Data.GAMES.filter(function (g) {
      if (state.genreFilter !== 'all' && g.genre !== state.genreFilter) return false;
      if (state.statusFilter !== 'all' && g.status !== state.statusFilter) return false;
      if (!q) return true;
      return (
        g.title.toLowerCase().indexOf(q) !== -1 ||
        g.enTitle.toLowerCase().indexOf(q) !== -1 ||
        g.studio.toLowerCase().indexOf(q) !== -1 ||
        g.genre.toLowerCase().indexOf(q) !== -1 ||
        g.code.toLowerCase().indexOf(q) !== -1 ||
        g.tagline.toLowerCase().indexOf(q) !== -1 ||
        g.tags.some(function (t) { return t.toLowerCase().indexOf(q) !== -1; })
      );
    });

    filtered.sort(function (a, b) {
      if (state.sortBy === 'title') return a.title.localeCompare(b.title, 'ko');
      if (state.sortBy === 'playtime') return b.playtimeHrs - a.playtimeHrs;
      if (state.sortBy === 'size') return b.sizeGb - a.sizeGb;
      if (state.sortBy === 'rating') return b.rating - a.rating;
      return gameIndexById[a.id] - gameIndexById[b.id];
    });

    var visibleIds = Object.create(null);
    filtered.forEach(function (g) { visibleIds[g.id] = true; });

    Data.GAMES.forEach(function (g) {
      var li = gameItemMap[g.id];
      li.hidden = !visibleIds[g.id];
    });

    // Reorder visible items without destroying them
    filtered.forEach(function (g) {
      els.gameList.appendChild(gameItemMap[g.id]);
    });

    var installedCount = Data.GAMES.filter(function (g) { return g.status === 'installed'; }).length;

    if (filtered.length === 0) {
      els.gameList.hidden = true;
      els.stateNoResults.hidden = false;
      var descQuery = state.searchQuery.trim()
        ? '"' + state.searchQuery.trim() + '"'
        : '선택한 필터(' + (state.genreFilter !== 'all' ? state.genreFilter : '전체 장르') + ' / ' + (state.statusFilter !== 'all' ? STATUS_LABELS[state.statusFilter] : '전체 상태') + ')';
      els.noResultsQuery.textContent = descQuery;
      els.librarySummary.textContent = '검색 결과 0개 (전체 48개)';
    } else {
      els.gameList.hidden = false;
      els.stateNoResults.hidden = true;
      els.librarySummary.textContent = '전체 48개 중 ' + filtered.length + '개 표시 · 설치됨 ' + installedCount + '개';
    }
  }

  /* Update Selected Game in List + Spotlight + Detail */
  function selectGame(gameId, openDetail) {
    var game = gameById[gameId];
    if (!game) return;
    state.selectedGameId = game.id;

    // Update active item selection marker in library list
    Data.GAMES.forEach(function (g) {
      var li = gameItemMap[g.id];
      var isSel = g.id === state.selectedGameId;
      li.classList.toggle('is-selected', isSel);
      var btn = li.querySelector('.game-select-btn');
      if (btn) btn.setAttribute('aria-pressed', isSel ? 'true' : 'false');
    });

    renderSpotlight(game);
    renderDetail(game);
    els.navCountDetail.textContent = game.code;

    var activeDecor = DecorRegistry[state.theme];
    if (activeDecor && typeof activeDecor.onSelectGame === 'function') {
      activeDecor.onSelectGame(game, gameIndexById[game.id], getDecorSlots());
    }

    if (openDetail) {
      setView('detail');
    }
  }

  function renderSpotlight(game) {
    var idx = gameIndexById[game.id];
    els.spotlightIndex.textContent = pad2(idx + 1);
    els.spotlightCode.textContent = game.code;
    els.spotlightStatus.textContent = STATUS_LABELS[game.status];
    els.spotlightStatus.dataset.status = game.status;
    els.spotlightCover.src = Covers.getCoverDataUrl(game, idx);
    els.spotlightCover.alt = game.title + ' 대표 표지';
    els.spotlightTitle.textContent = game.title;
    els.spotlightEn.textContent = game.enTitle;
    els.spotlightTagline.textContent = game.tagline;
    els.spotlightStudio.textContent = game.studio;
    els.spotlightGenre.textContent = game.genre;
    els.spotlightPlaytime.textContent = formatPlaytime(game.playtimeHrs);
    els.spotlightSize.textContent = game.sizeGb.toFixed(1) + ' GB';
    els.spotlightLaunch.textContent =
      state.runningGameId === game.id
        ? '실행 중 · 종료'
        : (game.status === 'installed' ? '지금 실행' : (game.status === 'update' ? '업데이트 시작' : '설치 대기열 추가'));
  }

  function renderDetail(game) {
    var idx = gameIndexById[game.id];
    els.detailKicker.textContent = 'SECTION 02 · ' + game.code + ' · NO.' + pad2(idx + 1);
    els.detailTitle.textContent = game.title;
    els.detailEnTitle.textContent = game.enTitle;
    els.detailStatusBadge.textContent = STATUS_LABELS[game.status];
    els.detailStatusBadge.dataset.status = game.status;
    els.detailCover.src = Covers.getCoverDataUrl(game, idx);
    els.detailCover.alt = game.title + ' 고해상도 표지';
    els.detailCoverCaption.textContent = game.code + ' · ' + game.studio + ' (' + game.year + ')';
    els.detailTagline.textContent = game.tagline;
    els.detailDescription.textContent = game.description;
    els.detailStudio.textContent = game.studio;
    els.detailYear.textContent = String(game.year);
    els.detailGenre.textContent = game.genre;
    els.detailVersion.textContent = game.version;
    els.detailSize.textContent = game.sizeGb.toFixed(1) + ' GB';
    els.detailPlaytime.textContent = formatPlaytime(game.playtimeHrs);
    els.detailLastPlayed.textContent = game.lastPlayed;
    els.detailRating.textContent = game.rating + ' / 100';

    els.detailPrimaryAction.textContent =
      state.runningGameId === game.id
        ? '실행 중 (클릭해 종료)'
        : (game.status === 'installed' ? '게임 실행' : (game.status === 'update' ? '업데이트 다운로드' : '설치 시작'));

    els.detailTags.innerHTML = game.tags.map(function (t) {
      return '<span class="tag-pill">#' + escapeHtml(t) + '</span>';
    }).join('');

    var pct = Math.round((game.achievements.unlocked / game.achievements.total) * 100);
    els.detailAchBar.setAttribute('aria-valuenow', String(pct));
    els.detailAchFill.style.width = pct + '%';
    els.detailAchLabel.textContent =
      game.achievements.unlocked + ' / ' + game.achievements.total + ' 달성 (' + pct + '%)';

    els.detailSpecMin.textContent = game.specs.min;
    els.detailSpecRec.textContent = game.specs.rec;

    // Related friends playing this game
    var playingFriends = Data.FRIENDS.filter(function (f) { return f.gameId === game.id; });
    if (playingFriends.length > 0) {
      els.detailRelatedFriends.innerHTML = playingFriends.map(function (f) {
        return '<div class="related-item"><strong>' + escapeHtml(f.name) + '</strong> (' + escapeHtml(f.handle) + ') — ' + escapeHtml(f.activity) + '</div>';
      }).join('');
    } else {
      els.detailRelatedFriends.innerHTML = '<div class="related-item">현재 이 게임을 실행 중인 친구가 없습니다.</div>';
    }

    // Related patch notes
    var relatedPatches = Data.PATCH_NOTES.filter(function (p) { return p.gameId === game.id; });
    if (relatedPatches.length > 0) {
      els.detailRelatedPatches.innerHTML = relatedPatches.map(function (p) {
        return '<div class="related-item">' +
          '<strong>' + escapeHtml(p.version) + '</strong> · ' + escapeHtml(p.title) + ' (' + escapeHtml(p.date) + ') ' +
          '<button type="button" class="inline-link-btn" data-jump-patch="' + p.id + '">패치 보기</button>' +
        '</div>';
      }).join('');
    } else {
      els.detailRelatedPatches.innerHTML = '<div class="related-item">최신 안정화 빌드(' + escapeHtml(game.version) + ')가 적용되어 있습니다.</div>';
    }
  }

  function handleGamePrimaryAction(gameId) {
    var game = gameById[gameId];
    if (!game) return;
    if (game.status === 'installed') {
      if (state.runningGameId === game.id) {
        state.runningGameId = null;
        els.detailActionFeedback.textContent = game.title + ' 세션을 종료했습니다.';
        announce(game.title + ' 종료됨');
      } else {
        state.runningGameId = game.id;
        els.detailActionFeedback.textContent = game.title + ' (' + game.version + ') 로컬 프로세스를 시작했습니다.';
        announce(game.title + ' 실행됨');
      }
      renderSpotlight(game);
      renderDetail(game);
      updateFooterStatus();
    } else {
      // Queue or resume download if not already in downloads
      var existing = state.downloads.find(function (d) { return d.gameId === game.id; });
      if (existing) {
        existing.state = 'downloading';
        existing.speedMbps = 48.2;
        existing.diskMbps = 66.5;
        existing.eta = '계산 중...';
        existing.errorCode = '';
        existing.errorDetail = '';
      } else {
        state.downloads.unshift({
          id: 'dl-' + Date.now(),
          gameId: game.id,
          label: game.title + ' — ' + (game.status === 'update' ? game.version + ' 업데이트' : '전체 설치 파일'),
          state: 'downloading',
          progress: 4.5,
          downloadedGb: +(game.sizeGb * 0.045).toFixed(2),
          totalGb: game.sizeGb,
          speedMbps: 52.4,
          diskMbps: 71.8,
          eta: '05분 18초 남음',
          drive: 'D:\\Vault\\Games',
          errorCode: '',
          errorDetail: ''
        });
      }
      renderDownloads();
      els.detailActionFeedback.textContent = game.title + ' 항목이 다운로드 큐에 추가되었습니다.';
      announce(game.title + ' 다운로드 시작');
    }
  }

  /* Render Download Queue */
  function renderDownloads() {
    var activeCount = 0;
    var pausedCount = 0;
    var errorCount = 0;
    var totalSpeed = 0;
    var totalDisk = 0;

    state.downloads.forEach(function (d) {
      if (d.state === 'downloading') {
        activeCount++;
        totalSpeed += d.speedMbps;
        totalDisk += d.diskMbps;
      } else if (d.state === 'paused') {
        pausedCount++;
      } else if (d.state === 'error') {
        errorCount++;
      }
    });

    els.dlTotalSpeed.textContent = totalSpeed.toFixed(1) + ' MB/s';
    els.dlDiskSpeed.textContent = totalDisk.toFixed(1) + ' MB/s';
    els.dlCountActive.textContent = activeCount + '건';
    els.dlCountPaused.textContent = pausedCount + '건';
    els.dlCountError.textContent = errorCount + '건';
    els.navCountDownloads.textContent = String(state.downloads.length);

    els.downloadList.innerHTML = state.downloads.map(function (d) {
      var game = gameById[d.gameId];
      var idx = game ? gameIndexById[game.id] : 0;
      var cover = game ? Covers.getCoverDataUrl(game, idx) : '';
      var pct = Math.min(100, Math.max(0, d.progress));
      var actionBtn = '';
      if (d.state === 'downloading') {
        actionBtn = '<button type="button" class="btn-secondary" data-dl-action="pause" data-dl-id="' + d.id + '">일시정지</button>';
      } else if (d.state === 'paused') {
        actionBtn = '<button type="button" class="btn-primary" data-dl-action="resume" data-dl-id="' + d.id + '">재개</button>';
      } else {
        actionBtn = '<button type="button" class="btn-primary" data-dl-action="retry" data-dl-id="' + d.id + '">재시도</button>';
      }

      return (
        '<li class="download-item" data-dl-state="' + d.state + '">' +
          '<div class="dl-thumb-wrap">' +
            '<img class="dl-thumb" src="' + cover + '" alt="' + escapeHtml(game ? game.title : d.label) + ' 표지" width="400" height="500">' +
          '</div>' +
          '<div class="dl-main">' +
            '<div class="dl-head">' +
              '<span class="dl-state-badge" data-dl-state="' + d.state + '">' + DL_STATE_LABELS[d.state] + '</span>' +
              '<strong class="dl-title">' + escapeHtml(d.label) + '</strong>' +
              '<span class="dl-pct">' + pct.toFixed(1) + '%</span>' +
            '</div>' +
            '<div class="progress-track dl-progress-track" role="progressbar" aria-label="' + escapeHtml(d.label) + ' 진행률" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(pct) + '">' +
              '<div class="progress-fill" style="width:' + pct.toFixed(1) + '%"></div>' +
            '</div>' +
            '<div class="dl-meta">' +
              '<span>' + d.downloadedGb.toFixed(2) + ' / ' + d.totalGb.toFixed(1) + ' GB</span>' +
              '<span>' + (d.state === 'downloading' ? d.speedMbps.toFixed(1) + ' MB/s' : '0.0 MB/s') + '</span>' +
              '<span>' + escapeHtml(d.eta) + '</span>' +
              '<span class="dl-drive">' + escapeHtml(d.drive) + '</span>' +
            '</div>' +
            (d.state === 'error'
              ? '<div class="dl-error-box" role="alert"><strong>' + escapeHtml(d.errorCode) + '</strong> — ' + escapeHtml(d.errorDetail) + '</div>'
              : '') +
          '</div>' +
          '<div class="dl-actions">' +
            actionBtn +
            '<button type="button" class="btn-secondary" data-dl-action="inspect" data-dl-id="' + d.id + '">게임 보기</button>' +
          '</div>' +
        '</li>'
      );
    }).join('');
  }

  /* Gentle live download progress tick */
  function startDownloadSimulation() {
    setInterval(function () {
      var changed = false;
      state.downloads.forEach(function (d) {
        if (d.state === 'downloading' && d.progress < 99.6) {
          d.progress = +(d.progress + 0.15).toFixed(2);
          d.downloadedGb = +((d.progress / 100) * d.totalGb).toFixed(2);
          changed = true;
        }
      });
      if (changed && state.view === 'downloads') {
        // Update progress bars and text in place without killing focus
        var items = els.downloadList.querySelectorAll('.download-item');
        state.downloads.forEach(function (d, idx) {
          var row = items[idx];
          if (!row || d.state !== 'downloading') return;
          var pctEl = row.querySelector('.dl-pct');
          var fillEl = row.querySelector('.progress-fill');
          var trackEl = row.querySelector('.dl-progress-track');
          var metaFirst = row.querySelector('.dl-meta span');
          if (pctEl) pctEl.textContent = d.progress.toFixed(1) + '%';
          if (fillEl) fillEl.style.width = d.progress.toFixed(1) + '%';
          if (trackEl) trackEl.setAttribute('aria-valuenow', String(Math.round(d.progress)));
          if (metaFirst) metaFirst.textContent = d.downloadedGb.toFixed(2) + ' / ' + d.totalGb.toFixed(1) + ' GB';
        });
      }
    }, 1800);
  }

  /* Render Friends List */
  function renderFriends() {
    var list = Data.FRIENDS.filter(function (f) {
      return state.friendFilter === 'all' || f.status === state.friendFilter;
    });

    els.friendsList.innerHTML = list.map(function (f) {
      var origIdx = Data.FRIENDS.indexOf(f);
      var avatar = Covers.getAvatarDataUrl(f, origIdx);
      var actionLabel = f.status === 'in-game' ? '세션 합류' : (f.status === 'offline' ? '메모 남기기' : '초대 보내기');
      return (
        '<li class="friend-item" data-friend-status="' + f.status + '">' +
          '<img class="friend-avatar" src="' + avatar + '" alt="' + escapeHtml(f.name) + ' 아바타" width="48" height="48">' +
          '<div class="friend-info">' +
            '<div class="friend-head">' +
              '<strong class="friend-name">' + escapeHtml(f.name) + '</strong>' +
              '<span class="friend-handle">@' + escapeHtml(f.handle) + '</span>' +
              '<span class="friend-status-badge" data-friend-status="' + f.status + '">' + FRIEND_STATUS_LABELS[f.status] + '</span>' +
            '</div>' +
            '<p class="friend-activity">' + escapeHtml(f.activity) + '</p>' +
            '<p class="friend-meta">' + escapeHtml(f.session) + ' · ' + escapeHtml(f.since) + '</p>' +
          '</div>' +
          '<div class="friend-actions">' +
            '<button type="button" class="btn-secondary" data-friend-act="' + f.id + '">' + actionLabel + '</button>' +
            (f.gameId ? '<button type="button" class="btn-secondary" data-open-detail="' + f.gameId + '">게임 정보</button>' : '') +
          '</div>' +
        '</li>'
      );
    }).join('');
  }

  /* Render Patch Notes */
  function renderPatches() {
    var list = Data.PATCH_NOTES.filter(function (p) {
      return state.patchFilter === 'all' || p.category === state.patchFilter;
    });

    els.patchesList.innerHTML = list.map(function (p) {
      var game = gameById[p.gameId];
      return (
        '<li class="patch-item" id="patch-' + p.id + '">' +
          '<article class="patch-card">' +
            '<header class="patch-head">' +
              '<div class="patch-badges">' +
                '<span class="patch-version">' + escapeHtml(p.version) + '</span>' +
                '<span class="patch-category">' + escapeHtml(p.category) + '</span>' +
                '<span class="patch-game-name">' + escapeHtml(game ? game.title : p.gameId) + '</span>' +
              '</div>' +
              '<div class="patch-meta">' +
                '<time datetime="' + p.date + '">' + p.date + '</time>' +
                '<span>' + escapeHtml(p.build) + '</span>' +
                '<span>' + escapeHtml(p.size) + '</span>' +
              '</div>' +
            '</header>' +
            '<h3 class="patch-title">' + escapeHtml(p.title) + '</h3>' +
            '<p class="patch-summary">' + escapeHtml(p.summary) + '</p>' +
            '<ul class="patch-changes">' +
              p.changes.map(function (c) { return '<li>' + escapeHtml(c) + '</li>'; }).join('') +
            '</ul>' +
            '<div class="patch-footer">' +
              '<button type="button" class="btn-secondary" data-open-detail="' + p.gameId + '">해당 게임 상세 열기</button>' +
            '</div>' +
          '</article>' +
        '</li>'
      );
    }).join('');
  }

  /* View Switching */
  function setView(viewName, opts) {
    if (!/^(library|detail|downloads|friends|patches)$/.test(viewName)) return;
    state.view = viewName;
    els.html.setAttribute('data-view', viewName);

    els.viewPanels.forEach(function (panel) {
      var active = panel.dataset.viewPanel === viewName;
      panel.hidden = !active;
    });

    els.navButtons.forEach(function (btn) {
      var active = btn.dataset.viewBtn === viewName;
      if (active) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });

    if (viewName === 'detail') {
      renderDetail(gameById[state.selectedGameId]);
    } else if (viewName === 'downloads') {
      renderDownloads();
    } else if (viewName === 'friends') {
      renderFriends();
    } else if (viewName === 'patches') {
      renderPatches();
    }

    if (!opts || !opts.preserveScroll) {
      window.scrollTo(0, 0);
    }

    var activeDecor = DecorRegistry[state.theme];
    if (activeDecor && typeof activeDecor.onViewChange === 'function') {
      activeDecor.onViewChange(viewName, getDecorSlots());
    }

    updateFooterStatus();
  }

  function updateFooterStatus() {
    var themeInfo = Data.THEMES[state.theme];
    var runMsg = state.runningGameId ? ' · 실행 중: ' + gameById[state.runningGameId].title : '';
    var viewLabels = {
      library: '라이브러리',
      detail: '게임 상세',
      downloads: '다운로드 큐',
      friends: '친구 목록',
      patches: '패치 노트'
    };
    els.footerStatus.textContent =
      themeInfo.statusPrefix + ' · ' + viewLabels[state.view] + ' · 선택: ' + gameById[state.selectedGameId].code + runMsg;
  }

  /* Theme Switching — Preserves Scroll Position, Selected Game, Search Input & Caret, and Runs Signature Transition */
  function setTheme(nextTheme, options) {
    var num = Number(nextTheme);
    if (num < 1 || num > 5 || isNaN(num)) return;
    var animate = !(options && options.instant);
    var prevTheme = state.theme;

    // 1. Capture exact live user state BEFORE changing theme
    var savedScrollY = window.scrollY;
    var savedSearchVal = els.searchInput.value;
    var searchHadFocus = document.activeElement === els.searchInput;
    var savedSelStart = searchHadFocus ? els.searchInput.selectionStart : null;
    var savedSelEnd = searchHadFocus ? els.searchInput.selectionEnd : null;

    // 2. Unmount previous theme decorative script
    if (prevTheme !== num && DecorRegistry[prevTheme] && typeof DecorRegistry[prevTheme].unmount === 'function') {
      DecorRegistry[prevTheme].unmount(getDecorSlots());
    }
    clearDecorSlots();

    // 3. Apply new theme attribute & ARIA radio states
    state.theme = num;
    els.html.setAttribute('data-theme', String(num));

    els.themeButtons.forEach(function (btn) {
      var isCurrent = Number(btn.dataset.themeSelect) === num;
      btn.setAttribute('aria-checked', isCurrent ? 'true' : 'false');
    });

    var themeMeta = Data.THEMES[num];
    els.brandEdition.textContent = themeMeta.code;
    updateFooterStatus();

    // 4. Mount new theme decorative script & trigger its signature transition spectacle
    var nextDecor = DecorRegistry[num];
    if (nextDecor) {
      if (animate && prevTheme !== num && typeof nextDecor.playTransition === 'function') {
        var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (!reduced) {
          nextDecor.playTransition(els.transitionStage, prevTheme);
        }
      }
      if (typeof nextDecor.mount === 'function') {
        nextDecor.mount(getDecorSlots(), {
          game: gameById[state.selectedGameId],
          gameIndex: gameIndexById[state.selectedGameId],
          view: state.view,
          downloads: state.downloads
        });
      }
    }

    // 5. Restore search input text, caret & scroll position without loss
    if (els.searchInput.value !== savedSearchVal) {
      els.searchInput.value = savedSearchVal;
    }
    if (searchHadFocus) {
      els.searchInput.focus({ preventScroll: true });
      if (savedSelStart !== null && savedSelEnd !== null) {
        try {
          els.searchInput.setSelectionRange(savedSelStart, savedSelEnd);
        } catch (e) {}
      }
    }

    // Restore scroll position cleanly after layout reflow
    window.scrollTo(0, savedScrollY);
    requestAnimationFrame(function () {
      window.scrollTo(0, savedScrollY);
    });

    // Update URL query safely when not in demo mode (works gracefully on file://)
    if (options && options.updateUrl) {
      try {
        var url = new URL(window.location.href);
        url.searchParams.set('theme', String(num));
        window.history.replaceState(null, '', url.toString());
      } catch (e) {}
    }

    announce('디자인 언어 변경: ' + themeMeta.fullName);
  }

  /* Demo Showcase Mode (?demo=1): Cycles 5 Themes × (Library -> Detail -> Downloads) */
  const DEMO_STOPS = [];
  const DEMO_FEATURE_GAMES = ['g01', 'g05', 'g38', 'g12', 'g41'];
  for (var t = 1; t <= 5; t++) {
    DEMO_STOPS.push({ theme: t, view: 'library', gameId: DEMO_FEATURE_GAMES[t - 1] });
    DEMO_STOPS.push({ theme: t, view: 'detail', gameId: DEMO_FEATURE_GAMES[t - 1] });
    DEMO_STOPS.push({ theme: t, view: 'downloads', gameId: DEMO_FEATURE_GAMES[t - 1] });
  }

  function applyDemoStop(idx, isInitial) {
    var total = DEMO_STOPS.length;
    state.demo.stepIndex = ((idx % total) + total) % total;
    var stop = DEMO_STOPS[state.demo.stepIndex];

    state.emptyLibraryMode = false;
    state.searchQuery = '';
    els.searchInput.value = '';
    els.searchClear.hidden = true;
    state.genreFilter = 'all';
    state.statusFilter = 'all';
    els.genreFilter.value = 'all';
    els.statusFilter.value = 'all';
    updateLibraryDisplay();

    selectGame(stop.gameId, false);
    setView(stop.view);
    if (stop.theme !== state.theme || isInitial) {
      setTheme(stop.theme, { instant: isInitial, updateUrl: false });
    }

    var viewKr = stop.view === 'library' ? '라이브러리' : (stop.view === 'detail' ? '게임 상세' : '다운로드 큐');
    els.demoStepLabel.textContent =
      pad2(state.demo.stepIndex + 1) + ' / ' + total + ' · ' + Data.THEMES[stop.theme].shortName + ' · ' + viewKr;
  }

  function scheduleDemoTick() {
    clearTimeout(state.demo.timerId);
    if (!state.demo.active || state.demo.paused) return;
    state.demo.timerId = setTimeout(function () {
      applyDemoStop(state.demo.stepIndex + 1, false);
      scheduleDemoTick();
    }, 3000);
  }

  function startDemoMode() {
    state.demo.active = true;
    state.demo.paused = false;
    els.demoHud.hidden = false;
    els.demoToggle.textContent = '일시정지';
    els.demoToggle.setAttribute('aria-pressed', 'false');
    applyDemoStop(0, true);
    scheduleDemoTick();
  }

  function stopDemoMode() {
    state.demo.active = false;
    clearTimeout(state.demo.timerId);
    els.demoHud.hidden = true;
    announce('심사 데모 모드를 종료했습니다.');
  }

  /* Event Bindings */
  function bindEvents() {
    // Theme radio buttons
    els.themeButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        setTheme(btn.dataset.themeSelect, { updateUrl: !state.demo.active });
      });
      btn.addEventListener('keydown', function (e) {
        var idx = els.themeButtons.indexOf(btn);
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          e.preventDefault();
          var next = els.themeButtons[(idx + 1) % els.themeButtons.length];
          next.focus();
          setTheme(next.dataset.themeSelect, { updateUrl: !state.demo.active });
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault();
          var prev = els.themeButtons[(idx - 1 + els.themeButtons.length) % els.themeButtons.length];
          prev.focus();
          setTheme(prev.dataset.themeSelect, { updateUrl: !state.demo.active });
        }
      });
    });

    // View navigation
    els.navButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        setView(btn.dataset.viewBtn);
      });
    });

    // Search & Filters
    els.searchInput.addEventListener('input', function () {
      state.searchQuery = els.searchInput.value;
      els.searchClear.hidden = state.searchQuery.length === 0;
      if (state.view !== 'library') {
        setView('library', { preserveScroll: true });
      }
      updateLibraryDisplay();
    });

    els.searchClear.addEventListener('click', function () {
      state.searchQuery = '';
      els.searchInput.value = '';
      els.searchClear.hidden = true;
      updateLibraryDisplay();
      els.searchInput.focus();
    });

    els.genreFilter.addEventListener('change', function () {
      state.genreFilter = els.genreFilter.value;
      if (state.view !== 'library') setView('library', { preserveScroll: true });
      updateLibraryDisplay();
    });

    els.statusFilter.addEventListener('change', function () {
      state.statusFilter = els.statusFilter.value;
      if (state.view !== 'library') setView('library', { preserveScroll: true });
      updateLibraryDisplay();
    });

    els.sortSelect.addEventListener('change', function () {
      state.sortBy = els.sortSelect.value;
      updateLibraryDisplay();
    });

    els.toggleEmptyMode.addEventListener('click', function () {
      state.emptyLibraryMode = !state.emptyLibraryMode;
      if (state.view !== 'library') setView('library');
      updateLibraryDisplay();
      announce(state.emptyLibraryMode ? '빈 보관함 상태를 표시합니다.' : '48개 게임 보관함을 복원했습니다.');
    });

    els.resetSearchBtn.addEventListener('click', function () {
      state.searchQuery = '';
      state.genreFilter = 'all';
      state.statusFilter = 'all';
      els.searchInput.value = '';
      els.searchClear.hidden = true;
      els.genreFilter.value = 'all';
      els.statusFilter.value = 'all';
      updateLibraryDisplay();
      els.searchInput.focus();
    });

    els.restoreLibraryBtn.addEventListener('click', function () {
      state.emptyLibraryMode = false;
      updateLibraryDisplay();
      announce('48개 게임 보관함을 복원했습니다.');
    });

    els.emptyGotoDownloads.addEventListener('click', function () {
      setView('downloads');
    });

    // Quick search suggestion chips in No Results empty state
    document.querySelectorAll('[data-quick-search]').forEach(function (chip) {
      chip.addEventListener('click', function () {
        var term = chip.dataset.quickSearch;
        state.searchQuery = term;
        state.genreFilter = 'all';
        state.statusFilter = 'all';
        els.genreFilter.value = 'all';
        els.statusFilter.value = 'all';
        els.searchInput.value = term;
        els.searchClear.hidden = false;
        updateLibraryDisplay();
      });
    });

    // Library list delegated events
    els.gameList.addEventListener('click', function (e) {
      var openBtn = e.target.closest('[data-open-detail]');
      if (openBtn) {
        selectGame(openBtn.dataset.openDetail, true);
        return;
      }
      var actBtn = e.target.closest('[data-quick-action]');
      if (actBtn) {
        selectGame(actBtn.dataset.quickAction, false);
        handleGamePrimaryAction(actBtn.dataset.quickAction);
        return;
      }
      var selBtn = e.target.closest('[data-select-game]');
      if (selBtn) {
        var gid = selBtn.dataset.selectGame;
        if (state.selectedGameId === gid) {
          selectGame(gid, true);
        } else {
          selectGame(gid, false);
        }
      }
    });

    // Live spotlight update on keyboard focus inside game list
    els.gameList.addEventListener('focusin', function (e) {
      var selBtn = e.target.closest('[data-select-game]');
      if (selBtn && selBtn.dataset.selectGame !== state.selectedGameId) {
        selectGame(selBtn.dataset.selectGame, false);
      }
    });

    // Keyboard navigation within game list (ArrowUp / ArrowDown / Enter)
    els.gameList.addEventListener('keydown', function (e) {
      var currentLi = e.target.closest('.game-item');
      if (!currentLi) return;
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      var visible = Array.prototype.slice.call(els.gameList.querySelectorAll('.game-item:not([hidden])'));
      var pos = visible.indexOf(currentLi);
      if (pos === -1) return;
      e.preventDefault();
      var target = visible[e.key === 'ArrowDown' ? Math.min(visible.length - 1, pos + 1) : Math.max(0, pos - 1)];
      if (target) {
        var btn = target.querySelector('.game-select-btn');
        if (btn) btn.focus();
      }
    });

    // Spotlight actions
    els.spotlightLaunch.addEventListener('click', function () {
      handleGamePrimaryAction(state.selectedGameId);
    });
    els.spotlightDetail.addEventListener('click', function () {
      setView('detail');
    });

    // Detail actions
    els.detailBackBtn.addEventListener('click', function () {
      setView('library');
    });
    els.detailPrevBtn.addEventListener('click', function () {
      var idx = gameIndexById[state.selectedGameId];
      var prev = Data.GAMES[(idx - 1 + Data.GAMES.length) % Data.GAMES.length];
      selectGame(prev.id, false);
    });
    els.detailNextBtn.addEventListener('click', function () {
      var idx = gameIndexById[state.selectedGameId];
      var next = Data.GAMES[(idx + 1) % Data.GAMES.length];
      selectGame(next.id, false);
    });
    els.detailPrimaryAction.addEventListener('click', function () {
      handleGamePrimaryAction(state.selectedGameId);
    });
    els.detailVerifyAction.addEventListener('click', function () {
      var game = gameById[state.selectedGameId];
      els.detailActionFeedback.textContent = game.title + ' 파일 무결성 검사 완료 — 손상된 블록 0건.';
      announce('무결성 검사 완료');
    });
    els.detailRelatedPatches.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-jump-patch]');
      if (!btn) return;
      state.patchFilter = 'all';
      els.patchFilterBtns.forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.patchFilter === 'all' ? 'true' : 'false'); });
      setView('patches');
      var target = document.getElementById('patch-' + btn.dataset.jumpPatch);
      if (target) target.scrollIntoView({ block: 'center' });
    });

    // Downloads actions
    els.dlPauseAll.addEventListener('click', function () {
      state.downloads.forEach(function (d) {
        if (d.state === 'downloading') {
          d.state = 'paused';
          d.speedMbps = 0;
          d.diskMbps = 0;
          d.eta = '일시정지됨 (전체 멈춤)';
        }
      });
      renderDownloads();
      announce('진행 중인 다운로드를 모두 멈췄습니다.');
    });

    els.dlResumeAll.addEventListener('click', function () {
      state.downloads.forEach(function (d) {
        if (d.state === 'paused') {
          d.state = 'downloading';
          d.speedMbps = 44.6;
          d.diskMbps = 62.0;
          d.eta = '재개됨 · 계산 중';
        }
      });
      renderDownloads();
      announce('멈춰 있던 다운로드를 재개했습니다.');
    });

    els.downloadList.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-dl-action]');
      if (!btn) return;
      var item = state.downloads.find(function (d) { return d.id === btn.dataset.dlId; });
      if (!item) return;
      var act = btn.dataset.dlAction;
      if (act === 'pause') {
        item.state = 'paused';
        item.speedMbps = 0;
        item.diskMbps = 0;
        item.eta = '일시정지됨 (사용자 요청)';
      } else if (act === 'resume' || act === 'retry') {
        item.state = 'downloading';
        item.speedMbps = 56.2;
        item.diskMbps = 78.4;
        item.eta = '복구 완료 · 전송 중';
        item.errorCode = '';
        item.errorDetail = '';
      } else if (act === 'inspect') {
        selectGame(item.gameId, true);
        return;
      }
      renderDownloads();
    });

    // Friends filters & interactions
    els.friendFilterBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.friendFilter = btn.dataset.friendFilter;
        els.friendFilterBtns.forEach(function (b) {
          b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
        });
        renderFriends();
      });
    });

    els.friendsList.addEventListener('click', function (e) {
      var openBtn = e.target.closest('[data-open-detail]');
      if (openBtn) {
        selectGame(openBtn.dataset.openDetail, true);
        return;
      }
      var actBtn = e.target.closest('[data-friend-act]');
      if (actBtn) {
        var fr = Data.FRIENDS.find(function (f) { return f.id === actBtn.dataset.friendAct; });
        if (fr) {
          els.friendsFeedback.textContent = fr.name + '(@' + fr.handle + ')님에게 요청을 전송했습니다.';
          announce(fr.name + '님에게 요청 전송됨');
        }
      }
    });

    // Patch note filters & game jumps
    els.patchFilterBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.patchFilter = btn.dataset.patchFilter;
        els.patchFilterBtns.forEach(function (b) {
          b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
        });
        renderPatches();
      });
    });

    els.patchesList.addEventListener('click', function (e) {
      var openBtn = e.target.closest('[data-open-detail]');
      if (openBtn) selectGame(openBtn.dataset.openDetail, true);
    });

    // Demo HUD controls
    els.demoPrev.addEventListener('click', function () {
      applyDemoStop(state.demo.stepIndex - 1, false);
      scheduleDemoTick();
    });
    els.demoNext.addEventListener('click', function () {
      applyDemoStop(state.demo.stepIndex + 1, false);
      scheduleDemoTick();
    });
    els.demoToggle.addEventListener('click', function () {
      state.demo.paused = !state.demo.paused;
      els.demoToggle.textContent = state.demo.paused ? '재생' : '일시정지';
      els.demoToggle.setAttribute('aria-pressed', state.demo.paused ? 'true' : 'false');
      scheduleDemoTick();
    });
    els.demoExit.addEventListener('click', stopDemoMode);

    // Global Keyboard Shortcuts (never hijack typing inside inputs/selects)
    document.addEventListener('keydown', function (e) {
      var tag = (e.target && e.target.tagName) || '';
      var typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if (e.key === 'Escape') {
        if (state.demo.active) {
          stopDemoMode();
          return;
        }
        if (typing && e.target === els.searchInput && els.searchInput.value) {
          state.searchQuery = '';
          els.searchInput.value = '';
          els.searchClear.hidden = true;
          updateLibraryDisplay();
          return;
        }
        if (state.view === 'detail') {
          setView('library');
        }
        return;
      }

      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        var viewMap = { '1': 'library', '2': 'detail', '3': 'downloads', '4': 'friends', '5': 'patches' };
        if (viewMap[e.key]) {
          e.preventDefault();
          setView(viewMap[e.key]);
          return;
        }
      }

      if (typing || e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key >= '1' && e.key <= '5') {
        e.preventDefault();
        setTheme(Number(e.key), { updateUrl: !state.demo.active });
      } else if (e.key === '/') {
        e.preventDefault();
        els.searchInput.focus();
        els.searchInput.select();
      } else if (e.key === 'F1') {
        e.preventDefault(); setView('library');
      } else if (e.key === 'F2') {
        e.preventDefault(); setView('detail');
      } else if (e.key === 'F3') {
        e.preventDefault(); setView('downloads');
      } else if (e.key === 'F4') {
        e.preventDefault(); setView('friends');
      } else if (e.key === 'F5') {
        e.preventDefault(); setView('patches');
      }
    });
  }

  /* Startup */
  function init() {
    initGenreOptions();
    buildLibraryListOnce();
    renderDownloads();
    renderFriends();
    renderPatches();
    bindEvents();

    // Parse query parameters (?theme=1..5, ?demo=1, ?view=..., ?q=..., ?empty=library)
    var params = new URLSearchParams(window.location.search);
    var qParam = params.get('q');
    if (qParam) {
      state.searchQuery = qParam;
      els.searchInput.value = qParam;
      els.searchClear.hidden = false;
    }
    if (params.get('empty') === 'library') {
      state.emptyLibraryMode = true;
    }

    updateLibraryDisplay();
    selectGame(Data.GAMES[0].id, false);

    if (params.get('demo') === '1') {
      startDemoMode();
    } else {
      var initialTheme = Number(params.get('theme')) || state.theme || 1;
      if (initialTheme < 1 || initialTheme > 5) initialTheme = 1;
      var initialView = params.get('view') || state.view || 'library';
      setView(initialView, { preserveScroll: true });
      setTheme(initialTheme, { instant: true, updateUrl: false });
    }

    startDownloadSimulation();
  }

  window.LauncherApp = {
    setTheme: setTheme,
    setView: setView,
    selectGame: selectGame,
    getState: function () { return state; }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
