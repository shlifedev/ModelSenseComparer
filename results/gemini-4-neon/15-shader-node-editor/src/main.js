// PRISM Shader Node Editor — Application Bootstrap, Layout, Keyboard Engine & Mode Dispatcher.

import { GraphStore, findNode } from './core/graph.js';
import { compileGraph } from './core/compiler.js';
import { NODE_DEF_MAP, CREATABLE_NODE_DEFS, getNodePorts } from './core/nodes.js';
import { PRESET_LIST } from './core/presets.js';
import { serializeDocJSON, parseDocJSON, encodeShareString, decodeShareString } from './core/serialize.js';
import { Preview3DRenderer, LIGHTING_PRESETS } from './gl/preview3d.js';
import { NodeThumbnailAtlas } from './gl/nodeThumbnails.js';
import { GraphCanvasView } from './ui/canvasView.js';
import { SearchPopup } from './ui/searchPopup.js';
import { InspectorPanel } from './ui/inspector.js';
import { CodePanel } from './ui/codePanel.js';
import { DemoController } from './modes/demoMode.js';
import { StressController } from './modes/stressMode.js';
import { VerifyRunner } from './modes/verifyMode.js';

class PrismApp {
  constructor() {
    this.store = new GraphStore();
    this.lastCompile = null;
    this.lastErrors = [];
    this.toastTimer = null;

    this._initDOM();
    this._initModules();
    this._bindToolbar();
    this._bindSplitters();
    this._bindKeyboard();
    this._bindFileDrop();
    this._startLoop();
    this._bootFromURL();
  }

  _initDOM() {
    this.presetSel = document.getElementById('preset-select');
    this.graphCanvas = document.getElementById('graph-canvas');
    this.previewCanvas = document.getElementById('preview-canvas');
    this.leftDock = document.getElementById('left-dock');
    this.codeContainer = document.getElementById('code-panel');
    this.breadcrumbEl = document.getElementById('subgraph-breadcrumb');
    this.kbHudEl = document.getElementById('kb-connect-hud');
    this.errorBannerEl = document.getElementById('preview-error-banner');
    this.statusEl = document.getElementById('status-text');
    this.fpsMiniEl = document.getElementById('mini-fps');
    this.undoBtn = document.getElementById('btn-undo');
    this.redoBtn = document.getElementById('btn-redo');
    this.fileInput = document.getElementById('file-import-input');

    // Populate preset selector
    for (const p of PRESET_LIST) {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.name;
      this.presetSel.appendChild(opt);
    }

    // Populate lighting preset selector
    const lightSel = document.getElementById('lighting-select');
    for (const [k, v] of Object.entries(LIGHTING_PRESETS)) {
      const opt = document.createElement('option');
      opt.value = k;
      opt.textContent = v.label;
      lightSel.appendChild(opt);
    }
    lightSel.addEventListener('change', () => {
      this.preview3d.lightingKey = lightSel.value;
    });
  }

  _initModules() {
    this.preview3d = new Preview3DRenderer(this.previewCanvas);
    this.thumbAtlas = new NodeThumbnailAtlas();

    this.searchPopup = new SearchPopup(document.body, (item, ctx) => {
      this._handleSearchSelect(item, ctx);
    });

    this.canvasView = new GraphCanvasView(this.graphCanvas, this.store, this.thumbAtlas, {
      onSelectionChange: () => this.onSelectionChange(),
      onOpenSearch: (ctx) => this.searchPopup.open(ctx),
      onWireDropEmpty: (wireCtx) => {
        this.searchPopup.open({
          worldX: wireCtx.worldX,
          worldY: wireCtx.worldY,
          clientX: wireCtx.clientX,
          clientY: wireCtx.clientY,
          wireFilter: wireCtx,
        });
      },
      onStatus: (msg) => this.showStatus(msg),
      onKbConnectChange: (kb) => this._renderKbHud(kb),
    });

    this.inspector = new InspectorPanel(this.leftDock, this.store, {
      onAddNodeFromLibrary: (type) => this._spawnNodeAtCenter(type),
      onGroupSubgraph: () => this._groupSelection(),
      onWrapComment: () => this._wrapSelectionInComment(),
      onDuplicate: () => this._duplicateSelection(),
      onDeleteSelection: () => this._deleteSelection(),
      onEnterSubgraph: (sgId) => {
        this.store.enterSubgraph(sgId);
        this.canvasView.fitToView();
      },
    });

    this.codePanel = new CodePanel(this.codeContainer, {
      onLineClick: (nodeIds) => {
        this.canvasView.setCodeHighlights(nodeIds);
        if (nodeIds.length) {
          this.store.selectedNodeIds = new Set(nodeIds);
          this.store.selectedCommentId = null;
          this.inspector.onSelectionChanged();
          this.canvasView.focusNode(nodeIds[0]);
          const first = findNode(this.store.doc, nodeIds[0]);
          if (first) {
            this.showStatus(`코드 줄 → 노드 강조: ${first.label || NODE_DEF_MAP[first.type]?.title || first.type} (${first.id})`);
          }
        }
      },
      onToast: (msg) => this.showStatus(msg),
    });

    this.demoCtrl = new DemoController(this);
    this.stressCtrl = new StressController(this);
    this.verifyRunner = new VerifyRunner(this);

    this.store.onChange((detail) => {
      this._updateUndoButtons();
      this._renderBreadcrumbs();
      if (detail.structural) {
        this.recompile();
      }
      if (detail.reason === 'undo' || detail.reason === 'redo' || detail.reason === 'load' || detail.reason === 'scope') {
        this.inspector.render();
      }
    });
  }

