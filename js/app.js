// Mordsrätsel – Krimi-Logikrätsel zu zweit
import { PUZZLES } from './puzzles.js';
import { icon } from './icons.js';
import { Store, Room, makeId } from './sync.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// ---------------------------------------------------------------- Daten
const CHARS = {
  adelheid: { name: 'Adelheid', role: 'Gräfin', icon: 'crown', color: '#9b6fd6' },
  bruno: { name: 'Bruno', role: 'Butler', icon: 'bell', color: '#8b5e3c' },
  clara: { name: 'Clara', role: 'Köchin', icon: 'chef-hat', color: '#e5774f' },
  dietrich: { name: 'Dietrich', role: 'Hausarzt', icon: 'stethoscope', color: '#2fa79b' },
  emil: { name: 'Emil', role: 'Gärtner', icon: 'shovel', color: '#5fae3f' },
  fiona: { name: 'Fiona', role: 'Pianistin', icon: 'music-notes', color: '#de4f74' },
  gustav: { name: 'Gustav', role: 'Kapitän', icon: 'anchor', color: '#3f7fd6' },
  hanna: { name: 'Hanna', role: 'Reporterin', icon: 'newspaper-clipping', color: '#d9a531' },
  opfer: { name: 'Opfer', role: 'Opfer', icon: 'skull', color: '#4b5366' },
};
const OBJECTS = {
  chair: { name: 'Stuhl', icon: 'chair', occ: true },
  bed: { name: 'Bett', icon: 'bed', occ: true },
  carpet: { name: 'Teppich', icon: 'rug', occ: true },
  table: { name: 'Tisch', icon: 'table' },
  plant: { name: 'Pflanze', icon: 'potted-plant' },
  shelf: { name: 'Bücherregal', icon: 'books' },
  piano: { name: 'Klavier', icon: 'piano-keys' },
  barrel: { name: 'Weinfass', icon: 'barrel' },
  stove: { name: 'Herd', icon: 'oven' },
};
const TIERS = ['', 'Leicht', 'Mittel', 'Schwer', 'Meisterhaft'];
const PLAYER_COLORS = ['#e2b65c', '#4fc3e8', '#ef6f9a', '#7bd66b', '#a98bff', '#ff9356'];
const NAME_POOL = ['Spürnase', 'Adlerauge', 'Schnüffler', 'Fuchs', 'Eule', 'Luchs', 'Wiesel', 'Dachs'];
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const P_BY_ID = new Map(PUZZLES.map((p) => [p.id, p]));
const CLIENT_ID = makeId();

// ---------------------------------------------------------------- Profil
function loadProfile() {
  try {
    const p = JSON.parse(localStorage.getItem('mr.profile') || 'null');
    if (p && p.name && p.color) return p;
  } catch {}
  return {
    name: NAME_POOL[Math.floor(Math.random() * NAME_POOL.length)],
    color: PLAYER_COLORS[Math.floor(Math.random() * PLAYER_COLORS.length)],
    fresh: true,
  };
}
let profile = loadProfile();
function saveProfile() {
  delete profile.fresh;
  localStorage.setItem('mr.profile', JSON.stringify(profile));
  if (ctx?.room) ctx.room.setMe({ id: CLIENT_ID, name: profile.name, color: profile.color });
}
function recentRooms() {
  try {
    return JSON.parse(localStorage.getItem('mr.recent') || '[]');
  } catch {
    return [];
  }
}
function rememberRoom(code) {
  const list = [code, ...recentRooms().filter((c) => c !== code)].slice(0, 4);
  localStorage.setItem('mr.recent', JSON.stringify(list));
}

// ---------------------------------------------------------------- Zustand
let ctx = null; // { kind: 'solo' | 'room', code, store, room }
const view = { pid: null };
const ui = {
  armed: null,
  cursor: -1,
  kbd: false,
  undo: [],
  lastCheck: '',
  accusePid: null,
  winShown: new Set(),
  cellCache: [],
  boardPid: null,
};

const app = $('#app');

function puzzleState(pid) {
  const st = ctx.store;
  const P = P_BY_ID.get(pid);
  const N = P.size;
  const pos = P.people.map((_, i) => st.get(`${pid}:pos:${i}`, -1));
  const marks = new Set();
  for (let c = 0; c < N * N; c++) if (st.get(`${pid}:x:${c}`)) marks.add(c);
  const struck = new Set();
  P.clues.forEach((_, i) => st.get(`${pid}:cl:${i}`) && struck.add(i));
  const hints = new Set();
  P.people.forEach((_, i) => st.get(`${pid}:hint:${i}`) && hints.add(i));
  return {
    pos,
    marks,
    struck,
    hints,
    start: st.get(`${pid}:start`),
    solved: st.get(`${pid}:solved`),
    wrong: st.get(`${pid}:wrong`),
  };
}

const isBlocked = (P, c) => !!P.obj[c] && !OBJECTS[P.obj[c]].occ;
const charOf = (P, i) => CHARS[P.people[i]];
const personName = (P, i) => (P.people[i] === 'opfer' ? 'das Opfer' : CHARS[P.people[i]].name);
const fmtTime = (ms) => {
  if (!ms || ms < 0) return '0:00';
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
};

// ---------------------------------------------------------------- Hilfen UI
function toast(html, kind = '') {
  const el = document.createElement('div');
  el.className = 'toast ' + kind;
  el.innerHTML = html;
  $('#toasts').appendChild(el);
  requestAnimationFrame(() => el.classList.add('in'));
  setTimeout(() => {
    el.classList.remove('in');
    setTimeout(() => el.remove(), 400);
  }, 3400);
}

function modal(html, { onClose, cls = '', dismissable = true } = {}) {
  const root = $('#modal-root');
  const wrap = document.createElement('div');
  wrap.className = 'modal-wrap';
  wrap.innerHTML = `<div class="modal ${cls}" role="dialog" aria-modal="true">${dismissable ? `<button class="modal-x" aria-label="Schließen">${icon('x')}</button>` : ''}${html}</div>`;
  root.appendChild(wrap);
  requestAnimationFrame(() => wrap.classList.add('in'));
  const close = () => {
    if (!wrap.isConnected) return;
    wrap.classList.remove('in');
    setTimeout(() => wrap.remove(), 250);
    onClose && onClose();
  };
  if (dismissable) {
    wrap.addEventListener('click', (e) => e.target === wrap && close());
    $('.modal-x', wrap).onclick = close;
  }
  wrap._close = close;
  return { el: wrap, close };
}
function closeAllModals() {
  $$('#modal-root .modal-wrap').forEach((m) => m._close && m._close());
}

const portrait = (key) => `<img class="pt" src="assets/p/${key}.svg" alt="" draggable="false" decoding="async">`;
function avatarHTML(key, cls = '') {
  const ch = CHARS[key];
  return `<span class="av ${key === 'opfer' ? 'victim' : ''} ${cls}" style="--c:${ch.color}">${portrait(key)}</span>`;
}
function playerDot(p, cls = '') {
  return `<span class="pdot ${cls}" style="--pc:${esc(p.color)}" title="${esc(p.name)}">${esc((p.name || '?').slice(0, 1).toUpperCase())}</span>`;
}
function tierHTML(t) {
  let s = '';
  for (let i = 1; i <= 4; i++) s += `<i class="${i <= t ? 'on' : ''}">${icon('magnifying-glass')}</i>`;
  return `<span class="tier t${t}" title="${TIERS[t]}">${s}<b>${TIERS[t]}</b></span>`;
}

