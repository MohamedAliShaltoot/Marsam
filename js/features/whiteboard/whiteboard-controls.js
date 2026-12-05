import { el } from '../../core/dom.js';
import { createIcon } from '../../ui/icon.js';
import { eventBus } from '../../core/event-bus.js';
import { CURATED_SWATCHES } from '../../ui/color-picker.js';
import { showToast } from '../../ui/toast.js';
import { openConfirmDialog } from '../../ui/confirm-dialog.js';

export function createWhiteboardControls({ getRenderer, getCurrentDrawing, onModeChange }) {
  let interactionMode = 'draw';
  let activeDrawTool = 'pen';

  const tools = [
    { id: 'pen', icon: 'pen', title: 'Pen' },
    { id: 'highlighter', icon: 'edit', title: 'Highlighter' },
    { id: 'eraser', icon: 'eraser', title: 'Eraser' },
    { id: 'line', icon: 'line', title: 'Line' },
    { id: 'rect', icon: 'rect', title: 'Rectangle' },
    { id: 'circle', icon: 'circle', title: 'Ellipse' },
    { id: 'arrow', icon: 'arrow-right', title: 'Arrow' }
  ];

  const arrowModeBtn = el('button', {
    type: 'button',
    class: 'wb-mode-btn is-active',
    title: 'Arrow / Draw mode',
    onClick: () => setInteractionMode('draw')
  }, [createIcon('cursor'), el('span', {}, 'Arrow')]);

  const holdModeBtn = el('button', {
    type: 'button',
    class: 'wb-mode-btn',
    title: 'Hold Hand / Pan mode (drag to move around zoomed canvas)',
    onClick: () => setInteractionMode('pan')
  }, [createIcon('hand'), el('span', {}, 'Hold')]);

  const modeSwitch = el('div', { class: 'wb-mode-switch' }, [arrowModeBtn, holdModeBtn]);

  const toolButtons = tools.map((t) => {
    return el('button', {
      type: 'button',
      class: `wb-tool-btn ${t.id === 'pen' ? 'is-active' : ''}`,
      title: t.title,
      dataset: { toolId: t.id },
      onClick: (e) => {
        activeDrawTool = t.id === 'circle' ? 'ellipse' : t.id;
        toolButtons.forEach((b) => b.classList.remove('is-active'));
        e.currentTarget.classList.add('is-active');
        setInteractionMode('draw');
      }
    }, [createIcon(t.icon)]);
  });

  const zoomModeToggleBtn = el('button', {
    type: 'button',
    class: 'wb-zoom-mode-btn',
    title: 'Toggle Arrow / Hold Hand',
    'aria-label': 'Toggle Arrow or Hold Hand mode',
    onClick: () => setInteractionMode(interactionMode === 'pan' ? 'draw' : 'pan')
  }, [createIcon('cursor')]);

  function setInteractionMode(mode) {
    interactionMode = mode === 'pan' ? 'pan' : 'draw';
    const isPan = interactionMode === 'pan';
    arrowModeBtn.classList.toggle('is-active', !isPan);
    holdModeBtn.classList.toggle('is-active', isPan);
    zoomModeToggleBtn.classList.toggle('is-hand', isPan);
    zoomModeToggleBtn.innerHTML = '';
    zoomModeToggleBtn.appendChild(createIcon(isPan ? 'hand' : 'cursor'));
    zoomModeToggleBtn.title = isPan ? 'Hold Hand active — click for Arrow' : 'Arrow active — click for Hold Hand';

    const renderer = getRenderer();
    if (renderer) renderer.currentTool = isPan ? 'pan' : activeDrawTool;
    onModeChange?.(interactionMode);
  }

  const topToolbar = el('div', { class: 'whiteboard-toolbar' }, [
    modeSwitch,
    el('span', { class: 'wb-toolbar-divider' }),
    ...toolButtons,
    el('button', { type: 'button', class: 'wb-tool-btn', title: 'Undo', onClick: () => getRenderer()?.undo() }, [createIcon('undo')]),
    el('button', { type: 'button', class: 'wb-tool-btn', title: 'Redo', onClick: () => getRenderer()?.redo() }, [createIcon('redo')]),
    el('button', {
      type: 'button',
      class: 'wb-tool-btn',
      title: 'Clear Canvas',
      onClick: () => {
        const drawing = getCurrentDrawing();
        openConfirmDialog({
          title: 'Clear Canvas?',
          message: `This will erase all drawing strokes on "${drawing?.name || 'this page'}".`,
          confirmText: 'Clear Canvas',
          onConfirm: () => getRenderer()?.clear()
        });
      }
    }, [createIcon('trash')]),
    el('button', {
      type: 'button',
      class: 'wb-tool-btn',
      title: 'Export PNG',
      onClick: () => {
        const renderer = getRenderer();
        const drawing = getCurrentDrawing();
        if (!renderer || !drawing) return;
        const a = el('a', {
          href: renderer.exportPNG(),
          download: `${drawing.name.toLowerCase().replace(/[^a-z0-9]/g, '-')}.png`
        });
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        showToast('PNG image exported with background.');
      }
    }, [createIcon('export')])
  ]);

  const strokeSwatches = CURATED_SWATCHES.slice(0, 7).map((color) => {
    return el('button', {
      type: 'button',
      class: `color-swatch ${color === '#18181b' ? 'is-selected' : ''}`,
      style: { 'background-color': color },
      title: `Stroke color ${color}`,
      onClick: (e) => {
        bottomBar.querySelectorAll('.swatch-group--stroke .color-swatch').forEach((s) => s.classList.remove('is-selected'));
        e.currentTarget.classList.add('is-selected');
        const renderer = getRenderer();
        if (renderer) renderer.currentColor = color;
        eventBus.emit('whiteboard:color');
      }
    });
  });

  const patternSelect = el('select', {
    class: 'form-input',
    style: { width: 'auto', padding: '2px 8px', 'font-size': 'var(--font-size-xs)' },
    onChange: (e) => {
      const drawing = getCurrentDrawing();
      const renderer = getRenderer();
      if (drawing) drawing.background.pattern = e.target.value;
      if (renderer) {
        renderer.background.pattern = e.target.value;
        renderer.render();
      }
    }
  }, [
    el('option', { value: 'grid' }, 'Grid Pattern'),
    el('option', { value: 'dots' }, 'Dots Pattern'),
    el('option', { value: 'lines' }, 'Lines Pattern'),
    el('option', { value: 'none' }, 'Plain White')
  ]);

  const sizeSlider = el('input', {
    type: 'range',
    min: '1',
    max: '24',
    value: '3',
    class: 'size-slider',
    title: 'Stroke Size',
    onInput: (e) => {
      const renderer = getRenderer();
      if (renderer) renderer.currentSize = Number(e.target.value);
    }
  });

  const bottomBar = el('div', { class: 'whiteboard-bottom-bar' }, [
    el('div', { class: 'swatch-group swatch-group--stroke' }, strokeSwatches),
    patternSelect,
    sizeSlider
  ]);

  const zoomLabel = el('span', {
    class: 'wb-zoom-label',
    title: 'Reset zoom & pan to 100%',
    style: { cursor: 'pointer' },
    onClick: () => {
      getRenderer()?.resetZoom();
      zoomLabel.textContent = '100%';
    }
  }, '100%');

  const zoomSidebar = el('div', { class: 'whiteboard-zoom-sidebar' }, [
    zoomModeToggleBtn,
    el('div', { class: 'wb-zoom-divider' }),
    el('button', {
      type: 'button',
      class: 'wb-zoom-btn',
      title: 'Zoom In (+)',
      onClick: () => { zoomLabel.textContent = `${Math.round((getRenderer()?.zoomIn() || 1) * 100)}%`; }
    }, '+'),
    zoomLabel,
    el('button', {
      type: 'button',
      class: 'wb-zoom-btn',
      title: 'Zoom Out (−)',
      onClick: () => { zoomLabel.textContent = `${Math.round((getRenderer()?.zoomOut() || 1) * 100)}%`; }
    }, '−')
  ]);

  return {
    topToolbar,
    bottomBar,
    zoomSidebar,
    setPattern: (pattern) => { patternSelect.value = pattern || 'grid'; },
    setZoomLabel: (scale) => { zoomLabel.textContent = `${Math.round((scale || 1) * 100)}%`; },
    setInteractionMode,
    getInteractionMode: () => interactionMode,
    getActiveDrawTool: () => activeDrawTool
  };
}
