const playlistNameButton = $('#activePlaylist');
const playlistNameEdit = $('#editPlaylistName');
const playlistNameForm = $('#playlistNameForm');
const playlistNameInput = $('#playlistNameInput');
let editingPlaylistId = null;

function closePlaylistNameEditor() {
  editingPlaylistId = null;
  playlistNameForm.hidden = true;
  playlistNameButton.parentElement.hidden = false;
  playlistNameEdit.hidden = false;
}
function openPlaylistNameEditor() {
  const playlist = active();
  if (!playlist) return;
  editingPlaylistId = playlist.id;
  playlistNameInput.value = playlist.name;
  playlistNameButton.parentElement.hidden = true;
  playlistNameEdit.hidden = true;
  playlistNameForm.hidden = false;
  playlistNameInput.focus();
  playlistNameInput.select();
}
playlistNameButton.onclick = openPlaylistNameEditor;
playlistNameEdit.onclick = openPlaylistNameEditor;
$('#cancelPlaylistName').onclick = closePlaylistNameEditor;
playlistNameForm.onkeydown = event => { if (event.key === 'Escape') { event.preventDefault(); closePlaylistNameEditor(); playlistNameButton.focus(); } };
playlistNameForm.onsubmit = event => {
  event.preventDefault();
  const playlist = state.playlists.find(item => item.id === editingPlaylistId);
  const name = playlistNameInput.value.trim();
  if (!playlist || !name) { toast('Informe um nome para a playlist'); return; }
  const oldName = playlist.name;
  playlist.name = name;
  try { save(); } catch { playlist.name = oldName; render(); toast('Não foi possível salvar o nome'); return; }
  closePlaylistNameEditor();
  playlistNameButton.focus();
  toast('Nome da playlist atualizado');
};
$('#playlistList').addEventListener('click', event => { if (event.target.closest('[data-playlist]')) closePlaylistNameEditor(); });

const TAG_DRAG_TYPE = 'application/x-mesa-sonora-tag';
const tagFilters = $('#tagFilters');
const tracksContainer = $('#trackList');
let draggingTag = null;
onRender(function renderPlaylistEditing() {
  tagFilters.querySelectorAll('[data-tag]').forEach(chip => { chip.draggable = true; chip.title = 'Clique para filtrar ou arraste para uma música'; });
  playlistNameButton.disabled = !active();
  playlistNameEdit.disabled = !active();
});
tagFilters.addEventListener('dragstart', event => {
  const chip = event.target.closest('[data-tag]');
  if (!chip) return;
  draggingTag = chip.dataset.tag;
  event.dataTransfer.effectAllowed = 'copy';
  event.dataTransfer.setData(TAG_DRAG_TYPE, draggingTag);
  chip.classList.add('dragging-tag');
});
tagFilters.addEventListener('dragend', () => {
  draggingTag = null;
  document.querySelectorAll('.tag-drop-target, .dragging-tag').forEach(element => element.classList.remove('tag-drop-target', 'dragging-tag'));
});
tracksContainer.addEventListener('dragover', event => {
  const row = event.target.closest('[data-track]');
  if (!row || !Array.from(event.dataTransfer.types).includes(TAG_DRAG_TYPE)) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = 'copy';
  tracksContainer.querySelectorAll('.tag-drop-target').forEach(item => { if (item !== row) item.classList.remove('tag-drop-target'); });
  row.classList.add('tag-drop-target');
});
tracksContainer.addEventListener('dragleave', event => {
  const row = event.target.closest('[data-track]');
  if (row && !row.contains(event.relatedTarget)) row.classList.remove('tag-drop-target');
});
tracksContainer.addEventListener('drop', event => {
  const row = event.target.closest('[data-track]');
  if (!row || !Array.from(event.dataTransfer.types).includes(TAG_DRAG_TYPE)) return;
  event.preventDefault();
  row.classList.remove('tag-drop-target');
  const tag = event.dataTransfer.getData(TAG_DRAG_TYPE) || draggingTag;
  const track = active()?.tracks.find(item => item.id === row.dataset.track);
  if (!track || !state.tags.includes(tag)) { toast('Não foi possível adicionar a tag'); return; }
  if (track.tags.includes(tag)) { toast('A música já possui essa tag'); return; }
  track.tags.push(tag);
  try { save(); } catch { track.tags.pop(); toast('Não foi possível salvar a tag'); return; }
  toast(`Tag adicionada a ${track.title}`);
});
render();
