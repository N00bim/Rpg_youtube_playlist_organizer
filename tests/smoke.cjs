// Run with: node tests/smoke.cjs
// Exercises script initialization and JSON compatibility without network or a browser.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

class Element {
  constructor() {
    this.dataset = {};
    this.style = {};
    this.classList = { add() {}, remove() {}, toggle() {} };
    this.parentElement = { hidden: false };
    this.isConnected = true;
    this.children = [];
  }
  addEventListener() {}
  setAttribute() {}
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children; }
  insertAdjacentHTML() {}
  querySelectorAll() { return []; }
  querySelector() { return new Element(); }
  remove() {}
  focus() {}
  click() {}
  matches() { return false; }
  closest() { return null; }
  getClientRects() { return [1]; }
}

const elements = new Map();
const document = {
  activeElement: new Element(),
  querySelector(selector) {
    if (!elements.has(selector)) elements.set(selector, new Element());
    return elements.get(selector);
  },
  querySelectorAll() { return []; },
  createElement() { return new Element(); },
  addEventListener() {}
};
const saved = new Map();
const context = vm.createContext({
  document,
  window: {},
  location: { origin: 'http://localhost:8000' },
  localStorage: {
    getItem: key => saved.get(key) || null,
    setItem: (key, value) => saved.set(key, value)
  },
  URL,
  Blob,
  structuredClone,
  setTimeout() { return 1; },
  clearTimeout() {},
  setInterval() { return 1; },
  clearInterval() {},
  confirm: () => true,
  console
});

const html = fs.readFileSync(path.join(__dirname, '../dist/index.html'), 'utf8');
const scripts = [...html.matchAll(/<script src="([^"]+\.js)"><\/script>/g)].map(match => match[1]);
for (const script of scripts) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../dist', script), 'utf8'), context, { filename: script });
}

const actualHooks = vm.runInContext('renderHooks.map(fn => fn.name).join(",")', context);
assert.equal(actualHooks, 'renderTrackMenus,renderPlaylistEditing,renderKeyboardTargets,renderFolders,updatePlaybackIndicators');

vm.runInContext(`
  state.tags = ['Combate'];
  state.folders = [{id: 'folder1', name: 'Campanha'}];
  state.playlists = [{id:'playlist1', name:'Batalhas', folderId:'folder1', tracks:[{
    id:'track1', title:'Dragão', videoId:'abcdefghijk', url:'https://youtu.be/abcdefghijk',
    artist:'YouTube', tags:['Combate'], remix:{loops:[{name:'Clímax',start:10,end:30}],smooth:true,fadeSeconds:2}
  }]}];
  state.sidebarOrder = {root:['folder:folder1'], 'folder:folder1':['playlist:playlist1']};
  state.activePlaylist = 'playlist1';
  save();
`, context);
const persisted = JSON.parse(saved.get('mesa-sonora-v1'));
const backup = JSON.parse(JSON.stringify({ version: 1, data: persisted }));
assert.equal(backup.data.playlists[0].tracks[0].remix.loops[0].name, 'Clímax');
assert.deepEqual(backup.data.playlists[0].tracks[0].tags, ['Combate']);
assert.equal(backup.data.playlists[0].folderId, 'folder1');
assert.deepEqual(backup.data.sidebarOrder['folder:folder1'], ['playlist:playlist1']);
assert.equal(vm.runInContext("sidebarOrders()['folder:folder1'][0]", context), 'playlist:playlist1');

// Import through the same handler as the file input and confirm the dialog.
context.backupText = JSON.stringify(backup);
(async () => {
  vm.runInContext("state.tags = ['Outro']; state.playlists = [];", context);
  await vm.runInContext("$('#importFile').onchange({target:{files:[{text:async()=>backupText}],value:''}})", context);
  const submit = vm.runInContext("$('.modal').onsubmit", context);
  assert.equal(typeof submit, 'function', 'O backup deve abrir uma confirmação.');
  submit({ preventDefault() {} });
  const restored = JSON.parse(saved.get('mesa-sonora-v1'));
  assert.deepEqual(restored.tags, ['Combate']);
  assert.equal(restored.playlists[0].tracks[0].remix.fadeSeconds, 2);
  assert.equal(restored.playlists[0].folderId, 'folder1');
  assert.deepEqual(restored.sidebarOrder.root, ['folder:folder1']);
  vm.runInContext(`
    state.playlists[0].tracks.push({id:'track2', title:'Chuva', videoId:'12345678901', tags:[]});
    state.transition = false;
    apiReady = true;
    playerA = { setVolume(){}, loadVideoById(video){ this.loaded = video.videoId; }, getPlayerState(){ return 2; } };
    playerB = { setVolume(){}, loadVideoById(){}, getPlayerState(){ return 2; } };
    activePlayer = 'a';
    playTrack('track1');
    next();
  `, context);
  assert.equal(vm.runInContext('state.current', context), 'track2');
  assert.equal(vm.runInContext('playerA.loaded', context), '12345678901');
  vm.runInContext('previous()', context);
  assert.equal(vm.runInContext('state.current', context), 'track1');
  console.log(`OK: ${scripts.length} scripts carregados; renderização e restauração do backup verificadas.`);
})().catch(error => { console.error(error); process.exitCode = 1; });