// ---------------------------------------------------------------- Konfetti
function confetti() {
  const cv = $('#confetti');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = innerWidth * dpr;
  cv.height = innerHeight * dpr;
  const g = cv.getContext('2d');
  g.scale(dpr, dpr);
  const cols = ['#e2b65c', '#ef6f9a', '#4fc3e8', '#7bd66b', '#ffffff', '#a98bff', '#e0525a'];
  const parts = Array.from({ length: 160 }, () => ({
    x: innerWidth / 2 + (Math.random() - 0.5) * 120,
    y: innerHeight * 0.35,
    vx: (Math.random() - 0.5) * 14,
    vy: -Math.random() * 14 - 4,
    r: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.3,
    w: 6 + Math.random() * 6,
    h: 4 + Math.random() * 4,
    c: cols[Math.floor(Math.random() * cols.length)],
  }));
  const t0 = performance.now();
  cv.style.display = 'block';
  (function frame(t) {
    g.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of parts) {
      p.vy += 0.35;
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.r += p.vr;
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.r);
      g.fillStyle = p.c;
      g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      g.restore();
    }
    if (t - t0 < 3200) requestAnimationFrame(frame);
    else {
      g.clearRect(0, 0, innerWidth, innerHeight);
      cv.style.display = 'none';
    }
  })(t0);
}

// ---------------------------------------------------------------- Routing
function newCode() {
  let s = '';
  const a = new Uint32Array(5);
  crypto.getRandomValues(a);
  for (const x of a) s += CODE_CHARS[x % CODE_CHARS.length];
  return s;
}
function cleanCode(s) {
  return String(s || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8);
}
function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (parts[0] === 'raum' && cleanCode(parts[1]).length >= 4) enterRoom(cleanCode(parts[1]));
  else if (parts[0] === 'solo') enterSolo();
  else {
    leaveCtx();
    renderHome();
  }
}
window.addEventListener('hashchange', route);

function leaveCtx() {
  if (!ctx) return;
  ctx.unsub && ctx.unsub();
  ctx.room && ctx.room.stop();
  ctx = null;
  view.pid = null;
  ui.armed = null;
  ui.undo = [];
  closeAllModals();
}

function enterSolo() {
  if (ctx?.kind === 'solo') return renderCtx();
  leaveCtx();
  const store = new Store(CLIENT_ID, 'mr.solo');
  ctx = { kind: 'solo', store };
  ctx.unsub = store.subscribe(onStoreChange);
  view.pid = store.get('cur', null);
  renderCtx();
}

function enterRoom(code) {
  if (ctx?.kind === 'room' && ctx.code === code) return renderCtx();
  leaveCtx();
  const store = new Store(CLIENT_ID, 'mr.room.' + code);
  const room = new Room(code, store, { id: CLIENT_ID, name: profile.name, color: profile.color });
  ctx = { kind: 'room', code, store, room };
  ctx.unsub = store.subscribe(onStoreChange);
  room.onChange = () => {
    renderPresence();
    if (view.pid) {
      renderOverlay();
      renderTray();
    }
  };
  room.onPeerJoin = (p) => toast(`${playerDot(p)} <b>${esc(p.name)}</b> ermittelt jetzt mit`, 'join');
  room.onPeerLeave = (p) => toast(`<b>${esc(p.name)}</b> hat den Raum verlassen`);
  room.start().catch(() => toast('Live-Verbindung nicht möglich – bitte Internet prüfen.', 'warn'));
  rememberRoom(code);
  view.pid = store.get('cur', null);
  renderCtx();
  if (profile.fresh) setTimeout(() => openProfile(true), 300);
}

function onStoreChange(delta, remote) {
  if (!ctx) return;
  const cur = ctx.store.get('cur', null);
  if (cur !== view.pid) {
    view.pid = cur;
    ui.armed = null;
    ui.undo = [];
    ui.cursor = -1;
    closeAllModals();
    renderCtx();
    sendCursor();
    return;
  }
  if (view.pid) {
    const wk = `${view.pid}:wrong`;
    if (delta[wk] && delta[wk][2]) {
      const w = delta[wk][2];
      const P = P_BY_ID.get(view.pid);
      const who = CHARS[P.people[w.who]]?.name || '?';
      toast(`${icon('gavel')} ${remote ? `<b>${esc(w.by)}</b> beschuldigt` : 'Du beschuldigst'} <b>${esc(who)}</b> – falsch! ${esc(who)} hat ein Alibi.`, 'warn');
    }
    updateCase();
  } else {
    renderCaseList();
  }
}

function sendCursor() {
  if (ctx?.room) ctx.room.setCursor({ pid: view.pid, cell: ui.cursor, armed: ui.armed });
}

// ---------------------------------------------------------------- Kopfzeile
function topbarHTML({ back = null, title = '' } = {}) {
  return `
  <header class="topbar">
    ${back ? `<button class="icon-btn" data-act="back" aria-label="Zurück">${icon('arrow-left')}</button>` : ''}
    <a class="brand" href="#/">${icon('detective')}<span>Mords<em>rätsel</em></span></a>
    ${title ? `<span class="tb-title">${title}</span>` : ''}
    <div class="tb-right">
      <div id="presence" class="presence"></div>
      ${ctx?.kind === 'room' ? `<button class="btn small gold" data-act="invite">${icon('users-three')}<span>Einladen</span></button>` : ''}
      <button class="icon-btn" data-act="rules" aria-label="Spielregeln">${icon('question')}</button>
    </div>
  </header>`;
}

function renderPresence() {
  const el = $('#presence');
  if (!el || !ctx) return;
  if (ctx.kind === 'solo') {
    el.innerHTML = `<button class="me-btn" data-act="profile" title="Profil">${playerDot(profile)}</button>`;
    return;
  }
  const r = ctx.room;
  const peers = [...r.peers.values()];
  const st = r.status === 'online' ? (peers.length ? 'live' : 'wait') : 'off';
  const label = st === 'live' ? 'Live' : st === 'wait' ? 'Warte auf Mitspieler' : 'Verbinde …';
  el.innerHTML = `
    <span class="net ${st}" title="${label}"><i></i><span>${label}</span></span>
    <button class="me-btn" data-act="profile" title="Dein Profil">${playerDot(profile, 'me')}</button>
    ${peers.map((p) => playerDot(p)).join('')}`;
}

function bindCommon(root) {
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const a = b.dataset.act;
    if (a === 'back') {
      if (view.pid) ctx.store.set('cur', null);
      else location.hash = '#/';
    }
    if (a === 'rules') openRules();
    if (a === 'invite') openInvite();
    if (a === 'profile') openProfile();
  });
}

