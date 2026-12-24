/* =====================================================================
 * 12_ui.js — Application Controller & Studio UI
 *   Toolbar, Right 3D Preview + Rich Inspector (ColorRamp editor, CustomGLSL),
 *   Bottom GLSL ES 3.00 Code Drawer (bidirectional line <-> node highlight),
 *   Type-filtered Node Picker, Keyboard-only Connect Picker,
 *   Share String modal, Shortcuts modal, Context Menu, Demo & Stress HUDs.
 * ===================================================================== */
(function (SGE) {
  'use strict';

  function escHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  /**
   * Minimal GLSL ES 3.00 syntax highlighter (zero dependencies).
   */
  function highlightGLSL(line) {
    const commentIdx = line.indexOf('//');
    let codePart = commentIdx >= 0 ? line.slice(0, commentIdx) : line;
    const commentPart = commentIdx >= 0 ? line.slice(commentIdx) : '';

    let html = escHtml(codePart);
    html = html.replace(
      /\b(#version|precision|highp|mediump|lowp|in|out|uniform|layout|const|void|return|if|else|for|break|discard|struct)\b/g,
      '<span class="tok-kw">$1</span>'
    );
    html = html.replace(
      /\b(float|int|bool|vec2|vec3|vec4|mat2|mat3|mat4)\b/g,
      '<span class="tok-ty">$1</span>'
    );
    html = html.replace(
      /\b(sin|cos|tan|atan|abs|sign|floor|ceil|fract|mod|min|max|clamp|mix|step|smoothstep|pow|sqrt|exp|log|dot|cross|length|distance|normalize|reflect|refract|dFdx|dFdy|sge_[a-zA-Z0-9_]+)\b/g,
      '<span class="tok-fn">$1</span>'
    );
    html = html.replace(/\b(\d+\.\d+|\d+)\b/g, '<span class="tok-nu">$1</span>');
    if (commentPart) {
      html += `<span class="tok-cm">${escHtml(commentPart)}</span>`;
    }
    return html;
  }

  class ShaderEditorApp {
    constructor(params) {
      this.params = params || new URLSearchParams(window.location.search);
      this.graph = SGE.buildExampleById('lava');
      this.scopeStack = []; // [] = root, [sgId, ...] = nested subgraph
      this.history = new SGE.HistoryManager(200);
      this.history.reset(this.graph);

      this.clipboard = null;
      this.compiled = null;
      this.compileResult = { ok: true, errors: [] };
      this.codeTab = 'frag'; // 'frag' | 'vert' | 'diag'
      this.highlightedLine = null;
      this.drawerOpen = true;
      this.pickerState = null;
      this.kbState = null;
      this.demoState = null;
      this.stressStats = { frames: [], worst: 0, lastTs: 0, fps: 0, avgMs: 0, curMs: 0, autoDrag: false };

      this._buildDOM();
      this.preview = new SGE.Preview3D(this.el.previewCanvas);
      this.thumbAtlas = new SGE.ThumbAtlas();
      this.canvas = new SGE.GraphCanvas(this.el.graphCanvas, this.el.minimapCanvas, {
        getScope: () => this.getActiveScope(),
        getRoot: () => this.graph,
        onSelectionChange: (ids) => this._onSelectionChange(ids),
        onCommentSelect: (cid) => this._renderInspectorComment(cid),
        onCommentRename: (cm) => this._promptRenameComment(cm),
        onConnect: (info) => this.connectPorts(info),
        onDropWireEmpty: (payload) => this.openNodePicker(payload),
        onOpenPicker: (payload) => this.openNodePicker(payload),
        onInsertNodeOnEdge: (cand) => this.insertNodeOnEdge(cand),
        onToggleCollapse: (nid) => this.toggleNodeCollapse(nid),
        onTogglePreview: (nid) => this.toggleNodePreview(nid),
        onBeginGesture: (label) => this.history.beginGesture(this.graph, label),
        onEndGesture: () => {
          if (this.history.endGesture(this.graph)) {
            this._updateHistoryUI();
          }
        },
        onEnterSubgraph: (sgId) => this.enterSubgraph(sgId),
        onNodeDoubleClick: (node, cx, cy) => this._onNodeDoubleClick(node, cx, cy),
        onContextMenu: (info) => this._openContextMenu(info),
      });

      SGE._onToast = (msg, kind) => this.toast(msg, kind);

      this._bindToolbar();
      this._bindKeyboard();
      this._bindFileDrop();
      this._bindResizers();

      // Determine startup mode
      const hash = window.location.hash || '';
      if (this.params.get('verify') === '1') {
        this.loadGraph(SGE.buildExampleById('water'), true);
      } else if (this.params.get('demo') === '1') {
        this.startDemoMode();
      } else if (this.params.get('stress') === '1') {
        this.startStressMode();
      } else if (hash.startsWith('#g=')) {
        try {
          const decoded = SGE.decodeShareString(decodeURIComponent(hash.slice(3)));
          this.loadGraph(decoded, true);
          this.toast('공유 링크에서 셰이더를 불러왔어요', 'ok');
        } catch (err) {
          this.loadGraph(SGE.buildExampleById('water'), true);
          this.toast('공유 링크 오류: ' + err.message, 'error');
        }
      } else {
        this.loadGraph(SGE.buildExampleById('water'), true);
      }

      this._lastFrameTs = performance.now();
      requestAnimationFrame((ts) => this._loop(ts));

      if (this.params.get('verify') === '1') {
        setTimeout(() => SGE.runVerifySuite(this), 220);
      }
    }

    getActiveScope() {
      if (!this.scopeStack.length) return this.graph;
      const sgId = this.scopeStack[this.scopeStack.length - 1];
      return (this.graph.subgraphs && this.graph.subgraphs[sgId]) || this.graph;
    }

    /* ---------------------- DOM CONSTRUCTION ---------------------- */
    _buildDOM() {
      const root = document.getElementById('app');
      root.innerHTML = `
        <header class="topbar">
          <div class="brand">
            <span class="brand-dot"></span>
            <span class="brand-title">노드 셰이더 에디터</span>
            <span class="brand-badge">GLSL ES 3.00</span>
          </div>
          <div class="tb-group">
            <select id="exampleSelect" class="tb-select" title="예제 그래프 불러오기">
              ${SGE.EXAMPLES.map((ex) => `<option value="${ex.id}">${ex.name}</option>`).join('')}
              <option value="__empty__">+ 빈 그래프</option>
            </select>
            <button id="btnUndo" class="tb-btn" title="실행 취소 (Cmd/Ctrl+Z)">↶ <span id="undoCount">0</span></button>
            <button id="btnRedo" class="tb-btn" title="다시 실행 (Cmd/Ctrl+Shift+Z)">↷ <span id="redoCount">0</span></button>
          </div>
          <div class="tb-group">
            <button id="btnAddNode" class="tb-btn primary" title="노드 추가 (Tab)">+ 노드</button>
            <button id="btnConnectKb" class="tb-btn" title="키보드 연결 모드 (C)">⇄ 연결</button>
            <button id="btnLayout" class="tb-btn" title="자동 정렬 (L)">정렬</button>
            <button id="btnSubgraph" class="tb-btn" title="선택 노드를 서브그래프로 묶기 (Cmd/Ctrl+G)">서브그래프</button>
            <button id="btnComment" class="tb-btn" title="코멘트 상자 추가 (Shift+G)">코멘트</button>
          </div>
          <div class="tb-group tb-right">
            <button id="btnDemo" class="tb-btn" title="디졸브 자동 제작 데모">데모</button>
            <button id="btnSave" class="tb-btn" title="JSON 파일 저장">저장</button>
            <button id="btnLoad" class="tb-btn" title="JSON 파일 불러오기">불러오기</button>
            <button id="btnShare" class="tb-btn" title="짧은 공유 문자열">공유</button>
            <button id="btnHelp" class="tb-btn icon" title="단축키 안내 (?)">?</button>
          </div>
          <input id="fileInput" type="file" accept=".json,.shadergraph.json" style="display:none" />
        </header>

        <main class="workspace">
          <section class="left-pane">
            <div class="graph-wrap">
              <canvas id="graphCanvas" tabindex="0"></canvas>
              <div id="breadcrumb" class="breadcrumb hidden"></div>
              <div id="demoHud" class="demo-hud hidden"></div>
              <div id="stressHud" class="stress-hud hidden"></div>
              <div id="kbHud" class="kb-hud hidden"></div>
              <div class="canvas-controls">
                <button id="btnZoomOut" class="cc-btn" title="축소">−</button>
                <span id="zoomReadout" class="zoom-readout">100%</span>
                <button id="btnZoomIn" class="cc-btn" title="확대">+</button>
                <button id="btnFit" class="cc-btn" title="전체 맞춤 (F)">맞춤</button>
              </div>
              <div class="minimap-wrap">
                <canvas id="minimapCanvas" width="180" height="114"></canvas>
              </div>
            </div>

            <div id="drawerResizer" class="resizer-h"></div>

            <section id="codeDrawer" class="code-drawer">
              <div class="drawer-bar">
                <div class="drawer-tabs">
                  <button data-tab="frag" class="dtab active">Fragment GLSL</button>
                  <button data-tab="vert" class="dtab">Vertex GLSL</button>
                  <button data-tab="diag" class="dtab">진단 <span id="diagBadge" class="diag-badge hidden">0</span></button>
                </div>
                <div class="drawer-stats" id="compileStats"></div>
                <div class="drawer-actions">
                  <button id="btnCopyCode" class="mini-btn">복사</button>
                  <button id="btnExportGlsl" class="mini-btn">.glsl 저장</button>
                  <button id="btnToggleDrawer" class="mini-btn">▾</button>
                </div>
              </div>
              <div id="codeBody" class="code-body"></div>
            </section>
          </section>

          <div id="dockResizer" class="resizer-v"></div>

          <aside id="rightDock" class="right-dock">
            <div class="preview-panel">
              <div class="preview-head">
                <span class="panel-title">3D 미리보기</span>
                <div class="mesh-pills">
                  <button data-mesh="sphere" class="pill active">구</button>
                  <button data-mesh="plane" class="pill">평면</button>
                  <button data-mesh="torus" class="pill">토러스</button>
                  <button data-mesh="knot" class="pill">굴곡</button>
                </div>
              </div>
              <div class="preview-stage">
                <canvas id="previewCanvas"></canvas>
                <div id="compilePill" class="compile-pill ok">컴파일 정상</div>
              </div>
              <div class="preview-controls">
                <button id="btnPlay" class="mini-btn" title="재생/일시정지">⏸</button>
                <input id="speedSlider" type="range" min="0" max="3" step="0.05" value="1" title="시간 배속" />
                <span id="speedVal" class="mono-val">1.0×</span>
                <select id="backdropSelect" class="mini-select" title="배경">
                  <option value="0">다크</option>
                  <option value="1">체커</option>
                  <option value="2">라이트</option>
                </select>
                <button id="btnAutoRot" class="mini-btn active" title="자동 회전">회전</button>
                <button id="btnWire" class="mini-btn" title="와이어프레임">선</button>
                <button id="btnResetCam" class="mini-btn" title="카메라 초기화">↺</button>
              </div>
            </div>

            <div class="inspector-panel">
              <div class="inspector-head">
                <span class="panel-title">인스펙터</span>
                <span id="inspectorSub" class="inspector-sub">노드를 선택하세요</span>
              </div>
              <div id="inspectorBody" class="inspector-body"></div>
            </div>
          </aside>
        </main>

        <div id="nodePicker" class="popup-panel hidden"></div>
        <div id="kbConnectPopup" class="popup-panel hidden"></div>
        <div id="contextMenu" class="context-menu hidden"></div>
        <div id="modalBackdrop" class="modal-backdrop hidden"></div>
        <div id="toastStack" class="toast-stack"></div>
      `;

      const $ = (id) => document.getElementById(id);
      this.el = {
        graphCanvas: $('graphCanvas'),
        minimapCanvas: $('minimapCanvas'),
        previewCanvas: $('previewCanvas'),
        exampleSelect: $('exampleSelect'),
        undoCount: $('undoCount'),
        redoCount: $('redoCount'),
        btnUndo: $('btnUndo'),
        btnRedo: $('btnRedo'),
        breadcrumb: $('breadcrumb'),
        demoHud: $('demoHud'),
        stressHud: $('stressHud'),
        kbHud: $('kbHud'),
        zoomReadout: $('zoomReadout'),
        codeDrawer: $('codeDrawer'),
        codeBody: $('codeBody'),
        compileStats: $('compileStats'),
        diagBadge: $('diagBadge'),
        compilePill: $('compilePill'),
        inspectorSub: $('inspectorSub'),
        inspectorBody: $('inspectorBody'),
        nodePicker: $('nodePicker'),
        kbConnectPopup: $('kbConnectPopup'),
        contextMenu: $('contextMenu'),
        modalBackdrop: $('modalBackdrop'),
        toastStack: $('toastStack'),
        fileInput: $('fileInput'),
        rightDock: $('rightDock'),
      };
    }

    /* ---------------------- CORE GRAPH OPERATIONS ---------------------- */
    loadGraph(graph, resetHistory = false) {
      this.graph = graph;
      this.scopeStack = [];
      SGE.resetIdCounterFromGraph(graph);
      if (resetHistory) this.history.reset(graph);
      this.canvas.selectedNodes.clear();
      this.canvas.selectedComments.clear();
      this.canvas.selectedEdgeId = null;
      this.canvas.highlightedNodes.clear();
      this.canvas.invalidateLayout();
      this.recompile();
      this._renderBreadcrumb();
      this._renderInspector();
      this._updateHistoryUI();
      requestAnimationFrame(() => this.canvas.fitAll(64));
    }

    recompile() {
      const compiled = SGE.compileGraph(this.graph);
      this.compiled = compiled;
      this.canvas.unusedNodeIds = compiled.unusedNodeIds || new Set();
      this.thumbAtlas.syncGraph(this.getActiveScope(), this.graph);

      const res = this.preview.applyCompiled(compiled);
      this.compileResult = res;

      const errIds = new Set();
      if (!res.ok) {
        for (const err of res.errors) {
          for (const nid of err.nodeIds || []) errIds.add(nid);
        }
      }
      this.canvas.errorNodeIds = errIds;

      // Update compile status pill
      const pill = this.el.compilePill;
      if (res.ok) {
        pill.className = 'compile-pill ok';
        pill.textContent = '컴파일 정상';
        pill.onclick = null;
      } else {
        pill.className = 'compile-pill err';
        const firstErr = res.errors[0];
        pill.textContent = `컴파일 오류 (${res.errors.length}) · 이전 화면 유지 중`;
        pill.title = firstErr ? firstErr.message : '';
        pill.onclick = () => {
          this.codeTab = 'diag';
          this._renderCodeDrawer();
          if (errIds.size) {
            const firstId = [...errIds][0];
            this.canvas.selectedNodes.clear();
            this.canvas.selectedNodes.add(firstId);
            this.canvas.focusNodes([firstId]);
            this._renderInspector();
          }
        };
      }

      // Diagnostic badge
      const db = this.el.diagBadge;
      if (res.errors.length) {
        db.textContent = res.errors.length;
        db.classList.remove('hidden');
      } else {
        db.classList.add('hidden');
      }

      this._renderCodeDrawer();
    }

    addNode(type, worldX, worldY, extraParams, label) {
      const scope = this.getActiveScope();
      this.history.pushBefore(this.graph, `${type} 추가`);
      const params = Object.assign(SGE.getDefaultParams(type), extraParams || {});
      const nd = {
        id: SGE.uid('n'),
        type,
        x: Math.round(worldX),
        y: Math.round(worldY),
        params,
      };
      if (label) nd.label = label;
      scope.nodes.push(nd);
      this.canvas.selectedNodes.clear();
      this.canvas.selectedNodes.add(nd.id);
      this.canvas.invalidateLayout();
      this.recompile();
      this._renderInspector();
      this._updateHistoryUI();
      return nd;
    }

    connectPorts(check) {
      const scope = this.getActiveScope();
      this.history.pushBefore(this.graph, '연결 추가');
      if (check.replaceEdgeId) {
        scope.edges = scope.edges.filter((e) => e.id !== check.replaceEdgeId);
      }
      scope.edges.push({
        id: SGE.uid('e'),
        fromNode: check.fromNode,
        fromPort: check.fromPort,
        toNode: check.toNode,
        toPort: check.toPort,
      });
      this.recompile();
      this._renderInspector();
      this._updateHistoryUI();
      if (check.kind === 'narrow') {
        this.toast(`연결됨 (${check.label})`, 'warn');
      } else if (check.replaceEdgeId) {
        this.toast('기존 연결을 교체했어요', 'info');
      }
    }

    insertNodeOnEdge(cand) {
      const scope = this.getActiveScope();
      const idx = scope.edges.findIndex((e) => e.id === cand.edgeId);
      if (idx < 0) return;
      const old = scope.edges[idx];
      this.history.pushBefore(this.graph, '연결선 사이에 노드 끼워 넣기');
      scope.edges.splice(idx, 1);
      scope.edges.push({
        id: SGE.uid('e'),
        fromNode: old.fromNode,
        fromPort: old.fromPort,
        toNode: cand.nodeId,
        toPort: cand.inPort,
      });
      scope.edges.push({
        id: SGE.uid('e'),
        fromNode: cand.nodeId,
        fromPort: cand.outPort,
        toNode: old.toNode,
        toPort: old.toPort,
      });
      this.history.endGesture(this.graph);
      this.recompile();
      this._renderInspector();
      this._updateHistoryUI();
      this.toast('연결선 사이에 노드를 끼워 넣었어요', 'ok');
    }

    deleteSelection() {
      const scope = this.getActiveScope();
      const delNodes = new Set([...this.canvas.selectedNodes].filter((id) => {
        const nd = scope.nodes.find((n) => n.id === id);
        return nd && nd.type !== 'Output';
      }));
      const delComments = new Set(this.canvas.selectedComments);
      const delEdge = this.canvas.selectedEdgeId;
      if (!delNodes.size && !delComments.size && !delEdge) return;

      this.history.pushBefore(this.graph, '선택 항목 삭제');
      scope.nodes = scope.nodes.filter((n) => !delNodes.has(n.id));
      scope.edges = scope.edges.filter(
        (e) => !delNodes.has(e.fromNode) && !delNodes.has(e.toNode) && e.id !== delEdge
      );
      scope.comments = (scope.comments || []).filter((c) => !delComments.has(c.id));
      this.canvas.selectedNodes.clear();
      this.canvas.selectedComments.clear();
      this.canvas.selectedEdgeId = null;
      this.canvas.invalidateLayout();
      this.recompile();
      this._renderInspector();
      this._updateHistoryUI();
    }

    copySelection() {
      const scope = this.getActiveScope();
      const sel = new Set([...this.canvas.selectedNodes].filter((id) => {
        const nd = scope.nodes.find((n) => n.id === id);
        return nd && nd.type !== 'Output';
      }));
      if (!sel.size) return;
      const nodes = scope.nodes.filter((n) => sel.has(n.id)).map(SGE.deepClone);
      const edges = scope.edges.filter((e) => sel.has(e.fromNode) && sel.has(e.toNode)).map(SGE.deepClone);
      this.clipboard = { nodes, edges };
      this.toast(`${nodes.length}개 노드를 복사했어요`, 'info');
    }

    pasteSelection() {
      if (!this.clipboard || !this.clipboard.nodes.length) return;
      const scope = this.getActiveScope();
      this.history.pushBefore(this.graph, '붙여넣기');
      const idMap = new Map();
      const newIds = [];
      for (const n of this.clipboard.nodes) {
        const cp = SGE.deepClone(n);
        const newId = SGE.uid('n');
        idMap.set(n.id, newId);
        cp.id = newId;
        cp.x += 40;
        cp.y += 40;
        scope.nodes.push(cp);
        newIds.push(newId);
      }
      for (const e of this.clipboard.edges) {
        scope.edges.push({
          id: SGE.uid('e'),
          fromNode: idMap.get(e.fromNode),
          fromPort: e.fromPort,
          toNode: idMap.get(e.toNode),
          toPort: e.toPort,
        });
      }
      // Shift clipboard offset for repeated pastes
      for (const n of this.clipboard.nodes) { n.x += 40; n.y += 40; }
      this.canvas.selectedNodes = new Set(newIds);
      this.canvas.invalidateLayout();
      this.recompile();
      this._renderInspector();
      this._updateHistoryUI();
    }

    duplicateSelection() {
      this.copySelection();
      this.pasteSelection();
    }

    addCommentFromSelection() {
      const scope = this.getActiveScope();
      const sel = scope.nodes.filter((n) => this.canvas.selectedNodes.has(n.id));
      let x = this.canvas.camX - 180;
      let y = this.canvas.camY - 120;
      let w = 360;
      let h = 240;
      if (sel.length) {
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (const n of sel) {
          const lay = this.canvas.getNodeLayout(n);
          minX = Math.min(minX, n.x);
          minY = Math.min(minY, n.y);
          maxX = Math.max(maxX, n.x + lay.w);
          maxY = Math.max(maxY, n.y + lay.h);
        }
        x = minX - 28;
        y = minY - 46;
        w = maxX - minX + 56;
        h = maxY - minY + 74;
      }
      this.history.pushBefore(this.graph, '코멘트 추가');
      scope.comments = scope.comments || [];
      const cm = { id: SGE.uid('c'), title: '새 그룹', x, y, w, h, color: '#3b82f6' };
      scope.comments.push(cm);
      this.canvas.selectedNodes.clear();
      this.canvas.selectedComments = new Set([cm.id]);
      this._renderInspectorComment(cm.id);
      this._updateHistoryUI();
    }

    groupSelectionToSubgraph() {
      const scope = this.getActiveScope();
      const selIds = new Set([...this.canvas.selectedNodes].filter((id) => {
        const nd = scope.nodes.find((n) => n.id === id);
        return nd && nd.type !== 'Output' && nd.type !== 'SubgraphInput' && nd.type !== 'SubgraphOutput';
      }));
      if (selIds.size < 1) {
        this.toast('서브그래프로 묶을 노드를 선택해 주세요', 'warn');
        return;
      }
      this.history.pushBefore(this.graph, '서브그래프로 묶기');

      const sgId = SGE.uid('sg');
      const innerNodes = scope.nodes.filter((n) => selIds.has(n.id)).map(SGE.deepClone);
      const innerEdges = scope.edges.filter((e) => selIds.has(e.fromNode) && selIds.has(e.toNode)).map(SGE.deepClone);
      const crossIn = scope.edges.filter((e) => !selIds.has(e.fromNode) && selIds.has(e.toNode));
      const crossOut = scope.edges.filter((e) => selIds.has(e.fromNode) && !selIds.has(e.toNode));

      let minX = Infinity, minY = Infinity, sumX = 0, sumY = 0;
      for (const n of innerNodes) {
        minX = Math.min(minX, n.x);
        minY = Math.min(minY, n.y);
        sumX += n.x;
        sumY += n.y;
      }
      const cx = sumX / innerNodes.length;
      const cy = sumY / innerNodes.length;
      // Normalize inner positions near origin
      for (const n of innerNodes) { n.x = n.x - minX + 260; n.y = n.y - minY + 60; }

      const inputs = [];
      const outputs = [];
      const sgNodes = [...innerNodes];
      const sgEdges = [...innerEdges];
      const outerInEdges = [];
      const outerOutEdges = [];

      // Create exposed input ports (deduplicated by outer source node+port)
      const inSrcMap = new Map();
      crossIn.forEach((e) => {
        const srcKey = e.fromNode + ':' + e.fromPort;
        let pId = inSrcMap.get(srcKey);
        if (!pId) {
          const toNd = innerNodes.find((n) => n.id === e.toNode);
          const toPort = toNd && SGE.getNodePorts(toNd, this.graph).inputs.find((p) => p.id === e.toPort);
          const pType = (toPort && toPort.type) || 'float';
          pId = 'in_' + inputs.length;
          const pName = `In${inputs.length + 1}`;
          inputs.push({ id: pId, name: pName, type: pType });
          inSrcMap.set(srcKey, pId);
          const sgiId = SGE.uid('n');
          sgNodes.push({
            id: sgiId,
            type: 'SubgraphInput',
            x: 20,
            y: 60 + inputs.length * 110,
            showPreview: false,
            params: { portId: pId, portName: pName, portType: pType },
          });
          outerInEdges.push({ fromNode: e.fromNode, fromPort: e.fromPort, toPort: pId });
        }
        const sgiNode = sgNodes.find((n) => n.type === 'SubgraphInput' && n.params.portId === pId);
        sgEdges.push({ id: SGE.uid('e'), fromNode: sgiNode.id, fromPort: 'out', toNode: e.toNode, toPort: e.toPort });
      });

      // Create exposed output ports (deduplicated by inner source node+port)
      const outSrcMap = new Map();
      crossOut.forEach((e) => {
        const srcKey = e.fromNode + ':' + e.fromPort;
        let pId = outSrcMap.get(srcKey);
        if (!pId) {
          const fromNd = innerNodes.find((n) => n.id === e.fromNode);
          const fromPort = fromNd && SGE.getNodePorts(fromNd, this.graph).outputs.find((p) => p.id === e.fromPort);
          const pType = (fromPort && fromPort.type) || 'float';
          pId = 'out_' + outputs.length;
          const pName = `Out${outputs.length + 1}`;
          outputs.push({ id: pId, name: pName, type: pType });
          outSrcMap.set(srcKey, pId);
          const sgoId = SGE.uid('n');
          sgNodes.push({
            id: sgoId,
            type: 'SubgraphOutput',
            x: 780,
            y: 80 + outputs.length * 110,
            showPreview: false,
            params: { portId: pId, portName: pName, portType: pType },
          });
          sgEdges.push({ id: SGE.uid('e'), fromNode: e.fromNode, fromPort: e.fromPort, toNode: sgoId, toPort: 'in' });
        }
        outerOutEdges.push({ fromPort: pId, toNode: e.toNode, toPort: e.toPort });
      });

      // Fallback output if selection had no outgoing edge
      if (!outputs.length && innerNodes.length) {
        const last = innerNodes[innerNodes.length - 1];
        const fp = SGE.getNodePorts(last, this.graph).outputs[0];
        if (fp) {
          outputs.push({ id: 'out_0', name: 'Out', type: fp.type });
          const sgoId = SGE.uid('n');
          sgNodes.push({
            id: sgoId,
            type: 'SubgraphOutput',
            x: 780,
            y: 120,
            showPreview: false,
            params: { portId: 'out_0', portName: 'Out', portType: fp.type },
          });
          sgEdges.push({ id: SGE.uid('e'), fromNode: last.id, fromPort: fp.id, toNode: sgoId, toPort: 'in' });
        }
      }

      const sgCount = Object.keys(this.graph.subgraphs || {}).length + 1;
      this.graph.subgraphs = this.graph.subgraphs || {};
      this.graph.subgraphs[sgId] = {
        id: sgId,
        name: `서브그래프 ${sgCount}`,
        isSubgraph: true,
        inputs,
        outputs,
        nodes: sgNodes,
        edges: sgEdges,
        comments: [],
      };

      // Replace selected nodes in current scope with the Subgraph instance node
      const instId = SGE.uid('n');
      scope.nodes = scope.nodes.filter((n) => !selIds.has(n.id));
      scope.edges = scope.edges.filter((e) => !selIds.has(e.fromNode) && !selIds.has(e.toNode));
      scope.nodes.push({
        id: instId,
        type: 'Subgraph',
        x: Math.round(cx),
        y: Math.round(cy),
        params: { subgraphId: sgId },
      });
      for (const ie of outerInEdges) {
        scope.edges.push({ id: SGE.uid('e'), fromNode: ie.fromNode, fromPort: ie.fromPort, toNode: instId, toPort: ie.toPort });
      }
      for (const oe of outerOutEdges) {
        scope.edges.push({ id: SGE.uid('e'), fromNode: instId, fromPort: oe.fromPort, toNode: oe.toNode, toPort: oe.toPort });
      }

      this.canvas.selectedNodes = new Set([instId]);
      this.canvas.invalidateLayout();
      this.recompile();
      this._renderInspector();
      this._updateHistoryUI();
      this.toast(`서브그래프로 묶었어요 (더블클릭하여 내부 편집)`, 'ok');
    }

    enterSubgraph(sgId) {
      if (!this.graph.subgraphs || !this.graph.subgraphs[sgId]) return;
      this.scopeStack.push(sgId);
      this.canvas.selectedNodes.clear();
      this.canvas.selectedComments.clear();
      this.canvas.invalidateLayout();
      this.thumbAtlas.syncGraph(this.getActiveScope(), this.graph);
      this._renderBreadcrumb();
      this._renderInspector();
      requestAnimationFrame(() => this.canvas.fitAll(64));
    }

    exitToScopeDepth(depth) {
      this.scopeStack = this.scopeStack.slice(0, depth);
      this.canvas.selectedNodes.clear();
      this.canvas.selectedComments.clear();
      this.canvas.invalidateLayout();
      this.thumbAtlas.syncGraph(this.getActiveScope(), this.graph);
      this._renderBreadcrumb();
      this._renderInspector();
      requestAnimationFrame(() => this.canvas.fitAll(64));
    }

    toggleNodeCollapse(nid) {
      const nd = this.getActiveScope().nodes.find((n) => n.id === nid);
      if (!nd) return;
      this.history.pushBefore(this.graph, '노드 접기');
      nd.collapsed = !nd.collapsed;
      this.canvas.invalidateLayout();
      this._updateHistoryUI();
    }

    toggleNodePreview(nid) {
      const nd = this.getActiveScope().nodes.find((n) => n.id === nid);
      if (!nd) return;
      this.history.pushBefore(this.graph, '미리보기 토글');
      nd.showPreview = nd.showPreview === false ? true : false;
      this.canvas.invalidateLayout();
      this.thumbAtlas.syncGraph(this.getActiveScope(), this.graph);
      this._updateHistoryUI();
    }

    undo() {
      const prev = this.history.undo(this.graph);
      if (!prev) return;
      this.graph = prev;
      // Validate scopeStack still exists
      this.scopeStack = this.scopeStack.filter((id) => this.graph.subgraphs && this.graph.subgraphs[id]);
      this.canvas.selectedNodes.clear();
      this.canvas.selectedComments.clear();
      this.canvas.invalidateLayout();
      this.recompile();
      this._renderBreadcrumb();
      this._renderInspector();
      this._updateHistoryUI();
    }

    redo() {
      const next = this.history.redo(this.graph);
      if (!next) return;
      this.graph = next;
      this.scopeStack = this.scopeStack.filter((id) => this.graph.subgraphs && this.graph.subgraphs[id]);
      this.canvas.selectedNodes.clear();
      this.canvas.selectedComments.clear();
      this.canvas.invalidateLayout();
      this.recompile();
      this._renderBreadcrumb();
      this._renderInspector();
      this._updateHistoryUI();
    }

    autoLayout() {
      this.history.pushBefore(this.graph, '자동 정렬');
      SGE.autoLayoutScope(this.getActiveScope(), this.graph);
      this.canvas.invalidateLayout();
      this.canvas.fitAll(64);
      this._updateHistoryUI();
      this.toast('그래프를 자동 정렬했어요', 'info');
    }

    _updateHistoryUI() {
      const c = this.history.counts;
      this.el.undoCount.textContent = c.undo;
      this.el.redoCount.textContent = c.redo;
      this.el.btnUndo.disabled = c.undo === 0;
      this.el.btnRedo.disabled = c.redo === 0;
    }

    _renderBreadcrumb() {
      const bc = this.el.breadcrumb;
      if (!this.scopeStack.length) {
        bc.classList.add('hidden');
        return;
      }
      bc.classList.remove('hidden');
      let html = `<button data-depth="0" class="bc-item">메인 그래프</button>`;
      this.scopeStack.forEach((sgId, i) => {
        const sg = this.graph.subgraphs && this.graph.subgraphs[sgId];
        html += `<span class="bc-sep">/</span><button data-depth="${i + 1}" class="bc-item ${i === this.scopeStack.length - 1 ? 'active' : ''}">${escHtml(sg ? sg.name : sgId)}</button>`;
      });
      bc.innerHTML = html;
      bc.querySelectorAll('.bc-item').forEach((btn) => {
        btn.onclick = () => this.exitToScopeDepth(parseInt(btn.dataset.depth, 10));
      });
    }

    /* ---------------------- CODE DRAWER (Bidirectional!) ---------------------- */
    _renderCodeDrawer() {
      const body = this.el.codeBody;
      const stats = this.el.compileStats;
      if (!this.compiled) return;

      const c = this.compiled;
      stats.innerHTML = `
        <span class="stat-chip">활성 ${c.usedNodeIds.size}</span>
        <span class="stat-chip dim">제외 ${c.unusedNodeIds.size}</span>
        <span class="stat-chip ${c.dedupedCount > 0 ? 'accent' : 'dim'}">중복 병합 ${c.dedupedCount}</span>
      `;

      document.querySelectorAll('.dtab').forEach((b) => {
        b.classList.toggle('active', b.dataset.tab === this.codeTab);
      });

      if (this.codeTab === 'diag') {
        if (!this.compileResult.errors.length) {
          body.innerHTML = `<div class="diag-empty">✓ GLSL ES 3.00 셰이더 컴파일 오류 없음 · 모든 활성 노드가 정상 동작 중이에요.</div>`;
        } else {
          body.innerHTML = this.compileResult.errors
            .map(
              (err, idx) => `
              <div class="diag-row" data-err="${idx}">
                <span class="diag-stage">${escHtml(err.stage.toUpperCase())}</span>
                <span class="diag-line">L${err.line}</span>
                <span class="diag-msg">${escHtml(err.message)}</span>
                ${err.nodeIds.length ? `<button class="mini-btn jump-err" data-nid="${escHtml(err.nodeIds[0])}">노드로 이동</button>` : ''}
              </div>`
            )
            .join('');
          body.querySelectorAll('.jump-err').forEach((btn) => {
            btn.onclick = () => {
              const nid = btn.dataset.nid;
              this.canvas.selectedNodes = new Set([nid]);
              this.canvas.focusNodes([nid]);
              this._renderInspector();
            };
          });
        }
        return;
      }

      const code = this.codeTab === 'vert' ? c.vert : c.frag;
      const map = this.codeTab === 'vert' ? c.vertMap : c.fragMap;
      const lines = code.split('\n');
      const selNodeIds = this.canvas.selectedNodes;
      const activeLines = new Set();
      selNodeIds.forEach((nid) => {
        const arr = map.nodeToLines[nid];
        if (arr) arr.forEach((ln) => activeLines.add(ln));
      });

      body.innerHTML = lines
        .map((ln, i) => {
          const lineNo = i + 1;
          const owners = map.lineToNodes[lineNo];
          const isLinked = !!(owners && owners.length);
          const isHL = activeLines.has(lineNo) || this.highlightedLine === lineNo;
          return `<div class="code-line ${isHL ? 'hl' : ''} ${isLinked ? 'linked' : ''}" data-line="${lineNo}"><span class="ln">${lineNo}</span><span class="lc">${highlightGLSL(ln)}</span></div>`;
        })
        .join('');

      body.querySelectorAll('.code-line').forEach((el) => {
        el.onclick = () => {
          const ln = parseInt(el.dataset.line, 10);
          const owners = map.lineToNodes[ln];
          this.highlightedLine = ln;
          if (owners && owners.length) {
            this.canvas.highlightedNodes = new Set(owners);
            this.canvas.selectedNodes = new Set(owners);
            // Focus only nodes that exist in active scope
            const scopeIds = new Set(this.getActiveScope().nodes.map((n) => n.id));
            const focusable = owners.filter((id) => scopeIds.has(id));
            if (focusable.length) this.canvas.focusNodes(focusable);
            this._renderInspector();
          } else {
            this.canvas.highlightedNodes.clear();
          }
          this._renderCodeDrawer();
        };
      });

      // Auto-scroll first highlighted line into view
      const firstHL = body.querySelector('.code-line.hl');
      if (firstHL) firstHL.scrollIntoView({ block: 'nearest' });
    }

    /* ---------------------- INSPECTOR ---------------------- */
    _onSelectionChange(ids) {
      this.highlightedLine = null;
      this.canvas.highlightedNodes = new Set(ids);
      this._renderInspector();
      this._renderCodeDrawer();
    }

    _renderInspectorComment(cid) {
      const cm = (this.getActiveScope().comments || []).find((c) => c.id === cid);
      if (!cm) { this._renderInspector(); return; }
      this.el.inspectorSub.textContent = '코멘트 상자';
      const colors = ['#3b82f6', '#0ea5e9', '#10b981', '#f59e0b', '#f97316', '#ef4444', '#a855f7', '#ec4899'];
      this.el.inspectorBody.innerHTML = `
        <div class="insp-row">
          <label>제목</label>
          <input id="cmTitle" class="insp-input" type="text" value="${escHtml(cm.title || '')}" />
        </div>
        <div class="insp-row">
          <label>색상</label>
          <div class="swatch-row">
            ${colors.map((col) => `<button class="swatch-btn ${cm.color === col ? 'active' : ''}" data-col="${col}" style="background:${col}"></button>`).join('')}
          </div>
        </div>
        <div class="insp-row">
          <button id="cmDel" class="mini-btn danger">코멘트 삭제</button>
        </div>
      `;
      this.el.inspectorBody.querySelector('#cmTitle').oninput = (e) => {
        cm.title = e.target.value;
      };
      this.el.inspectorBody.querySelectorAll('.swatch-btn').forEach((b) => {
        b.onclick = () => {
          this.history.pushBefore(this.graph, '코멘트 색 변경');
          cm.color = b.dataset.col;
          this._renderInspectorComment(cid);
          this._updateHistoryUI();
        };
      });
      this.el.inspectorBody.querySelector('#cmDel').onclick = () => this.deleteSelection();
    }

    _promptRenameComment(cm) {
      const val = prompt('코멘트 제목:', cm.title || '');
      if (val !== null) {
        this.history.pushBefore(this.graph, '코멘트 이름 변경');
        cm.title = val;
        this._renderInspectorComment(cm.id);
        this._updateHistoryUI();
      }
    }

    _renderInspector() {
      const body = this.el.inspectorBody;
      const scope = this.getActiveScope();
      const sel = [...this.canvas.selectedNodes];
      if (!sel.length) {
        if (this.canvas.selectedComments.size === 1) {
          this._renderInspectorComment([...this.canvas.selectedComments][0]);
          return;
        }
        this.el.inspectorSub.textContent = '노드를 선택하세요';
        body.innerHTML = `<div class="insp-empty">
          노드를 클릭해 파라미터를 조절하거나,<br/>
          <b>Tab</b>으로 새 노드를 추가하세요.<br/>
          <b>C</b>로 마우스 없이 연결할 수 있어요.
        </div>`;
        return;
      }
      if (sel.length > 1) {
        this.el.inspectorSub.textContent = `${sel.length}개 선택됨`;
        body.innerHTML = `
          <div class="insp-actions-grid">
            <button id="iDup" class="mini-btn">복제 (Cmd+D)</button>
            <button id="iSub" class="mini-btn primary">서브그래프 묶기</button>
            <button id="iCom" class="mini-btn">코멘트 묶기</button>
            <button id="iDel" class="mini-btn danger">삭제</button>
          </div>
        `;
        body.querySelector('#iDup').onclick = () => this.duplicateSelection();
        body.querySelector('#iSub').onclick = () => this.groupSelectionToSubgraph();
        body.querySelector('#iCom').onclick = () => this.addCommentFromSelection();
        body.querySelector('#iDel').onclick = () => this.deleteSelection();
        return;
      }

      const nd = scope.nodes.find((n) => n.id === sel[0]);
      if (!nd) return;
      const def = SGE.getNodeDef(nd.type);
      const isUnused = !scope.isSubgraph && this.compiled && this.compiled.unusedNodeIds.has(nd.id) && nd.type !== 'Output';
      this.el.inspectorSub.textContent = `${def ? def.title : nd.type}`;

      let html = '';
      if (isUnused) {
        html += `<div class="insp-warn">출력에 연결되지 않아 GLSL 코드에서 제외된 노드예요.</div>`;
      }
      if (this.canvas.errorNodeIds.has(nd.id)) {
        const errs = this.compileResult.errors.filter((e) => (e.nodeIds || []).includes(nd.id));
        html += `<div class="insp-err">${errs.map((e) => `L${e.line}: ${escHtml(e.message)}`).join('<br/>') || '컴파일 오류'}</div>`;
      }

      if (nd.type !== 'Output') {
        html += `
          <div class="insp-row">
            <label>표시 이름</label>
            <input id="ndLabel" class="insp-input" type="text" placeholder="${escHtml(def ? def.shortTitle : nd.type)}" value="${escHtml(nd.label || '')}" />
          </div>
        `;
      }

      if (nd.type === 'Subgraph') {
        const sg = this.graph.subgraphs && this.graph.subgraphs[nd.params.subgraphId];
        html += `
          <div class="insp-row">
            <label>서브그래프 이름</label>
            <input id="sgName" class="insp-input" type="text" value="${escHtml(sg ? sg.name : '')}" />
          </div>
          <div class="insp-row">
            <button id="btnEnterSg" class="mini-btn primary">서브그래프 내부 편집</button>
          </div>
        `;
      }

      // Parameters
      for (const p of (def && def.params) || []) {
        if (nd.type === 'Subgraph') continue;
        const val = nd.params[p.id] !== undefined ? nd.params[p.id] : p.default;
        if (p.type === 'float' || p.type === 'int') {
          const min = p.min !== undefined ? p.min : -10;
          const max = p.max !== undefined ? p.max : 10;
          const step = p.step || 0.01;
          html += `
            <div class="insp-row">
              <label>${escHtml(p.label)}</label>
              <div class="num-ctrl">
                <input data-p="${p.id}" data-kind="${p.type}" type="range" min="${min}" max="${max}" step="${step}" value="${val}" />
                <input data-p="${p.id}" data-kind="${p.type}" class="insp-num" type="number" step="${step}" value="${val}" />
              </div>
            </div>`;
        } else if (p.type === 'vec2' || p.type === 'vec3' || p.type === 'vec4') {
          const dims = p.type === 'vec2' ? ['X', 'Y'] : p.type === 'vec3' ? ['X', 'Y', 'Z'] : ['X', 'Y', 'Z', 'W'];
          const arr = Array.isArray(val) ? val : [0, 0, 0, 1];
          html += `<div class="insp-row"><label>${escHtml(p.label)}</label><div class="vec-grid">
            ${dims.map((d, i) => `<label class="vec-cell"><span>${d}</span><input data-p="${p.id}" data-vec="${i}" class="insp-num" type="number" step="0.05" value="${arr[i] ?? 0}" /></label>`).join('')}
          </div></div>`;
        } else if (p.type === 'color') {
          const hex = SGE.rgb01ToHex(val || [1, 1, 1]);
          html += `
            <div class="insp-row">
              <label>${escHtml(p.label)}</label>
              <div class="color-ctrl">
                <input data-p="${p.id}" data-kind="color" type="color" value="${hex}" />
                <span class="mono-val">${hex}</span>
              </div>
            </div>`;
        } else if (p.type === 'select') {
          html += `
            <div class="insp-row">
              <label>${escHtml(p.label)}</label>
              <select data-p="${p.id}" data-kind="select" class="insp-select">
                ${p.options.map(([ov, ol]) => `<option value="${escHtml(ov)}" ${String(val) === String(ov) ? 'selected' : ''}>${escHtml(ol)}</option>`).join('')}
              </select>
            </div>`;
        } else if (p.type === 'bool') {
          html += `
            <div class="insp-row row-inline">
              <label>${escHtml(p.label)}</label>
              <input data-p="${p.id}" data-kind="bool" type="checkbox" ${val ? 'checked' : ''} />
            </div>`;
        } else if (p.type === 'code') {
          html += `
            <div class="insp-row">
              <label>${escHtml(p.label)}</label>
              <textarea data-p="${p.id}" data-kind="code" class="insp-code" rows="4" spellcheck="false">${escHtml(val)}</textarea>
            </div>`;
        } else if (p.type === 'ramp') {
          html += `<div class="insp-row"><label>${escHtml(p.label)} (클릭=추가, 드래그=이동)</label><div id="rampEditor" class="ramp-editor"></div></div>`;
        }
      }

      // Connected edges
      const attached = scope.edges.filter((e) => e.fromNode === nd.id || e.toNode === nd.id);
      if (attached.length) {
        html += `<div class="insp-section-title">연결된 선 (${attached.length})</div><div class="edge-list">`;
        for (const e of attached) {
          const isOut = e.fromNode === nd.id;
          const otherId = isOut ? e.toNode : e.fromNode;
          const other = scope.nodes.find((x) => x.id === otherId);
          const otherName = other ? SGE.getNodeDisplayTitle(other, this.graph) : otherId;
          html += `<div class="edge-item"><span>${isOut ? `→ ${otherName}.${e.toPort}` : `← ${otherName}.${e.fromPort}`}</span><button data-disc="${e.id}" class="mini-btn">해제</button></div>`;
        }
        html += `</div>`;
      }

      if (nd.type !== 'Output') {
        html += `<div class="insp-actions-grid" style="margin-top:10px">
          <button id="iDupOne" class="mini-btn">복제</button>
          <button id="iDelOne" class="mini-btn danger">노드 삭제</button>
        </div>`;
      }

      body.innerHTML = html;

      // Bind controls
      const lbl = body.querySelector('#ndLabel');
      if (lbl) {
        lbl.onfocus = () => this.history.beginGesture(this.graph, '이름 변경');
        lbl.oninput = (e) => { nd.label = e.target.value; };
        lbl.onblur = () => { if (this.history.endGesture(this.graph)) this._updateHistoryUI(); };
      }

      const sgName = body.querySelector('#sgName');
      if (sgName) {
        sgName.oninput = (e) => {
          const sg = this.graph.subgraphs[nd.params.subgraphId];
          if (sg) { sg.name = e.target.value; this._renderBreadcrumb(); }
        };
      }
      const btnEnterSg = body.querySelector('#btnEnterSg');
      if (btnEnterSg) btnEnterSg.onclick = () => this.enterSubgraph(nd.params.subgraphId);

      // Float / Int sliders & numbers
      body.querySelectorAll('input[data-kind="float"], input[data-kind="int"]').forEach((inp) => {
        const pid = inp.dataset.p;
        const isInt = inp.dataset.kind === 'int';
        inp.addEventListener('pointerdown', () => this.history.beginGesture(this.graph, '파라미터 조절'));
        inp.addEventListener('focus', () => this.history.beginGesture(this.graph, '파라미터 조절'));
        inp.addEventListener('input', (e) => {
          const v = isInt ? parseInt(e.target.value, 10) : parseFloat(e.target.value);
          if (!Number.isFinite(v)) return;
          nd.params[pid] = v;
          body.querySelectorAll(`input[data-p="${pid}"]`).forEach((sib) => { if (sib !== inp) sib.value = v; });
          this.recompile();
        });
        inp.addEventListener('change', () => {
          if (this.history.endGesture(this.graph)) this._updateHistoryUI();
        });
        inp.addEventListener('pointerup', () => {
          if (this.history.endGesture(this.graph)) this._updateHistoryUI();
        });
      });

      // Vector inputs
      body.querySelectorAll('input[data-vec]').forEach((inp) => {
        const pid = inp.dataset.p;
        const idx = parseInt(inp.dataset.vec, 10);
        inp.onfocus = () => this.history.beginGesture(this.graph, '벡터 수정');
        inp.oninput = (e) => {
          const v = parseFloat(e.target.value);
          if (!Number.isFinite(v)) return;
          if (!Array.isArray(nd.params[pid])) nd.params[pid] = [0, 0, 0, 1];
          nd.params[pid][idx] = v;
          this.recompile();
        };
        inp.onblur = () => { if (this.history.endGesture(this.graph)) this._updateHistoryUI(); };
      });

      // Color inputs
      body.querySelectorAll('input[data-kind="color"]').forEach((inp) => {
        const pid = inp.dataset.p;
        inp.onfocus = () => this.history.beginGesture(this.graph, '색상 변경');
        inp.oninput = (e) => {
          nd.params[pid] = SGE.hexToRgb01(e.target.value);
          const span = inp.parentElement.querySelector('.mono-val');
          if (span) span.textContent = e.target.value;
          this.recompile();
        };
        inp.onchange = () => { if (this.history.endGesture(this.graph)) this._updateHistoryUI(); };
      });

      // Select & Bool
      body.querySelectorAll('select[data-kind="select"]').forEach((selEl) => {
        selEl.onchange = (e) => {
          this.history.pushBefore(this.graph, '옵션 변경');
          nd.params[selEl.dataset.p] = e.target.value;
          this.canvas.invalidateLayout();
          this.recompile();
          this._renderInspector();
          this._updateHistoryUI();
        };
      });
      body.querySelectorAll('input[data-kind="bool"]').forEach((cbEl) => {
        cbEl.onchange = (e) => {
          this.history.pushBefore(this.graph, '옵션 토글');
          nd.params[cbEl.dataset.p] = e.target.checked;
          this.recompile();
          this._updateHistoryUI();
        };
      });

      // CustomGLSL code input
      body.querySelectorAll('textarea[data-kind="code"]').forEach((ta) => {
        ta.onfocus = () => this.history.beginGesture(this.graph, 'GLSL 코드 수정');
        ta.oninput = (e) => {
          nd.params[ta.dataset.p] = e.target.value;
          this.recompile();
        };
        ta.onblur = () => {
          if (this.history.endGesture(this.graph)) this._updateHistoryUI();
          this._renderInspector();
        };
      });

      // ColorRamp interactive editor
      const rampHost = body.querySelector('#rampEditor');
      if (rampHost) this._mountRampEditor(rampHost, nd);

      // Disconnect buttons
      body.querySelectorAll('button[data-disc]').forEach((b) => {
        b.onclick = () => {
          this.history.pushBefore(this.graph, '연결 해제');
          scope.edges = scope.edges.filter((e) => e.id !== b.dataset.disc);
          this.recompile();
          this._renderInspector();
          this._updateHistoryUI();
        };
      });

      const dupOne = body.querySelector('#iDupOne');
      if (dupOne) dupOne.onclick = () => this.duplicateSelection();
      const delOne = body.querySelector('#iDelOne');
      if (delOne) delOne.onclick = () => this.deleteSelection();
    }

    _mountRampEditor(host, nd) {
      if (!Array.isArray(nd.params.stops) || nd.params.stops.length < 2) {
        nd.params.stops = [{ pos: 0, color: [0, 0, 0] }, { pos: 1, color: [1, 1, 1] }];
      }
      const stops = nd.params.stops;
      let activeIdx = 0;

      const render = () => {
        const sorted = stops.slice().sort((a, b) => a.pos - b.pos);
        const gradCss = sorted.map((s) => `${SGE.rgb01ToHex(s.color)} ${(s.pos * 100).toFixed(1)}%`).join(', ');
        const cur = stops[activeIdx] || stops[0];
        host.innerHTML = `
          <div class="ramp-bar" style="background: linear-gradient(90deg, ${gradCss});">
            ${stops.map((s, i) => `<div class="ramp-stop ${i === activeIdx ? 'active' : ''}" data-idx="${i}" style="left:${s.pos * 100}%; background:${SGE.rgb01ToHex(s.color)}"></div>`).join('')}
          </div>
          <div class="ramp-controls">
            <input id="rsCol" type="color" value="${SGE.rgb01ToHex(cur.color)}" />
            <span class="mono-val">${(cur.pos * 100).toFixed(0)}%</span>
            <button id="rsAdd" class="mini-btn">+ 스톱</button>
            <button id="rsDel" class="mini-btn danger" ${stops.length <= 2 ? 'disabled' : ''}>삭제</button>
          </div>
        `;
        const bar = host.querySelector('.ramp-bar');
        bar.onclick = (e) => {
          if (e.target !== bar) return;
          const r = bar.getBoundingClientRect();
          const pos = SGE.clamp((e.clientX - r.left) / r.width, 0, 1);
          this.history.pushBefore(this.graph, '컬러 스톱 추가');
          stops.push({ pos, color: cur.color.slice() });
          activeIdx = stops.length - 1;
          this.recompile();
          this._updateHistoryUI();
          render();
        };
        bar.querySelectorAll('.ramp-stop').forEach((el) => {
          el.onpointerdown = (e) => {
            e.stopPropagation();
            activeIdx = parseInt(el.dataset.idx, 10);
            this.history.beginGesture(this.graph, '컬러 스톱 이동');
            el.setPointerCapture(e.pointerId);
            const r = bar.getBoundingClientRect();
            const move = (ev) => {
              stops[activeIdx].pos = SGE.clamp((ev.clientX - r.left) / r.width, 0, 1);
              el.style.left = stops[activeIdx].pos * 100 + '%';
              const s2 = stops.slice().sort((a, b) => a.pos - b.pos);
              bar.style.background = `linear-gradient(90deg, ${s2.map((s) => `${SGE.rgb01ToHex(s.color)} ${(s.pos * 100).toFixed(1)}%`).join(', ')})`;
              this.recompile();
            };
            const up = () => {
              el.removeEventListener('pointermove', move);
              el.removeEventListener('pointerup', up);
              if (this.history.endGesture(this.graph)) this._updateHistoryUI();
              render();
            };
            el.addEventListener('pointermove', move);
            el.addEventListener('pointerup', up);
          };
        });
        host.querySelector('#rsCol').oninput = (e) => {
          stops[activeIdx].color = SGE.hexToRgb01(e.target.value);
          this.recompile();
          render();
        };
        host.querySelector('#rsAdd').onclick = () => {
          this.history.pushBefore(this.graph, '컬러 스톱 추가');
          stops.push({ pos: 0.5, color: [1, 1, 1] });
          activeIdx = stops.length - 1;
          this.recompile();
          this._updateHistoryUI();
          render();
        };
        host.querySelector('#rsDel').onclick = () => {
          if (stops.length <= 2) return;
          this.history.pushBefore(this.graph, '컬러 스톱 삭제');
          stops.splice(activeIdx, 1);
          activeIdx = Math.max(0, activeIdx - 1);
          this.recompile();
          this._updateHistoryUI();
          render();
        };
      };
      render();
    }

    /* ---------------------- TYPE-FILTERED NODE PICKER ---------------------- */
    openNodePicker(payload) {
      this.closePopups();
      const opts = payload || {};
      const fromPort = opts.from || null; // dragged wire info { nodeId, portId, direction, type }
      const rect = this.el.graphCanvas.getBoundingClientRect();
      const sx = SGE.clamp(opts.screenX || rect.left + rect.width * 0.5 - 150, 12, window.innerWidth - 332);
      const sy = SGE.clamp(opts.screenY || rect.top + 120, 56, window.innerHeight - 360);
      const wx = opts.worldX !== undefined ? opts.worldX : this.canvas.camX;
      const wy = opts.worldY !== undefined ? opts.worldY : this.canvas.camY;

      const catalog = SGE.getNodeCatalogList(this.graph);
      let items = catalog;
      let filterNote = '';
      if (fromPort) {
        if (fromPort.direction === 'out') {
          items = catalog.filter((it) => it.inputs && it.inputs.length > 0 && it.inputs.some((p) => SGE.getConversionInfo(fromPort.type, p.type).ok));
          filterNote = `입력 호환 필터 (${fromPort.type} → 입력)`;
        } else {
          items = catalog.filter((it) => it.outputs && it.outputs.length > 0 && it.outputs.some((p) => SGE.getConversionInfo(p.type, fromPort.type).ok));
          filterNote = `출력 호환 필터 (출력 → ${fromPort.type})`;
        }
      }

      const panel = this.el.nodePicker;
      panel.style.left = sx + 'px';
      panel.style.top = sy + 'px';
      panel.classList.remove('hidden');

      let query = '';
      let activeIdx = 0;
      let filtered = [];

      const chooseItem = (it) => {
        if (!it) return;
        const extra = it.type === 'Subgraph' ? { subgraphId: it.subgraphId } : {};
        const nd = this.addNode(it.type, wx - 96, wy - 20, extra);
        if (fromPort) {
          const ports = SGE.getNodePorts(nd, this.graph);
          if (fromPort.direction === 'out' && ports.inputs.length) {
            const matchIn = ports.inputs.find((p) => p.type === fromPort.type) || ports.inputs[0];
            const check = SGE.validateConnection(this.getActiveScope(), this.graph, fromPort, { nodeId: nd.id, portId: matchIn.id, direction: 'in' });
            if (check.ok) this.connectPorts(check);
          } else if (fromPort.direction === 'in' && ports.outputs.length) {
            const matchOut = ports.outputs.find((p) => p.type === fromPort.type) || ports.outputs[0];
            const check = SGE.validateConnection(this.getActiveScope(), this.graph, { nodeId: nd.id, portId: matchOut.id, direction: 'out' }, fromPort);
            if (check.ok) this.connectPorts(check);
          }
        }
        this.closePopups();
        this.el.graphCanvas.focus();
      };

      const renderList = () => {
        filtered = items
          .map((it) => {
            const hay = `${it.title} ${it.shortTitle} ${it.keywords} ${SGE.CATEGORY_META[it.category]?.label || ''}`;
            const score = SGE.fuzzyScore(query, hay);
            const exactMatch = fromPort
              ? (fromPort.direction === 'out'
                  ? it.inputs.some((p) => p.type === fromPort.type)
                  : it.outputs.some((p) => p.type === fromPort.type))
              : false;
            return { it, score: score + (exactMatch ? 20 : 0), exactMatch };
          })
          .filter((r) => r.score > 0)
          .sort((a, b) => b.score - a.score)
          .slice(0, 48);

        if (activeIdx >= filtered.length) activeIdx = Math.max(0, filtered.length - 1);

        const listEl = panel.querySelector('.np-list');
        if (!filtered.length) {
          listEl.innerHTML = `<div class="np-empty">일치하는 노드가 없어요</div>`;
          return;
        }
        listEl.innerHTML = filtered
          .map(({ it, exactMatch }, i) => {
            const cat = SGE.CATEGORY_META[it.category] || SGE.CATEGORY_META.math;
            return `<div class="np-item ${i === activeIdx ? 'active' : ''}" data-i="${i}">
              <span class="np-dot" style="background:${cat.color}"></span>
              <span class="np-title">${escHtml(it.title)}</span>
              ${exactMatch ? '<span class="np-exact">정확 일치</span>' : `<span class="np-cat">${escHtml(cat.label)}</span>`}
            </div>`;
          })
          .join('');
        listEl.querySelectorAll('.np-item').forEach((row) => {
          row.onclick = () => chooseItem(filtered[parseInt(row.dataset.i, 10)].it);
        });
        const act = listEl.querySelector('.np-item.active');
        if (act) act.scrollIntoView({ block: 'nearest' });
      };

      panel.innerHTML = `
        <div class="np-head">
          <input id="npSearch" class="np-search" type="text" placeholder="노드 검색 (한글/영문)…" autocomplete="off" />
          ${filterNote ? `<div class="np-filter-tag">${escHtml(filterNote)}</div>` : ''}
        </div>
        <div class="np-list"></div>
        <div class="np-foot">↑↓ 이동 · Enter 추가 · Esc 닫기</div>
      `;

      const inp = panel.querySelector('#npSearch');
      inp.oninput = (e) => { query = e.target.value; activeIdx = 0; renderList(); };
      inp.onkeydown = (e) => {
        if (e.key === 'ArrowDown') { e.preventDefault(); activeIdx = Math.min(activeIdx + 1, filtered.length - 1); renderList(); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); activeIdx = Math.max(activeIdx - 1, 0); renderList(); }
        else if (e.key === 'Enter') { e.preventDefault(); if (filtered[activeIdx]) chooseItem(filtered[activeIdx].it); }
        else if (e.key === 'Escape') { e.preventDefault(); this.closePopups(); this.el.graphCanvas.focus(); }
      };
      renderList();
      inp.focus();
    }

    /* ---------------------- KEYBOARD-ONLY CONNECT MODE ---------------------- */
    openKeyboardConnect() {
      const scope = this.getActiveScope();
      let fromId = [...this.canvas.selectedNodes][0];
      if (!fromId) {
        const first = scope.nodes.find((n) => SGE.getNodePorts(n, this.graph).outputs.length > 0);
        if (!first) return;
        fromId = first.id;
        this.canvas.selectedNodes = new Set([fromId]);
      }
      const fromNode = scope.nodes.find((n) => n.id === fromId);
      const fromPorts = fromNode ? SGE.getNodePorts(fromNode, this.graph).outputs : [];
      if (!fromPorts.length) {
        this.toast('출력 포트가 없는 노드예요. 다른 노드를 선택하고 C를 눌러 주세요.', 'warn');
        return;
      }

      this.closePopups();
      const panel = this.el.kbConnectPopup;
      panel.style.left = '50%';
      panel.style.top = '72px';
      panel.style.transform = 'translateX(-50%)';
      panel.classList.remove('hidden');

      let stage = 'outPort'; // 'outPort' | 'targetNode' | 'inPort'
      let chosenOut = fromPorts[0];
      let targetNode = null;
      let cursor = 0;
      let filter = '';

      const syncOverlay = () => {
        this.canvas.kbConnect = {
          stage,
          fromNodeId: fromId,
          fromPortId: chosenOut ? chosenOut.id : null,
          toNodeId: targetNode ? targetNode.id : null,
          toPortId: null,
        };
      };

      const render = () => {
        syncOverlay();
        let list = [];
        let heading = '';
        if (stage === 'outPort') {
          heading = `1/3 출력 포트 선택 (${SGE.getNodeDisplayTitle(fromNode, this.graph)})`;
          list = fromPorts.map((p) => ({ label: `${p.name} (${p.type})`, val: p, color: SGE.PORT_COLORS[p.type] }));
        } else if (stage === 'targetNode') {
          heading = `2/3 연결할 대상 노드 선택 (${chosenOut.name}: ${chosenOut.type})`;
          list = scope.nodes
            .filter((n) => n.id !== fromId && SGE.getNodePorts(n, this.graph).inputs.length > 0)
            .map((n) => {
              const title = SGE.getNodeDisplayTitle(n, this.graph);
              const def = SGE.getNodeDef(n.type);
              const score = SGE.fuzzyScore(filter, `${title} ${n.type} ${n.id}`);
              const cycle = SGE.wouldCreateCycle(scope, fromId, n.id);
              return { label: `${title}${cycle ? ' (순환 불가)' : ''}`, val: n, score, cycle, color: SGE.CATEGORY_META[def?.category]?.color || '#64748b' };
            })
            .filter((x) => x.score > 0)
            .sort((a, b) => b.score - a.score);
        } else {
          const inPorts = SGE.getNodePorts(targetNode, this.graph).inputs;
          heading = `3/3 입력 포트 선택 (${SGE.getNodeDisplayTitle(targetNode, this.graph)})`;
          list = inPorts.map((p) => {
            const conv = SGE.getConversionInfo(chosenOut.type, p.type);
            return { label: `${p.name} (${p.type}) · ${conv.label}`, val: p, color: SGE.PORT_COLORS[p.type] };
          });
        }
        if (cursor >= list.length) cursor = Math.max(0, list.length - 1);
        if (stage === 'targetNode' && list[cursor]) {
          this.canvas.kbConnect.toNodeId = list[cursor].val.id;
        }
        if (stage === 'inPort' && list[cursor]) {
          this.canvas.kbConnect.toPortId = list[cursor].val.id;
        }

        panel.innerHTML = `
          <div class="np-head">
            <div class="kb-title">${escHtml(heading)}</div>
            ${stage === 'targetNode' ? `<input id="kbFilter" class="np-search" type="text" placeholder="노드 이름 필터…" value="${escHtml(filter)}" />` : ''}
          </div>
          <div class="np-list">
            ${list.map((it, i) => `<div class="np-item ${i === cursor ? 'active' : ''} ${it.cycle ? 'disabled' : ''}" data-i="${i}"><span class="np-dot" style="background:${it.color}"></span><span class="np-title">${escHtml(it.label)}</span></div>`).join('')}
          </div>
          <div class="np-foot">↑↓ 선택 · Enter 확정 · Esc 취소</div>
        `;

        const choose = (idx) => {
          const item = list[idx];
          if (!item) return;
          if (stage === 'outPort') {
            chosenOut = item.val;
            stage = 'targetNode';
            cursor = 0;
            filter = '';
            render();
          } else if (stage === 'targetNode') {
            if (item.cycle) { this.toast('순환 연결은 허용되지 않아요', 'error'); return; }
            targetNode = item.val;
            stage = 'inPort';
            cursor = 0;
            render();
          } else {
            const check = SGE.validateConnection(
              scope,
              this.graph,
              { nodeId: fromId, portId: chosenOut.id, direction: 'out' },
              { nodeId: targetNode.id, portId: item.val.id, direction: 'in' }
            );
            if (check.ok) {
              this.connectPorts(check);
              this.toast('키보드로 연결했어요', 'ok');
              this.closePopups();
              this.el.graphCanvas.focus();
            } else {
              this.toast(check.reason, 'error');
            }
          }
        };

        panel.querySelectorAll('.np-item').forEach((row) => {
          row.onclick = () => choose(parseInt(row.dataset.i, 10));
        });

        const keyEl = panel.querySelector('#kbFilter') || panel;
        if (stage !== 'targetNode') { panel.tabIndex = -1; }
        keyEl.focus();
        keyEl.onkeydown = (e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); cursor = Math.min(cursor + 1, list.length - 1); render(); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); cursor = Math.max(cursor - 1, 0); render(); }
          else if (e.key === 'Enter') { e.preventDefault(); choose(cursor); }
          else if (e.key === 'Escape') { e.preventDefault(); this.closePopups(); this.el.graphCanvas.focus(); }
        };
        if (stage === 'targetNode') {
          keyEl.oninput = (e) => { filter = e.target.value; cursor = 0; render(); };
          // Keep cursor at end after rerender
          keyEl.setSelectionRange(filter.length, filter.length);
        }
      };

      render();
    }

    _openContextMenu(info) {
      this.closePopups();
      const menu = this.el.contextMenu;
      menu.style.left = SGE.clamp(info.clientX, 8, window.innerWidth - 200) + 'px';
      menu.style.top = SGE.clamp(info.clientY, 8, window.innerHeight - 240) + 'px';
      const items = [];
      if (info.node) {
        this.canvas.selectedNodes.add(info.node.id);
        this._renderInspector();
        items.push(['연결하기 (C)', () => this.openKeyboardConnect()]);
        items.push(['복제 (Cmd+D)', () => this.duplicateSelection()]);
        items.push(['서브그래프로 묶기 (Cmd+G)', () => this.groupSelectionToSubgraph()]);
        items.push(['코멘트 상자로 묶기', () => this.addCommentFromSelection()]);
        if (info.node.type === 'Subgraph') {
          items.push(['서브그래프 편집', () => this.enterSubgraph(info.node.params.subgraphId)]);
        }
        if (info.node.type !== 'Output') {
          items.push(['삭제 (Del)', () => this.deleteSelection()]);
        }
      } else if (info.edge) {
        items.push(['이 연결 삭제', () => {
          this.history.pushBefore(this.graph, '연결 삭제');
          this.getActiveScope().edges = this.getActiveScope().edges.filter((e) => e.id !== info.edge.id);
          this.recompile();
          this._updateHistoryUI();
        }]);
      } else {
        items.push(['여기에 노드 추가 (Tab)', () => this.openNodePicker({ screenX: info.clientX, screenY: info.clientY, worldX: info.worldX, worldY: info.worldY })]);
        items.push(['붙여넣기 (Cmd+V)', () => this.pasteSelection()]);
        items.push(['코멘트 상자 추가', () => this.addCommentFromSelection()]);
        items.push(['자동 정렬 (L)', () => this.autoLayout()]);
        items.push(['전체 맞춤 (F)', () => this.canvas.fitAll(64)]);
      }
      menu.innerHTML = items.map(([label], i) => `<button class="ctx-item" data-i="${i}">${escHtml(label)}</button>`).join('');
      menu.classList.remove('hidden');
      menu.querySelectorAll('.ctx-item').forEach((btn) => {
        btn.onclick = () => { this.closePopups(); items[parseInt(btn.dataset.i, 10)][1](); };
      });
    }

    _onNodeDoubleClick(node) {
      this.canvas.selectedNodes = new Set([node.id]);
      this._renderInspector();
      const firstInput = this.el.inspectorBody.querySelector('input, textarea, select');
      if (firstInput) firstInput.focus();
    }

    closePopups() {
      this.el.nodePicker.classList.add('hidden');
      this.el.kbConnectPopup.classList.add('hidden');
      this.el.kbConnectPopup.style.transform = '';
      this.el.contextMenu.classList.add('hidden');
      this.canvas.kbConnect = null;
    }

    /* ---------------------- MODALS (Share, Help) ---------------------- */
    openShareModal() {
      let str = '';
      try {
        str = SGE.encodeShareString(this.graph);
      } catch (e) {
        this.toast('공유 문자열 생성 실패: ' + e.message, 'error');
        return;
      }
      const rawLen = JSON.stringify(this.graph).length;
      const ratio = ((str.length / Math.max(1, rawLen)) * 100).toFixed(0);
      const mb = this.el.modalBackdrop;
      mb.classList.remove('hidden');
      mb.innerHTML = `
        <div class="modal-card">
          <div class="modal-head">
            <span>짧은 문자열로 셰이더 공유</span>
            <button id="mClose" class="mini-btn">✕</button>
          </div>
          <div class="modal-body">
            <div class="modal-note">원본 JSON ${rawLen.toLocaleString()}자 → 공유 문자열 <b>${str.length.toLocaleString()}자</b> (${ratio}%)</div>
            <textarea id="shareOut" class="share-ta" rows="5">${escHtml(str)}</textarea>
            <div class="modal-actions">
              <button id="btnCopyShare" class="tb-btn primary">복사</button>
              <button id="btnApplyShare" class="tb-btn">문자열에서 불러오기</button>
            </div>
          </div>
        </div>`;
      mb.querySelector('#mClose').onclick = () => mb.classList.add('hidden');
      mb.onclick = (e) => { if (e.target === mb) mb.classList.add('hidden'); };
      mb.querySelector('#btnCopyShare').onclick = () => {
        navigator.clipboard?.writeText(str).then(
          () => this.toast('공유 문자열을 복사했어요', 'ok'),
          () => { mb.querySelector('#shareOut').select(); document.execCommand('copy'); this.toast('공유 문자열을 복사했어요', 'ok'); }
        );
      };
      mb.querySelector('#btnApplyShare').onclick = () => {
        try {
          const val = mb.querySelector('#shareOut').value;
          const loaded = SGE.decodeShareString(val);
          this.history.pushBefore(this.graph, '공유 문자열 불러오기');
          this.loadGraph(loaded, false);
          mb.classList.add('hidden');
          this.toast('공유 문자열에서 그래프를 불러왔어요', 'ok');
        } catch (err) {
          this.toast('불러오기 실패: ' + err.message, 'error');
        }
      };
    }

    openHelpModal() {
      const mb = this.el.modalBackdrop;
      mb.classList.remove('hidden');
      mb.innerHTML = `
        <div class="modal-card">
          <div class="modal-head">
            <span>키보드 단축키 & 조작 안내</span>
            <button id="mClose" class="mini-btn">✕</button>
          </div>
          <div class="modal-body help-grid">
            <div><kbd>Tab</kbd> / <kbd>Shift+A</kbd></div><div>노드 검색·추가 (한글/영문)</div>
            <div><kbd>C</kbd></div><div>마우스 없이 키보드로 포트 연결</div>
            <div><kbd>←</kbd> <kbd>→</kbd> <kbd>↑</kbd> <kbd>↓</kbd></div><div>인접 노드로 포커스 이동</div>
            <div><kbd>Shift + 방향키</kbd></div><div>선택 노드 미세 이동</div>
            <div><kbd>Space + 드래그</kbd> / 휠 클릭</div><div>화면 이동 (Pan)</div>
            <div><kbd>마우스 휠</kbd></div><div>커서 기준 확대/축소</div>
            <div><kbd>선 빈곳에 놓기</kbd></div><div>타입 호환 노드 필터 검색창</div>
            <div><kbd>노드를 선에 떨구기</kbd></div><div>연결선 사이에 자동 끼워 넣기</div>
            <div><kbd>Cmd/Ctrl + Z / Shift+Z</kbd></div><div>실행 취소 (200단계) / 다시 실행</div>
            <div><kbd>Cmd/Ctrl + C / V / D</kbd></div><div>복사 / 붙여넣기 / 복제</div>
            <div><kbd>Cmd/Ctrl + G</kbd></div><div>선택 노드를 서브그래프로 묶기</div>
            <div><kbd>Shift + G</kbd></div><div>코멘트 상자 추가</div>
            <div><kbd>L</kbd> / <kbd>F</kbd></div><div>자동 정렬 / 화면 전체 맞춤</div>
            <div><kbd>Delete</kbd> / <kbd>Backspace</kbd></div><div>선택 항목 삭제</div>
          </div>
        </div>`;
      mb.querySelector('#mClose').onclick = () => mb.classList.add('hidden');
      mb.onclick = (e) => { if (e.target === mb) mb.classList.add('hidden'); };
    }

    /* ---------------------- DEMO MODE (?demo=1) ---------------------- */
    startDemoMode() {
      this.stopDemoMode();
      const empty = SGE.createEmptyGraph('디졸브 (Dissolve) · 데모');
      this.loadGraph(empty, true);
      const { steps, target } = SGE.buildDemoTimeline();
      const targetOut = target.nodes.find((n) => n.id === 'out_1');
      const curOut = this.graph.nodes.find((n) => n.id === 'out_1');
      if (targetOut && curOut) { curOut.x = targetOut.x; curOut.y = targetOut.y; }
      this.demoState = { steps, target, idx: 0, playing: true, speed: 1, accum: 0, interval: 0.36 };
      if (this.el.exampleSelect) this.el.exampleSelect.value = 'dissolve';
      this.canvas.fitAll(90);
      this.el.demoHud.classList.remove('hidden');
      this._renderDemoHud();
    }

    stopDemoMode() {
      this.demoState = null;
      this.el.demoHud.classList.add('hidden');
    }

    _stepDemo() {
      const ds = this.demoState;
      if (!ds || ds.idx >= ds.steps.length) {
        if (ds) ds.playing = false;
        this._renderDemoHud();
        return;
      }
      const st = ds.steps[ds.idx++];
      if (st.kind === 'node') {
        this.graph.nodes.push(SGE.deepClone(st.node));
        this.canvas.demoPopNodes.set(st.node.id, performance.now());
        this.canvas.selectedNodes = new Set([st.node.id]);
        this.canvas.invalidateLayout();
        this.canvas.fitAll(80);
      } else if (st.kind === 'edge') {
        this.graph.edges.push(SGE.deepClone(st.edge));
      } else if (st.kind === 'outputMode') {
        const out = this.graph.nodes.find((n) => n.type === 'Output');
        if (out) Object.assign(out.params, st.params);
      } else if (st.kind === 'comment') {
        this.graph.comments.push(SGE.deepClone(st.comment));
      }
      this.recompile();
      this._renderDemoHud(st.caption);
      this._renderInspector();
    }

    _renderDemoHud(caption) {
      const ds = this.demoState;
      if (!ds) return;
      const done = ds.idx >= ds.steps.length;
      const pct = Math.round((ds.idx / Math.max(1, ds.steps.length)) * 100);
      this.el.demoHud.innerHTML = `
        <div class="demo-row">
          <span class="demo-badge">DEMO</span>
          <span class="demo-cap">${escHtml(done ? '디졸브 셰이더 완성!' : caption || '준비 중…')}</span>
          <span class="demo-step">${ds.idx}/${ds.steps.length}</span>
          <button id="dPlay" class="mini-btn">${ds.playing && !done ? '일시정지' : '재생'}</button>
          <button id="dSpd" class="mini-btn">${ds.speed}×</button>
          <button id="dSkip" class="mini-btn">끝까지</button>
          <button id="dRestart" class="mini-btn">처음</button>
          <button id="dClose" class="mini-btn">✕</button>
        </div>
        <div class="demo-bar"><div class="demo-fill" style="width:${pct}%"></div></div>
      `;
      this.el.demoHud.querySelector('#dPlay').onclick = () => {
        if (ds.idx >= ds.steps.length) this.startDemoMode();
        else { ds.playing = !ds.playing; this._renderDemoHud(caption); }
      };
      this.el.demoHud.querySelector('#dSpd').onclick = () => {
        ds.speed = ds.speed === 1 ? 2 : ds.speed === 2 ? 4 : 1;
        this._renderDemoHud(caption);
      };
      this.el.demoHud.querySelector('#dSkip').onclick = () => {
        while (ds.idx < ds.steps.length) this._stepDemo();
        this.canvas.fitAll(64);
      };
      this.el.demoHud.querySelector('#dRestart').onclick = () => this.startDemoMode();
      this.el.demoHud.querySelector('#dClose').onclick = () => this.stopDemoMode();
    }

    /* ---------------------- STRESS MODE (?stress=1) ---------------------- */
    startStressMode() {
      const g = SGE.buildStressGraph(500);
      this.loadGraph(g, true);
      this.stressStats = { frames: [], worst: 0, lastTs: performance.now(), fps: 0, avgMs: 0, curMs: 0, autoDrag: false };
      this.el.stressHud.classList.remove('hidden');
      this._renderStressHud();
    }

    _renderStressHud() {
      const ss = this.stressStats;
      this.el.stressHud.innerHTML = `
        <div class="stress-title">STRESS · 500 노드</div>
        <div class="stress-grid">
          <div>FPS</div><div class="sv ${ss.fps >= 55 ? 'good' : ss.fps >= 30 ? 'mid' : 'bad'}">${ss.fps.toFixed(1)}</div>
          <div>Frame</div><div class="sv">${ss.curMs.toFixed(2)} ms</div>
          <div>CPU Work</div><div class="sv">${(ss.workMs || 0).toFixed(2)} ms</div>
          <div>Avg</div><div class="sv">${ss.avgMs.toFixed(2)} ms</div>
          <div>Worst</div><div class="sv">${ss.worst.toFixed(2)} ms</div>
          <div>Nodes</div><div class="sv">${this.graph.nodes.length} (${this.canvas.lastDrawnNodes} drawn)</div>
          <div>Edges</div><div class="sv">${this.graph.edges.length} (${this.canvas.lastDrawnEdges} drawn)</div>
        </div>
        <div class="stress-btns">
          <button id="sAuto" class="mini-btn ${ss.autoDrag ? 'active' : ''}">${ss.autoDrag ? '드래그 중지' : '자동 드래그 테스트'}</button>
          <button id="sReset" class="mini-btn">리셋</button>
        </div>
      `;
      this.el.stressHud.querySelector('#sAuto').onclick = () => {
        ss.autoDrag = !ss.autoDrag;
        if (ss.autoDrag && !this.canvas.selectedNodes.size) {
          this.canvas.selectedNodes = new Set(this.graph.nodes.slice(1, 26).map((n) => n.id));
        }
        this._renderStressHud();
      };
      this.el.stressHud.querySelector('#sReset').onclick = () => { ss.frames = []; ss.worst = 0; this._renderStressHud(); };
    }

    /* ---------------------- TOAST ---------------------- */
    toast(msg, kind = 'info') {
      const el = document.createElement('div');
      el.className = `toast ${kind}`;
      el.textContent = msg;
      this.el.toastStack.appendChild(el);
      setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 260); }, 2600);
    }

    /* ---------------------- BINDINGS ---------------------- */
    _bindToolbar() {
      const $ = (id) => document.getElementById(id);
      this.el.exampleSelect.onchange = (e) => {
        const v = e.target.value;
        this.stopDemoMode();
        this.el.stressHud.classList.add('hidden');
        if (v === '__empty__') this.loadGraph(SGE.createEmptyGraph('새 셰이더'), true);
        else this.loadGraph(SGE.buildExampleById(v), true);
      };
      $('btnUndo').onclick = () => this.undo();
      $('btnRedo').onclick = () => this.redo();
      $('btnAddNode').onclick = () => this.openNodePicker();
      $('btnConnectKb').onclick = () => this.openKeyboardConnect();
      $('btnLayout').onclick = () => this.autoLayout();
      $('btnSubgraph').onclick = () => this.groupSelectionToSubgraph();
      $('btnComment').onclick = () => this.addCommentFromSelection();
      $('btnDemo').onclick = () => this.startDemoMode();
      $('btnHelp').onclick = () => this.openHelpModal();
      $('btnShare').onclick = () => this.openShareModal();

      $('btnSave').onclick = () => {
        const blob = new Blob([SGE.serializeGraphJSON(this.graph)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${(this.graph.name || 'shader').replace(/[^\w가-힣-]+/g, '_')}.shadergraph.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        this.toast('JSON 파일로 저장했어요', 'ok');
      };
      $('btnLoad').onclick = () => this.el.fileInput.click();
      this.el.fileInput.onchange = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const r = new FileReader();
        r.onload = () => {
          try {
            const g = SGE.parseGraphJSON(String(r.result));
            this.loadGraph(g, true);
            this.toast(`${file.name} 불러오기 완료`, 'ok');
          } catch (err) {
            this.toast('파일 오류: ' + err.message, 'error');
          }
        };
        r.readAsText(file);
        e.target.value = '';
      };

      $('btnZoomIn').onclick = () => { this.canvas.zoom = SGE.clamp(this.canvas.zoom * 1.2, 0.14, 2.4); };
      $('btnZoomOut').onclick = () => { this.canvas.zoom = SGE.clamp(this.canvas.zoom / 1.2, 0.14, 2.4); };
      $('btnFit').onclick = () => this.canvas.fitAll(64);

      // Drawer tabs & actions
      document.querySelectorAll('.dtab').forEach((b) => {
        b.onclick = () => { this.codeTab = b.dataset.tab; this._renderCodeDrawer(); };
      });
      $('btnCopyCode').onclick = () => {
        const code = this.codeTab === 'vert' ? this.compiled.vert : this.compiled.frag;
        const fallback = () => {
          const ta = document.createElement('textarea');
          ta.value = code;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          ta.remove();
          this.toast('GLSL 코드를 복사했어요', 'ok');
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(code).then(() => this.toast('GLSL 코드를 복사했어요', 'ok'), fallback);
        } else {
          fallback();
        }
      };
      $('btnExportGlsl').onclick = () => {
        const code = this.codeTab === 'vert' ? this.compiled.vert : this.compiled.frag;
        const blob = new Blob([code], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `shader.${this.codeTab === 'vert' ? 'vert' : 'frag'}.glsl`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      };
      $('btnToggleDrawer').onclick = () => {
        this.drawerOpen = !this.drawerOpen;
        this.el.codeDrawer.classList.toggle('collapsed', !this.drawerOpen);
        $('btnToggleDrawer').textContent = this.drawerOpen ? '▾' : '▴';
      };

      // 3D preview controls
      document.querySelectorAll('.pill[data-mesh]').forEach((b) => {
        b.onclick = () => {
          document.querySelectorAll('.pill[data-mesh]').forEach((x) => x.classList.remove('active'));
          b.classList.add('active');
          this.preview.meshName = b.dataset.mesh;
        };
      });
      $('btnPlay').onclick = () => {
        this.preview.playing = !this.preview.playing;
        $('btnPlay').textContent = this.preview.playing ? '⏸' : '▶';
      };
      $('speedSlider').oninput = (e) => {
        this.preview.speed = parseFloat(e.target.value);
        $('speedVal').textContent = this.preview.speed.toFixed(1) + '×';
      };
      $('backdropSelect').onchange = (e) => { this.preview.backdrop = parseInt(e.target.value, 10); };
      $('btnAutoRot').onclick = (e) => {
        this.preview.autoRotate = !this.preview.autoRotate;
        e.target.classList.toggle('active', this.preview.autoRotate);
      };
      $('btnWire').onclick = (e) => {
        this.preview.wireframe = !this.preview.wireframe;
        e.target.classList.toggle('active', this.preview.wireframe);
      };
      $('btnResetCam').onclick = () => this.preview.resetCamera();
    }

    _bindFileDrop() {
      window.addEventListener('dragover', (e) => e.preventDefault());
      window.addEventListener('drop', (e) => {
        e.preventDefault();
        const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (!file) return;
        const r = new FileReader();
        r.onload = () => {
          try {
            const g = SGE.parseGraphJSON(String(r.result));
            this.loadGraph(g, true);
            this.toast(`${file.name} 불러오기 완료`, 'ok');
          } catch (err) {
            this.toast('드롭 파일 오류: ' + err.message, 'error');
          }
        };
        r.readAsText(file);
      });
    }

    _bindResizers() {
      const hr = document.getElementById('drawerResizer');
      hr.onpointerdown = (e) => {
        hr.setPointerCapture(e.pointerId);
        const startY = e.clientY;
        const startH = this.el.codeDrawer.offsetHeight;
        const move = (ev) => {
          const h = SGE.clamp(startH + (startY - ev.clientY), 90, 420);
          this.el.codeDrawer.style.height = h + 'px';
        };
        const up = () => { hr.removeEventListener('pointermove', move); hr.removeEventListener('pointerup', up); };
        hr.addEventListener('pointermove', move);
        hr.addEventListener('pointerup', up);
      };

      const vr = document.getElementById('dockResizer');
      vr.onpointerdown = (e) => {
        vr.setPointerCapture(e.pointerId);
        const startX = e.clientX;
        const startW = this.el.rightDock.offsetWidth;
        const move = (ev) => {
          const w = SGE.clamp(startW + (startX - ev.clientX), 290, 620);
          this.el.rightDock.style.width = w + 'px';
        };
        const up = () => { vr.removeEventListener('pointermove', move); vr.removeEventListener('pointerup', up); };
        vr.addEventListener('pointermove', move);
        vr.addEventListener('pointerup', up);
      };
    }

    _moveFocusByArrow(dir) {
      const scope = this.getActiveScope();
      if (!scope.nodes.length) return;
      const curId = [...this.canvas.selectedNodes][0];
      const cur = scope.nodes.find((n) => n.id === curId);
      if (!cur) {
        this.canvas.selectedNodes = new Set([scope.nodes[0].id]);
        this.canvas.focusNodes([scope.nodes[0].id]);
        this._renderInspector();
        return;
      }
      const dx = dir === 'ArrowRight' ? 1 : dir === 'ArrowLeft' ? -1 : 0;
      const dy = dir === 'ArrowDown' ? 1 : dir === 'ArrowUp' ? -1 : 0;
      let best = null;
      let bestScore = Infinity;
      for (const n of scope.nodes) {
        if (n.id === cur.id) continue;
        const vx = n.x - cur.x;
        const vy = n.y - cur.y;
        const proj = vx * dx + vy * dy;
        if (proj <= 10) continue;
        const ortho = Math.abs(vx * dy - vy * dx);
        const score = proj + ortho * 1.9;
        if (score < bestScore) { bestScore = score; best = n; }
      }
      if (best) {
        this.canvas.selectedNodes = new Set([best.id]);
        this.canvas.focusNodes([best.id]);
        this._onSelectionChange([best.id]);
      }
    }

    _bindKeyboard() {
      document.addEventListener('pointerdown', (e) => {
        if (
          !this.el.contextMenu.contains(e.target) &&
          !this.el.nodePicker.contains(e.target) &&
          !this.el.kbConnectPopup.contains(e.target)
        ) {
          this.closePopups();
        }
      });

      window.addEventListener('keyup', (e) => {
        if (e.code === 'Space') this.canvas.spaceDown = false;
      });

      window.addEventListener('keydown', (e) => {
        const tag = (e.target && e.target.tagName) || '';
        const inInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
        if (e.code === 'Space' && !inInput) {
          this.canvas.spaceDown = true;
        }
        if (e.key === 'Escape') {
          this.closePopups();
          this.el.modalBackdrop.classList.add('hidden');
          return;
        }

        const mod = e.metaKey || e.ctrlKey;
        if (mod && e.key.toLowerCase() === 'z' && !inInput) {
          e.preventDefault();
          if (e.shiftKey) this.redo();
          else this.undo();
          return;
        }
        if (mod && e.key.toLowerCase() === 'y' && !inInput) {
          e.preventDefault();
          this.redo();
          return;
        }

        if (inInput) return;

        if (mod && e.key.toLowerCase() === 'c') { e.preventDefault(); this.copySelection(); return; }
        if (mod && e.key.toLowerCase() === 'v') { e.preventDefault(); this.pasteSelection(); return; }
        if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); this.duplicateSelection(); return; }
        if (mod && e.key.toLowerCase() === 'a') {
          e.preventDefault();
          this.canvas.selectedNodes = new Set(this.getActiveScope().nodes.map((n) => n.id));
          this._renderInspector();
          return;
        }
        if (mod && e.key.toLowerCase() === 'g') { e.preventDefault(); this.groupSelectionToSubgraph(); return; }

        if (e.key === 'Tab' || (e.shiftKey && e.key.toLowerCase() === 'a')) {
          e.preventDefault();
          this.openNodePicker();
          return;
        }
        if (e.key.toLowerCase() === 'c' && !mod) {
          e.preventDefault();
          this.openKeyboardConnect();
          return;
        }
        if (e.key.toLowerCase() === 'g' && e.shiftKey) {
          e.preventDefault();
          this.addCommentFromSelection();
          return;
        }
        if (e.key.toLowerCase() === 'l' && !mod) {
          e.preventDefault();
          this.autoLayout();
          return;
        }
        if (e.key.toLowerCase() === 'f' && !mod) {
          e.preventDefault();
          this.canvas.fitAll(64);
          return;
        }
        if (e.key === '?') {
          e.preventDefault();
          this.openHelpModal();
          return;
        }
        if (e.key === 'Delete' || e.key === 'Backspace' || (e.key.toLowerCase() === 'x' && !mod)) {
          e.preventDefault();
          this.deleteSelection();
          return;
        }
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
          e.preventDefault();
          if (e.shiftKey && this.canvas.selectedNodes.size) {
            this.history.beginGesture(this.graph, '키보드 이동');
            const step = 16;
            const dx = e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0;
            const dy = e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0;
            const scope = this.getActiveScope();
            this.canvas.selectedNodes.forEach((id) => {
              const nd = scope.nodes.find((n) => n.id === id);
              if (nd) { nd.x += dx; nd.y += dy; }
            });
            this.history.endGesture(this.graph);
            this._updateHistoryUI();
          } else {
            this._moveFocusByArrow(e.key);
          }
        }
      });
    }

    /* ---------------------- MAIN LOOP ---------------------- */
    _loop(ts) {
      const dt = Math.min(0.1, Math.max(0.001, (ts - this._lastFrameTs) / 1000));
      const frameMs = ts - this._lastFrameTs;
      this._lastFrameTs = ts;

      // Demo step playback
      if (this.demoState && this.demoState.playing) {
        this.demoState.accum += dt * this.demoState.speed;
        if (this.demoState.accum >= this.demoState.interval) {
          this.demoState.accum = 0;
          this._stepDemo();
        }
      }

      // Stress auto-drag simulation
      if (!this.el.stressHud.classList.contains('hidden')) {
        const ss = this.stressStats;
        if (ss.autoDrag) {
          const dx = Math.cos(ts * 0.0022) * 3.2;
          const dy = Math.sin(ts * 0.0031) * 2.4;
          const scope = this.getActiveScope();
          this.canvas.isDragging = true;
          this.canvas.selectedNodes.forEach((id) => {
            const nd = scope.nodes.find((n) => n.id === id);
            if (nd) { nd.x += dx; nd.y += dy; }
          });
        }
      }

      // Render 3D Preview & Graph Canvas
      const renderStart = performance.now();
      this.preview.render(dt);
      this.canvas.render(this.thumbAtlas, this.preview.time);
      const workMs = performance.now() - renderStart;

      this.el.zoomReadout.textContent = Math.round(this.canvas.zoom * 100) + '%';

      // Update stress metrics HUD (~6Hz)
      if (!this.el.stressHud.classList.contains('hidden')) {
        const ss = this.stressStats;
        ss.curMs = frameMs;
        ss.workMs = workMs;
        ss.frames.push(frameMs);
        if (ss.frames.length > 90) ss.frames.shift();
        if (frameMs > ss.worst && ss.frames.length > 5) ss.worst = frameMs;
        const avg = ss.frames.reduce((a, b) => a + b, 0) / ss.frames.length;
        ss.avgMs = avg;
        ss.fps = avg > 0 ? 1000 / avg : 0;
        if (!ss._uiTs || ts - ss._uiTs > 160) {
          ss._uiTs = ts;
          this._renderStressHud();
        }
      }

      requestAnimationFrame((nextTs) => this._loop(nextTs));
    }
  }

  SGE.ShaderEditorApp = ShaderEditorApp;
})((window.SGE = window.SGE || {}));
