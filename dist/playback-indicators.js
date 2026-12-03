// Playback identity is session-only: persisted selection alone does not mean audio is playing.
let playbackIndicatorState = 'idle';

function updatePlaybackIndicators() {
  const trackId = loadedTrack && state.current === loadedTrack ? loadedTrack : null;
  const playlist = trackId ? state.playlists.find(item => item.tracks.some(track => track.id === trackId)) : null;
  const track = playlist?.tracks.find(item => item.id === trackId);
  const status = playbackIndicatorState === 'playing' ? 'Tocando' : playbackIndicatorState === 'paused' ? 'Pausada' : playbackIndicatorState === 'loading' ? 'Carregando' : '';

  $('#nowTitle').textContent = track?.title || 'Nenhuma música selecionada';
  $('#nowMeta').textContent = track ? `${status || 'Selecionada'} · ${track.artist || 'YouTube'}` : 'Escolha uma faixa para começar';
  $('#nowPlaylist').hidden = !playlist;
  $('#nowPlaylist').textContent = playlist ? `Playlist: ${playlist.name}` : '';

  document.querySelectorAll('#playlistList [data-playlist]').forEach(button => {
    button.classList.remove('is-playing-playlist', 'is-paused-playlist');
    button.querySelector('.playlist-playback-label')?.remove();
    if (!playlist || button.dataset.playlist !== playlist.id || !status) return;
    button.classList.add(playbackIndicatorState === 'playing' ? 'is-playing-playlist' : 'is-paused-playlist');
    const label = document.createElement('span');
    label.className = 'playlist-playback-label';
    label.textContent = `${playbackIndicatorState === 'playing' ? '♪' : '◦'} ${status}`;
    button.append(label);
  });
  document.querySelectorAll('#trackList [data-track]').forEach(row => {
    row.classList.toggle('playing', Boolean(trackId && row.dataset.track === trackId));
    row.querySelector('.track-playback-label')?.remove();
    if (!trackId || row.dataset.track !== trackId || !status) return;
    const label = document.createElement('span');
    label.className = 'track-playback-label';
    label.textContent = status;
    row.querySelector('.track-main')?.append(label);
  });
}

onRender(updatePlaybackIndicators);

const playBeforeIndicators = playTrack;
playTrack = function (id) {
  if (apiReady && getTrack(id)) playbackIndicatorState = 'loading';
  playBeforeIndicators(id);
  updatePlaybackIndicators();
};

const stateBeforeIndicators = onState;
onState = function (event) {
  const beforeTrack = loadedTrack;
  stateBeforeIndicators(event);
  if (beforeTrack !== loadedTrack || event.target !== curPlayer() || !loadedTrack) return;
  if (event.data === YT.PlayerState.PLAYING) playbackIndicatorState = 'playing';
  else if (event.data === YT.PlayerState.PAUSED) playbackIndicatorState = 'paused';
  else if (event.data === YT.PlayerState.BUFFERING) playbackIndicatorState = 'loading';
  else if (event.data === YT.PlayerState.ENDED) playbackIndicatorState = 'idle';
  updatePlaybackIndicators();
};

render();