// ---------------------------------------------------------------- Startseite
function renderHome() {
  const recent = recentRooms();
  app.innerHTML = `
  ${topbarHTML()}
  <main class="home">
    <section class="hero">
      <div class="hero-badge">${icon('fingerprint')}</div>
      <h1>Mords<em>rätsel</em></h1>
      <p class="tag">Mordoku-Krimirätsel zu zweit. Setzt die Verdächtigen in den Grundriss,
      kombiniert die Aussagen – und findet heraus, wer <b>allein mit dem Opfer</b> war.</p>
      <div class="lineup">${Object.keys(CHARS)
        .filter((k) => k !== 'opfer')
        .map((k) => `<span class="lu" title="${CHARS[k].name}, ${CHARS[k].role}">${avatarHTML(k)}<small>${CHARS[k].name}</small></span>`)
        .join('')}</div>
    </section>

    <section class="card start-card">
      <label class="lbl" for="nm">Dein Ermittlername</label>
      <div class="name-row">
        <input id="nm" maxlength="18" value="${esc(profile.name)}" autocomplete="off" />
        <div class="swatches">${PLAYER_COLORS.map((c) => `<button class="sw ${c === profile.color ? 'on' : ''}" style="--pc:${c}" data-col="${c}" aria-label="Farbe"></button>`).join('')}</div>
      </div>

      <button class="btn big gold" id="create">${icon('users-three')}<span>Neuen Raum eröffnen</span></button>
      <div class="join-row">
        <input id="code" placeholder="RAUMCODE" maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false" />
        <button class="btn" id="join">${icon('door-open')}<span>Beitreten</span></button>
      </div>
      ${recent.length ? `<div class="recent"><span>Zuletzt:</span>${recent.map((c) => `<a href="#/raum/${c}" class="chip-link">${icon('door-open')}${c}</a>`).join('')}</div>` : ''}
      <div class="or"><span>oder</span></div>
      <a class="btn ghost" href="#/solo">${icon('detective')}<span>Allein ermitteln</span></a>
    </section>

    <section class="features">
      <div class="feat">${icon('notebook')}<b>20 Fälle</b><span>von 4×4 „Leicht“ bis 7×7 „Meisterhaft“ – jeder mit genau einer Lösung</span></div>
      <div class="feat">${icon('share-network')}<b>Live zu zweit</b><span>Raum eröffnen, Link oder QR-Code teilen – ihr seht jeden Zug sofort</span></div>
      <div class="feat">${icon('compass')}<b>Überall</b><span>Läuft am PC, iPad und Handy – direkt im Browser, ohne Installation</span></div>
    </section>
    <footer class="foot">Icons: Phosphor Icons · Rätsel automatisch erzeugt und auf Eindeutigkeit geprüft</footer>
  </main>`;
  bindCommon(app);
  const nm = $('#nm');
  const commitName = () => {
    const v = nm.value.trim().slice(0, 18);
    if (v) {
      profile.name = v;
      saveProfile();
    }
  };
  nm.addEventListener('change', commitName);
  $$('.sw', app).forEach((b) =>
    b.addEventListener('click', () => {
      profile.color = b.dataset.col;
      commitName();
      saveProfile();
      $$('.sw', app).forEach((x) => x.classList.toggle('on', x === b));
      renderPresence();
    })
  );
  $('#create').onclick = () => {
    commitName();
    saveProfile();
    location.hash = '#/raum/' + newCode();
  };
  const join = () => {
    const c = cleanCode($('#code').value);
    if (c.length < 4) {
      toast('Bitte einen gültigen Raumcode eingeben.', 'warn');
      $('#code').focus();
      return;
    }
    commitName();
    saveProfile();
    location.hash = '#/raum/' + c;
  };
  $('#join').onclick = join;
  $('#code').addEventListener('keydown', (e) => e.key === 'Enter' && join());
  $('#code').addEventListener('input', (e) => (e.target.value = cleanCode(e.target.value)));
  renderPresence();
}

// ---------------------------------------------------------------- Fallübersicht
function renderCtx() {
  if (!ctx) return;
  window.scrollTo(0, 0);
  if (view.pid && P_BY_ID.has(view.pid)) renderCase(view.pid);
  else renderCaseList();
}

function miniBoard(P) {
  const N = P.size;
  let cells = '';
  for (let c = 0; c < N * N; c++) {
    const r = P.rooms[P.room[c]].key;
    cells += `<i class="r-${r} ${isBlocked(P, c) ? 'b' : ''}"></i>`;
  }
  return `<div class="mini" style="--n:${N}">${cells}</div>`;
}

function renderCaseList() {
  if (!ctx) return;
  const st = ctx.store;
  const isRoom = ctx.kind === 'room';
  const solvedCount = PUZZLES.filter((p) => st.get(`${p.id}:solved`)).length;
  app.innerHTML = `
  ${topbarHTML({ back: true })}
  <main class="list">
    <section class="list-head">
      <div>
        <h2>${isRoom ? 'Gemeinsame Fallakten' : 'Fallakten'}</h2>
        <p class="muted">${isRoom ? `Raum <b class="code">${ctx.code}</b> · Wählt einen Fall – ihr landet beide darin.` : 'Du ermittelst allein. Fortschritt wird auf diesem Gerät gespeichert.'}</p>
      </div>
      <div class="list-stats">
        <span class="stat">${icon('trophy')}<b>${solvedCount}</b>/${PUZZLES.length} gelöst</span>
        ${isRoom ? `<button class="btn gold" data-act="invite">${icon('qr-code')}<span>Mitspieler einladen</span></button>` : `<button class="btn" id="to-room">${icon('users-three')}<span>Zu zweit spielen</span></button>`}
      </div>
    </section>
    ${[1, 2, 3, 4]
      .map((t) => {
        const ps = PUZZLES.filter((p) => p.tier === t);
        return `<h3 class="tier-h">${tierHTML(t)}</h3>
        <section class="cases">${ps
          .map((P) => {
            const solved = st.get(`${P.id}:solved`);
            const placed = P.people.filter((_, i) => st.get(`${P.id}:pos:${i}`, -1) >= 0).length;
            const status = solved
              ? `<span class="badge ok">${icon('trophy')} gelöst · ${fmtTime(solved.t)}</span>`
              : placed
                ? `<span class="badge prog">${icon('fingerprint')} ${placed}/${P.size} gesetzt</span>`
                : `<span class="badge">${icon('lock-simple')} offen</span>`;
            return `<button class="case ${solved ? 'solved' : ''}" data-pid="${P.id}">
              ${miniBoard(P)}
              <div class="case-info">
                <span class="case-no">Fall ${String(P.id).padStart(2, '0')} · ${P.size}×${P.size}</span>
                <b class="case-title">${esc(P.title)}</b>
                <span class="case-victim">${icon('skull')} ${esc(P.victim)}</span>
                <span class="stack">${P.people.map((k) => avatarHTML(k)).join('')}</span>
                ${status}
              </div>
            </button>`;
          })
          .join('')}</section>`;
      })
      .join('')}
  </main>`;
  bindCommon(app);
  $$('.case', app).forEach((b) => (b.onclick = () => openCase(+b.dataset.pid)));
  const tr = $('#to-room');
  if (tr) tr.onclick = () => (location.hash = '#/raum/' + newCode());
  renderPresence();
}

