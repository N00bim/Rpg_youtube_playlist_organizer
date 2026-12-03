// Shared state and rendering hooks used by the feature scripts.
// Keep the storage key and backup structure stable for existing users.
const renderHooks = [];
function onRender(callback) { renderHooks.push(callback); }

const STORAGE_KEY = 'mesa-sonora-v1';
const demo = {
  tags: ['Combate', 'Taverna', 'Exploração', 'Mistério', 'Melancolia'],
  transition: true,
  playlists: [
    { id: 'ambientacao', name: 'Ambientação', tracks: [] },
    { id: 'combate', name: 'Combate', tracks: [] },
    { id: 'npc', name: 'NPCs', tracks: [] },
    { id: 'sessoes', name: 'Sessões especiais', tracks: [] }
  ],
  activePlaylist: 'ambientacao',
  activeTags: [],
  current: null,
  volume: 70
};

let state = load();
let playerA, playerB, activePlayer = 'a', apiReady = false, progressTimer, fadeTimer;
const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];

function load() {
  try { return { ...demo, ...JSON.parse(localStorage.getItem(STORAGE_KEY)) }; }
  catch { return structuredClone(demo); }
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  render();
}

function uid() { return Math.random().toString(36).slice(2, 9); }
function active() { return state.playlists.find(playlist => playlist.id === state.activePlaylist); }
function filteredTracks() {
  return (active()?.tracks || []).filter(track => state.activeTags.every(tag => track.tags.includes(tag)));
}
function getTrack(id = state.current) {
  return active()?.tracks.find(track => track.id === id) ||
    state.playlists.flatMap(playlist => playlist.tracks).find(track => track.id === id);
}
function extractId(url) {
  const match = url.match(/(?:youtu\.be\/|v=|\/embed\/|\/shorts\/)([\w-]{11})/);
  return match?.[1];
}
function titleFromUrl(url) {
  try { return new URL(url).hostname.includes('youtu') ? 'Trilha do YouTube' : 'Nova trilha'; }
  catch { return 'Nova trilha'; }
}

function render() {
  const list = $('#playlistList');
  const playlist = active();
  list.innerHTML = state.playlists.map(item =>
    `<button class="playlist-item ${item.id === state.activePlaylist ? 'active' : ''}" data-playlist="${item.id}"><span>${esc(item.name)}</span><small>${item.tracks.length}</small></button>`
  ).join('');

  $('#activePlaylist').textContent = playlist?.name || 'Nenhuma playlist';
  $('#deletePlaylist').disabled = !playlist;
  $('#addTrack').disabled = !playlist;
  $('.empty-add').disabled = !playlist;
  $('#emptyState h3').textContent = playlist ? 'Esta playlist está em silêncio' : 'Crie uma playlist para começar';
  $('#emptyState p').textContent = playlist
    ? 'Adicione uma música com um link do YouTube para começar.'
    : 'Use o botão Nova playlist para criar sua primeira coleção.';
  $('#activeCount').textContent = `${playlist?.tracks.length || 0} FAIXAS`;
  $('#trackTotal').textContent = `${state.playlists.reduce((total, item) => total + item.tracks.length, 0)} faixas`;

  $('#tagFilters').innerHTML = state.tags.map(tag =>
    `<button class="tag-chip ${state.activeTags.includes(tag) ? 'active' : ''}" data-tag="${esc(tag)}">${esc(tag)}</button>`
  ).join('');
  const tracks = (playlist?.tracks || []).filter(track =>
    !state.activeTags.length || state.activeTags.every(tag => track.tags.includes(tag))
  );
  $('#emptyState').hidden = tracks.length > 0;
  $('#trackList').innerHTML = tracks.map((track, index) =>
    `<li class="track ${track.id === state.current ? 'playing' : ''}" data-track="${esc(track.id)}"><span class="track-number">${String(index + 1).padStart(2, '0')}</span><div class="track-main"><strong>${esc(track.title)}</strong><span>${esc(track.artist || 'YouTube')}</span></div><div class="track-tags">${track.tags.map(tag => `<span class="track-tag">${esc(tag)}</span>`).join('')}</div><div class="track-buttons"><button type="button" class="edit-track-tags" data-edit-tags="${esc(track.id)}" aria-label="Editar tags de ${esc(track.title)}">Editar tags</button><button type="button" class="track-actions" data-remove="${esc(track.id)}" aria-label="Remover ${esc(track.title)}" title="Remover música">×</button></div></li>`
  ).join('');

  const now = getTrack();
  $('#nowTitle').textContent = now?.title || 'Nenhuma música selecionada';
  $('#nowMeta').textContent = now?.artist || 'Escolha uma faixa para começar';
  $('#transitionToggle').checked = state.transition;
  $('#volume').value = state.volume;
  renderHooks.forEach(callback => callback());
}

function esc(value = '') {
  return String(value).replace(/[&<>"']/g, character =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character])
  );
}

function toast(text) {
  const element = $('#toast');
  element.textContent = text;
  element.classList.add('show');
  setTimeout(() => element.classList.remove('show'), 2600);
}

function modal(html) {
  $('#modalRoot').innerHTML = `<div class="modal-backdrop"><form class="modal">${html}</form></div>`;
  $('.modal-backdrop').addEventListener('click', event => {
    if (event.target === event.currentTarget) closeModal();
  });
  $('.button-cancel')?.addEventListener('click', closeModal);
}
function closeModal() { $('#modalRoot').innerHTML = ''; }
