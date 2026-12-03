// Folder assignment is stored alongside playlists and included in JSON backups.
const collapsedFolders = new Set();
function folders() { return Array.isArray(state.folders) ? state.folders.filter(folder => folder && typeof folder.id === 'string' && typeof folder.name === 'string') : []; }
const SIDEBAR_DRAG = 'application/x-rpg-music-sidebar';
const sidebarContainer = $('#playlistList');
let sidebarDrag = null;
function sidebarOrders() {
  const allFolders = folders(), known = new Set(allFolders.map(folder => folder.id));
  const groups = { root: [] };
  allFolders.forEach(folder => { groups['folder:' + folder.id] = []; });
  state.playlists.forEach(playlist => { const key = known.has(playlist.folderId) ? 'folder:' + playlist.folderId : 'root'; groups[key].push('playlist:' + playlist.id); });
  allFolders.forEach(folder => groups.root.push('folder:' + folder.id));
  const saved = state.sidebarOrder && typeof state.sidebarOrder === 'object' ? state.sidebarOrder : {};
  for (const [group, available] of Object.entries(groups)) {
    const savedGroup = Array.isArray(saved[group]) ? saved[group] : [];
    const seen = new Set();
    groups[group] = [...savedGroup, ...available].filter(key => available.includes(key) && !seen.has(key) && seen.add(key));
  }
  return groups;
}

onRender(function renderFolders() {
  const list = $('#playlistList');
  const buttons = new Map([...list.querySelectorAll('[data-playlist]')].map(button => [button.dataset.playlist, button]));
  const allFolders = folders();
  const order = sidebarOrders();
  list.replaceChildren();
  function preparePlaylist(id) { const button = buttons.get(id); if (button) { button.draggable = true; button.dataset.sortKey = 'playlist:' + id; button.title = 'Arraste para organizar esta playlist'; } return button; }
  function createFolder(folder) {
    const group = document.createElement('section');
    group.className = 'playlist-folder';
    group.dataset.sortKey = 'folder:' + folder.id;
    const closed = collapsedFolders.has(folder.id);
    group.innerHTML = `<div class="folder-heading"><button type="button" draggable="true" class="folder-toggle" data-folder-toggle="${esc(folder.id)}" aria-expanded="${!closed}" title="Clique para abrir ou arraste para organizar"><span class="folder-chevron">${closed ? '▸' : '▾'}</span><svg class="folder-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg><span class="folder-name">${esc(folder.name)}</span></button><button type="button" class="folder-action" data-folder-edit="${esc(folder.id)}" aria-label="Renomear pasta ${esc(folder.name)}" title="Renomear pasta">✎</button><button type="button" class="folder-action" data-folder-delete="${esc(folder.id)}" aria-label="Excluir pasta ${esc(folder.name)}" title="Excluir pasta">×</button></div><div class="folder-playlists" ${closed ? 'hidden' : ''}></div>`;
    const children = group.querySelector('.folder-playlists');
    order['folder:' + folder.id].forEach(key => { const button = preparePlaylist(key.slice(9)); if (button) children.append(button); });
    return group;
  }
  order.root.forEach(key => {
    if (key.startsWith('playlist:')) { const button = preparePlaylist(key.slice(9)); if (button) list.append(button); }
    else { const folder = allFolders.find(item => 'folder:' + item.id === key); if (folder) list.append(createFolder(folder)); }
  });
  const rootDrop = document.createElement('div'); rootDrop.className = 'root-drop-zone'; rootDrop.textContent = 'Solte aqui para colocar fora de pastas'; rootDrop.dataset.rootDrop = 'true'; list.append(rootDrop);
});