function openCase(pid) {
  const ch = { cur: pid };
  if (!ctx.store.get(`${pid}:start`) && !ctx.store.get(`${pid}:solved`)) ch[`${pid}:start`] = Date.now();
  ctx.store.setMany(ch);
}

// ---------------------------------------------------------------- Fall-Ansicht
function prepPuzzle(P) {
  if (P._prep) return P._prep;
  const N = P.size;
  const anchors = {};
  for (let c = 0; c < N * N; c++) {
    const rm = P.room[c];
    let run = 1;
    while ((c % N) + run < N && P.room[c + run] === rm) run++;
    if (!anchors[rm] || run > anchors[rm].run) anchors[rm] = { c, run };
  }
  const labelAt = {};
  Object.entries(anchors).forEach(([rm, a]) => (labelAt[a.c] = { rm: +rm, run: a.run }));
  const objCount = {};
  P.obj.forEach((o) => o && (objCount[o] = (objCount[o] || 0) + 1));
  P._prep = { labelAt, objCount };
  return P._prep;
}

function renderCase(pid) {
  const P = P_BY_ID.get(pid);
  prepPuzzle(P);
  const s0 = puzzleState(pid);
  if (s0.solved) ui.winShown.add(pid);
  ui.cellCache = [];
  ui.boardPid = pid;
  ui.lastCheck = s0.pos.join(',');
  const N = P.size;
  let cells = '';
  for (let c = 0; c < N * N; c++) cells += `<div class="cell" data-c="${c}"></div>`;
  app.innerHTML = `
  ${topbarHTML({ back: true })}
  <main class="game">
    <section class="play">
      <div class="case-head">
        <div class="ch-left">
          <span class="case-no">Fall ${String(P.id).padStart(2, '0')} · ${N}×${N}</span>
          <h2>${esc(P.title)}</h2>
          <p class="intro">${icon('skull')} <b>${esc(P.victim)}</b> ist tot. ${esc(P.intro)}</p>
        </div>
        <div class="ch-right">
          ${tierHTML(P.tier)}
          <span class="timer" id="timer">${icon('timer')}<b>0:00</b></span>
        </div>
      </div>
      <div class="board-top">
        <span id="hintline" class="hintline"></span>
        <span class="compass" title="Norden ist oben">${icon('compass')}<b>N</b>↑</span>
      </div>
      <div class="board-wrap">
        <div class="board" id="board" style="--n:${N}">${cells}<div class="overlay" id="overlay"></div></div>
      </div>
      <div class="tray" id="tray"></div>
      <div class="tools">
        <button class="tool" data-tool="undo">${icon('arrow-counter-clockwise')}<span>Rückgängig</span></button>
        <button class="tool" data-tool="hint">${icon('lightbulb')}<span>Tipp</span></button>
        <button class="tool" data-tool="reset">${icon('eraser')}<span>Neu</span></button>
        <button class="tool" data-tool="rules">${icon('question')}<span>Regeln</span></button>
      </div>
    </section>
    <aside class="side">
      <div class="dossier">
        <div class="dossier-head">
          <span>${icon('notebook')} Zeugenaussagen</span>
          <span class="stamp">Vertraulich</span>
        </div>
        <div id="clues"></div>
        <div class="rule-note">${icon('knife')} <span><b>Der Täter</b> war als einzige Person mit dem Opfer im selben Raum.</span></div>
      </div>
    </aside>
  </main>`;
  bindCommon(app);
  bindBoard();
  $$('.tool', app).forEach((b) =>
    b.addEventListener('click', () => {
      const t = b.dataset.tool;
      if (t === 'undo') doUndo();
      if (t === 'hint') confirmHint();
      if (t === 'reset') confirmReset();
      if (t === 'rules') openRules();
    })
  );
  renderPresence();
  updateCase();
}

function updateCase() {
  const pid = view.pid;
  if (!pid || ui.boardPid !== pid || !$('#board')) return;
  const P = P_BY_ID.get(pid);
  const s = puzzleState(pid);
  renderBoard(P, s);
  renderOverlay();
  renderTray(P, s);
  renderClues(P, s);
  renderHintline(P, s);
  tickTimer();
  checkCompletion(P, s);
}

function renderBoard(P, s) {
  const N = P.size;
  const prep = prepPuzzle(P);
  const occupiedRows = new Set(), occupiedCols = new Set();
  const cellPeople = {};
  s.pos.forEach((c, i) => {
    if (c < 0) return;
    (cellPeople[c] = cellPeople[c] || []).push(i);
    occupiedRows.add(Math.floor(c / N));
    occupiedCols.add(c % N);
  });
  // Konflikte: zwei Personen in derselben Reihe/Spalte
  const bad = new Set();
  s.pos.forEach((a, i) =>
    s.pos.forEach((b, j) => {
      if (i < j && a >= 0 && b >= 0 && (Math.floor(a / N) === Math.floor(b / N) || a % N === b % N)) {
        bad.add(i);
        bad.add(j);
      }
    })
  );
  const cellsEl = $$('#board .cell');
  for (let c = 0; c < N * N; c++) {
    const r = Math.floor(c / N), k = c % N;
    const rm = P.room[c];
    const key = P.rooms[rm].key;
    const obj = P.obj[c];
    const blk = isBlocked(P, c);
    const ppl = cellPeople[c] || [];
    const bt = r === 0 || P.room[c - N] !== rm;
    const bb = r === N - 1 || P.room[c + N] !== rm;
    const bl = k === 0 || P.room[c - 1] !== rm;
    const br = k === N - 1 || P.room[c + 1] !== rm;
    const shade = !ppl.length && (occupiedRows.has(r) || occupiedCols.has(k));
    const cls = ['cell', `r-${key}`, blk ? 'blk' : '', obj && !blk ? 'occ' : '', ppl.length ? 'has-tok' : '', shade ? 'shade' : '', bt ? 'wt' : '', bb ? 'wb' : '', bl ? 'wl' : '', br ? 'wr' : '', ui.armed !== null && s.pos[ui.armed] === c ? 'armed-cell' : '']
      .filter(Boolean)
      .join(' ');
    let html = '';
    const lab = prep.labelAt[c];
    if (lab) html += `<span class="rlabel" style="--run:${lab.run}">${esc(P.rooms[rm].name)}</span>`;
    if (obj) html += `<span class="obj o-${obj}" title="${OBJECTS[obj].name}">${icon(OBJECTS[obj].icon)}</span>`;
    if (s.marks.has(c) && !ppl.length) html += `<span class="mark">${icon('x')}</span>`;
    ppl.forEach((i, n) => {
      const ch = charOf(P, i);
      const v = P.people[i] === 'opfer';
      html += `<span class="tok ${v ? 'victim' : ''} ${bad.has(i) ? 'bad' : ''} ${s.hints.has(i) ? 'locked' : ''} ${ppl.length > 1 ? 'stack' + n : ''} ${ui.armed === i ? 'armed' : ''}" style="--c:${ch.color}" title="${esc(v ? 'Opfer' : ch.name)}">${portrait(P.people[i])}${s.hints.has(i) ? `<em class="lock">${icon('lightbulb')}</em>` : ''}</span>`;
    });
    const sig = cls + '|' + html;
    if (ui.cellCache[c] !== sig) {
      ui.cellCache[c] = sig;
      const el = cellsEl[c];
      el.className = cls;
      el.innerHTML = html;
      el.setAttribute('aria-label', `${P.rooms[rm].name}, Reihe ${r + 1}, Spalte ${k + 1}${obj ? ', ' + OBJECTS[obj].name : ''}${ppl.length ? ', ' + ppl.map((i) => personName(P, i)).join(', ') : ''}`);
    }
  }
  $('#board').classList.toggle('solved', !!s.solved);
}

