const TRACK_DRAG_TYPE = 'application/x-mesa-sonora-track';
const playlistDropZone = $('#playlistList');
let draggedTrack = null;

$('#trackList').addEventListener('dragstart', event => {
  const row = event.target.closest('[data-track]');
  if (!row || event.target.closest('button, summary, details')) { event.preventDefault(); return; }
  const playlist = active();
  const track = playlist?.tracks.find(item => item.id === row.dataset.track);
  if (!track) { event.preventDefault(); return; }
  draggedTrack = { playlistId: playlist.id, trackId: track.id };
  event.dataTransfer.effectAllowed = 'copy';
  event.dataTransfer.setData(TRACK_DRAG_TYPE, JSON.stringify(draggedTrack));
  event.dataTransfer.setData('text/plain', track.url || `https://www.youtube.com/watch?v=${track.videoId}`);
  row.classList.add('dragging');
});
$('#trackList').addEventListener('dragend', () => {
  draggedTrack = null;
  document.querySelectorAll('.drop-target, .dragging').forEach(element => element.classList.remove('drop-target', 'dragging'));
});

playlistDropZone.addEventListener('dragover', event => {
  const target = event.target.closest('[data-playlist]');
  if (!target) return;
  const types = Array.from(event.dataTransfer.types);
  if (!types.some(type => [TRACK_DRAG_TYPE, 'text/uri-list', 'text/plain', 'text/html'].includes(type))) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = 'copy';
  playlistDropZone.querySelectorAll('.drop-target').forEach(item => { if (item !== target) item.classList.remove('drop-target'); });
  target.classList.add('drop-target');
});
playlistDropZone.addEventListener('dragleave', event => {
  const target = event.target.closest('[data-playlist]');
  if (target && !target.contains(event.relatedTarget)) target.classList.remove('drop-target');
});

function dropVideoLink(transfer) {
  const candidates = [];
  for (const type of ['text/uri-list', 'text/plain']) {
    const value = transfer.getData(type);
    if (value) candidates.push(...value.split(/[\s\r\n]+/).filter(part => !part.startsWith('#')));
  }
  const html = transfer.getData('text/html');
  if (html) {
    const parsed = new DOMParser().parseFromString(html, 'text/html');
    parsed.querySelectorAll('a[href]').forEach(link => candidates.push(link.href));
  }
  return candidates.find(value => videoIdFromLink(value)) || null;
}

playlistDropZone.addEventListener('drop', async event => {
  const target = event.target.closest('[data-playlist]');
  if (!target) return;
  event.preventDefault();
  target.classList.remove('drop-target');
  const destination = state.playlists.find(playlist => playlist.id === target.dataset.playlist);
  if (!destination) return;
  let source = draggedTrack;
  try { const raw = event.dataTransfer.getData(TRACK_DRAG_TYPE); if (raw) source = JSON.parse(raw); } catch { toast('Não foi possível identificar a música'); return; }
  if (source) {
    if (source.playlistId === destination.id) { toast('A música já está nesta playlist'); return; }
    const original = state.playlists.find(playlist => playlist.id === source.playlistId)?.tracks.find(track => track.id === source.trackId);
    if (!original) { toast('Não foi possível encontrar a música'); return; }
    const copy = structuredClone(original);
    copy.id = uid();
    destination.tracks.push(copy);
    try { save(); } catch { destination.tracks.pop(); toast('Não foi possível salvar a música'); return; }
    toast(`Música adicionada a ${destination.name}`);
    return;
  }
  const url = dropVideoLink(event.dataTransfer);
  if (!url) { toast('Arraste o link de um vídeo do YouTube'); return; }
  const videoId = videoIdFromLink(url);
  toast('Buscando título do vídeo…');
  const title = await fetchYouTubeTitle(videoId);
  if (!state.playlists.includes(destination)) { toast('A playlist não está mais disponível'); return; }
  destination.tracks.push({ id: uid(), title: title || `Vídeo ${videoId}`, artist: 'YouTube', url, videoId, tags: [] });
  try { save(); } catch { destination.tracks.pop(); toast('Não foi possível salvar a música'); return; }
  toast(title ? `Música adicionada a ${destination.name}` : 'Música adicionada; edite o nome no menu ⋯');
});