  _handleSearchSelect(item, ctx) {
    const def = item.def;
    const wx = ctx.worldX ?? this.canvasView.pointerWorld.x;
    const wy = ctx.worldY ?? this.canvasView.pointerWorld.y;

    if (ctx.wireFilter) {
      const wf = ctx.wireFilter;
      const snap = this.store.snapshot();
      const spawnX = wf.dragKind === 'output' ? wx : wx - 190;
      const spawnY = wy - 36;
      const newNode = this.store.addNode(def.type, spawnX, spawnY, {}, false);
      if (newNode && item.targetPortId) {
        if (wf.dragKind === 'output') {
          this.store.connect(wf.nodeId, wf.portId, newNode.id, item.targetPortId, false);
        } else {
          this.store.connect(newNode.id, item.targetPortId, wf.nodeId, wf.portId, false);
        }
      }
      this.store.pushHistory(snap);
      if (newNode) {
        this.store.selectedNodeIds = new Set([newNode.id]);
        this.onSelectionChange();
        this.showStatus(`${def.title} 노드를 추가하고 자동 연결했어요.`);
      }
      return;
    }

    const newNode = this.store.addNode(def.type, wx - 90, wy - 30, {}, true);
    if (newNode) {
      this.store.selectedNodeIds = new Set([newNode.id]);
      this.onSelectionChange();
      this.showStatus(`${def.title} 노드를 추가했어요.`);
    }
  }

  _spawnNodeAtCenter(type) {
    const w = this.graphCanvas.clientWidth || 700;
    const h = this.graphCanvas.clientHeight || 500;
    const jitter = (Math.random() - 0.5) * 40;
    const world = this.canvasView.screenToWorld(w * 0.5 + jitter, h * 0.5 + jitter);
    const node = this.store.addNode(type, world.x - 95, world.y - 40, {}, true);
    if (node) {
      this.store.selectedNodeIds = new Set([node.id]);
      this.onSelectionChange();
    }
  }

  onSelectionChange() {
    const ids = [...this.store.selectedNodeIds];
    this.canvasView.setCodeHighlights([]);
    this.codePanel.highlightNodes(ids);
    this.inspector.onSelectionChanged();
  }

  recompile() {
    const comp = compileGraph(this.store.doc);
    this.lastCompile = comp;
    const glRes = this.preview3d.updateShader(comp);
    this.lastErrors = glRes.errors || [];

    const errNodeIds = this.lastErrors.map(e => e.nodeId).filter(Boolean);
    this.canvasView.setActiveNodes(comp.activeNodeIds);
    this.canvasView.setErrorNodes(errNodeIds);
    this.codePanel.update(comp, this.lastErrors);
    this.inspector.setErrors(this.lastErrors);
    this.thumbAtlas.invalidateAll();

    if (this.store.selectedNodeIds.size) {
      this.codePanel.highlightNodes([...this.store.selectedNodeIds]);
    }

    this._renderErrorBanner(glRes);
  }

  _renderErrorBanner(glRes) {
    if (glRes.ok) {
      this.errorBannerEl.classList.add('hidden');
      this.errorBannerEl.innerHTML = '';
      return;
    }
    this.errorBannerEl.classList.remove('hidden');
    const first = glRes.errors?.[0];
    const nodeChip = first?.nodeId
      ? `<button type="button" class="err-node-chip" data-nid="${first.nodeId}">문제 노드 이동 (${first.nodeId})</button>`
      : '';
    this.errorBannerEl.innerHTML = `
      <div class="err-row">
        <span class="err-badge">컴파일 오류</span>
        <span class="err-kept">마지막 정상 셰이더 유지 중</span>
        ${nodeChip}
      </div>
      <div class="err-msg">${String(first?.message || glRes.rawLog || 'GLSL 컴파일에 실패했어요.').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</div>
    `;
    const chip = this.errorBannerEl.querySelector('.err-node-chip');
    if (chip) {
      chip.onclick = () => {
        const nid = chip.dataset.nid;
        if (this.store.scopeId) this.store.exitSubgraph(0);
        this.store.selectedNodeIds = new Set([nid]);
        this.onSelectionChange();
        this.canvasView.focusNode(nid);
      };
    }
  }