function renderOverlay() {
  const ov = $('#overlay');
  if (!ov || !view.pid) return;
  const P = P_BY_ID.get(view.pid);
  const N = P.size;
  const place = (c) => `left:${((c % N) * 100) / N}%;top:${(Math.floor(c / N) * 100) / N}%;width:${100 / N}%;height:${100 / N}%`;
  let html = '';
  if (ctx.room) {
    for (const p of ctx.room.peers.values()) {
      if (!p.cur || p.cur.pid !== view.pid || !(p.cur.cell >= 0)) continue;
      html += `<div class="peer-cur" style="${place(p.cur.cell)};--pc:${esc(p.color)}"><span>${esc(p.name)}</span></div>`;
    }
  }
  if (ui.kbd && ui.cursor >= 0) html += `<div class="my-cur" style="${place(ui.cursor)}"></div>`;
  ov.innerHTML = html;
}

function renderTray(P, s) {
  const el = $('#tray');
  if (!el) return;
  P = P || P_BY_ID.get(view.pid);
  s = s || puzzleState(view.pid);
  const peerArm = {};
  if (ctx.room) for (const p of ctx.room.peers.values()) if (p.cur && p.cur.pid === view.pid && p.cur.armed !== null && p.cur.armed !== undefined) peerArm[p.cur.armed] = p;
  el.innerHTML = P.people
    .map((key, i) => {
      const ch = CHARS[key];
      const placed = s.pos[i] >= 0;
      const pa = peerArm[i];
      return `<button class="chip ${ui.armed === i ? 'armed' : ''} ${placed ? 'placed' : ''} ${pa ? 'peer-armed' : ''}" data-p="${i}" style="--c:${ch.color};${pa ? `--pc:${esc(pa.color)}` : ''}" ${s.solved ? 'disabled' : ''}>
        ${avatarHTML(key)}
        <span class="chip-txt"><b>${key === 'opfer' ? 'Opfer' : ch.name}</b><small>${key === 'opfer' ? esc(P.victim) : ch.role}</small></span>
        ${placed ? `<span class="chk">${icon('check-circle')}</span>` : `<span class="kbd">${i + 1}</span>`}
        ${pa ? `<span class="peer-tag">${esc(pa.name)}</span>` : ''}
      </button>`;
    })
    .join('');
  $$('.chip', el).forEach((b) =>
    b.addEventListener('click', () => {
      const i = +b.dataset.p;
      ui.armed = ui.armed === i ? null : i;
      sendCursor();
      updateCase();
    })
  );
}

function renderClues(P, s) {
  const el = $('#clues');
  if (!el) return;
  el.innerHTML = P.people
    .map((key, i) => {
      const ch = CHARS[key];
      const mine = P.clues.map((c, ci) => ({ ...c, ci })).filter((c) => c.p === i);
      const isV = key === 'opfer';
      return `<div class="suspect ${ui.armed === i ? 'armed' : ''} ${s.pos[i] >= 0 ? 'placed' : ''}">
        <button class="sus-av" data-p="${i}" aria-label="${esc(ch.name)} auswählen">${avatarHTML(key)}</button>
        <div class="sus-body">
          <div class="sus-name"><b>${isV ? esc(P.victim) : ch.name}</b><span>${isV ? 'Opfer' : ch.role}</span>${s.solved && i === P.murderer ? `<em class="culprit">${icon('knife')} Täter</em>` : ''}</div>
          <ul>${mine.length ? mine.map((c) => `<li class="clue ${s.struck.has(c.ci) ? 'done' : ''}" data-ci="${c.ci}">${c.text}</li>`).join('') : '<li class="clue none">Keine Aussage.</li>'}</ul>
        </div>
      </div>`;
    })
    .join('');
  $$('.clue[data-ci]', el).forEach((li) =>
    li.addEventListener('click', () => {
      const ci = +li.dataset.ci;
      act({ [`${view.pid}:cl:${ci}`]: s.struck.has(ci) ? 0 : 1 });
    })
  );
  $$('.sus-av', el).forEach((b) =>
    b.addEventListener('click', () => {
      const i = +b.dataset.p;
      ui.armed = ui.armed === i ? null : i;
      sendCursor();
      updateCase();
      if (ui.armed !== null && innerWidth < 900) $('#board').scrollIntoView({ behavior: 'smooth', block: 'center' });
    })
  );
}

function renderHintline(P, s) {
  const el = $('#hintline');
  if (!el) return;
  if (s.solved) {
    el.innerHTML = `${icon('trophy')} Gelöst in <b>${fmtTime(s.solved.t)}</b> – <a href="#" data-act2="replay">nochmal spielen</a>`;
    const a = $('[data-act2="replay"]', el);
    if (a) a.onclick = (e) => (e.preventDefault(), confirmReset());
  } else if (s.pos.every((c, i) => c === P.solution[i])) {
    el.innerHTML = `${icon('check-circle')} Alle stehen richtig! <button class="btn small red" id="acc-open">${icon('gavel')}<span>Anklage erheben</span></button>`;
    $('#acc-open', el).onclick = () => {
      if (accuseModal) return;
      openAccuse(P);
    };
  } else if (ui.armed !== null) {
    const nm = P.people[ui.armed] === 'opfer' ? 'Das Opfer' : CHARS[P.people[ui.armed]].name;
    el.innerHTML = `${avatarHTML(P.people[ui.armed], 'xs')} <b>${nm}</b> gewählt – tippe auf ein Feld${s.pos[ui.armed] >= 0 ? ' (eigenes Feld = entfernen)' : ''}`;
  } else {
    el.innerHTML = `${icon('cursor-click')} Person wählen → Feld antippen · <span class="nw">leeres Feld = ${icon('x', 'xmark')}</span>`;
  }
}

function tickTimer() {
  const el = $('#timer b');
  if (!el || !view.pid) return;
  const s = { start: ctx.store.get(`${view.pid}:start`), solved: ctx.store.get(`${view.pid}:solved`) };
  el.textContent = s.solved ? fmtTime(s.solved.t) : s.start ? fmtTime(Date.now() - s.start) : '0:00';
}
setInterval(tickTimer, 1000);

