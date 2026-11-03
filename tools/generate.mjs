// Mordsrätsel – Rätsel-Generator
// Erzeugt 20 Krimi-Logikrätsel mit garantiert eindeutiger Lösung.
// Aufruf: node tools/generate.mjs  ->  schreibt js/puzzles.js
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

// ---------- Zufall ----------
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let R = rng(1);
const rnd = (n) => Math.floor(R() * n);
const pick = (arr) => arr[rnd(arr.length)];
const shuffle = (arr) => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = rnd(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const weighted = (items, w) => {
  const total = items.reduce((s, it) => s + w(it), 0);
  if (total <= 0) return null;
  let x = R() * total;
  for (const it of items) {
    x -= w(it);
    if (x <= 0) return it;
  }
  return items[items.length - 1];
};

// ---------- Spielwelt ----------
const OBJ = {
  chair: { occ: true, indef: 'einem Stuhl', def: 'dem Stuhl' },
  bed: { occ: true, indef: 'einem Bett', def: 'dem Bett' },
  carpet: { occ: true },
  table: { occ: false, indef: 'einem Tisch', def: 'dem Tisch' },
  plant: { occ: false, indef: 'einer Pflanze', def: 'der Pflanze' },
  shelf: { occ: false, indef: 'einem Bücherregal', def: 'dem Bücherregal' },
  piano: { occ: false, indef: 'einem Klavier', def: 'dem Klavier' },
  barrel: { occ: false, indef: 'einem Weinfass', def: 'dem Weinfass' },
  stove: { occ: false, indef: 'einem Herd', def: 'dem Herd' },
};

const ROOMS = [
  { key: 'kueche', name: 'Küche', in: 'in der Küche', objs: { stove: 3, table: 2, chair: 2, plant: 1 } },
  { key: 'esszimmer', name: 'Esszimmer', in: 'im Esszimmer', objs: { table: 3, chair: 3, carpet: 1, plant: 1 } },
  { key: 'salon', name: 'Salon', in: 'im Salon', objs: { carpet: 3, chair: 2, plant: 2, piano: 1 } },
  { key: 'bibliothek', name: 'Bibliothek', in: 'in der Bibliothek', objs: { shelf: 4, chair: 2, carpet: 1, table: 1 } },
  { key: 'musikzimmer', name: 'Musikzimmer', in: 'im Musikzimmer', objs: { piano: 3, chair: 2, carpet: 2, plant: 1 } },
  { key: 'schlafzimmer', name: 'Schlafzimmer', in: 'im Schlafzimmer', objs: { bed: 4, carpet: 2, shelf: 1, plant: 1 } },
  { key: 'gaestezimmer', name: 'Gästezimmer', in: 'im Gästezimmer', objs: { bed: 3, chair: 2, plant: 1 } },
  { key: 'weinkeller', name: 'Weinkeller', in: 'im Weinkeller', objs: { barrel: 4, shelf: 2, chair: 1 } },
  { key: 'wintergarten', name: 'Wintergarten', in: 'im Wintergarten', objs: { plant: 4, chair: 2, table: 1 } },
  { key: 'arbeitszimmer', name: 'Arbeitszimmer', in: 'im Arbeitszimmer', objs: { table: 2, shelf: 2, chair: 2, carpet: 1 } },
  { key: 'halle', name: 'Eingangshalle', in: 'in der Eingangshalle', objs: { carpet: 3, plant: 2, chair: 1 } },
  { key: 'terrasse', name: 'Terrasse', in: 'auf der Terrasse', objs: { plant: 3, chair: 3, table: 2 } },
];

const SUSPECTS = ['adelheid', 'bruno', 'clara', 'dietrich', 'emil', 'fiona', 'gustav', 'hanna'];
const NAMES = {
  adelheid: 'Adelheid', bruno: 'Bruno', clara: 'Clara', dietrich: 'Dietrich',
  emil: 'Emil', fiona: 'Fiona', gustav: 'Gustav', hanna: 'Hanna', opfer: 'Das Opfer',
};

// 20 Fälle: Größe, Stufe (1 leicht … 4 meisterhaft), Titel, Opfer, Einleitung
const CASES = [
  [4, 1, 'Tod beim Tee', 'Baron Kuno von Falkenstein', 'Der Baron bat zum Fünf-Uhr-Tee. Um halb sechs war er tot.'],
  [4, 1, 'Die kalte Suppe', 'Tante Mathilde', 'Tante Mathilde wollte ihr Testament ändern – morgen früh.'],
  [4, 1, 'Schach dem Grafen', 'Graf Leopold', 'Die Schachpartie war nie beendet worden. Der Graf auch nicht.'],
  [5, 1, 'Das letzte Lied', 'Notar Brenner', 'Der Notar kam, um ein Dokument zu beglaubigen. Er ging nie wieder.'],
  [4, 2, 'Ein Schuss im Regen', 'Direktor Steinmetz', 'Ein Knall, übertönt vom Gewitter. Drei Gäste, ein Toter.'],
  [4, 2, 'Mord im Wintergarten', 'Lady Rosamund', 'Zwischen Orchideen fand man Lady Rosamund – leblos.'],
  [5, 2, 'Der vergiftete Wein', 'Oberst Hagedorn', 'Ein Jahrgang 1921, ein letzter Schluck, ein stilles Ende.'],
  [5, 2, 'Nebel über Rabenhorst', 'Madame Lavalle', 'Der Nebel war so dicht, dass niemand das Haus verlassen konnte.'],
  [5, 2, 'Die verschwundene Perle', 'Professor Kranich', 'Die Perle ist fort – und der Professor, der sie bewachte, tot.'],
  [6, 2, 'Gewitternacht', 'Bankier Rothe', 'Die Brücke ist überflutet. Der Mörder ist noch im Haus.'],
  [6, 2, 'Der stumme Diener', 'Konsul Wendelin', 'Der Konsul hatte Feinde. Fünf davon saßen beim Dinner.'],
  [5, 3, 'Mitternacht im Keller', 'Fürst Albrecht', 'Punkt zwölf erlosch das Licht. Als es wieder anging …'],
  [5, 3, 'Das Testament', 'Witwe Engelhardt', 'Alle Erben sind im Haus. Einer von ihnen konnte nicht warten.'],
  [6, 3, 'Tod auf Gut Lindenhof', 'Baronin Isolde', 'Ein Jagdwochenende, das niemand vergessen wird.'],
  [6, 3, 'Die Maskerade', 'Herr Pfeffer', 'Hinter jeder Maske ein Motiv. Hinter einer ein Mörder.'],
  [6, 3, 'Der Fluch der Bibliothek', 'Kunsthändler Moreau', 'Ein seltenes Buch, ein falsches Wort, ein tödlicher Streit.'],
  [7, 3, 'Der Kronleuchter', 'Sir Archibald', 'Sechs Gäste, ein Ballsaal-Wochenende und ein gefallener Gastgeber.'],
  [6, 4, 'Schwarzer Kaffee', 'Frau Doktor Seidel', 'Der Kaffee war stark. Das Gift darin stärker.'],
  [7, 4, 'Die Nacht der Gräfin', 'Herzog Maximilian', 'Der Herzog hatte zur Verlobung geladen. Gefeiert wurde nicht.'],
  [7, 4, 'Der perfekte Mord', 'Onkel Ferdinand', 'Onkel Ferdinand prahlte, er sei unangreifbar. Er irrte sich.'],
];

// ---------- Layout ----------
function makeLayout(N) {
  const K = N; // Anzahl Räume
  const minSize = N === 4 ? 2 : 3;
  for (let attempt = 0; attempt < 500; attempt++) {
    const room = new Array(N * N).fill(-1);
    const seeds = shuffle([...Array(N * N).keys()]).slice(0, K);
    const sizes = new Array(K).fill(1);
    seeds.forEach((c, i) => (room[c] = i));
    let left = N * N - K;
    let guard = 0;
    while (left > 0 && guard++ < 10000) {
      // kleinere Räume wachsen bevorzugt
      const ri = weighted([...Array(K).keys()], (i) => 1 / (sizes[i] * sizes[i]));
      const front = [];
      for (let c = 0; c < N * N; c++) {
        if (room[c] !== ri) continue;
        for (const nb of neigh(N, c)) if (room[nb] === -1) front.push(nb);
      }
      if (!front.length) continue;
      const c = pick(front);
      room[c] = ri;
      sizes[ri]++;
      left--;
    }
    if (left > 0) continue;
    if (Math.min(...sizes) < minSize) continue;
    if (Math.max(...sizes) > Math.ceil(((N * N) / K) * 1.7)) continue;
    return room;
  }
  throw new Error('layout failed');
}

function neigh(N, c) {
  const r = Math.floor(c / N), k = c % N, out = [];
  if (r > 0) out.push(c - N);
  if (r < N - 1) out.push(c + N);
  if (k > 0) out.push(c - 1);
  if (k < N - 1) out.push(c + 1);
  return out;
}

function makeObjects(N, room, roomTypes) {
  for (let attempt = 0; attempt < 500; attempt++) {
    const obj = new Array(N * N).fill(null);
    for (let c = 0; c < N * N; c++) {
      if (R() < 0.5) {
        const t = ROOMS[roomTypes[room[c]]];
        const keys = Object.keys(t.objs);
        obj[c] = weighted(keys, (k) => t.objs[k]);
      }
    }
    const blocked = (c) => obj[c] && !OBJ[obj[c]].occ;
    let ok = true;
    let nBlocked = 0;
    for (let i = 0; i < N && ok; i++) {
      let rf = 0, cf = 0;
      for (let j = 0; j < N; j++) {
        if (!blocked(i * N + j)) rf++;
        if (!blocked(j * N + i)) cf++;
      }
      if (rf < 2 || cf < 2) ok = false;
    }
    for (let c = 0; c < N * N; c++) if (blocked(c)) nBlocked++;
    if (!ok) continue;
    if (nBlocked < N * N * 0.14 || nBlocked > N * N * 0.3) continue;
    // jeder Raum braucht freie Felder
    const roomFree = {};
    for (let c = 0; c < N * N; c++) if (!blocked(c)) roomFree[room[c]] = (roomFree[room[c]] || 0) + 1;
    if (Object.keys(roomFree).length < N) continue;
    // ein paar betretbare Möbel sollte es geben
    const occCount = obj.filter((o) => o && OBJ[o].occ).length;
    if (occCount < N - 1) continue;
    return obj;
  }
  throw new Error('objects failed');
}

// ---------- Hinweise ----------
// Personen 0..M-2 = Verdächtige, M-1 = Opfer
function cellInfo(P, c) {
  return { r: Math.floor(c / P.N), k: c % P.N, room: P.room[c], obj: P.obj[c] };
}

function unaryHolds(P, cl, c) {
  const i = cellInfo(P, c);
  switch (cl.k) {
    case 'inRoom': return i.room === cl.room;
    case 'notInRoom': return i.room !== cl.room;
    case 'onObj': return i.obj === cl.obj;
    case 'onFloor': return i.obj === null;
    case 'nextTo': return neigh(P.N, c).some((nb) => P.obj[nb] === cl.obj);
    case 'wall': return i.r === 0 || i.k === 0 || i.r === P.N - 1 || i.k === P.N - 1;
  }
  throw new Error('unknown unary ' + cl.k);
}
const UNARY = new Set(['inRoom', 'notInRoom', 'onObj', 'onFloor', 'nextTo', 'wall']);
const BINARY = new Set(['sameRoom', 'north', 'south', 'west', 'east']);

function binaryHolds(P, cl, ca, cb) {
  const a = cellInfo(P, ca), b = cellInfo(P, cb);
  switch (cl.k) {
    case 'sameRoom': return a.room === b.room;
    case 'north': return a.r < b.r;
    case 'south': return a.r > b.r;
    case 'west': return a.k < b.k;
    case 'east': return a.k > b.k;
  }
  throw new Error('unknown binary ' + cl.k);
}

function clueHolds(P, cl, assign) {
  if (UNARY.has(cl.k)) return unaryHolds(P, cl, assign[cl.p]);
  if (BINARY.has(cl.k)) return binaryHolds(P, cl, assign[cl.p], assign[cl.q]);
  if (cl.k === 'alone') {
    const rm = P.room[assign[cl.p]];
    return assign.every((c, j) => j === cl.p || P.room[c] !== rm);
  }
  throw new Error('unknown ' + cl.k);
}

function candidateClues(P, sol) {
  const M = sol.length, out = [];
  const V = M - 1;
  const murderer = P.murderer;
  for (let p = 0; p < M; p++) {
    const c = sol[p];
    const i = cellInfo(P, c);
    out.push({ k: 'inRoom', p, room: i.room });
    for (let rm = 0; rm < P.rooms.length; rm++) if (rm !== i.room) out.push({ k: 'notInRoom', p, room: rm });
    if (i.obj && OBJ[i.obj].occ) out.push({ k: 'onObj', p, obj: i.obj });
    if (i.obj === null) out.push({ k: 'onFloor', p });
    const nbTypes = new Set(neigh(P.N, c).map((nb) => P.obj[nb]).filter((o) => o && o !== 'carpet'));
    for (const t of nbTypes) out.push({ k: 'nextTo', p, obj: t });
    if (unaryHolds(P, { k: 'wall' }, c)) out.push({ k: 'wall', p });
    if (sol.every((cc, j) => j === p || P.room[cc] !== i.room)) out.push({ k: 'alone', p });
    for (let q = 0; q < M; q++) {
      if (q === p) continue;
      const j = cellInfo(P, sol[q]);
      const pairIsMurder = (p === V && q === murderer) || (q === V && p === murderer);
      if (p < q && j.room === i.room && !pairIsMurder) out.push({ k: 'sameRoom', p, q });
      if (i.r < j.r) out.push({ k: 'north', p, q });
      if (i.r > j.r) out.push({ k: 'south', p, q });
      if (i.k < j.k) out.push({ k: 'west', p, q });
      if (i.k > j.k) out.push({ k: 'east', p, q });
    }
  }
  return out;
}

// ---------- Exakter Löser ----------
function solve(P, clues, limit = 2) {
  const N = P.N, M = N, V = M - 1;
  const blocked = (c) => P.obj[c] && !OBJ[P.obj[c]].occ;
  const dom = [];
  for (let p = 0; p < M; p++) {
    const un = clues.filter((cl) => cl.p === p && UNARY.has(cl.k));
    dom.push([...Array(N * N).keys()].filter((c) => !blocked(c) && un.every((cl) => unaryHolds(P, cl, c))));
  }
  const order = [...Array(M).keys()].sort((a, b) => dom[a].length - dom[b].length);
  const bins = clues.filter((cl) => BINARY.has(cl.k));
  const alone = new Set(clues.filter((cl) => cl.k === 'alone').map((cl) => cl.p));
  const assign = new Array(M).fill(-1);
  const rowU = new Array(N).fill(false), colU = new Array(N).fill(false);
  const roomCnt = new Array(P.rooms.length).fill(0);
  const sols = [];

  function ok(p) {
    const c = assign[p];
    for (const cl of bins) {
      if (cl.p !== p && cl.q !== p) continue;
      if (assign[cl.p] < 0 || assign[cl.q] < 0) continue;
      if (!binaryHolds(P, cl, assign[cl.p], assign[cl.q])) return false;
    }
    // "allein"-Hinweise und Mordregel monoton prüfen
    for (let j = 0; j < M; j++) {
      if (assign[j] < 0) continue;
      const rm = P.room[assign[j]];
      if (alone.has(j) && roomCnt[rm] > 1) return false;
      if (j === V && roomCnt[rm] > 2) return false;
    }
    return true;
  }

  function bt(i) {
    if (sols.length >= limit) return;
    if (i === M) {
      if (roomCnt[P.room[assign[V]]] !== 2) return;
      sols.push(assign.slice());
      return;
    }
    const p = order[i];
    for (const c of dom[p]) {
      const r = Math.floor(c / N), k = c % N;
      if (rowU[r] || colU[k]) continue;
      assign[p] = c; rowU[r] = colU[k] = true; roomCnt[P.room[c]]++;
      if (ok(p)) bt(i + 1);
      assign[p] = -1; rowU[r] = colU[k] = false; roomCnt[P.room[c]]--;
      if (sols.length >= limit) return;
    }
  }
  bt(0);
  return sols;
}

// ---------- Menschlicher Löser (für die Schwierigkeit) ----------
// level 1: nur einfache Hinweise + Reihen/Spalten-Logik
// level 2: zusätzlich Beziehungen zwischen Personen, "allein" und Mordregel
function humanSolve(P, clues, level) {
  const N = P.N, M = N, V = M - 1;
  const blocked = (c) => P.obj[c] && !OBJ[P.obj[c]].occ;
  const dom = [];
  for (let p = 0; p < M; p++) {
    const un = clues.filter((cl) => cl.p === p && UNARY.has(cl.k));
    dom.push(new Set([...Array(N * N).keys()].filter((c) => !blocked(c) && un.every((cl) => unaryHolds(P, cl, c)))));
  }
  const rowOf = (c) => Math.floor(c / N), colOf = (c) => c % N;
  const restrict = (p, f) => {
    let ch = false;
    for (const c of [...dom[p]]) if (!f(c)) { dom[p].delete(c); ch = true; }
    return ch;
  };
  let changed = true, guard = 0;
  while (changed && guard++ < 200) {
    changed = false;
    // fixierte Personen sperren Reihe und Spalte
    for (let p = 0; p < M; p++) {
      if (dom[p].size !== 1) continue;
      const c = [...dom[p]][0];
      for (let q = 0; q < M; q++) if (q !== p && restrict(q, (x) => rowOf(x) !== rowOf(c) && colOf(x) !== colOf(c))) changed = true;
    }
    // versteckte Einer: nur eine Person kann in diese Reihe/Spalte
    for (let i = 0; i < N; i++) {
      for (const axis of [rowOf, colOf]) {
        const who = [...Array(M).keys()].filter((p) => [...dom[p]].some((c) => axis(c) === i));
        if (who.length === 1) if (restrict(who[0], (c) => axis(c) === i)) changed = true;
      }
    }
    // N Personen, N Reihen: Paare/Teilmengen sind zu aufwendig – genügt
    if (level >= 2) {
      for (const cl of clues) {
        if (!BINARY.has(cl.k)) continue;
        const A = cl.p, B = cl.q;
        if (restrict(A, (ca) => [...dom[B]].some((cb) => binaryHolds(P, cl, ca, cb)))) changed = true;
        if (restrict(B, (cb) => [...dom[A]].some((ca) => binaryHolds(P, cl, ca, cb)))) changed = true;
      }
      for (const cl of clues) {
        if (cl.k !== 'alone') continue;
        const rooms = new Set([...dom[cl.p]].map((c) => P.room[c]));
        if (rooms.size === 1) {
          const rm = [...rooms][0];
          for (let q = 0; q < M; q++) if (q !== cl.p && restrict(q, (c) => P.room[c] !== rm)) changed = true;
        }
      }
      // Mordregel: Raum des Opfers bekannt -> genau ein weiterer Gast dort
      const vRooms = new Set([...dom[V]].map((c) => P.room[c]));
      if (vRooms.size === 1) {
        const rm = [...vRooms][0];
        const sure = [...Array(M).keys()].filter((q) => q !== V && [...dom[q]].every((c) => P.room[c] === rm));
        if (sure.length === 1) {
          for (let q = 0; q < M; q++) if (q !== V && q !== sure[0] && restrict(q, (c) => P.room[c] !== rm)) changed = true;
        }
        const could = [...Array(M).keys()].filter((q) => q !== V && [...dom[q]].some((c) => P.room[c] === rm));
        if (could.length === 1) if (restrict(could[0], (c) => P.room[c] === rm)) changed = true;
      }
    }
    if (dom.some((d) => d.size === 0)) return false;
  }
  return dom.every((d) => d.size === 1);
}

// ---------- Texte ----------
function objCount(P, t) { return P.obj.filter((o) => o === t).length; }
function clueText(P, cl, people) {
  const nm = (p) => (people[p] === 'opfer' ? 'das Opfer' : `<b>${NAMES[people[p]]}</b>`);
  const isV = (p) => people[p] === 'opfer';
  const Nm = (p) => (isV(p) ? 'Das Opfer' : nm(p));
  const room = (rm) => P.rooms[rm].in.replace(P.rooms[rm].name, `<b>${P.rooms[rm].name}</b>`);
  const art = (t) => (objCount(P, t) === 1 ? OBJ[t].def : OBJ[t].indef);
  const p = cl.p;
  switch (cl.k) {
    case 'inRoom': return isV(p) ? `Das Opfer wurde ${room(cl.room)} gefunden.` : `${Nm(p)} war ${room(cl.room)}.`;
    case 'notInRoom': return isV(p) ? `Das Opfer lag nicht ${room(cl.room)}.` : `${Nm(p)} war nicht ${room(cl.room)}.`;
    case 'onObj': {
      const one = objCount(P, cl.obj) === 1;
      if (isV(p)) return { chair: `Das Opfer saß zusammengesunken auf ${one ? 'dem' : 'einem'} Stuhl.`, bed: `Das Opfer lag auf ${one ? 'dem' : 'einem'} Bett.`, carpet: `Das Opfer lag auf ${one ? 'dem' : 'einem'} Teppich.` }[cl.obj];
      return { chair: `${Nm(p)} saß auf ${one ? 'dem' : 'einem'} Stuhl.`, bed: `${Nm(p)} lag auf ${one ? 'dem' : 'einem'} Bett.`, carpet: `${Nm(p)} stand auf ${one ? 'dem' : 'einem'} Teppich.` }[cl.obj];
    }
    case 'onFloor': return isV(p) ? 'Das Opfer lag auf dem nackten Boden.' : `${Nm(p)} stand auf dem nackten Boden – ohne Möbel oder Teppich.`;
    case 'nextTo': return isV(p) ? `Das Opfer lag direkt neben ${art(cl.obj)}.` : `${Nm(p)} war direkt neben ${art(cl.obj)}.`;
    case 'wall': return isV(p) ? 'Das Opfer lag an einer Außenwand.' : `${Nm(p)} stand an einer Außenwand des Hauses.`;
    case 'alone': return `${Nm(p)} war ganz allein in einem Raum.`;
    case 'sameRoom': return `${Nm(p)} war im selben Raum wie ${nm(cl.q)}.`;
    case 'north': return `${Nm(p)} war weiter nördlich als ${nm(cl.q)}.`;
    case 'south': return `${Nm(p)} war weiter südlich als ${nm(cl.q)}.`;
    case 'west': return `${Nm(p)} war weiter westlich als ${nm(cl.q)}.`;
    case 'east': return `${Nm(p)} war weiter östlich als ${nm(cl.q)}.`;
  }
}

// ---------- Ein Fall ----------
const WEIGHTS = {
  1: { inRoom: 6, onObj: 5, nextTo: 3, onFloor: 1, wall: 1, alone: 1, sameRoom: 1, notInRoom: 0.5, north: 0, south: 0, west: 0, east: 0 },
  2: { inRoom: 4, onObj: 3, nextTo: 3, onFloor: 1, wall: 1, alone: 2, sameRoom: 2, notInRoom: 1, north: 0.6, south: 0.6, west: 0.6, east: 0.6 },
  3: { inRoom: 2.5, onObj: 2, nextTo: 3, onFloor: 1, wall: 1, alone: 2, sameRoom: 2.5, notInRoom: 1.5, north: 1.2, south: 1.2, west: 1.2, east: 1.2 },
  4: { inRoom: 1.5, onObj: 1.5, nextTo: 3, onFloor: 1, wall: 1.2, alone: 2.5, sameRoom: 3, notInRoom: 2, north: 1.5, south: 1.5, west: 1.5, east: 1.5 },
};

function domainSize(P, cl) {
  const blocked = (c) => P.obj[c] && !OBJ[P.obj[c]].occ;
  return [...Array(P.N * P.N).keys()].filter((c) => !blocked(c) && unaryHolds(P, cl, c)).length;
}

function makeCase(idx, [N, tier, title, victim, intro]) {
  for (let attempt = 0; attempt < 4000; attempt++) {
    R = rng(1000 * (idx + 1) + attempt * 7919);
    const roomTypes = shuffle([...ROOMS.keys()]).slice(0, N);
    const room = makeLayout(N);
    const obj = makeObjects(N, room, roomTypes);
    const P = { N, room, obj, rooms: roomTypes.map((t) => ROOMS[t]) };
    const blocked = (c) => obj[c] && !OBJ[obj[c]].occ;

    // Lösung: eine Person pro Reihe und Spalte
    let sol = null;
    for (let t = 0; t < 300 && !sol; t++) {
      const perm = shuffle([...Array(N).keys()]);
      const cells = perm.map((k, r) => r * N + k);
      if (cells.some(blocked)) continue;
      const byRoom = {};
      cells.forEach((c) => (byRoom[room[c]] = (byRoom[room[c]] || []).concat(c)));
      const pairRooms = Object.values(byRoom).filter((l) => l.length === 2);
      if (!pairRooms.length) continue;
      const pr = pick(pairRooms);
      const vCell = pr[rnd(2)];
      const mCell = pr[0] === vCell ? pr[1] : pr[0];
      const rest = shuffle(cells.filter((c) => c !== vCell && c !== mCell));
      const murdererIdx = rnd(N - 1);
      const s = [];
      let ri = 0;
      for (let p = 0; p < N - 1; p++) s.push(p === murdererIdx ? mCell : rest[ri++]);
      s.push(vCell);
      sol = s;
      P.murderer = murdererIdx;
    }
    if (!sol) continue;

    const people = shuffle(SUSPECTS).slice(0, N - 1).concat('opfer');
    const W = WEIGHTS[tier];
    let cands = candidateClues(P, sol);
    // zu direkte Hinweise (pinnen eine Person auf genau ein Feld) ab Stufe 2 vermeiden
    cands = cands.filter((cl) => !(UNARY.has(cl.k) && domainSize(P, cl) <= (tier >= 2 ? 2 : 1)));
    const w = (cl) => W[cl.k] ?? 0;
    const sel = [];
    // jede Person bekommt einen Start-Hinweis
    for (let p = 0; p < N; p++) {
      const mine = cands.filter((cl) => cl.p === p && !sel.includes(cl));
      const c = weighted(mine, w);
      if (c) sel.push(c);
    }
    // so lange Hinweise ergänzen, bis die Lösung eindeutig ist
    let unique = false;
    for (let g = 0; g < 60; g++) {
      const sols = solve(P, sel, 2);
      if (sols.length === 0) throw new Error('no solution?!');
      if (sols.length === 1) { unique = true; break; }
      const alt = sols.find((s) => s.some((c, i) => c !== sol[i]));
      const kill = cands.filter((cl) => !sel.includes(cl) && !clueHolds(P, cl, alt));
      const c = weighted(kill, (cl) => w(cl) + 0.05);
      if (!c) break;
      sel.push(c);
    }
    if (!unique) continue;
    // überflüssige Hinweise entfernen
    for (const cl of shuffle(sel)) {
      const per = sel.filter((x) => x.p === cl.p).length;
      if (per <= 1) continue;
      const without = sel.filter((x) => x !== cl);
      if (solve(P, without, 2).length === 1) sel.splice(sel.indexOf(cl), 1);
    }
    // Schwierigkeit prüfen
    const easy = humanSolve(P, sel, 1);
    const medium = humanSolve(P, sel, 2);
    let okTier = false;
    if (tier === 1) okTier = easy;
    if (tier === 2) okTier = !easy && medium;
    if (tier === 3) okTier = !easy && medium && sel.some((c) => BINARY.has(c.k) || c.k === 'alone');
    if (tier === 4) okTier = !medium;
    if (!okTier) continue;
    if (sel.length > N * 2 + 1) continue;
    const dirs = sel.filter((c) => ['north', 'south', 'west', 'east'].includes(c.k)).length;
    if (dirs > Math.floor(sel.length / 3)) continue;
    const kinds = new Set(sel.map((c) => c.k));
    if (kinds.size < Math.min(4, N - 1)) continue;

    // sortieren: pro Person
    sel.sort((a, b) => a.p - b.p);
    return {
      id: idx + 1,
      title,
      intro,
      victim,
      size: N,
      tier,
      rooms: P.rooms.map((r) => ({ key: r.key, name: r.name, in: r.in })),
      room,
      obj,
      people,
      clues: sel.map((cl) => ({ p: cl.p, text: clueText(P, cl, people) })),
      solution: sol,
      murderer: P.murderer,
    };
  }
  throw new Error('case failed: ' + title);
}

const t0 = Date.now();
const puzzles = CASES.map((c, i) => {
  const p = makeCase(i, c);
  console.log(`#${p.id} ${p.size}x${p.size} Stufe ${p.tier} – ${p.title}: ${p.clues.length} Hinweise`);
  return p;
});
writeFileSync(
  join(ROOT, 'js', 'puzzles.js'),
  '// Automatisch erzeugt von tools/generate.mjs – nicht von Hand bearbeiten.\nexport const PUZZLES = ' + JSON.stringify(puzzles) + ';\n'
);
console.log(`fertig in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
