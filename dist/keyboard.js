// Keyboard navigation is scoped to the open dialog or the focused list.
let dialogReturnFocus = null;
const createDialog = modal;
const dismissDialog = closeModal;

function visibleControls(container) {
  return [...container.querySelectorAll('button, input:not([type="hidden"]), textarea, select, summary, [tabindex]:not([tabindex="-1"])')]
    .filter(element => !element.disabled && element.getClientRects().length > 0 && !element.closest('[hidden]'));
}

modal = function (html) {
  if (!document.querySelector('.modal')) dialogReturnFocus = document.activeElement;
  createDialog(html);
  const dialog = document.querySelector('.modal');
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  const heading = dialog.querySelector('h2');
  if (heading) { heading.id = 'dialogTitle'; dialog.setAttribute('aria-labelledby', heading.id); }
  // Destructive confirmations begin on Cancel; other dialogs start at their first field.
  const initial = dialog.querySelector('[autofocus]') || dialog.querySelector('input:not([type="hidden"]):not([type="checkbox"]), textarea, select') || dialog.querySelector('.button-cancel') || visibleControls(dialog)[0];
  initial?.focus();
};

closeModal = function () {
  dismissDialog();
  if (dialogReturnFocus?.isConnected) dialogReturnFocus.focus();
  dialogReturnFocus = null;
};

onRender(function renderKeyboardTargets() {
  document.querySelectorAll('#trackList [data-track]').forEach(row => {
    row.tabIndex = 0;
    row.setAttribute('aria-label', `Tocar ${row.querySelector('strong')?.textContent || 'música'}`);
  });
});

document.addEventListener('pointerdown', event => {
  document.querySelectorAll('details.track-menu[open]').forEach(menu => {
    if (!menu.contains(event.target)) menu.open = false;
  });
});

document.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
  const dialog = document.querySelector('.modal');
  const target = document.activeElement;
  const editing = target.matches('input:not([type="checkbox"]):not([type="button"]):not([type="submit"]), textarea, select, [contenteditable="true"]');
  if (!editing && !target.matches('input[type="checkbox"], input[type="radio"]') && !event.repeat && event.key === ' ' && (dialog?.classList.contains('remix-editor-modal') || (!dialog && !target.closest('button, summary, a, [role="button"]')))) {
    event.preventDefault();
    if (dialog) document.querySelector('#timelinePlay')?.click();
    else toggle();
    return;
  }
  if (dialog) {
    if (event.key === 'Escape') { event.preventDefault(); closeModal(); return; }
    if (dialog.classList.contains('remix-editor-modal') && !editing && !target.closest('.modal-actions') && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
      event.preventDefault();
      dialog.querySelector(event.key === 'ArrowLeft' ? '#timelinePrev' : '#timelineNext')?.click();
      return;
    }
    const controls = visibleControls(dialog);
    if (!controls.length) return;
    const current = controls.indexOf(target);
    if (event.key === 'Tab') {
      if (event.shiftKey && current <= 0) { event.preventDefault(); controls.at(-1).focus(); }
      else if (!event.shiftKey && (current === controls.length - 1 || current === -1)) { event.preventDefault(); controls[0].focus(); }
      return;
    }
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    if (target.matches('input:not([type="checkbox"]):not([type="button"]):not([type="submit"]), textarea, select, [contenteditable="true"]')) return;
    const actions = target.closest('.modal-actions');
    const candidates = actions && ['ArrowLeft', 'ArrowRight'].includes(event.key) ? visibleControls(actions) : controls;
    const index = candidates.indexOf(target);
    const delta = ['ArrowRight', 'ArrowDown'].includes(event.key) ? 1 : -1;
    const next = index < 0 ? 0 : Math.max(0, Math.min(candidates.length - 1, index + delta));
    event.preventDefault();
    candidates[next]?.focus();
    return;
  }
  if (event.key === 'Escape') {
    const menu = document.querySelector('details.track-menu[open]');
    if (menu) { menu.open = false; menu.querySelector('summary')?.focus(); event.preventDefault(); }
    return;
  }
  if (!editing && !target.closest('details.track-menu[open], [role="menu"]') && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
    event.preventDefault();
    if (event.key === 'ArrowLeft') previous();
    else next();
    return;
  }
  const list = target.closest('#playlistList, #trackList, #tagFilters');
  if (!list) return;
  const item = target.closest('#playlistList [data-playlist], #trackList [data-track], #tagFilters [data-tag]');
  if (!item) return;
  if (event.key === 'Enter' && item.matches('[data-track]') && target === item) { event.preventDefault(); item.click(); return; }
  if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  // Preserve normal keyboard operation of buttons and menus within a track.
  if (item.matches('[data-track]') && target !== item) return;
  const items = [...list.querySelectorAll(list.id === 'playlistList' ? '[data-playlist]' : list.id === 'trackList' ? '[data-track]' : '[data-tag]')].filter(element => element.getClientRects().length > 0);
  const delta = ['ArrowDown', 'ArrowRight'].includes(event.key) ? 1 : -1;
  const nextIndex = Math.max(0, Math.min(items.length - 1, items.indexOf(item) + delta));
  event.preventDefault();
  items[nextIndex]?.focus();
});

render();