// ---------------------------------------------------------------- Aktionen
function act(changes, { undoable = true } = {}) {
  const st = ctx.store;
  const prev = {};
  for (const k of Object.keys(changes)) prev[k] = st.get(k, null);
  const delta = st.setMany(changes);
  const keys = Object.keys(delta);
  if (undoable && keys.length) {
    const p = {};
    keys.forEach((k) => (p[k] = prev[k]));
    ui.undo.push(p);
    if (ui.undo.length > 300) ui.undo.shift();
  }
}
function doUndo() {
  const prev = ui.undo.pop();
  if (!prev) return toast('Nichts zum Rückgängigmachen.');
  // Tipp-gesicherte Positionen bleiben stehen
  const pid = view.pid;
  const s = puzzleState(pid);
  const filtered = {};
  for (const [k, v] of Object.entries(prev)) {
    const m = k.match(/^\d+:pos:(\d+)$/);
    if (m && s.hints.has(+m[1])) continue;
    filtered[k] = v;
  }
  ctx.store.setMany(filtered);
}

function startKey(pid, s, ch) {
  if (!s.start) ch[`${pid}:start`] = Date.now();
  return ch;
}

function shake(c) {
  const el = $$('#board .cell')[c];
  if (!el) return;
  el.classList.remove('shake');
  void el.offsetWidth;
  el.classList.add('shake');
  setTimeout(() => el.classList.remove('shake'), 500);
}
function flash(c) {
  const el = $$('#board .cell')[c];
  if (!el) return;
  el.classList.add('flash');
  setTimeout(() => el.classList.remove('flash'), 1600);
}

function placePerson(pid, i, c) {
  const P = P_BY_ID.get(pid);
  const s = puzzleState(pid);
  if (isBlocked(P, c)) {
    shake(c);
    const o = OBJECTS[P.obj[c]];
    toast(`${icon(o.icon)} Dort steht ${['plant'].includes(P.obj[c]) ? 'eine' : 'ein'} ${o.name} – da kann niemand stehen.`, 'warn');
    return false;
  }
  const ch = {};
  for (let j = 0; j < s.pos.length; j++) {
    if (j !== i && s.pos[j] === c) {
      if (s.hints.has(j)) {
        shake(c);
        toast('Dieses Feld ist durch einen Tipp gesichert.', 'warn');
        return false;
      }
      ch[`${pid}:pos:${j}`] = -1;
    }
  }
  ch[`${pid}:pos:${i}`] = c;
  if (s.marks.has(c)) ch[`${pid}:x:${c}`] = 0;
  act(startKey(pid, s, ch));
  return true;
}

function onCellTap(c) {
  const pid = view.pid;
  const P = P_BY_ID.get(pid);
  const s = puzzleState(pid);
  ui.cursor = c;
  if (s.solved) {
    sendCursor();
    return;
  }
  const here = s.pos.map((pc, i) => (pc === c ? i : -1)).filter((i) => i >= 0);
  if (ui.armed !== null) {
    const a = ui.armed;
    if (s.hints.has(a)) {
      toast('Diese Person ist durch einen Tipp gesichert.', 'warn');
      ui.armed = null;
    } else if (s.pos[a] === c) {
      act({ [`${pid}:pos:${a}`]: -1 });
      ui.armed = null;
    } else if (placePerson(pid, a, c)) {
      ui.armed = null;
    }
  } else if (here.length) {
    const i = here[here.length - 1];
    if (s.hints.has(i)) toast(`${CHARS[P.people[i]].name === 'Opfer' ? 'Das Opfer' : CHARS[P.people[i]].name} ist durch einen Tipp gesichert.`);
    else ui.armed = i;
  } else if (!isBlocked(P, c)) {
    act(startKey(pid, s, { [`${pid}:x:${c}`]: s.marks.has(c) ? 0 : 1 }));
  } else {
    shake(c);
  }
  sendCursor();
  updateCase();
}

function toggleMark(c) {
  const pid = view.pid;
  const P = P_BY_ID.get(pid);
  const s = puzzleState(pid);
  if (s.solved || isBlocked(P, c) || s.pos.includes(c)) return;
  act(startKey(pid, s, { [`${pid}:x:${c}`]: s.marks.has(c) ? 0 : 1 }));
}

function eraseAt(c) {
  const pid = view.pid;
  const s = puzzleState(pid);
  if (s.solved) return;
  const ch = {};
  s.pos.forEach((pc, i) => pc === c && !s.hints.has(i) && (ch[`${pid}:pos:${i}`] = -1));
  if (s.marks.has(c)) ch[`${pid}:x:${c}`] = 0;
  act(ch);
}

function bindBoard() {
  const board = $('#board');
  board.addEventListener('click', (e) => {
    const cell = e.target.closest('.cell');
    if (!cell) return;
    ui.kbd = false;
    onCellTap(+cell.dataset.c);
  });
  board.addEventListener('contextmenu', (e) => {
    const cell = e.target.closest('.cell');
    if (!cell) return;
    e.preventDefault();
    toggleMark(+cell.dataset.c);
  });
  board.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const cell = e.target.closest('.cell');
    if (!cell) return;
    const c = +cell.dataset.c;
    if (c !== ui.cursor && !ui.kbd) {
      ui.cursor = c;
      sendCursor();
    }
  });
}

document.addEventListener('keydown', (e) => {
  if (!view.pid || !$('#board') || $('#modal-root .modal-wrap')) return;
  if (e.target.matches('input, textarea')) return;
  const P = P_BY_ID.get(view.pid);
  const N = P.size;
  const k = e.key;
  if ((e.metaKey || e.ctrlKey) && k.toLowerCase() === 'z') {
    e.preventDefault();
    return doUndo();
  }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const move = { ArrowUp: -N, ArrowDown: N, ArrowLeft: -1, ArrowRight: 1 }[k];
  if (move) {
    e.preventDefault();
    ui.kbd = true;
    if (ui.cursor < 0) ui.cursor = 0;
    else {
      const r = Math.floor(ui.cursor / N), c = ui.cursor % N;
      if (k === 'ArrowUp' && r > 0) ui.cursor -= N;
      if (k === 'ArrowDown' && r < N - 1) ui.cursor += N;
      if (k === 'ArrowLeft' && c > 0) ui.cursor -= 1;
      if (k === 'ArrowRight' && c < N - 1) ui.cursor += 1;
    }
    sendCursor();
    renderOverlay();
    return;
  }
  if (/^[1-9]$/.test(k) && +k <= P.people.length) {
    const i = +k - 1;
    if (ui.kbd && ui.cursor >= 0) {
      ui.armed = i;
      onCellTap(ui.cursor);
    } else {
      ui.armed = ui.armed === i ? null : i;
      sendCursor();
      updateCase();
    }
    return;
  }
  if ((k === 'x' || k === 'X' || k === ' ') && ui.cursor >= 0) {
    e.preventDefault();
    toggleMark(ui.cursor);
    return;
  }
  if ((k === 'Backspace' || k === 'Delete') && ui.cursor >= 0) {
    eraseAt(ui.cursor);
    return;
  }
  if (k === 'Enter' && ui.kbd && ui.cursor >= 0) return onCellTap(ui.cursor);
  if (k === 'Escape') {
    ui.armed = null;
    ui.kbd = false;
    sendCursor();
    updateCase();
  }
});

