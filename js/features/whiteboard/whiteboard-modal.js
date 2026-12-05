import { el } from '../../core/dom.js';
import { openModal } from '../../ui/modal.js';
import { createIcon } from '../../ui/icon.js';
import { CanvasRenderer } from './canvas-renderer.js';
import { eventBus } from '../../core/event-bus.js';
import { drawingRepo } from '../../data/repositories/drawing-repo.js';
import { generateId } from '../../core/id.js';
import { showToast } from '../../ui/toast.js';
import { createWhiteboardPagesBar } from './whiteboard-pages.js';
import { createWhiteboardControls } from './whiteboard-controls.js';

function createPageRecord(projectId, name, order, background = { color: '#ffffff', pattern: 'grid', gap: 24 }) {
  const now = Date.now();
  return { id: generateId(), projectId, name, order, createdAt: now, background: { ...background }, strokes: [], width: 1200, height: 800, updatedAt: now };
}

export async function openWhiteboardModal(projectId, drawingId = null) {
  const existing = await drawingRepo.getByProject(projectId);
  const pages = [...existing].sort((a, b) => (a.order ?? a.createdAt ?? 0) - (b.order ?? b.createdAt ?? 0));

  if (pages.length === 0) {
    const initial = createPageRecord(projectId, 'Page 1', 1000);
    await drawingRepo.save(initial);
    pages.push(initial);
  }

  let currentDrawing = (drawingId && pages.find((p) => p.id === drawingId)) || pages[0];
  const viewStates = new Map();

  const canvas = el('canvas', { class: 'whiteboard-canvas' });
  const viewport = el('div', { class: 'whiteboard-viewport' }, [canvas]);
  const workspace = el('div', { class: 'whiteboard-workspace' });

  let renderer = null;
  let switchTimer = null;
  let spacePanHeld = false;
  let isPanningDrag = false;
  let lastClientX = 0;
  let lastClientY = 0;

  const modalTitleText = el('span', {}, currentDrawing.name);
  const modalTitleEl = el('span', { class: 'row-gap-sm' }, [createIcon('draw'), modalTitleText]);

  const controls = createWhiteboardControls({
    getRenderer: () => renderer,
    getCurrentDrawing: () => currentDrawing,
    onModeChange: (mode) => {
      viewport.classList.toggle('is-panning', mode === 'pan' || spacePanHeld);
    }
  });

  viewport.appendChild(controls.topToolbar);
  viewport.appendChild(controls.bottomBar);
  viewport.appendChild(controls.zoomSidebar);

  async function saveCurrentPage() {
    if (!renderer || !currentDrawing) return;
    currentDrawing.strokes = renderer.strokes;
    currentDrawing.background = renderer.background;
    viewStates.set(currentDrawing.id, {
      undoStack: [...renderer.undoStack],
      panX: renderer.panX,
      panY: renderer.panY,
      scale: renderer.scale
    });
    await drawingRepo.save(currentDrawing);
  }

  function loadPageIntoCanvas(targetPage) {
    currentDrawing = targetPage;
    modalTitleText.textContent = targetPage.name;
    const bg = targetPage.background || { color: '#ffffff', pattern: 'grid', gap: 24 };
    targetPage.background = bg;
    controls.setPattern(bg.pattern);
    const saved = viewStates.get(targetPage.id);
    if (renderer) {
      renderer.strokes = targetPage.strokes || [];
      renderer.undoStack = [...(saved?.undoStack || [])];
      renderer.panX = saved?.panX || 0;
      renderer.panY = saved?.panY || 0;
      renderer.scale = saved?.scale || 1.0;
      renderer.background = bg;
      renderer.currentTool = controls.getInteractionMode() === 'pan' ? 'pan' : controls.getActiveDrawTool();
      controls.setZoomLabel(renderer.scale);
      renderer.render();
    }
    pagesBar.render();
  }

  async function switchToPage(targetId) {
    const target = pages.find((p) => p.id === targetId);
    if (!target || target.id === currentDrawing.id) return;
    await saveCurrentPage();
    clearTimeout(switchTimer);
    canvas.classList.add('is-switching');
    switchTimer = setTimeout(() => {
      loadPageIntoCanvas(target);
      requestAnimationFrame(() => canvas.classList.remove('is-switching'));
    }, 110);
  }

  const pagesBar = createWhiteboardPagesBar({
    getPages: () => pages,
    getActiveId: () => currentDrawing.id,
    onSelectPage: switchToPage,
    onAddPage: async () => {
      await saveCurrentPage();
      const maxOrder = pages.reduce((m, p) => Math.max(m, p.order ?? 0), 0);
      const newPage = createPageRecord(projectId, `Page ${pages.length + 1}`, maxOrder + 1000, currentDrawing.background);
      await drawingRepo.save(newPage);
      pages.push(newPage);
      await switchToPage(newPage.id);
      showToast(`Added ${newPage.name}`);
    },
    onRenamePage: async (pageId, newName) => {
      const page = pages.find((p) => p.id === pageId);
      if (!page) return;
      page.name = newName;
      await drawingRepo.save(page);
      if (page.id === currentDrawing.id) modalTitleText.textContent = newName;
      pagesBar.render();
    },
    onDeletePage: async (pageId) => {
      if (pages.length <= 1) return;
      const idx = pages.findIndex((p) => p.id === pageId);
      if (idx === -1) return;
      const [removed] = pages.splice(idx, 1);
      viewStates.delete(pageId);
      await drawingRepo.delete(pageId);
      if (currentDrawing.id === pageId) {
        loadPageIntoCanvas(pages[Math.min(idx, pages.length - 1)]);
      } else {
        pagesBar.render();
      }
      showToast(`Deleted "${removed.name}".`);
    }
  });

  workspace.appendChild(pagesBar.el);
  workspace.appendChild(viewport);

  let onMove = null;
  let onUp = null;
  let onKeyDown = null;
  let onKeyUp = null;
  let resizeObserver = null;

  openModal({
    title: modalTitleEl,
    content: workspace,
    size: 'full',
    onClose: async () => {
      clearTimeout(switchTimer);
      if (onMove) window.removeEventListener('pointermove', onMove);
      if (onUp) window.removeEventListener('pointerup', onUp);
      if (onKeyDown) window.removeEventListener('keydown', onKeyDown);
      if (onKeyUp) window.removeEventListener('keyup', onKeyUp);
      if (resizeObserver) resizeObserver.disconnect();
      await saveCurrentPage();
    }
  });

  requestAnimationFrame(() => {
    renderer = new CanvasRenderer(canvas);
    loadPageIntoCanvas(currentDrawing);
    renderer.resize();

    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => renderer?.resize());
      resizeObserver.observe(viewport);
    }

    const toCanvasCoords = (e) => {
      const rect = canvas.getBoundingClientRect();
      const scaleX = rect.width ? renderer.width / rect.width : 1;
      const scaleY = rect.height ? renderer.height / rect.height : 1;
      return { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY };
    };

    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (!renderer) return;
      const shouldPan = e.button === 1 || spacePanHeld || controls.getInteractionMode() === 'pan';
      if (shouldPan) {
        isPanningDrag = true;
        lastClientX = e.clientX;
        lastClientY = e.clientY;
        viewport.classList.add('is-panning', 'is-panning-active');
        return;
      }
      const { x, y } = toCanvasCoords(e);
      if (renderer.currentTool === 'eraser') eventBus.emit('whiteboard:eraser');
      else eventBus.emit('whiteboard:pen');
      renderer.startStroke(x, y, e.pressure);
    });

    onMove = (e) => {
      if (!renderer) return;
      if (isPanningDrag) {
        const dx = e.clientX - lastClientX;
        const dy = e.clientY - lastClientY;
        lastClientX = e.clientX;
        lastClientY = e.clientY;
        renderer.panBy(dx, dy);
        return;
      }
      if (!renderer.isDrawing) return;
      const { x, y } = toCanvasCoords(e);
      renderer.moveStroke(x, y, e.pressure);
    };

    onUp = () => {
      if (isPanningDrag) {
        isPanningDrag = false;
        viewport.classList.remove('is-panning-active');
        viewport.classList.toggle('is-panning', controls.getInteractionMode() === 'pan' || spacePanHeld);
      }
      if (renderer?.isDrawing) renderer.endStroke();
    };

    onKeyDown = (e) => {
      if (e.code === 'Space' && !e.repeat && document.activeElement?.tagName !== 'INPUT') {
        e.preventDefault();
        spacePanHeld = true;
        viewport.classList.add('is-panning');
      }
    };

    onKeyUp = (e) => {
      if (e.code === 'Space') {
        spacePanHeld = false;
        viewport.classList.toggle('is-panning', controls.getInteractionMode() === 'pan');
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
  });
}
