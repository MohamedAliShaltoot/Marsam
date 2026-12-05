import { el, empty } from '../../core/dom.js';
import { createIcon } from '../../ui/icon.js';
import { openConfirmDialog } from '../../ui/confirm-dialog.js';

export function createWhiteboardPagesBar({
  getPages,
  getActiveId,
  onSelectPage,
  onAddPage,
  onRenamePage,
  onDeletePage
}) {
  const bar = el('div', { class: 'whiteboard-pages-bar' });
  const tabsWrap = el('div', { class: 'wb-pages-tabs' });
  const actionsWrap = el('div', { class: 'wb-pages-actions' });

  const prevBtn = el('button', {
    type: 'button',
    class: 'wb-page-nav-btn',
    title: 'Previous Page',
    'aria-label': 'Previous page',
    onClick: () => {
      const pages = getPages();
      const idx = pages.findIndex((p) => p.id === getActiveId());
      if (idx > 0) onSelectPage(pages[idx - 1].id);
    }
  }, [createIcon('arrow-left')]);

  const nextBtn = el('button', {
    type: 'button',
    class: 'wb-page-nav-btn',
    title: 'Next Page',
    'aria-label': 'Next page',
    onClick: () => {
      const pages = getPages();
      const idx = pages.findIndex((p) => p.id === getActiveId());
      if (idx >= 0 && idx < pages.length - 1) onSelectPage(pages[idx + 1].id);
    }
  }, [createIcon('arrow-right')]);

  const renameActiveBtn = el('button', {
    type: 'button',
    class: 'wb-page-btn',
    title: 'Rename current page',
    onClick: () => startInlineRename(getActiveId())
  }, [createIcon('edit'), el('span', {}, 'Rename')]);

  const addPageBtn = el('button', {
    type: 'button',
    class: 'wb-page-btn wb-page-btn--primary',
    title: 'Add a new whiteboard page',
    onClick: () => onAddPage()
  }, [createIcon('plus'), el('span', {}, 'New Page')]);

  actionsWrap.appendChild(prevBtn);
  actionsWrap.appendChild(nextBtn);
  actionsWrap.appendChild(renameActiveBtn);
  actionsWrap.appendChild(addPageBtn);

  bar.appendChild(tabsWrap);
  bar.appendChild(actionsWrap);

  function startInlineRename(pageId) {
    const pages = getPages();
    const page = pages.find((p) => p.id === pageId);
    const tabEl = tabsWrap.querySelector(`[data-page-id="${pageId}"]`);
    const nameEl = tabEl?.querySelector('.wb-page-tab__name');
    if (!page || !tabEl || !nameEl) return;

    const input = el('input', {
      type: 'text',
      class: 'wb-page-rename-input',
      value: page.name,
      'aria-label': 'Page name',
      onClick: (e) => e.stopPropagation()
    });

    let finished = false;
    function commit() {
      if (finished) return;
      finished = true;
      const nextName = input.value.trim();
      if (nextName && nextName !== page.name) {
        onRenamePage(pageId, nextName);
      } else {
        render();
      }
    }

    function cancel() {
      if (finished) return;
      finished = true;
      render();
    }

    input.addEventListener('blur', commit);
    input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        e.preventDefault();
        commit();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        cancel();
      }
    });

    tabEl.replaceChild(input, nameEl);
    input.focus();
    input.select();
  }

  function render() {
    empty(tabsWrap);
    const pages = getPages();
    const activeId = getActiveId();
    const activeIdx = pages.findIndex((p) => p.id === activeId);

    prevBtn.disabled = activeIdx <= 0;
    nextBtn.disabled = activeIdx < 0 || activeIdx >= pages.length - 1;

    for (const page of pages) {
      const isActive = page.id === activeId;
      const nameSpan = el('span', { class: 'wb-page-tab__name' }, page.name);

      const editIconBtn = el('button', {
        type: 'button',
        class: 'wb-page-tab__action',
        title: 'Rename page',
        'aria-label': `Rename ${page.name}`,
        onClick: (e) => {
          e.stopPropagation();
          startInlineRename(page.id);
        }
      }, [createIcon('edit')]);

      const tabChildren = [nameSpan, editIconBtn];

      if (pages.length > 1) {
        const delBtn = el('button', {
          type: 'button',
          class: 'wb-page-tab__action wb-page-tab__action--danger',
          title: 'Delete page',
          'aria-label': `Delete ${page.name}`,
          onClick: (e) => {
            e.stopPropagation();
            openConfirmDialog({
              title: 'Delete Page?',
              message: `Delete "${page.name}" and all strokes on it?`,
              confirmText: 'Delete Page',
              onConfirm: () => onDeletePage(page.id)
            });
          }
        }, [createIcon('close')]);
        tabChildren.push(delBtn);
      }

      const tabEl = el('div', {
        class: `wb-page-tab ${isActive ? 'is-active' : ''}`,
        role: 'tab',
        tabindex: '0',
        'aria-selected': String(isActive),
        dataset: { pageId: page.id },
        onClick: () => {
          if (page.id !== getActiveId()) onSelectPage(page.id);
        },
        onDblclick: (e) => {
          e.stopPropagation();
          startInlineRename(page.id);
        },
        onKeydown: (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (page.id !== getActiveId()) onSelectPage(page.id);
          }
        }
      }, tabChildren);

      tabsWrap.appendChild(tabEl);
    }

    requestAnimationFrame(() => {
      const activeTab = tabsWrap.querySelector('.wb-page-tab.is-active');
      activeTab?.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
    });
  }

  render();

  return {
    el: bar,
    render,
    startRename: startInlineRename
  };
}