function confirmHint() {
  const pid = view.pid;
  const P = P_BY_ID.get(pid);
  const s = puzzleState(pid);
  if (s.solved) return;
  const todo = P.people.map((_, i) => i).filter((i) => s.pos[i] !== P.solution[i]);
  if (!todo.length) return toast('Alle stehen schon richtig!');
  const m = modal(`
    <div class="m-icon gold">${icon('lightbulb')}</div>
    <h3>Einen Tipp nehmen?</h3>
    <p>Eine Person wird an ihren richtigen Platz gesetzt und dort gesichert. Das wird beim Ergebnis vermerkt.</p>
    <div class="m-actions"><button class="btn ghost" data-m="no">Lieber selbst knobeln</button><button class="btn gold" data-m="yes">${icon('lightbulb')}<span>Tipp zeigen</span></button></div>`);
  $('[data-m="no"]', m.el).onclick = m.close;
  $('[data-m="yes"]', m.el).onclick = () => {
    m.close();
    const s2 = puzzleState(pid);
    const left = P.people.map((_, i) => i).filter((i) => s2.pos[i] !== P.solution[i]);
    // bevorzugt falsch gesetzte, sonst eine noch fehlende Person
    const wrong = left.filter((i) => s2.pos[i] >= 0);
    const pool = wrong.length ? wrong : left;
    const i = pool[Math.floor(Math.random() * pool.length)];
    const c = P.solution[i];
    const ch = { [`${pid}:pos:${i}`]: c, [`${pid}:hint:${i}`]: 1 };
    s2.pos.forEach((pc, j) => j !== i && pc === c && (ch[`${pid}:pos:${j}`] = -1));
    if (s2.marks.has(c)) ch[`${pid}:x:${c}`] = 0;
    ctx.store.setMany(startKey(pid, s2, ch));
    ui.armed = null;
    flash(c);
    toast(`${icon('lightbulb')} <b>${P.people[i] === 'opfer' ? 'Das Opfer' : CHARS[P.people[i]].name}</b> ${wrong.length ? 'stand falsch – jetzt' : 'steht'} hier.`);
  };
}

function confirmReset() {
  const pid = view.pid;
  const P = P_BY_ID.get(pid);
  const m = modal(`
    <div class="m-icon">${icon('eraser')}</div>
    <h3>Fall neu beginnen?</h3>
    <p>Alle Personen, Markierungen und Tipps ${ctx.kind === 'room' ? 'werden für euch beide' : 'werden'} gelöscht.</p>
    <div class="m-actions"><button class="btn ghost" data-m="no">Abbrechen</button><button class="btn red" data-m="yes">${icon('eraser')}<span>Neu beginnen</span></button></div>`);
  $('[data-m="no"]', m.el).onclick = m.close;
  $('[data-m="yes"]', m.el).onclick = () => {
    m.close();
    const ch = { [`${pid}:start`]: Date.now(), [`${pid}:solved`]: null, [`${pid}:wrong`]: null };
    P.people.forEach((_, i) => {
      ch[`${pid}:pos:${i}`] = -1;
      ch[`${pid}:hint:${i}`] = 0;
    });
    for (let c = 0; c < P.size * P.size; c++) if (ctx.store.get(`${pid}:x:${c}`)) ch[`${pid}:x:${c}`] = 0;
    P.clues.forEach((_, i) => ctx.store.get(`${pid}:cl:${i}`) && (ch[`${pid}:cl:${i}`] = 0));
    ctx.store.setMany(ch);
    ui.undo = [];
    ui.winShown.delete(pid);
    ui.armed = null;
    updateCase();
  };
}

// ---------------------------------------------------------------- Lösung & Anklage
function checkCompletion(P, s) {
  const pid = P.id;
  if (s.solved) {
    if (ui.accusePid === pid) closeAccuse();
    if (!ui.winShown.has(pid)) {
      ui.winShown.add(pid);
      showWin(P, s);
    }
    return;
  }
  const all = s.pos.every((c) => c >= 0) && new Set(s.pos).size === s.pos.length;
  const correct = all && s.pos.every((c, i) => c === P.solution[i]);
  if (correct) {
    if (ui.accusePid !== pid) openAccuse(P);
    return;
  }
  if (ui.accusePid === pid) closeAccuse();
  const sig = s.pos.join(',');
  if (all && ui.lastCheck !== sig) {
    const n = s.pos.filter((c, i) => c !== P.solution[i]).length;
    toast(`${icon('magnifying-glass')} Alle gesetzt – aber <b>${n} ${n === 1 ? 'Person steht' : 'Personen stehen'}</b> noch falsch.`, 'warn');
  }
  ui.lastCheck = sig;
}

let accuseModal = null;
function openAccuse(P) {
  ui.accusePid = P.id;
  const suspects = P.people.map((k, i) => ({ k, i })).filter((x) => x.k !== 'opfer');
  accuseModal = modal(
    `
    <div class="m-icon red">${icon('gavel')}</div>
    <h3>Alle Positionen stimmen!</h3>
    <p>Jetzt die entscheidende Frage: <b>Wer war allein mit ${esc(P.victim)}?</b></p>
    <div class="accuse">${suspects
      .map(({ k, i }) => `<button class="acc" data-i="${i}">${avatarHTML(k)}<b>${CHARS[k].name}</b><small>${CHARS[k].role}</small></button>`)
      .join('')}</div>`,
    {
      cls: 'wide',
      onClose: () => {
        accuseModal = null;
      },
    }
  );
  $$('.acc', accuseModal.el).forEach(
    (b) =>
      (b.onclick = () => {
        const i = +b.dataset.i;
        const pid = P.id;
        const s = puzzleState(pid);
        if (i === P.murderer) {
          ctx.store.setMany({
            [`${pid}:solved`]: { t: Date.now() - (s.start || Date.now()), hints: s.hints.size, by: profile.name, at: Date.now() },
          });
        } else {
          b.classList.add('nope');
          b.disabled = true;
          const prev = s.wrong?.n || 0;
          ctx.store.setMany({ [`${pid}:wrong`]: { who: i, by: profile.name, n: prev + 1 } });
        }
      })
  );
}
function closeAccuse() {
  ui.accusePid = null;
  if (accuseModal) accuseModal.close();
  accuseModal = null;
}

function showWin(P, s) {
  const k = P.people[P.murderer];
  const ch = CHARS[k];
  const vRoom = P.rooms[P.room[P.solution[P.people.length - 1]]];
  const next = PUZZLES.find((p) => p.id > P.id && !ctx.store.get(`${p.id}:solved`)) || PUZZLES.find((p) => !ctx.store.get(`${p.id}:solved`));
  const m = modal(
    `
    <div class="win-burst">${avatarHTML(k, 'xl')}<span class="win-knife">${icon('knife')}</span></div>
    <h3 class="win-title">Fall gelöst!</h3>
    <p class="win-text"><b>${ch.name}</b>, ${ch.role.endsWith('in') ? 'die' : 'der'} ${ch.role}, war allein mit ${esc(P.victim)} ${esc(vRoom.in)}.</p>
    <div class="win-stats">
      <span>${icon('timer')}<b>${fmtTime(s.solved.t)}</b><small>Zeit</small></span>
      <span>${icon('lightbulb')}<b>${s.solved.hints || 0}</b><small>Tipps</small></span>
      <span>${icon('gavel')}<b>${s.wrong?.n || 0}</b><small>Fehlanklagen</small></span>
    </div>
    ${s.solved.by ? `<p class="muted small">Anklage erhoben von ${esc(s.solved.by)}</p>` : ''}
    <div class="m-actions">
      <button class="btn ghost" data-m="list">${icon('notebook')}<span>Übersicht</span></button>
      ${next ? `<button class="btn gold" data-m="next">${icon('play')}<span>Nächster Fall</span></button>` : ''}
    </div>`,
    { cls: 'win' }
  );
  confetti();
  $('[data-m="list"]', m.el).onclick = () => {
    m.close();
    ctx.store.set('cur', null);
  };
  const nb = $('[data-m="next"]', m.el);
  if (nb) nb.onclick = () => (m.close(), openCase(next.id));
}

