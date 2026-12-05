import { el } from '../../core/dom.js';
import { createIcon } from '../../ui/icon.js';
import { createCardComposer } from './card-composer.js';
import { openConfirmDialog } from '../../ui/confirm-dialog.js';

const TAG_COLORS = ['#6d4aff', '#1a73e8', '#10b981', '#f59e0b', '#ef4444', '#ec4899'];

export function createTagComposer(onAddTag) {
  let selectedColor = TAG_COLORS[0];
  const wrapper = el('div', { class: 'list-tag-add-wrap' });

  const promptBtn = el('button', {
    type: 'button',
    class: 'btn-add-card-compact btn-add-tag-compact',
    onClick: () => activate()
  }, [createIcon('tag'), 'Add tag']);

  const input = el('input', {
    class: 'form-input',
    placeholder: 'Tag name (e.g. UI, API)...',
    style: { padding: '4px 8px', 'font-size': 'var(--font-size-xs)' },
    onKeydown: (e) => {
      if (e.key === 'Enter') submit();
      if (e.key === 'Escape') deactivate();
    }
  });

  const colorRow = el('div', { class: 'tag-color-row' });
  TAG_COLORS.forEach((hex, idx) => {
    const dot = el('button', {
      type: 'button',
      class: `tag-color-dot ${idx === 0 ? 'is-selected' : ''}`,
      style: { 'background-color': hex },
      'aria-label': `Tag color ${hex}`,
      onClick: () => {
        selectedColor = hex;
        colorRow.querySelectorAll('.tag-color-dot').forEach((d) => d.classList.remove('is-selected'));
        dot.classList.add('is-selected');
      }
    });
    colorRow.appendChild(dot);
  });

  const formEl = el('div', { class: 'list-tag-form' }, [
    input,
    colorRow,
    el('div', { class: 'row-gap-sm' }, [
      el('button', { type: 'button', class: 'btn btn--primary btn--sm', onClick: submit }, 'Add Tag'),
      el('button', { type: 'button', class: 'btn btn--ghost btn--sm', onClick: deactivate }, [createIcon('close')])
    ])
  ]);

  function activate() {
    wrapper.innerHTML = '';
    wrapper.appendChild(formEl);
    input.value = '';
    requestAnimationFrame(() => input.focus());
  }

  function deactivate() {
    wrapper.innerHTML = '';
    wrapper.appendChild(promptBtn);
  }

  function submit() {
    const name = input.value.trim();
    if (!name) {
      input.focus();
      return;
    }
    onAddTag({ name, color: selectedColor });
    deactivate();
  }

  wrapper.appendChild(promptBtn);
  return { el: wrapper, activate };
}

export function createTagGroupElement({
  list,
  tag,
  cards,
  getCardComponent,
  onAddCardUnderTag,
  onRenameTag,
  onToggleCollapse,
  onDeleteTag
}) {
  const groupEl = el('div', { class: 'list-tag-group', dataset: { tagId: tag.id } });

  const collapseBtn = el('button', {
    type: 'button',
    class: 'list-tag-collapse',
    title: tag.collapsed ? 'Expand tag' : 'Collapse tag',
    onClick: () => onToggleCollapse(tag.id)
  }, tag.collapsed ? '▸' : '▾');

  const dot = el('span', {
    class: 'list-tag-dot',
    style: { 'background-color': tag.color || 'var(--accent)' }
  });

  const nameSpan = el('span', { class: 'list-tag-title', title: 'Click to rename tag' }, tag.name);
  const countSpan = el('span', { class: 'list-tag-count' }, String(cards.length));

  function enableRename() {
    const renameInput = el('input', {
      class: 'form-input',
      value: tag.name,
      style: { padding: '1px 6px', 'font-size': 'var(--font-size-xs)', 'font-weight': '600' },
      onBlur: () => finish(),
      onKeydown: (e) => {
        if (e.key === 'Enter') finish();
        if (e.key === 'Escape') cancel();
      }
    });
    let done = false;
    function finish() {
      if (done) return;
      done = true;
      const val = renameInput.value.trim();
      if (val && val !== tag.name) onRenameTag(tag.id, val);
      else cancel();
    }
    function cancel() {
      if (renameInput.parentNode) headerLeft.replaceChild(nameSpan, renameInput);
    }
    headerLeft.replaceChild(renameInput, nameSpan);
    renameInput.focus();
    renameInput.select();
  }

  nameSpan.addEventListener('click', enableRename);

  const headerLeft = el('div', { class: 'list-tag-header__left' }, [collapseBtn, dot, nameSpan, countSpan]);
  const composerWrap = el('div', { class: 'list-tag-composer' });
  const composer = createCardComposer((title) => onAddCardUnderTag(title, tag.id));
  composerWrap.appendChild(composer);

  const quickAddBtn = el('button', {
    type: 'button',
    class: 'list-tag-action',
    title: `Add card under ${tag.name}`,
    'aria-label': `Add card under ${tag.name}`,
    onClick: () => {
      if (tag.collapsed) onToggleCollapse(tag.id);
      const btn = composerWrap.querySelector('.btn-add-card-compact');
      if (btn) btn.click();
    }
  }, [createIcon('plus')]);

  const delBtn = el('button', {
    type: 'button',
    class: 'list-tag-action list-tag-action--danger',
    title: `Remove tag "${tag.name}"`,
    'aria-label': `Remove tag ${tag.name}`,
    onClick: () => {
      openConfirmDialog({
        title: 'Remove Tag?',
        message: `Remove "${tag.name}"? Cards inside will stay in "${list.title}".`,
        confirmText: 'Remove Tag',
        onConfirm: () => onDeleteTag(tag.id)
      });
    }
  }, [createIcon('close')]);

  const header = el('div', { class: 'list-tag-header' }, [
    headerLeft,
    el('div', { class: 'list-tag-actions' }, [quickAddBtn, delBtn])
  ]);
  groupEl.appendChild(header);

  if (!tag.collapsed) {
    const dropzone = el('div', {
      class: 'board-list__dropzone list-tag-dropzone',
      dataset: { listId: list.id, tagId: tag.id }
    });
    for (const card of cards) {
      dropzone.appendChild(getCardComponent(card).el);
    }
    groupEl.appendChild(dropzone);
    groupEl.appendChild(composerWrap);
  }

  return groupEl;
}
