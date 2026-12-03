// Look up titles through a separate YouTube player so the current song is untouched.
function videoIdFromLink(value) {
  try {
    const url = new URL(value.trim());
    const host = url.hostname.toLowerCase();
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    let id;
    if (host === 'youtu.be') id = url.pathname.split('/')[1];
    else if (host === 'youtube.com' || host.endsWith('.youtube.com')) {
      id = url.searchParams.get('v') || url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1];
    }
    return /^[\w-]{11}$/.test(id || '') ? id : null;
  } catch { return null; }
}

function fetchYouTubeTitle(id) {
  return new Promise(resolve => {
    if (!window.YT?.Player || !apiReady) { resolve(null); return; }
    const node = document.createElement('div');
    $('#youtubePlayers').append(node);
    let player, finished = false;
    const finish = title => {
      if (finished) return;
      finished = true;
      clearTimeout(timeout);
      try { player?.destroy(); } catch { node.remove(); }
      resolve(title || null);
    };
    const timeout = setTimeout(() => finish(null), 9000);
    player = new YT.Player(node, {
      height: '200', width: '200', playerVars: { playsinline: 1, origin: location.origin },
      events: {
        onReady: event => event.target.cueVideoById(id),
        onStateChange: event => {
          if (event.data !== YT.PlayerState.CUED) return;
          const data = event.target.getVideoData?.();
          finish(typeof data?.title === 'string' ? data.title.trim() : null);
        },
        onError: () => finish(null)
      }
    });
  });
}

function openBulkTracks(single = false) {
  const playlist = active();
  if (!playlist) { toast('Crie uma playlist primeiro'); return; }
  modal(`<h2>${single ? 'Adicionar música' : 'Adicionar links em massa'}</h2>
    <p>${single ? 'Cole um link. O título é opcional.' : 'Cole um link por linha. Para escolher um título, escreva: link | título.'} Sem título informado, buscamos o nome no YouTube.</p>
    <div class="field"><label for="bulkLinks">${single ? 'LINK DO YOUTUBE' : 'LINKS DO YOUTUBE'}</label><textarea id="bulkLinks" rows="${single ? 2 : 7}" required placeholder="https://www.youtube.com/watch?v=..."></textarea></div>
    ${single ? '<div class="field"><label for="bulkTitle">TÍTULO (OPCIONAL)</label><input id="bulkTitle" placeholder="Usar o título do vídeo"></div>' : ''}
    <div class="field"><label>TAGS PARA AS MÚSICAS</label><div class="tag-picker">${state.tags.map(tag => `<label class="tag-check"><input type="checkbox" value="${esc(tag)}">${esc(tag)}</label>`).join('')}</div></div>
    <p id="bulkStatus" role="status" aria-live="polite"></p><div class="modal-actions"><button type="button" class="button button-cancel">Cancelar</button><button type="submit" class="button button-primary">Adicionar</button></div>`);
  const form = $('.modal');
  form.onsubmit = async event => {
    event.preventDefault();
    const status = $('#bulkStatus');
    const lines = $('#bulkLinks').value.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    if (single && lines.length !== 1) { status.textContent = 'Informe apenas um link.'; return; }
    if (!lines.length) { status.textContent = 'Informe pelo menos um link.'; return; }
    const items = lines.map((line, index) => {
      const separator = line.indexOf('|');
      const url = (separator < 0 ? line : line.slice(0, separator)).trim();
      const title = single ? $('#bulkTitle').value.trim() : (separator < 0 ? '' : line.slice(separator + 1).trim());
      return { url, title, videoId: videoIdFromLink(url), line: index + 1 };
    });
    const invalid = items.filter(item => !item.videoId);
    if (invalid.length) { status.textContent = `Links inválidos nas linhas: ${invalid.map(item => item.line).join(', ')}.`; return; }
    const button = form.querySelector('[type="submit"]'); button.disabled = true;
    const tags = [...form.querySelectorAll('.tag-check input:checked')].map(input => input.value);
    const unresolved = [];
    for (let i = 0; i < items.length; i++) {
      if (!form.isConnected) return;
      const item = items[i];
      if (!item.title) {
        status.textContent = `Buscando título ${i + 1} de ${items.length}…`;
        item.title = await fetchYouTubeTitle(item.videoId);
        if (!item.title) unresolved.push(item);
      }
    }
    if (!form.isConnected) return;
    if (unresolved.length) {
      status.textContent = `Não foi possível obter os títulos das linhas ${unresolved.map(item => item.line).join(', ')}. Preencha ${single ? 'o título acima' : 'um título após | nessas linhas'} e tente novamente.`;
      button.disabled = false; return;
    }
    if (!state.playlists.includes(playlist)) { status.textContent = 'A playlist não está mais disponível.'; button.disabled = false; return; }
    const tracks = items.map(item => ({ id: uid(), title: item.title, artist: 'YouTube', url: item.url, videoId: item.videoId, tags: [...tags] }));
    playlist.tracks.push(...tracks);
    try { save(); } catch { playlist.tracks.splice(-tracks.length); status.textContent = 'Não foi possível salvar as músicas no navegador.'; button.disabled = false; return; }
    closeModal(); toast(`${tracks.length} música(s) adicionada(s)`);
  };
}

$('#bulkTrack').onclick = () => openBulkTracks();
$('#addTrack').onclick = () => openBulkTracks(true);
$('.empty-add').onclick = () => openBulkTracks(true);