// ---------------------------------------------------------------- Dialoge
function openRules() {
  const ob = (k) => `<span class="ro o-${k}">${icon(OBJECTS[k].icon)}</span>`;
  modal(
    `
    <div class="m-icon gold">${icon('detective')}</div>
    <h3>So wird ermittelt</h3>
    <ol class="rules">
      <li>${icon('users-three')}<span>Jede Person – auch das Opfer – steht auf <b>genau einem Feld</b>. In <b>jeder Reihe und jeder Spalte</b> steht genau eine Person.</span></li>
      <li>${icon('lock-simple')}<span>Auf ${ob('table')}${ob('plant')}${ob('shelf')}${ob('piano')}${ob('barrel')}${ob('stove')} kann niemand stehen. ${ob('chair')} Stühle, ${ob('bed')} Betten und ${ob('carpet')} Teppiche dürfen benutzt werden.</span></li>
      <li>${icon('compass')}<span><b>Direkt neben</b> heißt links, rechts, oben oder unten – nicht diagonal. Norden ist oben, Westen links.</span></li>
      <li>${icon('house')}<span><b>Allein in einem Raum</b>: niemand sonst (auch nicht das Opfer) ist in diesem Raum. <b>Nackter Boden</b>: ein Feld ganz ohne Möbel. <b>Außenwand</b>: ein Feld am Rand des Grundrisses.</span></li>
      <li>${icon('knife')}<span><b>Der Täter</b> ist die einzige Person, die mit dem Opfer im selben Raum war. Wer ist es?</span></li>
    </ol>
    <h4>Bedienung</h4>
    <ul class="controls">
      <li><b>Person wählen</b> (unten oder in den Aussagen), dann <b>Feld antippen</b>. Gesetzte Person antippen = umsetzen.</li>
      <li><b>Leeres Feld antippen</b> setzt ein ${icon('x', 'xmark')} – so schließt ihr Felder aus. Am PC auch per Rechtsklick.</li>
      <li><b>Aussage antippen</b> hakt sie ab. Tastatur: Pfeiltasten, 1–7 setzen, X markieren, Entf löschen, Strg+Z.</li>
    </ul>`,
    { cls: 'wide' }
  );
}

function roomLink() {
  return `${location.origin}${location.pathname}#/raum/${ctx.code}`;
}

let qrPromise = null;
function loadQR() {
  if (window.qrcode) return Promise.resolve(window.qrcode);
  if (!qrPromise)
    qrPromise = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js';
      s.onload = () => res(window.qrcode);
      s.onerror = () => {
        qrPromise = null;
        rej();
      };
      document.head.appendChild(s);
    });
  return qrPromise;
}

function openInvite() {
  if (ctx?.kind !== 'room') return;
  const link = roomLink();
  const m = modal(
    `
    <div class="m-icon gold">${icon('users-three')}</div>
    <h3>Mitspieler einladen</h3>
    <p>Öffne den Link auf dem zweiten Gerät – oder scanne den QR-Code mit dem Handy.</p>
    <div class="invite">
      <div class="qr" id="qr"><span class="muted">QR-Code lädt …</span></div>
      <div class="inv-right">
        <span class="lbl">Raumcode</span>
        <div class="bigcode">${ctx.code.split('').map((c) => `<i>${c}</i>`).join('')}</div>
        <div class="linkbox"><input readonly value="${esc(link)}" /><button class="btn small" id="cp">${icon('copy')}<span>Kopieren</span></button></div>
        ${navigator.share ? `<button class="btn gold" id="sh">${icon('share-network')}<span>Teilen …</span></button>` : ''}
      </div>
    </div>`,
    { cls: 'wide' }
  );
  loadQR()
    .then((qrcode) => {
      const qr = qrcode(0, 'M');
      qr.addData(link);
      qr.make();
      const el = $('#qr', m.el);
      if (el) el.innerHTML = qr.createSvgTag({ cellSize: 5, margin: 2, scalable: true });
    })
    .catch(() => {
      const el = $('#qr', m.el);
      if (el) el.innerHTML = '<span class="muted">QR-Code nicht verfügbar</span>';
    });
  $('#cp', m.el).onclick = async () => {
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      const i = $('.linkbox input', m.el);
      i.select();
      document.execCommand('copy');
    }
    toast(`${icon('check-circle')} Link kopiert`);
  };
  const sh = $('#sh', m.el);
  if (sh) sh.onclick = () => navigator.share({ title: 'Mordsrätsel – ermittle mit mir!', text: `Löse mit mir Krimirätsel! Raumcode: ${ctx.code}`, url: link }).catch(() => {});
}

function openProfile(first = false) {
  const m = modal(`
    <div class="m-icon" style="--pc:${profile.color}">${icon('user-circle')}</div>
    <h3>${first ? 'Wie heißt du, Detektiv:in?' : 'Dein Profil'}</h3>
    <p class="muted">Dein Name und deine Farbe sind für deine Mitspieler sichtbar.</p>
    <input id="pn" class="field" maxlength="18" value="${esc(profile.name)}" autocomplete="off" />
    <div class="swatches center">${PLAYER_COLORS.map((c) => `<button class="sw ${c === profile.color ? 'on' : ''}" style="--pc:${c}" data-col="${c}" aria-label="Farbe"></button>`).join('')}</div>
    <div class="m-actions"><button class="btn gold" id="ps">${icon('check-circle')}<span>Los geht's</span></button></div>`);
  let col = profile.color;
  $$('.sw', m.el).forEach(
    (b) =>
      (b.onclick = () => {
        col = b.dataset.col;
        $$('.sw', m.el).forEach((x) => x.classList.toggle('on', x === b));
      })
  );
  const save = () => {
    const v = $('#pn', m.el).value.trim().slice(0, 18);
    if (v) profile.name = v;
    profile.color = col;
    saveProfile();
    renderPresence();
    m.close();
  };
  $('#ps', m.el).onclick = save;
  $('#pn', m.el).addEventListener('keydown', (e) => e.key === 'Enter' && save());
  if (innerWidth > 700) setTimeout(() => $('#pn', m.el)?.select(), 50);
}

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  const all = $$('#modal-root .modal-wrap');
  const top = all[all.length - 1];
  if (top && top._close && $('.modal-x', top)) top._close();
});

// ---------------------------------------------------------------- Start
route();