function clearSidebarDragStyles() { sidebarContainer.classList.remove('sorting-sidebar'); sidebarContainer.querySelectorAll('.sort-before,.sort-after,.sort-inside,.sidebar-dragging').forEach(element => element.classList.remove('sort-before','sort-after','sort-inside','sidebar-dragging')); }
sidebarContainer.addEventListener('dragstart', event => {
  const playlist = event.target.closest('[data-playlist]');
  const folder = event.target.closest('[data-folder-toggle]');
  if (!playlist && !folder) return;
  const key = playlist ? 'playlist:' + playlist.dataset.playlist : 'folder:' + folder.dataset.folderToggle;
  sidebarDrag = key;
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData(SIDEBAR_DRAG, key);
  sidebarContainer.classList.add('sorting-sidebar');
  (playlist || folder.closest('.playlist-folder')).classList.add('sidebar-dragging');
});
sidebarContainer.addEventListener('dragend', () => { sidebarDrag = null; clearSidebarDragStyles(); });
function sidebarDropLocation(event, source) {
  const rootDrop = event.target.closest('[data-root-drop]');
  if (rootDrop) return { group: 'root', reference: null, after: true, element: rootDrop, css: 'sort-inside' };
  const playlist = event.target.closest('[data-playlist]');
  if (playlist) {
    const item = state.playlists.find(p => p.id === playlist.dataset.playlist);
    if (!item) return null;
    const group = folders().some(folder => folder.id === item.folderId) ? 'folder:' + item.folderId : 'root';
    if (source.startsWith('folder:') && group !== 'root') return null;
    const after = event.clientY >= playlist.getBoundingClientRect().top + playlist.getBoundingClientRect().height / 2;
    return { group, reference: 'playlist:' + item.id, after, element: playlist, css: after ? 'sort-after' : 'sort-before' };
  }
  const heading = event.target.closest('.folder-heading');
  if (!heading) return null;
  const folder = heading.closest('[data-sort-key]');
  const key = folder?.dataset.sortKey;
  if (!key) return null;
  const rect = heading.getBoundingClientRect(), fraction = (event.clientY - rect.top) / rect.height;
  if (source.startsWith('playlist:') && fraction >= .25 && fraction <= .75) return { group: key, reference: null, after: true, element: heading, css: 'sort-inside' };
  const after = fraction >= .5;
  return { group: 'root', reference: key, after, element: heading, css: after ? 'sort-after' : 'sort-before' };
}
sidebarContainer.addEventListener('dragover', event => {
  if (!Array.from(event.dataTransfer.types).includes(SIDEBAR_DRAG)) return;
  event.stopImmediatePropagation();
  if (!sidebarDrag) return;
  const location = sidebarDropLocation(event, sidebarDrag);
  sidebarContainer.querySelectorAll('.sort-before,.sort-after,.sort-inside').forEach(element => element.classList.remove('sort-before','sort-after','sort-inside'));
  if (!location) return;
  event.preventDefault(); event.dataTransfer.dropEffect = 'move'; location.element.classList.add(location.css);
}, true);
sidebarContainer.addEventListener('drop', event => {
  if (!Array.from(event.dataTransfer.types).includes(SIDEBAR_DRAG)) return;
  event.preventDefault(); event.stopImmediatePropagation();
  const source = event.dataTransfer.getData(SIDEBAR_DRAG);
  const location = sidebarDropLocation(event, source);
  if (!location || source === location.reference || !sidebarDrag || source !== sidebarDrag) { clearSidebarDragStyles(); return; }
  const orders = sidebarOrders();
  const sourceGroup = Object.keys(orders).find(group => orders[group].includes(source));
  if (!sourceGroup || !orders[location.group]) { clearSidebarDragStyles(); return; }
  const oldOrder = state.sidebarOrder;
  const playlist = source.startsWith('playlist:') ? state.playlists.find(item => 'playlist:' + item.id === source) : null;
  const oldFolder = playlist?.folderId;
  orders[sourceGroup] = orders[sourceGroup].filter(key => key !== source);
  const destination = orders[location.group];
  const index = location.reference ? destination.indexOf(location.reference) : -1;
  destination.splice(index < 0 ? destination.length : index + (location.after ? 1 : 0), 0, source);
  if (playlist) playlist.folderId = location.group === 'root' ? null : location.group.slice(7);
  state.sidebarOrder = orders;
  try { save(); } catch { state.sidebarOrder = oldOrder; if (playlist) playlist.folderId = oldFolder; render(); toast('Não foi possível salvar a organização'); clearSidebarDragStyles(); return; }
  if (playlist && playlist.folderId) collapsedFolders.delete(playlist.folderId);
  sidebarDrag = null; clearSidebarDragStyles(); render(); toast('Organização atualizada');
}, true);

