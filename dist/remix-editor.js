// The editor uses one timeline for playback and every loop boundary.
editRemix = function (track) {
  const rows = (track.remix?.loops || []).map(loop => ({ ...loop })).sort((a, b) => a.start - b.start);
  let selected = rows.length ? 0 : -1;
  let duration = apiReady && loadedTrack === track.id ? curPlayer().getDuration() : 0;
  let dragging = null;
  let pendingSeek = null;
  remixEditing = true;

  modal(`<h2>Modo Remix</h2><p>${esc(track.title)} · Clique na linha para mudar a posição. Arraste as bordas coloridas para ajustar cada loop.</p>
    <div class="remix-toolbar"><strong id="timelineStatus">Carregue a música para editar</strong><button type="button" class="button button-outline" id="timelineAdd">+ Adicionar loop</button></div>
    <div id="sharedTimeline" class="shared-timeline" aria-label="Linha do tempo da música"><div class="shared-rail"></div><div id="timelineSegments"></div><button type="button" id="timelinePlayhead" class="timeline-playhead" aria-label="Arrastar posição da música"></button></div>
    <div class="remix-times"><span id="timelineTime">0:00</span><span id="timelineDuration">--:--</span></div><div id="timelineLegend" class="timeline-legend"></div>
    <div class="preview-controls"><button type="button" id="timelinePrev" aria-label="Loop anterior">⏮</button><button type="button" id="timelinePlay" aria-label="Reproduzir ou pausar">▶</button><button type="button" id="timelineNext" aria-label="Próximo loop">⏭</button></div>
    <div class="field"><label for="timelineName">Nome do loop selecionado</label><input id="timelineName" maxlength="80"></div><button type="button" id="timelineDelete" class="button button-outline">Excluir loop selecionado</button>
    <label class="remix-switch"><input type="checkbox" id="timelineSmooth" ${track.remix?.smooth?'checked':''}> Transição suave entre loops</label>
    <div class="remix-intensity"><label for="timelineFade">Duração da transição <output id="timelineFadeValue"></output></label><input id="timelineFade" type="range" min="0.2" max="5" step="0.1" value="${Math.max(0.2,Math.min(5,Number(track.remix?.fadeSeconds)||1.5))}"><small>Transições mais longas misturam os trechos por mais tempo. Em loops curtos, a duração é limitada automaticamente.</small></div>
    <div class="modal-actions"><button type="button" class="button button-cancel">Cancelar</button><button type="submit" class="button button-primary">Salvar remix</button></div>`);

  const form = $('.modal');
  form.classList.add('remix-editor-modal');
  function updateFadeControl(){const enabled=$('#timelineSmooth').checked;$('#timelineFade').disabled=!enabled;$('#timelineFadeValue').textContent=`${Number($('#timelineFade').value).toFixed(1).replace('.',',')} s`}
  $('#timelineSmooth').onchange=updateFadeControl;
  $('#timelineFade').oninput=updateFadeControl;
  updateFadeControl();
  const timeline = $('#sharedTimeline');
  const colors = ['#858cff', '#4dcf97', '#ed9950', '#ef7fa5', '#71c2e4'];
  const validRows = () => rows.every((row, i) => Number.isFinite(row.start) && Number.isFinite(row.end) && row.start >= 0 && row.end > row.start && (!i || rows[i-1].end <= row.start) && (!duration || row.end <= duration));
  function draw() {
    const row = rows[selected];
    $('#timelineStatus').textContent = !duration ? 'Reproduza a música para carregar a duração' : row ? `${row.name} · ${selected + 1}/${rows.length}` : 'Nenhum loop selecionado';
    $('#timelineDuration').textContent = duration ? format(duration) : '--:--';
    $('#timelineAdd').disabled = !duration;
    $('#timelineName').disabled = !row;
    if (document.activeElement !== $('#timelineName')) $('#timelineName').value = row?.name || '';
    $('#timelineDelete').disabled = !row;
    $('#timelinePrev').disabled = selected <= 0;
    $('#timelineNext').disabled = selected < 0 || selected >= rows.length - 1;
    $('#timelineSegments').innerHTML = duration ? rows.map((r,i)=>`<div class="timeline-segment ${i===selected?'selected':''}" data-segment="${i}" style="left:${r.start/duration*100}%;width:${(r.end-r.start)/duration*100}%;--segment-color:${colors[i%colors.length]}"><button type="button" class="timeline-boundary boundary-start" data-index="${i}" data-edge="start" aria-label="Arraste para ajustar início de ${esc(r.name)}"></button><button type="button" class="timeline-boundary boundary-end" data-index="${i}" data-edge="end" aria-label="Arraste para ajustar fim de ${esc(r.name)}"></button></div>`).join('') : '';
    $('#timelineLegend').innerHTML = rows.map((r,i)=>`<button type="button" data-select-loop="${i}" class="legend-item ${i===selected?'selected':''}" style="--segment-color:${colors[i%colors.length]}"><span></span>${esc(r.name)}</button>`).join('');
  }
  function startPlayer() {
    if (!apiReady) { toast('O player do YouTube ainda está carregando'); return false; }
    if (loadedTrack !== track.id) { cancelTransition(); basePlayTrack(track.id); }
    return true;
  }
  function seek(time) { if (startPlayer()) { cancelTransition(); pendingSeek = Math.max(0, Math.min(duration, time)); curPlayer().seekTo(pendingSeek, true); } }
  function coordinate(event) { const rect = timeline.getBoundingClientRect(); return Math.max(0, Math.min(duration, (event.clientX - rect.left) / rect.width * duration)); }
  function transitionTo(index) {
    const row=rows[index];if(!row||!startPlayer())return;
    const old=curPlayer();cancelTransition();
    if(!$('#timelineSmooth').checked||old.getPlayerState()!==YT.PlayerState.PLAYING){seek(row.start);if(old.getPlayerState()!==YT.PlayerState.PLAYING)curPlayer().playVideo();return}
    const incoming=idlePlayer();
    const fadeSeconds=Math.max(0.2,Math.min(Number($('#timelineFade').value),(row.end-row.start)/3));
    transition={old,incoming,started:false,duration:fadeSeconds*1000};
    activePlayer=activePlayer==='a'?'b':'a';
    pendingSeek=row.start;
    incoming.setVolume(0);
    incoming.loadVideoById({videoId:track.videoId,startSeconds:row.start});
  }
  function selectLoop(index) { if (!rows[index]) return; selected=index; draw(); transitionTo(index); }

  timeline.addEventListener('pointerdown', event => {
    if (!duration) return;
    if (event.target.id === 'timelinePlayhead') { event.preventDefault(); dragging={playhead:true}; timeline.setPointerCapture(event.pointerId); return; }
    const edge = event.target.closest('[data-edge]');
    if (edge) { event.preventDefault(); selected=+edge.dataset.index; dragging={index:selected,edge:edge.dataset.edge}; timeline.setPointerCapture(event.pointerId); draw(); return; }
    const segment = event.target.closest('[data-segment]');
    if (segment) { selected=+segment.dataset.segment; draw(); }
    seek(coordinate(event));
  });
  timeline.addEventListener('pointermove', event => {
    if (!dragging) return;
    if (dragging.playhead) { const time=coordinate(event); $('#timelinePlayhead').style.left=`${time/duration*100}%`; $('#timelineTime').textContent=format(time); pendingSeek=time; return; }
    const i=dragging.index, row=rows[i], value=Math.round(coordinate(event)*10)/10, gap=0.1;
    if (dragging.edge==='start') row.start=Math.max(i?rows[i-1].end:0,Math.min(value,row.end-gap));
    else row.end=Math.min(i<rows.length-1?rows[i+1].start:duration,Math.max(value,row.start+gap));
    draw();
  });
  timeline.addEventListener('pointerup',()=>{if(dragging?.playhead&&pendingSeek!==null)seek(pendingSeek);dragging=null});
  timeline.addEventListener('pointercancel',()=>{dragging=null});
  $('#timelineLegend').onclick=e=>{const button=e.target.closest('[data-select-loop]');if(button){selected=+button.dataset.selectLoop;draw()}};
  $('#timelineAdd').onclick=()=>{
    const position=apiReady&&loadedTrack===track.id?curPlayer().getCurrentTime():0;
    const gaps=[];let end=0;rows.forEach(row=>{if(row.start-end>=0.2)gaps.push([end,row.start]);end=Math.max(end,row.end)});if(duration-end>=0.2)gaps.push([end,duration]);
    const gap=gaps.find(([a,b])=>position>=a&&position<b)||gaps[0];if(!gap){toast('Não há espaço livre para outro loop');return}
    const start=Math.max(gap[0],Math.min(position,gap[1]-0.1));const row={name:`Loop ${rows.length+1}`,start:Math.round(start*10)/10,end:Math.min(gap[1],Math.round((start+30)*10)/10)};rows.push(row);rows.sort((a,b)=>a.start-b.start);selected=rows.indexOf(row);draw();
  };
  $('#timelineDelete').onclick=()=>{if(selected<0)return;rows.splice(selected,1);selected=rows.length?Math.min(selected,rows.length-1):-1;draw()};
  $('#timelineName').oninput=e=>{if(rows[selected]){rows[selected].name=e.target.value;draw()}};
  $('#timelinePrev').onclick=()=>selectLoop(selected-1);$('#timelineNext').onclick=()=>selectLoop(selected+1);
  $('#timelinePlay').onclick=()=>{const wasLoaded=loadedTrack===track.id;if(!startPlayer())return;if(!wasLoaded)return;cancelTransition();const player=curPlayer();if(player.getPlayerState()===YT.PlayerState.PLAYING)player.pauseVideo();else player.playVideo()};
  draw();
  const timer=setInterval(()=>{if(!form.isConnected){clearInterval(timer);cancelTransition();remixEditing=false;return}if(!apiReady||loadedTrack!==track.id)return;const player=curPlayer(),d=player.getDuration(),time=player.getCurrentTime();if(d&&d!==duration){duration=d;draw()}if(!dragging?.playhead){$('#timelineTime').textContent=format(time);if(duration)$('#timelinePlayhead').style.left=`${Math.max(0,Math.min(100,time/duration*100))}%`}$('#timelinePlay').textContent=player.getPlayerState()===YT.PlayerState.PLAYING?'❚❚':'▶';if(!dragging&&pendingSeek!==null&&Math.abs(time-pendingSeek)<1)pendingSeek=null;const row=rows[selected];if(row&&!transition&&pendingSeek===null&&player.getPlayerState()===YT.PlayerState.PLAYING){const lead=$('#timelineSmooth').checked?Math.max(0.2,Math.min(Number($('#timelineFade').value),(row.end-row.start)/3)):0;if(time>=row.end-lead&&time<row.end+1)transitionTo(selected)}},100);
  form.onsubmit=e=>{e.preventDefault();if(!duration&&rows.length){toast('Reproduza a música para carregar sua duração');return}if(rows.some(r=>!r.name.trim())||!validRows()){toast('Ajuste os loops: eles não podem se sobrepor nem ultrapassar a música');return}track.remix={loops:rows.map(r=>({...r,name:r.name.trim()})),smooth:$('#timelineSmooth').checked,fadeSeconds:Number($('#timelineFade').value)};loopIndex=Math.max(0,selected);remixEditing=false;save();closeModal();toast(rows.length?'Remix salvo':'Remix removido')};
};
