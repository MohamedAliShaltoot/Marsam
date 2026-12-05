import { el } from '../core/dom.js';
import { createIcon } from './icon.js';
import { eventBus } from '../core/event-bus.js';

let container = null;

function getOrCreateContainer() {
  if (!container || !container.parentNode) {
    container = document.getElementById('toast-root');
    if (!container) {
      container = el('div', { id: 'toast-root', class: 'toast-container' });
      document.body.appendChild(container);
    } else {
      container.classList.add('toast-container');
    }
  }
  return container;
}

export function showToast(options) {
  const opts = typeof options === 'string' ? { message: options } : options;
  const { message, action, type = 'info', duration = 4500 } = opts;
  const parent = getOrCreateContainer();
  eventBus.emit('ui:toast', opts);

  const msgEl = el('span', { class: 'toast-item__message' }, message);
  const elements = [el('span', { class: `toast-item__dot toast-item__dot--${type}` }), msgEl];

  let dismissTimer = null;

  if (action) {
    const actionBtn = el('button', {
      class: 'toast-item__action',
      onClick: () => {
        if (dismissTimer) clearTimeout(dismissTimer);
        dismiss();
        action.onClick();
      }
    }, action.label);
    elements.push(actionBtn);
  }

  const closeBtn = el('button', {
    class: 'toast-item__close',
    'aria-label': 'Dismiss notification',
    onClick: () => dismiss()
  }, [createIcon('close')]);
  elements.push(closeBtn);

  const toast = el('div', { class: 'toast-item anim-slide-up', role: 'status' }, elements);
  parent.appendChild(toast);

  function dismiss() {
    if (!toast.parentNode || toast.classList.contains('is-leaving')) return;
    toast.classList.add('is-leaving');
    setTimeout(() => {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 160);
  }

  if (duration > 0) {
    dismissTimer = setTimeout(dismiss, duration);
  }

  return { dismiss };
}

eventBus.on('db:error', ({ message }) => {
  showToast({ message: `Database error: ${message}`, duration: 6000 });
});

