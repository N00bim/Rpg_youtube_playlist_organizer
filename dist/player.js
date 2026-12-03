// YouTube player lifecycle, navigation and crossfade.
let readyPlayers = 0;
let loadedTrack = null;
let transition = null;

window.onYouTubeIframeAPIReady = () => {
  playerA = createPlayer('yt-a');
  playerB = createPlayer('yt-b');
};

function createPlayer(id) {
  const node = document.createElement('div');
  node.id = id;
  $('#youtubePlayers').append(node);
  return new YT.Player(id, {
    height: '200',
    width: '200',
    playerVars: { playsinline: 1, controls: 0, rel: 0, origin: location.origin },
    events: {
      onReady: () => { readyPlayers++; apiReady = readyPlayers === 2; },
      onError: event => {
        const messages = {
          2: 'Link de vídeo inválido.',
          5: 'O navegador não conseguiu reproduzir este vídeo.',
          100: 'Vídeo indisponível ou privado.',
          101: 'O dono deste vídeo bloqueou a reprodução em outros sites.',
          150: 'O dono deste vídeo bloqueou a reprodução em outros sites.',
          153: 'O YouTube não conseguiu identificar a página. Abra o site por um servidor HTTP ou HTTPS.'
        };
        toast(messages[event.data] || `Erro do YouTube (${event.data}).`);
      },
      onStateChange: onState
    }
  });
}

function curPlayer() { return activePlayer === 'a' ? playerA : playerB; }
function idlePlayer() { return activePlayer === 'a' ? playerB : playerA; }

function cancelTransition() {
  if (!transition) return;
  clearInterval(fadeTimer);
  transition.old.stopVideo();
  transition.incoming.setVolume(state.volume);
  transition = null;
}

function onState(event) {
  if (event.data === YT.PlayerState.ENDED && event.target === curPlayer() && !transition) next();
  if (event.data !== YT.PlayerState.PLAYING) return;

  if (transition && event.target === transition.incoming && !transition.started) {
    transition.started = true;
    const current = transition;
    const start = Date.now();
    fadeTimer = setInterval(() => {
      if (transition !== current) return;
      const fraction = Math.min(1, (Date.now() - start) / (current.duration || 3000));
      current.old.setVolume(Math.round(state.volume * (1 - fraction)));
      current.incoming.setVolume(Math.round(state.volume * fraction));
      if (fraction === 1) {
        clearInterval(fadeTimer);
        current.old.stopVideo();
        transition = null;
      }
    }, 50);
  }

  if (event.target === curPlayer()) {
    $('#playToggle').textContent = '❚❚';
    startProgress();
  }
}

function playTrack(id) {
  const track = getTrack(id);
  if (!track) return;
  if (!apiReady) { toast('O player do YouTube ainda está carregando'); return; }

  cancelTransition();
  const previous = loadedTrack;
  const old = curPlayer();
  const incoming = idlePlayer();
  const video = { videoId: track.videoId, startSeconds: 0 };
  state.current = track.id;
  loadedTrack = track.id;
  save();

  if (previous && state.transition && old?.getPlayerState?.() === YT.PlayerState.PLAYING) {
    transition = { old, incoming, started: false };
    activePlayer = activePlayer === 'a' ? 'b' : 'a';
    incoming.setVolume(0);
    incoming.loadVideoById(video);
  } else {
    old.setVolume(state.volume);
    old.loadVideoById(video);
  }
}

function toggle() {
  if (!apiReady) { toast('O player do YouTube ainda está carregando'); return; }
  cancelTransition();
  const player = curPlayer();
  if (!loadedTrack) {
    const first = getTrack() || active()?.tracks[0];
    if (first) playTrack(first.id);
    else toast('Adicione uma música primeiro');
    return;
  }
  if (player.getPlayerState() === YT.PlayerState.PLAYING) {
    player.pauseVideo();
    $('#playToggle').textContent = '▶';
  } else {
    player.playVideo();
  }
}

function next() {
  const tracks = active()?.tracks || [];
  const index = tracks.findIndex(track => track.id === state.current);
  if (tracks.length) playTrack(tracks[index < 0 ? 0 : (index + 1) % tracks.length].id);
  else toast('Esta playlist não tem músicas');
}

function previous() {
  const tracks = active()?.tracks || [];
  const index = tracks.findIndex(track => track.id === state.current);
  if (tracks.length) playTrack(tracks[index < 0 ? tracks.length - 1 : (index - 1 + tracks.length) % tracks.length].id);
  else toast('Esta playlist não tem músicas');
}

function startProgress() {
  clearInterval(progressTimer);
  progressTimer = setInterval(() => {
    const player = curPlayer();
    if (!player?.getDuration) return;
    const duration = player.getDuration() || 0;
    const current = player.getCurrentTime() || 0;
    $('#progress').value = duration ? current / duration * 100 : 0;
    $('#elapsed').textContent = format(current);
    $('#duration').textContent = format(duration);
    if (state.transition && !transition && !remixEditing && duration > 4 && duration - current <= 3 &&
        player.getPlayerState() === YT.PlayerState.PLAYING && active()?.tracks.some(track => track.id === state.current)) {
      next();
    }
  }, 500);
}

function format(seconds) {
  seconds = Math.floor(seconds || 0);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