  loadPreset(id) {
    const p = PRESET_LIST.find(x => x.id === id) || PRESET_LIST[0];
    if (this.demoCtrl.active) this.demoCtrl.stop();
    if (this.stressCtrl.active) this.stressCtrl.stop();
    this.store.loadDoc(p.create(), true);
    this.presetSel.value = p.id;
    if (p.defaultMesh) {
      this.preview3d.setMesh(p.defaultMesh);
      this.updateMeshButtons(p.defaultMesh);
    }
    this.canvasView.fitToView(64);
    this.showStatus(`예제 로드: ${p.name} — ${p.desc}`);
  }

  updateMeshButtons(activeMesh) {
    document.querySelectorAll('.mesh-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.mesh === activeMesh);
    });
  }

  _bindToolbar() {
    this.presetSel.addEventListener('change', () => this.loadPreset(this.presetSel.value));

    document.getElementById('btn-add-node').onclick = () => {
      const rect = this.graphCanvas.getBoundingClientRect();
      const center = this.canvasView.screenToWorld(rect.width * 0.5, rect.height * 0.45);
      this.searchPopup.open({
        worldX: center.x,
        worldY: center.y,
        clientX: rect.left + rect.width * 0.5 - 160,
        clientY: rect.top + 80,
      });
    };

    document.getElementById('btn-layout').onclick = () => {
      this.store.autoLayout(true);
      this.canvasView.fitToView(64);
      this.showStatus('노드 그래프를 자동 정렬했어요.');
    };

    document.getElementById('btn-subgraph').onclick = () => this._groupSelection();
    document.getElementById('btn-comment').onclick = () => this._wrapSelectionInComment();
    document.getElementById('btn-fit').onclick = () => this.canvasView.fitToView(64);

    this.undoBtn.onclick = () => { if (this.store.undo()) this.showStatus('실행 취소 (Undo)'); };
    this.redoBtn.onclick = () => { if (this.store.redo()) this.showStatus('다시 실행 (Redo)'); };

    const btnPrev = document.getElementById('btn-node-previews');
    btnPrev.onclick = () => {
      this.canvasView.showNodePreviews = !this.canvasView.showNodePreviews;
      btnPrev.classList.toggle('active', this.canvasView.showNodePreviews);
    };

    const btnMap = document.getElementById('btn-minimap');
    btnMap.onclick = () => {
      this.canvasView.showMinimap = !this.canvasView.showMinimap;
      btnMap.classList.toggle('active', this.canvasView.showMinimap);
    };

    const btnLeft = document.getElementById('btn-toggle-left');
    btnLeft.onclick = () => {
      this.leftDock.classList.toggle('collapsed');
      btnLeft.classList.toggle('active', !this.leftDock.classList.contains('collapsed'));
    };

    // File Save & Load
    document.getElementById('btn-save').onclick = () => {
      const json = serializeDocJSON(this.store.doc);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const safeName = (this.store.doc.name || 'shader').replace(/[^a-zA-Z0-9가-힣_-]+/g, '_');
      a.href = url;
      a.download = `${safeName}.shadergraph.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      this.showStatus('그래프를 JSON 파일로 저장했어요.');
    };

    document.getElementById('btn-load').onclick = () => this.fileInput.click();
    this.fileInput.addEventListener('change', async () => {
      const file = this.fileInput.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const doc = parseDocJSON(text);
        this.store.loadDoc(doc, true);
        this.canvasView.fitToView(64);
        this.showStatus(`파일을 불러왔어요: ${file.name}`);
      } catch (err) {
        this.showStatus(`불러오기 실패: ${err.message}`, true);
      }
      this.fileInput.value = '';
    });

    // Share String Modal
    document.getElementById('btn-share').onclick = () => this._openShareModal();
    document.getElementById('btn-help').onclick = () => this._openHelpModal();

    // 3D Preview controls
    document.querySelectorAll('.mesh-btn').forEach(btn => {
      btn.onclick = () => {
        this.preview3d.setMesh(btn.dataset.mesh);
        this.updateMeshButtons(btn.dataset.mesh);
      };
    });

    const rotBtn = document.getElementById('btn-autorotate');
    rotBtn.onclick = () => {
      this.preview3d.autoRotate = !this.preview3d.autoRotate;
      rotBtn.classList.toggle('active', this.preview3d.autoRotate);
    };

    const bloomBtn = document.getElementById('btn-bloom');
    bloomBtn.onclick = () => {
      this.preview3d.bloomEnabled = !this.preview3d.bloomEnabled;
      bloomBtn.classList.toggle('active', this.preview3d.bloomEnabled);
    };

    const wireBtn = document.getElementById('btn-wireframe');
    wireBtn.onclick = () => {
      this.preview3d.wireframe = !this.preview3d.wireframe;
      wireBtn.classList.toggle('active', this.preview3d.wireframe);
    };

    const pauseBtn = document.getElementById('btn-pause-time');
    pauseBtn.onclick = () => {
      this.preview3d.paused = !this.preview3d.paused;
      pauseBtn.textContent = this.preview3d.paused ? '▶' : '⏸';
      pauseBtn.classList.toggle('active', this.preview3d.paused);
    };

    document.getElementById('btn-reset-cam').onclick = () => this.preview3d.resetCamera();
  }

  _groupSelection() {
    if (this.store.selectedNodeIds.size < 1) {
      this.showStatus('서브그래프로 묶을 노드를 먼저 선택해 주세요 (드래그 박스 선택 가능).');
      return;
    }
    const sg = this.store.groupIntoSubgraph();
    if (sg) {
      this.onSelectionChange();
      this.showStatus(`서브그래프(${sg.params.name})를 만들었어요. 더블클릭하면 내부를 편집할 수 있어요.`);
    }
  }

  _wrapSelectionInComment() {
    const scope = this.store.scope;
    const sel = [...this.store.selectedNodeIds].map(id => findNode(scope, id)).filter(Boolean);
    if (sel.length) {
      this.canvasView.rebuildLayouts();
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const n of sel) {
        const r = this.canvasView.layoutMap.get(n.id);
        minX = Math.min(minX, r.x);
        minY = Math.min(minY, r.y);
        maxX = Math.max(maxX, r.x + r.w);
        maxY = Math.max(maxY, r.y + r.h);
      }
      this.store.addComment(minX - 28, minY - 46, maxX - minX + 56, maxY - minY + 74, '새 그룹 코멘트', '#3b82f6', true);
    } else {
      const rect = this.graphCanvas.getBoundingClientRect();
      const c = this.canvasView.screenToWorld(rect.width * 0.5, rect.height * 0.5);
      this.store.addComment(c.x - 160, c.y - 110, 320, 220, '새 코멘트', '#3b82f6', true);
    }
    this.inspector.onSelectionChanged();
  }

  _duplicateSelection() {
    if (this.store.copySelection()) {
      const created = this.store.pasteClipboard(36, 36, true);
      if (created.length) {
        this.onSelectionChange();
        this.showStatus(`${created.length}개 노드를 복제했어요.`);
      }
    }
  }

  _deleteSelection() {
    if (this.store.selectedCommentId) {
      this.store.removeComment(this.store.selectedCommentId, true);
      this.onSelectionChange();
      return;
    }
    if (this.store.selectedEdgeId) {
      this.store.disconnectEdge(this.store.selectedEdgeId, true);
      return;
    }
    if (this.store.selectedNodeIds.size) {
      if (this.store.removeNodes(this.store.selectedNodeIds, true)) {
        this.onSelectionChange();
      } else {
        this.showStatus('최종 출력(Output) 노드는 삭제할 수 없어요.');
      }
    }
  }

  _updateUndoButtons() {
    this.undoBtn.disabled = !this.store.canUndo();
    this.redoBtn.disabled = !this.store.canRedo();
    this.undoBtn.title = `실행 취소 (⌘Z) — 기록 ${this.store.undoStack.length}단계`;
    this.redoBtn.title = `다시 실행 (⌘⇧Z) — 복원 ${this.store.redoStack.length}단계`;
    document.getElementById('undo-count').textContent = this.store.undoStack.length;
  }

  _renderBreadcrumbs() {
    if (!this.store.scopeStack.length) {
      this.breadcrumbEl.classList.add('hidden');
      this.breadcrumbEl.innerHTML = '';
      return;
    }
    this.breadcrumbEl.classList.remove('hidden');
    let html = `<button type="button" class="crumb-btn" data-depth="0">메인 그래프</button>`;
    this.store.scopeStack.forEach((sgId, i) => {
      const sg = this.store.doc.subgraphs?.[sgId];
      html += `<span class="crumb-sep">/</span><button type="button" class="crumb-btn${i === this.store.scopeStack.length - 1 ? ' active' : ''}" data-depth="${i + 1}">${sg?.name || sgId}</button>`;
    });
    html += `<button type="button" class="btn tiny primary" id="crumb-back">← 상위 그래프</button>`;
    this.breadcrumbEl.innerHTML = html;
    this.breadcrumbEl.querySelectorAll('.crumb-btn').forEach(btn => {
      btn.onclick = () => {
        this.store.exitSubgraph(parseInt(btn.dataset.depth, 10));
        this.canvasView.fitToView();
      };
    });
    this.breadcrumbEl.querySelector('#crumb-back').onclick = () => {
      this.store.exitSubgraph();
      this.canvasView.fitToView();
    };
  }

  _renderKbHud(kb) {
    if (!kb) {
      this.kbHudEl.classList.add('hidden');
      return;
    }
    this.kbHudEl.classList.remove('hidden');
    const cand = kb.candidates[kb.idx];
    const targetTxt = cand
      ? `대상 (${kb.idx + 1}/${kb.candidates.length}): <strong>${cand.nodeTitle}.${cand.portName}</strong>`
      : `호환 포트가 없어요 — [Space]로 새 노드를 추가해 바로 연결하세요`;
    this.kbHudEl.innerHTML = `
      <span class="kb-pill">키보드 연결 모드</span>
      <span>${targetTxt}</span>
      <span class="kb-keys">Tab/↑↓ 대상 변경 · Enter 연결 · Space 새 노드 · Esc 취소</span>
    `;
  }

  _bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      const tag = document.activeElement?.tagName;
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (this.searchPopup.isOpen) return;

      const mod = e.metaKey || e.ctrlKey;

      // Global Undo / Redo (even if canvas focused)
      if (!typing && mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) { if (this.store.redo()) this.showStatus('다시 실행 (Redo)'); }
        else { if (this.store.undo()) this.showStatus('실행 취소 (Undo)'); }
        return;
      }
      if (!typing && mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        if (this.store.redo()) this.showStatus('다시 실행 (Redo)');
        return;
      }

      if (typing) return;

      // Keyboard Connect Mode intercepts navigation keys
      if (this.canvasView.kbConnect) {
        if (e.key === 'Escape') {
          e.preventDefault();
          this.canvasView.cancelKeyboardConnect();
          return;
        }
        if (e.key === 'Enter') {
          e.preventDefault();
          this.canvasView.commitKeyboardConnect();
          return;
        }
        if (e.key === 'Tab' || e.key === 'ArrowDown' || e.key === 'ArrowRight') {
          e.preventDefault();
          this.canvasView.stepKeyboardConnect(e.shiftKey ? -1 : 1);
          return;
        }
        if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
          e.preventDefault();
          this.canvasView.stepKeyboardConnect(-1);
          return;
        }
        if (e.key === ' ') {
          e.preventDefault();
          const src = this.canvasView.kbConnect.source;
          const srcNode = findNode(this.store.scope, src.nodeId);
          this.canvasView.cancelKeyboardConnect();
          const wx = (srcNode?.x ?? 0) + (src.side === 'out' ? 250 : -250);
          const wy = srcNode?.y ?? 0;
          const sc = this.canvasView.worldToScreen(wx, wy);
          const rect = this.graphCanvas.getBoundingClientRect();
          this.searchPopup.open({
            worldX: wx,
            worldY: wy,
            clientX: rect.left + sc.x,
            clientY: rect.top + sc.y,
            wireFilter: {
              dragKind: src.side === 'out' ? 'output' : 'input',
              nodeId: src.nodeId,
              portId: src.portId,
              portType: src.portType,
              portDef: src.portDef,
            },
          });
          return;
        }
      }

      if (e.key === ' ') {
        if (!e.repeat) {
          this.canvasView.spaceDown = true;
          this._spacePressedAt = performance.now();
        }
        e.preventDefault();
        return;
      }

      if (e.key === 'Tab') {
        e.preventDefault();
        const rect = this.graphCanvas.getBoundingClientRect();
        const selId = [...this.store.selectedNodeIds][0];
        const selNode = selId ? findNode(this.store.scope, selId) : null;
        const wx = selNode ? selNode.x + 240 : this.canvasView.screenToWorld(rect.width * 0.5, rect.height * 0.45).x;
        const wy = selNode ? selNode.y : this.canvasView.screenToWorld(rect.width * 0.5, rect.height * 0.45).y;
        const sc = this.canvasView.worldToScreen(wx, wy);
        this.searchPopup.open({ worldX: wx, worldY: wy, clientX: rect.left + sc.x, clientY: rect.top + sc.y });
        return;
      }

      if (mod && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        this.store.selectedNodeIds = new Set(this.store.scope.nodes.map(n => n.id));
        this.onSelectionChange();
        return;
      }
      if (mod && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        if (this.store.copySelection()) this.showStatus('선택 노드를 복사했어요.');
        return;
      }
      if (mod && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        const created = this.store.pasteClipboard(44, 44, true);
        if (created.length) {
          this.onSelectionChange();
          this.showStatus(`${created.length}개 노드를 붙여넣었어요.`);
        }
        return;
      }
      if (mod && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        this._duplicateSelection();
        return;
      }
      if (mod && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        this._groupSelection();
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        if (this.store.focusedPort) {
          if (this.store.disconnectPort(this.store.focusedPort.nodeId, this.store.focusedPort.side, this.store.focusedPort.portId)) {
            this.showStatus('포커스된 포트의 연결을 끊었어요.');
          }
          return;
        }
        this._deleteSelection();
        return;
      }

      if (e.key === 'Escape') {
        if (this.store.focusedPort) {
          this.store.focusedPort = null;
        } else if (this.store.scopeStack.length) {
          this.store.exitSubgraph();
          this.canvasView.fitToView();
        } else {
          this.store.selectedNodeIds.clear();
          this.store.selectedCommentId = null;
          this.onSelectionChange();
        }
        return;
      }

      // Keyboard-only port focus & wiring
      const k = e.key.toLowerCase();
      if (k === 'i') { e.preventDefault(); this.canvasView.focusNextPort('in'); return; }
      if (k === 'o') { e.preventDefault(); this.canvasView.focusNextPort('out'); return; }
      if (k === 'k') { e.preventDefault(); this.canvasView.startKeyboardConnect(); return; }
      if (e.key === 'Enter') {
        if (this.store.focusedPort) {
          e.preventDefault();
          this.canvasView.startKeyboardConnect();
          return;
        }
        const singleId = this.store.selectedNodeIds.size === 1 ? [...this.store.selectedNodeIds][0] : null;
        const singleNode = singleId ? findNode(this.store.scope, singleId) : null;
        if (singleNode?.type === 'Subgraph') {
          e.preventDefault();
          this.store.enterSubgraph(singleNode.params.subgraphId);
          this.canvasView.fitToView();
          return;
        }
      }

      // Spatial node navigation & arrow nudging
      if (e.key === ',' || e.key === '[') { e.preventDefault(); this.canvasView.cycleSelectedNode(-1); return; }
      if (e.key === '.' || e.key === ']') { e.preventDefault(); this.canvasView.cycleSelectedNode(1); return; }
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
        e.preventDefault();
        const dx = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        const dy = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
        if (e.altKey || !this.store.selectedNodeIds.size) {
          this.canvasView.navigateSpatial(dx, dy);
        } else {
          const step = e.shiftKey ? 60 : 20;
          const deltas = [];
          for (const id of this.store.selectedNodeIds) {
            const n = findNode(this.store.scope, id);
            if (n) deltas.push([id, { x: n.x + dx * step, y: n.y + dy * step }]);
          }
          this.store.moveNodes(deltas, true);
        }
        return;
      }

      if (k === 'f') { e.preventDefault(); this.canvasView.fitToView(64); return; }
      if (k === 'l') { e.preventDefault(); this.store.autoLayout(true); this.canvasView.fitToView(64); this.showStatus('자동 정렬 완료'); return; }
      if (k === 'c') { e.preventDefault(); this._wrapSelectionInComment(); return; }
      if (k === 'm') {
        e.preventDefault();
        this.canvasView.showMinimap = !this.canvasView.showMinimap;
        document.getElementById('btn-minimap').classList.toggle('active', this.canvasView.showMinimap);
        return;
      }
      if (e.key === '?') { e.preventDefault(); this._openHelpModal(); return; }
    });

    window.addEventListener('keyup', (e) => {
      if (e.key === ' ') {
        const quickTap = performance.now() - (this._spacePressedAt || 0) < 220 && this.canvasView.dragState?.type !== 'pan';
        this.canvasView.spaceDown = false;
        const tag = document.activeElement?.tagName;
        if (quickTap && tag !== 'INPUT' && tag !== 'TEXTAREA' && !this.searchPopup.isOpen && !this.canvasView.kbConnect) {
          const rect = this.graphCanvas.getBoundingClientRect();
          const wx = this.canvasView.pointerWorld.x || this.canvasView.screenToWorld(rect.width * 0.5, rect.height * 0.5).x;
          const wy = this.canvasView.pointerWorld.y || this.canvasView.screenToWorld(rect.width * 0.5, rect.height * 0.5).y;
          const sx = this.canvasView.pointerScreen.x || rect.width * 0.5;
          const sy = this.canvasView.pointerScreen.y || rect.height * 0.45;
          this.searchPopup.open({ worldX: wx, worldY: wy, clientX: rect.left + sx, clientY: rect.top + sy });
        }
      }
    });
  }

  _bindSplitters() {
    const vSplit = document.getElementById('splitter-right');
    const rightDock = document.getElementById('right-dock');
    vSplit.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const startX = e.clientX;
      const startW = rightDock.getBoundingClientRect().width;
      const move = (ev) => {
        const nextW = Math.max(320, Math.min(window.innerWidth * 0.62, startW - (ev.clientX - startX)));
        rightDock.style.width = `${nextW}px`;
      };
      const up = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
    });

    const hSplit = document.getElementById('splitter-preview');
    const previewPane = document.getElementById('preview-pane');
    hSplit.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const startY = e.clientY;
      const startH = previewPane.getBoundingClientRect().height;
      const move = (ev) => {
        const parentH = rightDock.getBoundingClientRect().height;
        const nextH = Math.max(180, Math.min(parentH - 160, startH + (ev.clientY - startY)));
        previewPane.style.height = `${nextH}px`;
        previewPane.style.flex = 'none';
      };
      const up = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
    });
  }

  _bindFileDrop() {
    window.addEventListener('dragover', (e) => e.preventDefault());
    window.addEventListener('drop', async (e) => {
      e.preventDefault();
      const file = e.dataTransfer?.files?.[0];
      if (!file || !file.name.endsWith('.json')) return;
      try {
        const doc = parseDocJSON(await file.text());
        this.store.loadDoc(doc, true);
        this.canvasView.fitToView(64);
        this.showStatus(`드래그한 그래프 파일을 불러왔어요: ${file.name}`);
      } catch (err) {
        this.showStatus(`파일 로드 오류: ${err.message}`, true);
      }
    });
  }

  _openShareModal() {
    const shareStr = encodeShareString(this.store.doc);
    const modal = document.createElement('div');
    modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal-card">
        <div class="modal-head">
          <h3>짧은 문자열로 그래프 공유</h3>
          <button type="button" class="btn-icon" id="m-close">×</button>
        </div>
        <div class="modal-body">
          <label class="m-lbl">현재 그래프 공유 코드 (${shareStr.length}자 · 무손실 압축)</label>
          <textarea class="m-textarea mono" id="share-out" readonly rows="4">${shareStr}</textarea>
          <div class="m-row">
            <button type="button" class="btn primary small" id="share-copy">문자열 복사</button>
            <button type="button" class="btn small" id="share-hash">URL 해시에 반영</button>
          </div>
          <hr class="m-div" />
          <label class="m-lbl">공유 문자열 불러오기 (SG1:...)</label>
          <textarea class="m-textarea mono" id="share-in" rows="3" placeholder="SG1:... 로 시작하는 공유 문자열을 붙여넣으세요"></textarea>
          <div class="m-row">
            <button type="button" class="btn primary small" id="share-import">불러오기</button>
            <span class="m-err" id="share-err"></span>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    const close = () => modal.remove();
    modal.querySelector('#m-close').onclick = close;
    modal.addEventListener('pointerdown', (e) => { if (e.target === modal) close(); });

    modal.querySelector('#share-copy').onclick = async () => {
      try {
        await navigator.clipboard.writeText(shareStr);
        this.showStatus('공유 문자열을 클립보드에 복사했어요.');
      } catch {
        modal.querySelector('#share-out').select();
      }
    };
    modal.querySelector('#share-hash').onclick = () => {
      window.location.hash = `g=${shareStr}`;
      this.showStatus('현재 페이지 주소(#g=...)에 그래프를 기록했어요.');
    };
    modal.querySelector('#share-import').onclick = () => {
      const val = modal.querySelector('#share-in').value;
      try {
        const doc = decodeShareString(val);
        this.store.loadDoc(doc, true);
        this.canvasView.fitToView(64);
        this.showStatus(`공유 문자열에서 그래프(${doc.name})를 불러왔어요.`);
        close();
      } catch (err) {
        modal.querySelector('#share-err').textContent = err.message;
      }
    };
  }

  _openHelpModal() {
    const modal = document.createElement('div');
    modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal-card wide">
        <div class="modal-head">
          <h3>단축키 & 마우스 없이 키보드만으로 작업하기</h3>
          <button type="button" class="btn-icon" id="m-close">×</button>
        </div>
        <div class="modal-body help-grid">
          <div>
            <h4>캔버스 & 편집</h4>
            <ul>
              <li><kbd>Space</kbd> / <kbd>Tab</kbd> / 더블클릭 — 빠른 노드 검색</li>
              <li><kbd>Space</kbd> + 드래그 / 우클릭 드래그 — 화면 이동 (Pan)</li>
              <li>휠 스크롤 — 커서 중심 확대/축소 · <kbd>F</kbd> — 전체 맞추기</li>
              <li>빈 공간 드래그 — 박스 선택 · <kbd>Shift</kbd> 추가 선택</li>
              <li><kbd>⌘/Ctrl</kbd>+<kbd>C</kbd>/<kbd>V</kbd>/<kbd>D</kbd> — 복사 / 붙여넣기 / 복제</li>
              <li><kbd>⌘/Ctrl</kbd>+<kbd>Z</kbd> / <kbd>⇧Z</kbd> — 300단계 실행 취소 / 다시 실행</li>
              <li><kbd>C</kbd> — 선택 노드를 코멘트 상자로 감싸기</li>
              <li><kbd>⌘/Ctrl</kbd>+<kbd>G</kbd> — 서브그래프로 묶기 (더블클릭으로 진입)</li>
              <li><kbd>L</kbd> — 자동 정렬 · <kbd>M</kbd> — 미니맵 토글</li>
            </ul>
          </div>
          <div>
            <h4>스마트 연결 & 100% 키보드 워크플로</h4>
            <ul>
              <li><strong>빈 곳에 선 놓기</strong> — 타입 호환 노드만 걸러진 검색창 오픈</li>
              <li><strong>선 위에 노드 떨구기</strong> — 연결선 사이에 자동 끼워넣기</li>
              <li><kbd>Alt</kbd>+포트 클릭 — 해당 포트 연결 끊기</li>
              <li><kbd>,</kbd> / <kbd>.</kbd> 또는 <kbd>Alt</kbd>+<kbd>방향키</kbd> — 노드 포커스 이동</li>
              <li><kbd>방향키</kbd> / <kbd>Shift</kbd>+<kbd>방향키</kbd> — 선택 노드 미세 이동</li>
              <li><kbd>I</kbd> / <kbd>O</kbd> — 선택 노드의 입력 / 출력 포트 포커스</li>
              <li><kbd>K</kbd> 또는 <kbd>Enter</kbd> — <strong>키보드 연결 모드</strong> 시작</li>
              <li>연결 모드에서 <kbd>Tab</kbd>/<kbd>↑↓</kbd> 대상 전환 · <kbd>Enter</kbd> 연결 · <kbd>Space</kbd> 새 노드 생성 후 연결</li>
            </ul>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    const close = () => modal.remove();
    modal.querySelector('#m-close').onclick = close;
    modal.addEventListener('pointerdown', (e) => { if (e.target === modal) close(); });
  }

  showStatus(msg, isError = false) {
    this.statusEl.textContent = msg;
    this.statusEl.classList.toggle('err', !!isError);
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.statusEl.classList.remove('err');
    }, 4000);
  }

  _startLoop() {
    let last = performance.now();
    let fpsAccum = 0;
    let fpsFrames = 0;

    const frame = (now) => {
      const rawMs = now - last;
      last = now;
      const dt = Math.min(0.05, Math.max(0.001, rawMs / 1000));

      if (this.demoCtrl.active) this.demoCtrl.update(dt);
      this.preview3d.render(dt);
      this.canvasView.render(this.preview3d.time, dt);
      if (this.stressCtrl.active) this.stressCtrl.recordFrame(rawMs, now);

      fpsAccum += rawMs;
      fpsFrames++;
      if (fpsAccum >= 350) {
        const avg = fpsAccum / fpsFrames;
        const fps = 1000 / Math.max(1, avg);
        this.fpsMiniEl.textContent = `${Math.round(fps)} fps · ${avg.toFixed(1)}ms`;
        fpsAccum = 0;
        fpsFrames = 0;
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  _bootFromURL() {
    const params = new URLSearchParams(window.location.search);
    const hash = window.location.hash || '';

    if (params.get('verify') === '1') {
      this.loadPreset('dissolve');
      this.verifyRunner.run();
      return;
    }
    if (params.get('demo') === '1') {
      this.demoCtrl.start();
      return;
    }
    if (params.get('stress') === '1') {
      this.stressCtrl.start();
      return;
    }
    if (hash.startsWith('#g=')) {
      try {
        const doc = decodeShareString(hash.slice(3));
        this.store.loadDoc(doc, true);
        this.canvasView.fitToView(64);
        this.showStatus(`공유 링크에서 그래프(${doc.name})를 불러왔어요.`);
        return;
      } catch {
        // Fallback to default showcase preset
      }
    }
    this.loadPreset('water');
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__prismApp = new PrismApp();
});