function editFolder(folder = null) {
  modal(`<h2>${folder ? 'Renomear pasta' : 'Nova pasta'}</h2><p>Organize suas playlists em pastas.</p><div class="field"><label for="folderName">NOME DA PASTA</label><input id="folderName" maxlength="60" required value="${esc(folder?.name || '')}" placeholder="Ex.: Campanha principal"></div><p id="folderError" role="status"></p><div class="modal-actions"><button type="button" class="button button-cancel">Cancelar</button><button type="submit" class="button button-primary">${folder ? 'Salvar' : 'Criar pasta'}</button></div>`);
  $('.modal').onsubmit = event => {
    event.preventDefault();
    const name = $('#folderName').value.trim();
    if (!name) { $('#folderError').textContent = 'Informe um nome para a pasta.'; return; }
    if (folders().some(item => item.id !== folder?.id && item.name.toLocaleLowerCase() === name.toLocaleLowerCase())) { $('#folderError').textContent = 'Já existe uma pasta com esse nome.'; return; }
    if (!Array.isArray(state.folders)) state.folders = [];
    if (folder) { if (!state.folders.includes(folder)) { $('#folderError').textContent = 'Esta pasta não está mais disponível.'; return; } const previous = folder.name; folder.name = name; try { save(); } catch { folder.name = previous; $('#folderError').textContent = 'Não foi possível salvar.'; return; } }
    else { const created = { id: uid(), name }; state.folders.push(created); try { save(); } catch { state.folders.pop(); $('#folderError').textContent = 'Não foi possível salvar.'; return; } }
    closeModal(); toast(folder ? 'Pasta renomeada' : 'Pasta criada');
  };
}

$('#newFolder').onclick = () => editFolder();
$('#playlistList').addEventListener('click', event => {
  const toggle = event.target.closest('[data-folder-toggle]');
  if (toggle) { const id = toggle.dataset.folderToggle; collapsedFolders.has(id) ? collapsedFolders.delete(id) : collapsedFolders.add(id); render(); const newToggle = [...document.querySelectorAll('[data-folder-toggle]')].find(item => item.dataset.folderToggle === id); newToggle?.focus(); return; }
  const edit = event.target.closest('[data-folder-edit]');
  if (edit) { const folder = folders().find(item => item.id === edit.dataset.folderEdit); if (folder) editFolder(folder); return; }
  const remove = event.target.closest('[data-folder-delete]');
  if (!remove) return;
  const folder = folders().find(item => item.id === remove.dataset.folderDelete);
  if (!folder) return;
  modal(`<h2>Excluir pasta?</h2><p>A pasta <strong>${esc(folder.name)}</strong> será excluída. Suas playlists e músicas serão mantidas fora de pastas.</p><div class="modal-actions"><button type="button" class="button button-cancel">Cancelar</button><button type="submit" class="button button-primary">Excluir pasta</button></div>`);
  $('.modal').onsubmit = event => {
    event.preventDefault();
    const oldFolders = state.folders;
    const affected = state.playlists.filter(playlist => playlist.folderId === folder.id);
    state.folders = folders().filter(item => item.id !== folder.id);
    affected.forEach(playlist => { playlist.folderId = null; });
    try { save(); } catch { state.folders = oldFolders; affected.forEach(playlist => { playlist.folderId = folder.id; }); toast('Não foi possível excluir a pasta'); return; }
    collapsedFolders.delete(folder.id); closeModal(); toast('Pasta excluída; playlists mantidas');
  };
});

render();
