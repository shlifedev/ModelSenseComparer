(function () {
  'use strict';

  const DATA = window.LAUNCHER_DATA;
  const COVERS = window.COVER_ENGINE;

  const STATUS_LABEL = {
    installed: '설치됨',
    update: '업데이트 대기',
    not_installed: '미설치',
    downloading: '받는 중',
    paused: '멈춤',
    error: '오류',
    completed: '완료됨'
  };

  const FRIEND_STATUS_LABEL = {
    ingame: '게임 중',
    online: '온라인',
    away: '자리 비움',
    offline: '오프라인'
  };

  const THEME_COPY = {
    1: { eyebrow: 'SYS-LAB 94 // RACK LAUNCHER', sub: '90년대 산업용 계측 패널 모드', edition: 'LAB-94 / UNIT-01' },
    2: { eyebrow: '제48권 제312호 · 조간 특별판 · 2026년 12월 24일', sub: '한국게임신보 — 활판 다단 조판 에디션', edition: '조간 활판 제312호' },
    3: { eyebrow: 'KATALOG 03 / INTERNATIONALE TYPOGRAFIE', sub: '48개의 디지털 타이틀 색인', edition: 'KATALOG 03 / ZÜRICH' },
    4: { eyebrow: 'MIDNIGHT ARCHIVE · 35MM · 24FPS', sub: '심야 극장 필름 릴 아카이브', edition: 'REEL NO.04 / 2.39:1' },
    5: { eyebrow: 'DWG-2026-ARC · SCALE 1:100 · SHEET A-01', sub: '건축 청사진 · 제도판 모드', edition: 'DWG A-01 / REV.05' }
  };

  const state = {
    theme: 1,
    view: 'library',
    lastListView: 'library',
    selectedGameId: 'g01',
    libraryCleared: false,
    search: '',
    genre: 'all',
    statusFilter: 'all',
    sort: 'index',
    games: DATA.games.map(g => Object.assign({}, g)),
    downloads: DATA.initialDownloads.map(d => Object.assign({}, d)),
    speedHistory: [88, 94, 102, 97, 114, 108, 112, 105, 116, 109, 104, 110],
    friends: DATA.friends.map(f => Object.assign({}, f)),
    friendSearch: '',
    friendFilter: 'all',
    activeFriendId: 'f01',
    whispers: {
      f01: [
        { from: 'them', time: '10:08', text: '야간 해협 협동 방 열어뒀어요. 무전 감도 80% 설정!' },
        { from: 'me', time: '10:11', text: '패치 받고 바로 들어갈게요.' }
      ],
      f02: [
        { from: 'them', time: '09:54', text: '새 어깨 냉각 장갑 도탄 판정 꽤 묵직합니다.' }
      ],
      f05: [
        { from: 'them', time: '10:02', text: '오늘 저녁 8시 철의 합창 4인 파티 가능해요?' }
      ]
    },
    noteCategory: 'all',
    noteGame: 'all',
    demo: {
      active: false,
      paused: false,
      stepIndex: 0,
      timer: null,
      progressTimer: null,
      stepStart: 0,
      durationMs: 2800
    }
  };

  const els = {};
  let transitionTimer = null;
  let dlTickTimer = null;

  function $(id) { return document.getElementById(id); }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatEta(sec) {
    if (sec === null || sec === undefined || sec <= 0) return '-';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    if (m >= 60) return `${Math.floor(m / 60)}시간 ${m % 60}분`;
    return `${m}분 ${String(s).padStart(2, '0')}초`;
  }

  function getGame(id) {
    return state.games.find(g => g.id === id) || state.games[0];
  }

  function getDecorator(themeId) {
    return (window.ThemeDecorators && window.ThemeDecorators[themeId]) || null;
  }

  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function toast(message, kind) {
    const region = els.toastRegion;
    if (!region) return;
    const node = document.createElement('div');
    node.className = 'toast' + (kind ? ` is-${kind}` : '');
    node.textContent = message;
    region.appendChild(node);
    const dec = getDecorator(state.theme);
    if (dec && dec.onInteraction) dec.onInteraction('toast', node);
    setTimeout(() => {
      node.classList.add('is-leaving');
      setTimeout(() => node.remove(), 260);
    }, 2600);
  }

  function updateQueryParam(themeId) {
    if (state.demo.active) return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('theme', String(themeId));
      window.history.replaceState(null, '', url.toString());
    } catch (_) {
      /* file:// 환경 일부 브라우저 제한 무시 */
    }
  }

  /* ==================== THEME SWITCH + STATE PRESERVATION ==================== */

  function captureViewState() {
    const searchEl = els.searchInput;
    const isSearchFocused = document.activeElement === searchEl;
    const selStart = isSearchFocused ? searchEl.selectionStart : null;
    const selEnd = isSearchFocused ? searchEl.selectionEnd : null;
    const scrollY = window.scrollY || document.documentElement.scrollTop || 0;

    let anchorId = null;
    let anchorTop = 0;
    if (state.view === 'library' && scrollY > 140) {
      const cards = els.gameCollection.querySelectorAll('.game-item:not([hidden])');
      for (let i = 0; i < cards.length; i++) {
        const rect = cards[i].getBoundingClientRect();
        if (rect.bottom > 80) {
          anchorId = cards[i].dataset.gameId;
          anchorTop = rect.top;
          break;
        }
      }
    }
    return {
      scrollY,
      anchorId,
      anchorTop,
      isSearchFocused,
      selStart,
      selEnd
    };
  }

  function restoreViewState(snap) {
    if (!snap) return;
    if (snap.isSearchFocused && els.searchInput) {
      els.searchInput.focus({ preventScroll: true });
      if (snap.selStart !== null && snap.selEnd !== null) {
        try { els.searchInput.setSelectionRange(snap.selStart, snap.selEnd); } catch (_) {}
      }
    }

    if (snap.scrollY <= 0) {
      window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }

    if (state.view === 'library' && snap.anchorId) {
      const target = els.gameCollection.querySelector(`.game-item[data-game-id="${snap.anchorId}"]:not([hidden])`);
      if (target) {
        const nextTop = target.getBoundingClientRect().top + window.scrollY - snap.anchorTop;
        const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        window.scrollTo({ top: Math.max(0, Math.min(maxScroll, nextTop)), behavior: 'instant' });
        return;
      }
    }

    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo({ top: Math.max(0, Math.min(maxScroll, snap.scrollY)), behavior: 'instant' });
  }

  function applyThemeCopy(themeId) {
    const copy = THEME_COPY[themeId];
    if (!copy) return;
    els.brandEyebrow.textContent = copy.eyebrow;
    els.brandSub.textContent = copy.sub;
    els.footerEdition.textContent = copy.edition;
    const tObj = DATA.themes.find(t => t.id === themeId);
    document.title = `아르카나 런처 — ${tObj ? tObj.name : ''}`;
  }

  function setTheme(nextId, opts) {
    const options = opts || {};
    const id = Math.max(1, Math.min(5, Number(nextId) || 1));
    const prevId = state.theme;
    const animate = options.animate !== false && prevId !== id;
    const reduced = prefersReducedMotion();

    const snap = captureViewState();

    const performSwap = () => {
      const prevDec = getDecorator(prevId);
      if (prevDec && prevDec.onLeave) {
        try { prevDec.onLeave({ root: els.themeDecor, app: els.appShell }); } catch (_) {}
      }

      state.theme = id;
      document.documentElement.setAttribute('data-theme', String(id));
      applyThemeCopy(id);

      document.querySelectorAll('[data-theme-btn]').forEach(btn => {
        const active = Number(btn.dataset.themeBtn) === id;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });

      const nextDec = getDecorator(id);
      if (nextDec && nextDec.onEnter) {
        try { nextDec.onEnter({ root: els.themeDecor, app: els.appShell, state: getPublicState() }); } catch (_) {}
      }

      void document.body.offsetHeight;
      restoreViewState(snap);
      requestAnimationFrame(() => restoreViewState(snap));

      if (!options.silentUrl) updateQueryParam(id);
      if (state.demo.active) updateDemoLabel();
    };

    if (!animate) {
      performSwap();
      return;
    }

    const overlay = els.themeTransition;
    const nextDec = getDecorator(id);
    if (transitionTimer) {
      clearTimeout(transitionTimer);
      transitionTimer = null;
    }

    overlay.innerHTML = '';
    overlay.className = `theme-transition is-running is-entering-t${id}`;

    if (reduced) {
      overlay.classList.add('is-reduced');
      performSwap();
      transitionTimer = setTimeout(() => {
        overlay.className = 'theme-transition';
        overlay.innerHTML = '';
      }, 140);
      return;
    }

    let swapDelay = 170;
    let totalMs = 540;
    if (nextDec && typeof nextDec.renderTransition === 'function') {
      const info = nextDec.renderTransition(overlay, { prevId, nextId: id, label: THEME_COPY[id] });
      if (info && typeof info.swapAt === 'number') swapDelay = info.swapAt;
      if (info && typeof info.duration === 'number') totalMs = info.duration;
    }

    setTimeout(performSwap, swapDelay);
    transitionTimer = setTimeout(() => {
      overlay.className = 'theme-transition';
      overlay.innerHTML = '';
    }, totalMs);
  }

  function getPublicState() {
    const activeDl = state.downloads.filter(d => d.state === 'downloading').length;
    const errorDl = state.downloads.filter(d => d.state === 'error').length;
    return {
      view: state.view,
      theme: state.theme,
      selectedGameId: state.selectedGameId,
      gameCount: state.libraryCleared ? 0 : state.games.length,
      activeDownloads: activeDl,
      errorDownloads: errorDl
    };
  }

  function notifyDecoratorState() {
    const dec = getDecorator(state.theme);
    if (dec && dec.onStateChange) {
      try { dec.onStateChange(getPublicState()); } catch (_) {}
    }
  }

  /* ==================== NAVIGATION ==================== */

  function setView(viewName, opts) {
    const options = opts || {};
    if (viewName !== 'detail') state.lastListView = viewName;
    state.view = viewName;

    document.querySelectorAll('.view').forEach(sec => {
      const match = sec.id === `view-${viewName}`;
      sec.classList.toggle('is-active', match);
      sec.hidden = !match;
    });

    document.querySelectorAll('[data-nav]').forEach(btn => {
      const navTarget = viewName === 'detail' ? 'library' : viewName;
      const active = btn.dataset.nav === navTarget;
      btn.classList.toggle('is-active', active);
      if (active) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });

    if (viewName === 'detail') {
      renderDetail(state.selectedGameId);
    } else if (viewName === 'downloads') {
      renderDownloads();
    } else if (viewName === 'friends') {
      renderFriends();
    } else if (viewName === 'notes') {
      renderPatchNotes();
    }

    if (!options.preserveScroll) {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }

    const dec = getDecorator(state.theme);
    if (dec && dec.onInteraction) dec.onInteraction('view', viewName);
    notifyDecoratorState();
  }

  /* ==================== LIBRARY RENDERING ==================== */

  function populateSelectOptions() {
    const genres = Array.from(new Set(state.games.map(g => g.genre)));
    els.genreSelect.innerHTML = '<option value="all">전체 장르</option>' +
      genres.map(g => `<option value="${escapeHtml(g)}">${escapeHtml(g)}</option>`).join('');

    const notedIds = Array.from(new Set(DATA.patchNotes.map(n => n.gameId)));
    els.noteGameSelect.innerHTML = '<option value="all">전체 게임</option>' +
      notedIds.map(id => {
        const g = getGame(id);
        return `<option value="${escapeHtml(id)}">${escapeHtml(g.title)}</option>`;
      }).join('');
  }

  function renderLibraryHero() {
    const g = getGame(state.selectedGameId);
    const coverUri = COVERS.getCover(g);
    const sceneUri = COVERS.getScene(g, 1);
    const statusText = STATUS_LABEL[g.status] || g.status;
    const ctaText = g.status === 'installed' ? '실행하기' : g.status === 'update' ? '업데이트' : g.status === 'downloading' ? '다운로드 보기' : '설치하기';

    els.libraryHero.innerHTML = `
      <div class="hero-media">
        <img class="hero-cover" src="${coverUri}" alt="${escapeHtml(g.title)} 표지" width="300" height="400">
        <img class="hero-scene" src="${sceneUri}" alt="" aria-hidden="true" width="480" height="270">
      </div>
      <div class="hero-body">
        <p class="hero-kicker">${String(g.index).padStart(2, '0')} · ${escapeHtml(g.code)} · ${escapeHtml(g.genre)} · ${escapeHtml(statusText)}</p>
        <h3 class="hero-title">${escapeHtml(g.title)}</h3>
        <p class="hero-subtitle">${escapeHtml(g.subtitle)}</p>
        <p class="hero-summary">${escapeHtml(g.summary)}</p>
        <div class="hero-meta">
          <span><strong>${g.playtimeHours}</strong>시간</span>
          <span>평점 <strong>${g.rating}</strong></span>
          <span><strong>${g.sizeGb}</strong> GB</span>
          <span>최근 <strong>${escapeHtml(g.lastPlayed)}</strong></span>
        </div>
        <div class="hero-actions">
          <button type="button" class="primary-btn" data-hero-action="play">${ctaText}</button>
          <button type="button" class="secondary-btn" data-hero-action="detail">상세 정보 열기</button>
        </div>
      </div>
    `;
  }

  function buildGameCardsOnce() {
    const frag = document.createDocumentFragment();
    state.games.forEach(g => {
      const card = document.createElement('article');
      card.className = 'game-item';
      card.dataset.gameId = g.id;
      card.setAttribute('role', 'listitem');
      card.innerHTML = `
        <button type="button" class="game-open-btn" data-open-game="${g.id}" aria-label="${escapeHtml(g.title)} 상세 보기">
          <span class="game-index">${String(g.index).padStart(2, '0')}</span>
          <span class="game-cover-wrap">
            <img class="game-cover" src="${COVERS.getCover(g)}" alt="${escapeHtml(g.title)} 표지" width="300" height="400" loading="lazy">
            <span class="game-code-badge">${escapeHtml(g.code)}</span>
          </span>
          <span class="game-body">
            <span class="game-title">${escapeHtml(g.title)}</span>
            <span class="game-subtitle">${escapeHtml(g.subtitle)}</span>
            <span class="game-meta">
              <span class="game-genre">${escapeHtml(g.genre)}</span>
              <span class="game-status status-${g.status}">${escapeHtml(STATUS_LABEL[g.status])}</span>
            </span>
            <span class="game-stats">
              <span class="game-hours">${g.playtimeHours > 0 ? g.playtimeHours + 'h' : '신규'}</span>
              <span class="game-size">${g.sizeGb} GB</span>
              <span class="game-rating">★ ${g.rating}</span>
            </span>
          </span>
        </button>
        <button type="button" class="game-fav-btn ${g.favorite ? 'is-fav' : ''}" data-fav-game="${g.id}" aria-pressed="${g.favorite ? 'true' : 'false'}" aria-label="${escapeHtml(g.title)} 즐겨찾기 ${g.favorite ? '해제' : '추가'}">${g.favorite ? '★' : '☆'}</button>
      `;
      frag.appendChild(card);
    });
    els.gameCollection.appendChild(frag);
  }

  function updateGameCardStates() {
    els.gameCollection.querySelectorAll('.game-item').forEach(card => {
      const g = getGame(card.dataset.gameId);
      const isSelected = g.id === state.selectedGameId;
      card.classList.toggle('is-selected', isSelected);
      const statusEl = card.querySelector('.game-status');
      if (statusEl) {
        statusEl.className = `game-status status-${g.status}`;
        statusEl.textContent = STATUS_LABEL[g.status];
      }
      const favBtn = card.querySelector('.game-fav-btn');
      if (favBtn) {
        favBtn.classList.toggle('is-fav', g.favorite);
        favBtn.setAttribute('aria-pressed', g.favorite ? 'true' : 'false');
        favBtn.setAttribute('aria-label', `${g.title} 즐겨찾기 ${g.favorite ? '해제' : '추가'}`);
        favBtn.textContent = g.favorite ? '★' : '☆';
      }
    });
  }

  function applyLibraryFilters() {
    const toggleBtn = els.toggleEmptyLibBtn;
    toggleBtn.setAttribute('aria-pressed', state.libraryCleared ? 'true' : 'false');
    toggleBtn.textContent = state.libraryCleared ? '라이브러리 복원' : '빈 라이브러리 보기';

    if (state.libraryCleared) {
      els.libraryHero.hidden = true;
      els.gameCollection.hidden = true;
      els.emptySearch.hidden = true;
      els.emptyLibrary.hidden = false;
      els.libraryCount.textContent = '0개 게임 표시 중';
      els.librarySelectedHint.textContent = '라이브러리가 비어 있습니다';
      els.navCountLibrary.textContent = '0';
      els.teleGames.textContent = '0';
      notifyDecoratorState();
      return;
    }

    els.emptyLibrary.hidden = true;
    els.libraryHero.hidden = false;
    els.navCountLibrary.textContent = String(state.games.length);
    els.teleGames.textContent = String(state.games.length);

    const q = state.search.trim().toLowerCase();
    els.searchClearBtn.hidden = q.length === 0;

    let visibleGames = state.games.filter(g => {
      if (state.genre !== 'all' && g.genre !== state.genre) return false;
      if (state.statusFilter === 'favorite' && !g.favorite) return false;
      if (state.statusFilter !== 'all' && state.statusFilter !== 'favorite' && g.status !== state.statusFilter) return false;
      if (q) {
        const hay = `${g.title} ${g.subtitle} ${g.code} ${g.genre} ${g.developer} ${g.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    visibleGames = visibleGames.slice().sort((a, b) => {
      if (state.sort === 'title') return a.title.localeCompare(b.title, 'ko');
      if (state.sort === 'playtime') return b.playtimeHours - a.playtimeHours;
      if (state.sort === 'rating') return b.rating - a.rating;
      if (state.sort === 'size') return b.sizeGb - a.sizeGb;
      return a.index - b.index;
    });

    const visibleIds = new Set(visibleGames.map(g => g.id));
    els.gameCollection.querySelectorAll('.game-item').forEach(card => {
      card.hidden = !visibleIds.has(card.dataset.gameId);
    });

    visibleGames.forEach(g => {
      const node = els.gameCollection.querySelector(`.game-item[data-game-id="${g.id}"]`);
      if (node) els.gameCollection.appendChild(node);
    });

    if (visibleGames.length === 0) {
      els.libraryHero.hidden = true;
      els.gameCollection.hidden = true;
      els.emptySearch.hidden = false;
      const reason = q ? `“${state.search.trim()}” 검색어` : '현재 선택한 필터';
      els.emptySearchDesc.textContent = `${reason}에 해당하는 게임을 찾지 못했습니다. 검색어를 줄이거나 필터를 초기화해 보세요.`;
    } else {
      els.libraryHero.hidden = q.length > 0;
      els.emptySearch.hidden = true;
      els.gameCollection.hidden = false;
    }

    const sel = getGame(state.selectedGameId);
    els.libraryCount.textContent = `${visibleGames.length}개 게임 표시 중 (전체 ${state.games.length}종)`;
    els.librarySelectedHint.textContent = `선택됨: ${sel.title} (${sel.code})`;
    updateGameCardStates();
  }

  /* ==================== DETAIL RENDERING ==================== */

  function renderDetail(gameId) {
    const g = getGame(gameId);
    state.selectedGameId = g.id;
    renderLibraryHero();
    updateGameCardStates();

    els.detailCover.src = COVERS.getCover(g);
    els.detailCover.alt = `${g.title} 표지`;
    els.detailCoverCap.textContent = `${g.code} · PLATE ${String(g.index).padStart(2, '0')} · ${g.version}`;
    els.detailKicker.textContent = `${String(g.index).padStart(2, '0')} · ${g.code} · ${g.genre}`;
    els.detailTitle.textContent = g.title;
    els.detailSubtitle.textContent = g.subtitle;
    els.detailSummary.textContent = g.summary;
    els.detailPagerIndex.textContent = `${String(g.index).padStart(2, '0')} / ${state.games.length}`;

    els.statStatus.textContent = STATUS_LABEL[g.status];
    els.statPlaytime.textContent = g.playtimeHours > 0 ? `${g.playtimeHours}시간` : '미플레이';
    els.statLast.textContent = g.lastPlayed;
    els.statSize.textContent = `${g.sizeGb} GB`;
    els.statVersion.textContent = `v${g.version}`;
    els.statRating.textContent = `${g.rating} / 100`;
    els.statAch.textContent = `${g.achievements.unlocked} / ${g.achievements.total}`;
    els.statRelease.textContent = g.releaseDate;
    els.statDev.textContent = g.developer;
    els.statPub.textContent = g.publisher;

    els.detailMainCta.textContent = g.status === 'installed' ? '▶ 실행하기' : g.status === 'update' ? '↓ 업데이트 시작' : g.status === 'downloading' ? '다운로드 큐 열기' : '↓ 설치 시작';
    els.detailFavBtn.setAttribute('aria-pressed', g.favorite ? 'true' : 'false');
    els.detailFavBtn.textContent = g.favorite ? '★ 즐겨찾기 해제' : '☆ 즐겨찾기 추가';

    els.detailTags.innerHTML = g.tags.map(t => `<span class="detail-tag">${escapeHtml(t)}</span>`).join('');
    els.detailDesc.innerHTML = g.description.map(p => `<p>${escapeHtml(p)}</p>`).join('');

    els.detailStagePreview.hidden = true;
    els.detailGallery.innerHTML = [1, 2, 3].map(slot => `
      <button type="button" class="gallery-thumb" data-scene-slot="${slot}" aria-label="${escapeHtml(g.title)} 프레임 ${slot} 크게 보기">
        <img src="${COVERS.getScene(g, slot)}" alt="${escapeHtml(g.title)} 현장 프레임 ${slot}" width="480" height="270">
        <span>FRAME 0${slot}</span>
      </button>
    `).join('');

    const req = g.systemReq;
    els.detailReqBody.innerHTML = [
      ['운영체제', req.os],
      ['프로세서', req.cpu],
      ['메모리', req.ram],
      ['그래픽', req.gpu],
      ['저장공간', req.storage]
    ].map(([k, v]) => `<tr><th scope="row">${escapeHtml(k)}</th><td>${escapeHtml(v)}</td></tr>`).join('');

    const relNotes = DATA.patchNotes.filter(n => n.gameId === g.id);
    if (relNotes.length) {
      els.detailRelatedNotes.innerHTML = relNotes.map(n => `
        <button type="button" class="related-note-btn" data-open-note-game="${g.id}">
          <span class="rn-ver">${escapeHtml(n.version)}</span>
          <span class="rn-title">${escapeHtml(n.title)}</span>
          <span class="rn-date">${escapeHtml(n.date)}</span>
        </button>
      `).join('');
    } else {
      els.detailRelatedNotes.innerHTML = `<p class="muted-note">최근 등록된 개별 패치 노트가 없습니다. 최신 안정 빌드 v${escapeHtml(g.version)}가 적용되어 있습니다.</p>`;
    }
  }

  function triggerGamePrimaryAction(gameId) {
    const g = getGame(gameId);
    if (g.status === 'installed') {
      g.lastPlayed = '방금';
      toast(`「${g.title}」 실행 프로세스를 준비했습니다.`, 'ok');
      const dec = getDecorator(state.theme);
      if (dec && dec.onInteraction) dec.onInteraction('launch', g.id);
      if (state.view === 'detail') renderDetail(g.id);
      renderLibraryHero();
      return;
    }
    if (g.status === 'downloading') {
      setView('downloads');
      return;
    }
    // 설치 또는 업데이트 큐에 추가
    const existing = state.downloads.find(d => d.gameId === g.id && d.state !== 'completed');
    if (existing) {
      existing.state = 'downloading';
      existing.errorCode = null;
      existing.errorMessage = null;
      existing.speedMbps = 42.5;
    } else {
      state.downloads.unshift({
        id: 'dl-' + Date.now(),
        gameId: g.id,
        title: g.title,
        taskLabel: g.status === 'update' ? '업데이트 패치' : '본편 설치',
        version: 'v' + g.version,
        state: 'downloading',
        progress: 4.5,
        downloadedGb: Number((g.sizeGb * 0.045).toFixed(1)),
        totalGb: g.sizeGb,
        speedMbps: 54.0,
        etaSec: Math.round(g.sizeGb * 18),
        errorCode: null,
        errorMessage: null,
        startedAt: '방금'
      });
    }
    g.status = 'downloading';
    updateGameCardStates();
    updateTelemetryHeader();
    toast(`「${g.title}」을(를) 다운로드 큐에 추가했습니다.`, 'ok');
    setView('downloads');
  }

  function toggleFavorite(gameId) {
    const g = getGame(gameId);
    g.favorite = !g.favorite;
    updateGameCardStates();
    if (state.view === 'detail' && state.selectedGameId === g.id) {
      els.detailFavBtn.setAttribute('aria-pressed', g.favorite ? 'true' : 'false');
      els.detailFavBtn.textContent = g.favorite ? '★ 즐겨찾기 해제' : '☆ 즐겨찾기 추가';
    }
    if (state.statusFilter === 'favorite') applyLibraryFilters();
    toast(`「${g.title}」 즐겨찾기 ${g.favorite ? '등록' : '해제'}`, 'info');
  }

  /* ==================== DOWNLOADS RENDERING ==================== */

  function updateTelemetryHeader() {
    const active = state.downloads.filter(d => d.state === 'downloading');
    const queued = state.downloads.filter(d => d.state !== 'completed').length;
    const totalSpeed = active.reduce((sum, d) => sum + d.speedMbps, 0);
    const onlineFriends = state.friends.filter(f => f.status !== 'offline').length;

    els.navCountDownloads.textContent = String(queued);
    els.navCountFriends.textContent = String(onlineFriends);
    els.teleDl.textContent = `${active.length}건`;
    els.teleFriends.textContent = `${onlineFriends}명`;
    els.teleSpeed.textContent = `${totalSpeed.toFixed(1)} MB/s`;
  }

  function buildDownloadCard(dl) {
    const g = getGame(dl.gameId);
    const pct = Math.min(100, Math.max(0, dl.progress)).toFixed(1);
    const stateLabel = STATUS_LABEL[dl.state];

    let actions = '';
    if (dl.state === 'downloading') {
      actions = `
        <button type="button" class="dl-btn" data-dl-action="pause" data-dl-id="${dl.id}">일시정지</button>
        <button type="button" class="dl-btn" data-dl-action="up" data-dl-id="${dl.id}" aria-label="${escapeHtml(dl.title)} 우선순위 올리기">위로</button>
        <button type="button" class="dl-btn is-danger" data-dl-action="cancel" data-dl-id="${dl.id}">취소</button>
      `;
    } else if (dl.state === 'paused') {
      actions = `
        <button type="button" class="dl-btn is-primary" data-dl-action="resume" data-dl-id="${dl.id}">재개</button>
        <button type="button" class="dl-btn is-danger" data-dl-action="cancel" data-dl-id="${dl.id}">취소</button>
      `;
    } else if (dl.state === 'error') {
      actions = `
        <button type="button" class="dl-btn is-primary" data-dl-action="retry" data-dl-id="${dl.id}">재시도</button>
        <button type="button" class="dl-btn" data-dl-action="verify" data-dl-id="${dl.id}">무결성 검사</button>
        <button type="button" class="dl-btn is-danger" data-dl-action="cancel" data-dl-id="${dl.id}">삭제</button>
      `;
    } else {
      actions = `
        <button type="button" class="dl-btn is-primary" data-dl-action="open" data-dl-id="${dl.id}">상세 열기</button>
      `;
    }

    const errBlock = dl.state === 'error' ? `
      <div class="dl-error-box" role="alert">
        <strong class="dl-error-code">${escapeHtml(dl.errorCode || 'E-UNKNOWN')}</strong>
        <span class="dl-error-msg">${escapeHtml(dl.errorMessage || '전송 중 오류가 발생했습니다.')}</span>
      </div>
    ` : '';

    return `
      <article class="dl-item is-${dl.state}" data-dl-row="${dl.id}">
        <button type="button" class="dl-cover-btn" data-open-game="${dl.gameId}" aria-label="${escapeHtml(dl.title)} 상세 열기">
          <img class="dl-cover" src="${COVERS.getCover(g)}" alt="" width="300" height="400">
        </button>
        <div class="dl-info">
          <div class="dl-top-row">
            <div>
              <h4 class="dl-title">${escapeHtml(dl.title)}</h4>
              <p class="dl-sub">${escapeHtml(dl.taskLabel)} · ${escapeHtml(dl.version)} · 시작 ${escapeHtml(dl.startedAt)}</p>
            </div>
            <span class="dl-state-badge badge-${dl.state}">${escapeHtml(stateLabel)}</span>
          </div>
          <div class="dl-progress-wrap" role="progressbar" aria-valuenow="${Math.round(dl.progress)}" aria-valuemin="0" aria-valuemax="100" aria-label="${escapeHtml(dl.title)} 진행률">
            <div class="dl-progress-bar" style="width:${pct}%"></div>
          </div>
          <div class="dl-stats-row">
            <span class="dl-pct">${pct}%</span>
            <span class="dl-bytes">${dl.downloadedGb.toFixed(1)} / ${dl.totalGb.toFixed(1)} GB</span>
            <span class="dl-speed">${dl.state === 'downloading' ? dl.speedMbps.toFixed(1) + ' MB/s' : '0.0 MB/s'}</span>
            <span class="dl-eta">남은 시간 ${formatEta(dl.etaSec)}</span>
          </div>
          ${errBlock}
        </div>
        <div class="dl-actions">${actions}</div>
      </article>
    `;
  }

  function renderSparkline() {
    const pts = state.speedHistory;
    const maxVal = Math.max(60, ...pts) * 1.18;
    const w = 320, h = 64;
    const coords = pts.map((v, i) => {
      const x = (i / Math.max(1, pts.length - 1)) * w;
      const y = h - 4 - (v / maxVal) * (h - 10);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    els.dlSparkLine.setAttribute('points', coords.join(' '));
    els.dlSparkArea.setAttribute('points', `0,${h} ${coords.join(' ')} ${w},${h}`);
  }

  function renderDownloads() {
    const groups = {
      downloading: state.downloads.filter(d => d.state === 'downloading'),
      paused: state.downloads.filter(d => d.state === 'paused'),
      error: state.downloads.filter(d => d.state === 'error'),
      completed: state.downloads.filter(d => d.state === 'completed')
    };

    const totalSpeed = groups.downloading.reduce((s, d) => s + d.speedMbps, 0);
    els.dlTotalSpeed.textContent = `${totalSpeed.toFixed(1)} MB/s`;
    els.dlCountActive.textContent = String(groups.downloading.length);
    els.dlCountPaused.textContent = String(groups.paused.length);
    els.dlCountError.textContent = String(groups.error.length);

    els.dlBadgeActive.textContent = String(groups.downloading.length);
    els.dlBadgePaused.textContent = String(groups.paused.length);
    els.dlBadgeError.textContent = String(groups.error.length);
    els.dlBadgeDone.textContent = String(groups.completed.length);

    const fill = (el, items, emptyText) => {
      el.innerHTML = items.length ? items.map(buildDownloadCard).join('') : `<p class="dl-empty">${emptyText}</p>`;
    };
    fill(els.dlListActive, groups.downloading, '현재 내려받는 항목이 없습니다.');
    fill(els.dlListPaused, groups.paused, '일시정지된 항목이 없습니다.');
    fill(els.dlListError, groups.error, '오류가 발생한 항목이 없습니다.');
    fill(els.dlListDone, groups.completed, '완료된 항목이 없습니다.');

    renderSparkline();
    updateTelemetryHeader();
    notifyDecoratorState();
  }

  function updateDownloadsLiveTick() {
    const active = state.downloads.filter(d => d.state === 'downloading');
    if (active.length) {
      active.forEach(dl => {
        const jitter = (Math.random() - 0.45) * 6;
        dl.speedMbps = Math.max(18, Math.min(96, dl.speedMbps + jitter));
        // 시연 동안 '받는 중' 상태가 계속 보이도록 천천히 증가하고 96% 부근에서 자연스럽게 순환
        const incGb = 0.06;
        dl.downloadedGb = Math.min(dl.totalGb * 0.96, dl.downloadedGb + incGb);
        if (dl.downloadedGb >= dl.totalGb * 0.955) {
          dl.downloadedGb = dl.totalGb * 0.32;
        }
        dl.progress = (dl.downloadedGb / dl.totalGb) * 100;
        dl.etaSec = Math.max(12, Math.round(((dl.totalGb - dl.downloadedGb) * 1024) / dl.speedMbps));

        // DOM 재구성 없이 값만 갱신하여 포커스 보존
        const row = els.dlListActive.querySelector(`[data-dl-row="${dl.id}"]`);
        if (row) {
          const pct = dl.progress.toFixed(1);
          const bar = row.querySelector('.dl-progress-bar');
          if (bar) bar.style.width = `${pct}%`;
          const pwrap = row.querySelector('.dl-progress-wrap');
          if (pwrap) pwrap.setAttribute('aria-valuenow', String(Math.round(dl.progress)));
          const pctEl = row.querySelector('.dl-pct');
          if (pctEl) pctEl.textContent = `${pct}%`;
          const bytesEl = row.querySelector('.dl-bytes');
          if (bytesEl) bytesEl.textContent = `${dl.downloadedGb.toFixed(1)} / ${dl.totalGb.toFixed(1)} GB`;
          const spdEl = row.querySelector('.dl-speed');
          if (spdEl) spdEl.textContent = `${dl.speedMbps.toFixed(1)} MB/s`;
          const etaEl = row.querySelector('.dl-eta');
          if (etaEl) etaEl.textContent = `남은 시간 ${formatEta(dl.etaSec)}`;
        }
      });
    }

    const totalSpeed = active.reduce((s, d) => s + d.speedMbps, 0);
    state.speedHistory.push(totalSpeed);
    if (state.speedHistory.length > 16) state.speedHistory.shift();
    if (state.view === 'downloads') {
      els.dlTotalSpeed.textContent = `${totalSpeed.toFixed(1)} MB/s`;
      renderSparkline();
    }
    updateTelemetryHeader();
  }

  function handleDownloadAction(action, id) {
    const idx = state.downloads.findIndex(d => d.id === id);
    if (idx === -1) return;
    const dl = state.downloads[idx];

    if (action === 'pause') {
      dl.state = 'paused';
      dl.speedMbps = 0;
      dl.etaSec = null;
      toast(`「${dl.title}」 전송을 멈췄습니다.`, 'info');
    } else if (action === 'resume' || action === 'retry') {
      dl.state = 'downloading';
      dl.errorCode = null;
      dl.errorMessage = null;
      dl.speedMbps = 48.2;
      dl.etaSec = Math.max(20, Math.round(((dl.totalGb - dl.downloadedGb) * 1024) / dl.speedMbps));
      toast(`「${dl.title}」 전송을 ${action === 'retry' ? '다시 시작' : '재개'}합니다.`, 'ok');
    } else if (action === 'verify') {
      toast(`「${dl.title}」 파일 무결성 검사 중 — 3개 블록 재요청 예정`, 'info');
      dl.errorMessage = '무결성 검사를 마쳤습니다. 손상된 블록 3개를 다시 받으려면 재시도를 누르세요.';
    } else if (action === 'up' && idx > 0) {
      const [item] = state.downloads.splice(idx, 1);
      state.downloads.unshift(item);
      toast(`「${item.title}」 우선순위를 맨 위로 올렸습니다.`, 'info');
    } else if (action === 'cancel') {
      state.downloads.splice(idx, 1);
      toast(`「${dl.title}」 항목을 큐에서 제거했습니다.`, 'info');
    } else if (action === 'open') {
      state.selectedGameId = dl.gameId;
      setView('detail');
      return;
    }
    renderDownloads();
  }

  /* ==================== FRIENDS RENDERING ==================== */

  function renderFriends() {
    const q = state.friendSearch.trim().toLowerCase();
    const list = state.friends.filter(f => {
      if (state.friendFilter !== 'all' && f.status !== state.friendFilter) return false;
      if (q) {
        const gName = f.gameId ? getGame(f.gameId).title : '';
        const hay = `${f.name} ${f.handle} ${f.activity} ${f.note} ${gName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (!list.length) {
      els.friendsList.innerHTML = `<p class="friends-empty">조건에 맞는 친구가 없습니다.</p>`;
    } else {
      els.friendsList.innerHTML = list.map(f => {
        const g = f.gameId ? getGame(f.gameId) : null;
        const gameLink = g
          ? `<button type="button" class="friend-game-link" data-open-game="${g.id}">플레이 중: ${escapeHtml(g.title)}</button>`
          : `<span class="friend-game-none">${escapeHtml(f.activity)}</span>`;
        const initials = f.name.slice(0, 2);
        return `
          <article class="friend-item is-${f.status} ${state.activeFriendId === f.id ? 'is-selected' : ''}" role="listitem">
            <div class="friend-avatar" aria-hidden="true">${escapeHtml(initials)}</div>
            <div class="friend-body">
              <div class="friend-head">
                <h3 class="friend-name">${escapeHtml(f.name)}</h3>
                <span class="friend-handle">${escapeHtml(f.handle)}</span>
                <span class="friend-status st-${f.status}">${escapeHtml(FRIEND_STATUS_LABEL[f.status])}</span>
              </div>
              <div class="friend-activity">${gameLink}</div>
              <p class="friend-note">“${escapeHtml(f.note)}”</p>
            </div>
            <div class="friend-meta">
              <span class="friend-ping">PING ${escapeHtml(f.ping)}</span>
              <div class="friend-actions">
                <button type="button" class="friend-btn" data-friend-chat="${f.id}">대화</button>
                <button type="button" class="friend-btn" data-friend-invite="${f.id}" ${f.status === 'offline' ? 'disabled' : ''}>초대</button>
              </div>
            </div>
          </article>
        `;
      }).join('');
    }
    renderWhisper();
  }

  function renderWhisper() {
    const f = state.friends.find(x => x.id === state.activeFriendId) || state.friends[0];
    els.whisperTarget.textContent = `${f.name} (${f.handle})`;
    const msgs = state.whispers[f.id] || [];
    els.whisperLog.innerHTML = msgs.length
      ? msgs.map(m => `
        <div class="whisper-msg is-${m.from}">
          <span class="whisper-time">${escapeHtml(m.time)}</span>
          <p class="whisper-text">${escapeHtml(m.text)}</p>
        </div>
      `).join('')
      : `<p class="whisper-empty">${escapeHtml(f.name)}님과 주고받은 최근 메시지가 없습니다.</p>`;
  }

  /* ==================== PATCH NOTES RENDERING ==================== */

  function renderPatchNotes() {
    const items = DATA.patchNotes.filter(n => {
      if (state.noteCategory !== 'all' && n.category !== state.noteCategory && !n.changes.some(c => c[0] === state.noteCategory)) return false;
      if (state.noteGame !== 'all' && n.gameId !== state.noteGame) return false;
      return true;
    });

    els.navCountNotes.textContent = String(items.length);

    if (!items.length) {
      els.notesList.innerHTML = `<p class="notes-empty">선택한 조건의 패치 노트가 없습니다.</p>`;
      return;
    }

    els.notesList.innerHTML = items.map(n => {
      const g = getGame(n.gameId);
      return `
        <article class="note-card">
          <div class="note-side">
            <button type="button" class="note-cover-btn" data-open-game="${g.id}" aria-label="${escapeHtml(g.title)} 상세 열기">
              <img class="note-cover" src="${COVERS.getCover(g)}" alt="" width="300" height="400">
            </button>
            <div class="note-side-meta">
              <strong class="note-version">${escapeHtml(n.version)}</strong>
              <time class="note-date">${escapeHtml(n.date)}</time>
              <span class="note-cat-tag">${escapeHtml(n.category)}</span>
            </div>
          </div>
          <div class="note-main">
            <p class="note-game-kicker">
              <button type="button" class="note-game-link" data-open-game="${g.id}">${escapeHtml(g.title)} (${escapeHtml(g.code)})</button>
            </p>
            <h3 class="note-title">${escapeHtml(n.title)}</h3>
            <p class="note-summary">${escapeHtml(n.summary)}</p>
            <ul class="note-changes">
              ${n.changes.map(([type, text]) => `
                <li class="note-change-item">
                  <span class="change-badge change-${type === '버그 수정' ? 'fix' : type === '성능' ? 'perf' : type === '밸런스' ? 'bal' : 'new'}">${escapeHtml(type)}</span>
                  <span class="change-text">${escapeHtml(text)}</span>
                </li>
              `).join('')}
            </ul>
          </div>
        </article>
      `;
    }).join('');
  }

  /* ==================== DEMO MODE (?demo=1) ==================== */

  const DEMO_STEPS = [];
  for (let t = 1; t <= 5; t++) {
    DEMO_STEPS.push({ theme: t, view: 'library', label: '라이브러리' });
    DEMO_STEPS.push({ theme: t, view: 'detail', label: '게임 상세' });
    DEMO_STEPS.push({ theme: t, view: 'downloads', label: '다운로드 큐' });
  }

  function updateDemoLabel() {
    const step = DEMO_STEPS[state.demo.stepIndex];
    const tObj = DATA.themes.find(t => t.id === step.theme);
    els.demoStatus.textContent = `0${step.theme}/05 ${tObj.name} · ${step.label}${state.demo.paused ? ' (일시정지)' : ''}`;
    els.demoToggleBtn.textContent = state.demo.paused ? '계속 재생' : '일시정지';
  }

  function clearDemoTimers() {
    if (state.demo.timer) { clearTimeout(state.demo.timer); state.demo.timer = null; }
    if (state.demo.progressTimer) { clearInterval(state.demo.progressTimer); state.demo.progressTimer = null; }
  }

  function runDemoStep(index) {
    state.demo.stepIndex = (index + DEMO_STEPS.length) % DEMO_STEPS.length;
    const step = DEMO_STEPS[state.demo.stepIndex];
    const themeChanged = state.theme !== step.theme;
    const viewChanged = state.view !== step.view;

    if (step.view === 'detail') {
      const showcaseIds = ['g01', 'g02', 'g04', 'g14', 'g12'];
      state.selectedGameId = showcaseIds[step.theme - 1];
    }

    if (viewChanged) {
      setView(step.view, { preserveScroll: false });
    }
    if (themeChanged) {
      setTheme(step.theme, { animate: true, silentUrl: true });
    }
    updateDemoLabel();
    state.demo.stepStart = Date.now();
    els.demoProgressFill.style.width = '0%';

    clearDemoTimers();
    if (!state.demo.paused && state.demo.active) {
      state.demo.progressTimer = setInterval(() => {
        const pct = Math.min(100, ((Date.now() - state.demo.stepStart) / state.demo.durationMs) * 100);
        els.demoProgressFill.style.width = `${pct.toFixed(1)}%`;
      }, 60);
      state.demo.timer = setTimeout(() => runDemoStep(state.demo.stepIndex + 1), state.demo.durationMs);
    }
  }

  function startDemo(startTheme) {
    state.demo.active = true;
    state.demo.paused = false;
    state.libraryCleared = false;
    applyLibraryFilters();
    els.demoBar.hidden = false;
    const initialIdx = Math.max(0, (Number(startTheme) - 1) * 3);
    runDemoStep(initialIdx);
  }

  function stopDemo() {
    state.demo.active = false;
    state.demo.paused = false;
    clearDemoTimers();
    els.demoBar.hidden = true;
    toast('자동 시연 모드를 종료했습니다.', 'info');
  }

  /* ==================== EVENTS & INIT ==================== */

  function bindEvents() {
    document.querySelectorAll('[data-theme-btn]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (state.demo.active) {
          state.demo.paused = true;
          clearDemoTimers();
          updateDemoLabel();
        }
        setTheme(Number(btn.dataset.themeBtn));
      });
    });

    document.querySelectorAll('[data-nav]').forEach(btn => {
      btn.addEventListener('click', () => setView(btn.dataset.nav));
    });

    els.libraryHero.addEventListener('click', e => {
      const btn = e.target.closest('[data-hero-action]');
      if (!btn) return;
      if (btn.dataset.heroAction === 'play') triggerGamePrimaryAction(state.selectedGameId);
      else setView('detail');
    });

    els.gameCollection.addEventListener('click', e => {
      const favBtn = e.target.closest('[data-fav-game]');
      if (favBtn) {
        e.stopPropagation();
        toggleFavorite(favBtn.dataset.favGame);
        return;
      }
      const openBtn = e.target.closest('[data-open-game]');
      if (openBtn) {
        state.selectedGameId = openBtn.dataset.openGame;
        setView('detail');
      }
    });

    els.searchInput.addEventListener('input', () => {
      state.search = els.searchInput.value;
      applyLibraryFilters();
    });

    els.searchClearBtn.addEventListener('click', () => {
      state.search = '';
      els.searchInput.value = '';
      applyLibraryFilters();
      els.searchInput.focus();
    });

    els.genreSelect.addEventListener('change', () => {
      state.genre = els.genreSelect.value;
      applyLibraryFilters();
    });

    els.sortSelect.addEventListener('change', () => {
      state.sort = els.sortSelect.value;
      applyLibraryFilters();
    });

    document.querySelectorAll('[data-status-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.statusFilter = btn.dataset.statusFilter;
        document.querySelectorAll('[data-status-filter]').forEach(b => {
          const act = b === btn;
          b.classList.toggle('is-active', act);
          b.setAttribute('aria-pressed', act ? 'true' : 'false');
        });
        applyLibraryFilters();
      });
    });

    els.toggleEmptyLibBtn.addEventListener('click', () => {
      state.libraryCleared = !state.libraryCleared;
      applyLibraryFilters();
    });

    els.restoreLibraryBtn.addEventListener('click', () => {
      state.libraryCleared = false;
      applyLibraryFilters();
      toast('샘플 게임 48종을 복원했습니다.', 'ok');
    });

    els.resetSearchBtn.addEventListener('click', () => {
      state.search = '';
      state.genre = 'all';
      state.statusFilter = 'all';
      els.searchInput.value = '';
      els.genreSelect.value = 'all';
      document.querySelectorAll('[data-status-filter]').forEach(b => {
        const act = b.dataset.statusFilter === 'all';
        b.classList.toggle('is-active', act);
        b.setAttribute('aria-pressed', act ? 'true' : 'false');
      });
      applyLibraryFilters();
      els.searchInput.focus();
    });

    // Detail actions
    els.detailBackBtn.addEventListener('click', () => setView(state.lastListView || 'library'));
    els.detailPrevBtn.addEventListener('click', () => {
      const idx = state.games.findIndex(g => g.id === state.selectedGameId);
      const prev = state.games[(idx - 1 + state.games.length) % state.games.length];
      renderDetail(prev.id);
    });
    els.detailNextBtn.addEventListener('click', () => {
      const idx = state.games.findIndex(g => g.id === state.selectedGameId);
      const next = state.games[(idx + 1) % state.games.length];
      renderDetail(next.id);
    });
    els.detailMainCta.addEventListener('click', () => triggerGamePrimaryAction(state.selectedGameId));
    els.detailFavBtn.addEventListener('click', () => toggleFavorite(state.selectedGameId));
    els.detailNotesBtn.addEventListener('click', () => {
      state.noteGame = DATA.patchNotes.some(n => n.gameId === state.selectedGameId) ? state.selectedGameId : 'all';
      els.noteGameSelect.value = state.noteGame;
      setView('notes');
    });

    els.detailGallery.addEventListener('click', e => {
      const thumb = e.target.closest('[data-scene-slot]');
      if (!thumb) return;
      const slot = Number(thumb.dataset.sceneSlot);
      const g = getGame(state.selectedGameId);
      els.detailStageImg.src = COVERS.getScene(g, slot);
      els.detailStageImg.alt = `${g.title} 현장 프레임 ${slot}`;
      els.detailStageCap.textContent = `${g.title} · ${g.code} · FRAME 0${slot}`;
      els.detailStagePreview.hidden = false;
    });
    els.detailStageClose.addEventListener('click', () => {
      els.detailStagePreview.hidden = true;
    });
    els.detailRelatedNotes.addEventListener('click', e => {
      const btn = e.target.closest('[data-open-note-game]');
      if (!btn) return;
      state.noteGame = btn.dataset.openNoteGame;
      els.noteGameSelect.value = state.noteGame;
      setView('notes');
    });

    // Downloads actions
    els.dlPauseAllBtn.addEventListener('click', () => {
      state.downloads.forEach(d => {
        if (d.state === 'downloading') {
          d.state = 'paused';
          d.speedMbps = 0;
          d.etaSec = null;
        }
      });
      renderDownloads();
      toast('진행 중인 다운로드를 모두 멈췄습니다.', 'info');
    });
    els.dlResumeAllBtn.addEventListener('click', () => {
      state.downloads.forEach(d => {
        if (d.state === 'paused' || d.state === 'error') {
          d.state = 'downloading';
          d.speedMbps = 44 + Math.random() * 16;
          d.errorCode = null;
          d.errorMessage = null;
          d.etaSec = Math.max(20, Math.round(((d.totalGb - d.downloadedGb) * 1024) / d.speedMbps));
        }
      });
      renderDownloads();
      toast('멈추거나 오류 상태인 항목을 모두 재개했습니다.', 'ok');
    });
    $('view-downloads').addEventListener('click', e => {
      const dlBtn = e.target.closest('[data-dl-action]');
      if (dlBtn) {
        handleDownloadAction(dlBtn.dataset.dlAction, dlBtn.dataset.dlId);
        return;
      }
      const openBtn = e.target.closest('[data-open-game]');
      if (openBtn) {
        state.selectedGameId = openBtn.dataset.openGame;
        setView('detail');
      }
    });

    // Friends actions
    els.friendsSearchInput.addEventListener('input', () => {
      state.friendSearch = els.friendsSearchInput.value;
      renderFriends();
    });
    document.querySelectorAll('[data-friend-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.friendFilter = btn.dataset.friendFilter;
        document.querySelectorAll('[data-friend-filter]').forEach(b => {
          const act = b === btn;
          b.classList.toggle('is-active', act);
          b.setAttribute('aria-pressed', act ? 'true' : 'false');
        });
        renderFriends();
      });
    });
    els.friendsList.addEventListener('click', e => {
      const openBtn = e.target.closest('[data-open-game]');
      if (openBtn) {
        state.selectedGameId = openBtn.dataset.openGame;
        setView('detail');
        return;
      }
      const chatBtn = e.target.closest('[data-friend-chat]');
      if (chatBtn) {
        state.activeFriendId = chatBtn.dataset.friendChat;
        renderFriends();
        els.whisperInput.focus();
        return;
      }
      const invBtn = e.target.closest('[data-friend-invite]');
      if (invBtn) {
        const f = state.friends.find(x => x.id === invBtn.dataset.friendInvite);
        if (f) toast(`${f.name}님에게 파티 초대를 보냈습니다.`, 'ok');
      }
    });
    els.whisperForm.addEventListener('submit', e => {
      e.preventDefault();
      const text = els.whisperInput.value.trim();
      if (!text) return;
      const fid = state.activeFriendId;
      if (!state.whispers[fid]) state.whispers[fid] = [];
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      state.whispers[fid].push({ from: 'me', time: `${hh}:${mm}`, text });
      els.whisperInput.value = '';
      renderWhisper();
      els.whisperLog.scrollTop = els.whisperLog.scrollHeight;
    });

    // Patch notes actions
    document.querySelectorAll('[data-note-cat]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.noteCategory = btn.dataset.noteCat;
        document.querySelectorAll('[data-note-cat]').forEach(b => {
          const act = b === btn;
          b.classList.toggle('is-active', act);
          b.setAttribute('aria-pressed', act ? 'true' : 'false');
        });
        renderPatchNotes();
      });
    });
    els.noteGameSelect.addEventListener('change', () => {
      state.noteGame = els.noteGameSelect.value;
      renderPatchNotes();
    });
    els.notesList.addEventListener('click', e => {
      const openBtn = e.target.closest('[data-open-game]');
      if (openBtn) {
        state.selectedGameId = openBtn.dataset.openGame;
        setView('detail');
      }
    });

    // Demo bar controls
    els.demoToggleBtn.addEventListener('click', () => {
      state.demo.paused = !state.demo.paused;
      if (state.demo.paused) {
        clearDemoTimers();
        updateDemoLabel();
      } else {
        runDemoStep(state.demo.stepIndex);
      }
    });
    els.demoNextBtn.addEventListener('click', () => runDemoStep(state.demo.stepIndex + 1));
    els.demoExitBtn.addEventListener('click', stopDemo);

    // Keyboard shortcuts
    document.addEventListener('keydown', e => {
      const tag = (document.activeElement && document.activeElement.tagName) || '';
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if (e.key === 'Escape') {
        if (state.demo.active) { stopDemo(); return; }
        if (!els.detailStagePreview.hidden) { els.detailStagePreview.hidden = true; return; }
        if (state.view === 'detail') { setView(state.lastListView || 'library'); return; }
        if (typing && document.activeElement === els.searchInput && els.searchInput.value) {
          state.search = '';
          els.searchInput.value = '';
          applyLibraryFilters();
        }
        return;
      }

      if (typing) return;

      if (['1', '2', '3', '4', '5'].includes(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) {
        setTheme(Number(e.key));
        return;
      }
      if (e.altKey && ['1', '2', '3', '4'].includes(e.key)) {
        e.preventDefault();
        const map = ['library', 'downloads', 'friends', 'notes'];
        setView(map[Number(e.key) - 1]);
        return;
      }
      if (e.key === '/') {
        e.preventDefault();
        if (state.view !== 'library') setView('library');
        els.searchInput.focus();
        return;
      }
      if (state.view === 'detail' && e.key === 'ArrowLeft') {
        els.detailPrevBtn.click();
      } else if (state.view === 'detail' && e.key === 'ArrowRight') {
        els.detailNextBtn.click();
      }
    });
  }

  function cacheElements() {
    els.appShell = $('app-shell');
    els.themeDecor = $('theme-decor');
    els.themeTransition = $('theme-transition');
    els.brandEyebrow = $('brand-eyebrow');
    els.brandSub = $('brand-sub');
    els.footerEdition = $('footer-edition');
    els.teleGames = $('tele-games');
    els.teleDl = $('tele-dl');
    els.teleFriends = $('tele-friends');
    els.teleSpeed = $('tele-speed');
    els.navCountLibrary = $('nav-count-library');
    els.navCountDownloads = $('nav-count-downloads');
    els.navCountFriends = $('nav-count-friends');
    els.navCountNotes = $('nav-count-notes');
    els.toastRegion = $('toast-region');

    els.demoBar = $('demo-bar');
    els.demoStatus = $('demo-status');
    els.demoProgressFill = $('demo-progress-fill');
    els.demoToggleBtn = $('demo-toggle-btn');
    els.demoNextBtn = $('demo-next-btn');
    els.demoExitBtn = $('demo-exit-btn');

    els.libraryHero = $('library-hero');
    els.searchInput = $('search-input');
    els.searchClearBtn = $('search-clear-btn');
    els.genreSelect = $('genre-select');
    els.sortSelect = $('sort-select');
    els.toggleEmptyLibBtn = $('toggle-empty-lib-btn');
    els.restoreLibraryBtn = $('restore-library-btn');
    els.resetSearchBtn = $('reset-search-btn');
    els.libraryCount = $('library-count');
    els.librarySelectedHint = $('library-selected-hint');
    els.gameCollection = $('game-collection');
    els.emptyLibrary = $('empty-library');
    els.emptySearch = $('empty-search');
    els.emptySearchDesc = $('empty-search-desc');

    els.detailBackBtn = $('detail-back-btn');
    els.detailPrevBtn = $('detail-prev-btn');
    els.detailNextBtn = $('detail-next-btn');
    els.detailPagerIndex = $('detail-pager-index');
    els.detailCover = $('detail-cover');
    els.detailCoverCap = $('detail-cover-cap');
    els.detailKicker = $('detail-kicker');
    els.detailTitle = $('detail-title');
    els.detailSubtitle = $('detail-subtitle');
    els.detailSummary = $('detail-summary');
    els.statStatus = $('stat-status');
    els.statPlaytime = $('stat-playtime');
    els.statLast = $('stat-last');
    els.statSize = $('stat-size');
    els.statVersion = $('stat-version');
    els.statRating = $('stat-rating');
    els.statAch = $('stat-ach');
    els.statRelease = $('stat-release');
    els.statDev = $('stat-dev');
    els.statPub = $('stat-pub');
    els.detailMainCta = $('detail-main-cta');
    els.detailFavBtn = $('detail-fav-btn');
    els.detailNotesBtn = $('detail-notes-btn');
    els.detailTags = $('detail-tags');
    els.detailDesc = $('detail-desc');
    els.detailGallery = $('detail-gallery');
    els.detailStagePreview = $('detail-stage-preview');
    els.detailStageImg = $('detail-stage-img');
    els.detailStageCap = $('detail-stage-cap');
    els.detailStageClose = $('detail-stage-close');
    els.detailReqBody = $('detail-req-table').querySelector('tbody');
    els.detailRelatedNotes = $('detail-related-notes');

    els.dlTotalSpeed = $('dl-total-speed');
    els.dlCountActive = $('dl-count-active');
    els.dlCountPaused = $('dl-count-paused');
    els.dlCountError = $('dl-count-error');
    els.dlBadgeActive = $('dl-badge-active');
    els.dlBadgePaused = $('dl-badge-paused');
    els.dlBadgeError = $('dl-badge-error');
    els.dlBadgeDone = $('dl-badge-done');
    els.dlListActive = $('dl-list-active');
    els.dlListPaused = $('dl-list-paused');
    els.dlListError = $('dl-list-error');
    els.dlListDone = $('dl-list-done');
    els.dlPauseAllBtn = $('dl-pause-all-btn');
    els.dlResumeAllBtn = $('dl-resume-all-btn');
    els.dlSparkLine = $('dl-spark-line');
    els.dlSparkArea = $('dl-spark-area');

    els.friendsSearchInput = $('friends-search-input');
    els.friendsList = $('friends-list');
    els.whisperTarget = $('whisper-target');
    els.whisperLog = $('whisper-log');
    els.whisperForm = $('whisper-form');
    els.whisperInput = $('whisper-input');

    els.noteGameSelect = $('note-game-select');
    els.notesList = $('notes-list');
  }

  function init() {
    cacheElements();
    populateSelectOptions();
    buildGameCardsOnce();
    renderLibraryHero();
    applyLibraryFilters();
    renderDownloads();
    renderFriends();
    renderPatchNotes();
    bindEvents();

    const params = new URLSearchParams(window.location.search);
    const reqTheme = Number(params.get('theme'));
    const initialTheme = (reqTheme >= 1 && reqTheme <= 5) ? reqTheme : 1;
    const isDemo = params.get('demo') === '1';

    setTheme(initialTheme, { animate: false, silentUrl: true });
    updateTelemetryHeader();

    dlTickTimer = setInterval(updateDownloadsLiveTick, 950);

    if (isDemo) {
      startDemo(initialTheme);
    }

    // 디버그/검증 보조용 읽기 전용 훅
    window.LAUNCHER_APP = {
      setTheme: (id, animate) => setTheme(id, { animate: animate !== false }),
      setView: (v) => setView(v),
      selectGame: (id) => {
        state.selectedGameId = id;
        renderLibraryHero();
        applyLibraryFilters();
        if (state.view === 'detail') renderDetail(id);
      },
      getState: getPublicState,
      setEmptyLibrary: (flag) => { state.libraryCleared = Boolean(flag); applyLibraryFilters(); }
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
