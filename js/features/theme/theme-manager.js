import { settingsRepo } from '../../data/repositories/settings-repo.js';
import { applyFabricTextures } from './fabric-texture.js';
import { eventBus } from '../../core/event-bus.js';

export const BG_THEMES = [
  { id: 'snow', name: 'Snow', desc: 'Crisp snow cards', card: '#ffffff', canvas: '#e5eaf1', darkCard: '#242730', darkCanvas: '#13151a' },
  { id: 'linen', name: 'Warm Linen', desc: 'Warm paper & cloth', card: '#fdfbf7', canvas: '#e8e6e1', darkCard: '#272522', darkCanvas: '#161412' },
  { id: 'glacier', name: 'Glacier Ice', desc: 'Cool arctic tint', card: '#f5faff', canvas: '#d8e6f5', darkCard: '#1d2838', darkCanvas: '#0f1520' },
  { id: 'mint', name: 'Mint Mist', desc: 'Soft botanical green', card: '#f3fcf7', canvas: '#d5ece1', darkCard: '#1b2b25', darkCanvas: '#0d1613' },
  { id: 'lavender', name: 'Lavender', desc: 'Gentle violet wash', card: '#f8f5ff', canvas: '#e0d6f5', darkCard: '#252036', darkCanvas: '#120f1c' },
  { id: 'rose', name: 'Blush Rose', desc: 'Soft warm petal', card: '#fff6f8', canvas: '#f3dae2', darkCard: '#2f1f26', darkCanvas: '#170f13' },
  { id: 'sand', name: 'Warm Sand', desc: 'Sunlit desert cream', card: '#fffaf2', canvas: '#ebdec6', darkCard: '#2b241b', darkCanvas: '#15110d' },
  { id: 'slate', name: 'Cool Slate', desc: 'Balanced stone gray', card: '#f8fafc', canvas: '#cbd5e1', darkCard: '#1e293b', darkCanvas: '#0f172a' }
];

let currentTheme = 'system';
let currentBgTheme = 'snow';

export async function initTheme() {
  const saved = localStorage.getItem('boardly_theme') || 'system';
  currentTheme = saved;
  applyTheme(currentTheme, false);
}

export async function initBgTheme() {
  const saved = localStorage.getItem('boardly_bg_theme') || 'snow';
  const valid = BG_THEMES.some((t) => t.id === saved) ? saved : 'snow';
  applyBgTheme(valid, false);
}

export function getSystemPreference() {
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function getEffectiveTheme() {
  return currentTheme === 'system' ? getSystemPreference() : currentTheme;
}

export function getCurrentTheme() {
  return currentTheme;
}

export function getCurrentBgTheme() {
  return currentBgTheme;
}

function syncFabricSurface() {
  const effective = getEffectiveTheme();
  const preset = BG_THEMES.find((t) => t.id === currentBgTheme) || BG_THEMES[0];
  const baseColor = effective === 'dark' ? preset.darkCanvas : preset.canvas;
  applyFabricTextures(effective, baseColor);
}

export function applyTheme(theme, animate = true) {
  currentTheme = theme;
  const effective = getEffectiveTheme();

  const updateDOM = () => {
    document.documentElement.setAttribute('data-theme', effective);
    localStorage.setItem('boardly_theme', theme);
    syncFabricSurface();
  };

  if (animate) {
    eventBus.emit('theme:changed', { theme, effective });
  }

  if (animate && document.startViewTransition) {
    document.startViewTransition(updateDOM);
  } else {
    updateDOM();
  }

  settingsRepo.save({ theme }).catch(() => {});
}

export function applyBgTheme(bgThemeId, persist = true) {
  const preset = BG_THEMES.find((t) => t.id === bgThemeId) || BG_THEMES[0];
  currentBgTheme = preset.id;
  document.documentElement.setAttribute('data-bg-theme', currentBgTheme);
  syncFabricSurface();

  if (persist) {
    localStorage.setItem('boardly_bg_theme', currentBgTheme);
    settingsRepo.save({ bgTheme: currentBgTheme }).catch(() => {});
    eventBus.emit('bg-theme:changed', { bgTheme: currentBgTheme });
  }
}

export function toggleTheme() {
  const effective = document.documentElement.getAttribute('data-theme') || 'light';
  const next = effective === 'dark' ? 'light' : 'dark';
  applyTheme(next, true);
}
