import { el, empty } from '../../core/dom.js';
import { openModal } from '../../ui/modal.js';
import { createIcon } from '../../ui/icon.js';
import {
  BG_THEMES,
  applyTheme,
  applyBgTheme,
  getCurrentTheme,
  getCurrentBgTheme,
  getEffectiveTheme
} from './theme-manager.js';
import { ACCENT_PALETTES, setAccent, getCurrentAccent } from './accent-manager.js';

export function openThemeModal() {
  const modeGroup = el('div', { class: 'theme-mode-group' });
  const bgGrid = el('div', { class: 'bg-themes-grid' });
  const accentRow = el('div', { class: 'swatch-group', style: { 'flex-wrap': 'wrap', gap: 'var(--space-2)' } });

  function renderModes() {
    empty(modeGroup);
    const activeMode = getCurrentTheme();
    const modes = [
      { id: 'light', label: 'Light' },
      { id: 'dark', label: 'Dark' },
      { id: 'system', label: 'System' }
    ];
    for (const mode of modes) {
      modeGroup.appendChild(el('button', {
        type: 'button',
        class: `theme-mode-btn ${activeMode === mode.id ? 'is-active' : ''}`,
        onClick: () => {
          applyTheme(mode.id, true);
          renderModes();
          renderBgGrid();
        }
      }, mode.label));
    }
  }

  function renderBgGrid() {
    empty(bgGrid);
    const activeBg = getCurrentBgTheme();
    const isDark = getEffectiveTheme() === 'dark';

    for (const preset of BG_THEMES) {
      const cardColor = isDark ? preset.darkCard : preset.card;
      const canvasColor = isDark ? preset.darkCanvas : preset.canvas;
      const isSelected = activeBg === preset.id;

      const preview = el('div', {
        class: 'bg-theme-preview',
        style: { 'background-color': canvasColor }
      }, [
        el('div', {
          class: 'bg-theme-preview__card',
          style: { 'background-color': cardColor }
        })
      ]);

      const meta = el('div', { class: 'bg-theme-option__meta' }, [
        el('span', { class: 'bg-theme-option__name' }, preset.id === 'snow' ? `${preset.name} (Default)` : preset.name),
        el('span', { class: 'bg-theme-option__desc' }, preset.desc)
      ]);

      bgGrid.appendChild(el('button', {
        type: 'button',
        class: `bg-theme-option ${isSelected ? 'is-active' : ''}`,
        onClick: () => {
          applyBgTheme(preset.id, true);
          renderBgGrid();
        }
      }, [preview, meta]));
    }
  }

  function renderAccents() {
    empty(accentRow);
    const activeAccent = getCurrentAccent();
    for (const pal of ACCENT_PALETTES) {
      accentRow.appendChild(el('button', {
        type: 'button',
        class: `color-swatch ${activeAccent === pal.id ? 'is-selected' : ''}`,
        style: { 'background-color': pal.hex, width: '28px', height: '28px' },
        title: pal.name,
        'aria-label': pal.name,
        onClick: () => {
          setAccent(pal.id, true);
          renderAccents();
        }
      }));
    }
  }

  renderModes();
  renderBgGrid();
  renderAccents();

  const content = el('div', { class: 'stack-md' }, [
    el('div', { class: 'stack-xs' }, [
      el('label', { class: 'form-label' }, 'Appearance Mode'),
      modeGroup
    ]),
    el('div', { class: 'stack-xs' }, [
      el('label', { class: 'form-label' }, 'Card & Board Background Theme'),
      bgGrid
    ]),
    el('div', { class: 'stack-xs' }, [
      el('label', { class: 'form-label' }, 'Accent Color'),
      accentRow
    ])
  ]);

  openModal({
    title: el('span', { class: 'row-gap-sm' }, [createIcon('palette'), 'Background & Theme']),
    content,
    size: 'md'
  });
}
