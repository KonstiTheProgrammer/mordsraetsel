// Mordsrätsel – gemeinsamer Spielstand und Live-Verbindung
//
// Store: ein kleiner Schlüssel/Wert-Speicher, der sich konfliktfrei zusammenführen
// lässt (Last-Writer-Wins mit Lamport-Uhr). Jeder Eintrag: [version, clientId, wert].
//
// Room: verbindet zwei (oder mehr) Geräte über öffentliche MQTT-Broker per WebSocket.
// Es gibt keinen eigenen Server – darum funktioniert das Ganze auch auf GitHub Pages.
// Wir verbinden uns gleichzeitig mit zwei Brokern; fällt einer aus, läuft der andere weiter.

const MQTT_URL = 'https://cdn.jsdelivr.net/npm/mqtt@5.10.1/dist/mqtt.min.js';
const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const PREFIX = 'mordsraetsel/v1/';

export const makeId = () =>
  (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/-/g, '').slice(0, 16);

export class Store {
  constructor(clientId, persistKey) {
    this.id = clientId;
    this.persistKey = persistKey;
    this.data = {};
    this.clock = 0;
    this.listeners = new Set();
    this.localListeners = new Set();
    if (persistKey) {
      try {
        const raw = JSON.parse(localStorage.getItem(persistKey) || 'null');
        if (raw && raw.data) {
          this.data = raw.data;
          this.clock = raw.clock || 0;
        }
      } catch {}
    }
    this._saveT = null;
  }
  get(k, d = null) {
    const e = this.data[k];
    return e && e[2] !== null && e[2] !== undefined ? e[2] : d;
  }
  setMany(obj) {
    const delta = {};
    for (const [k, v] of Object.entries(obj)) {
      const cur = this.data[k];
      if (cur && JSON.stringify(cur[2]) === JSON.stringify(v)) continue;
      const e = [++this.clock, this.id, v];
      this.data[k] = e;
      delta[k] = e;
    }
    if (!Object.keys(delta).length) return delta;
    this._save();
    this.localListeners.forEach((fn) => fn(delta));
    this.listeners.forEach((fn) => fn(delta, false));
    return delta;
  }
  set(k, v) {
    return this.setMany({ [k]: v });
  }
  merge(delta) {
    const changed = {};
    for (const [k, inc] of Object.entries(delta || {})) {
      if (!Array.isArray(inc) || inc.length !== 3 || typeof inc[0] !== 'number') continue;
      const cur = this.data[k];
      if (!cur || inc[0] > cur[0] || (inc[0] === cur[0] && String(inc[1]) > String(cur[1]))) {
        this.data[k] = inc;
        changed[k] = inc;
      }
      if (inc[0] > this.clock) this.clock = inc[0];
    }
    if (Object.keys(changed).length) {
      this._save();
      this.listeners.forEach((fn) => fn(changed, true));
    }
    return changed;
  }
  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  onLocal(fn) {
    this.localListeners.add(fn);
    return () => this.localListeners.delete(fn);
  }
  _save() {
    if (!this.persistKey) return;
    clearTimeout(this._saveT);
    this._saveT = setTimeout(() => {
      try {
        localStorage.setItem(this.persistKey, JSON.stringify({ data: this.data, clock: this.clock }));
      } catch {}
    }, 150);
  }
}

let mqttPromise = null;
function loadMqtt() {
  if (window.mqtt) return Promise.resolve(window.mqtt);
  if (!mqttPromise) {
    mqttPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = MQTT_URL;
      s.async = true;
      s.onload = () => resolve(window.mqtt);
      s.onerror = () => {
        mqttPromise = null;
        reject(new Error('mqtt.js konnte nicht geladen werden'));
      };
      document.head.appendChild(s);
    });
  }
  return mqttPromise;
}

export class Room {
  constructor(code, store, me) {
    this.code = code;
    this.store = store;
    this.me = me; // { id, name, color }
    this.base = PREFIX + code;
    this.clients = [];
    this.peers = new Map();
    this.cursor = null;
    this.status = 'connecting';
    this.onChange = () => {};
    this.onPeerJoin = () => {};
    this.onPeerLeave = () => {};
    this._snapT = null;
    this._curT = null;
    this._lastCur = 0;
    this._stopped = false;
    this._unsubLocal = store.onLocal((delta) => {
      this._send('d', { d: delta });
      this._scheduleSnapshot();
    });
  }

  async start() {
    let mqtt;
    try {
      mqtt = await loadMqtt();
    } catch (e) {
      this._setStatus('offline');
      throw e;
    }
    if (this._stopped) return;
    for (const url of BROKERS) {
      const c = mqtt.connect(url, {
        clientId: 'mr_' + makeId().slice(0, 12),
        clean: true,
        keepalive: 30,
        connectTimeout: 8000,
        reconnectPeriod: 2500,
        protocolVersion: 4,
      });
      c.on('connect', () => {
        c.subscribe([this.base + '/m', this.base + '/s'], { qos: 0 }, () => {
          this._sendOn(c, 'hi', this._presence());
        });
        this._updateStatus();
      });
      c.on('message', (topic, payload) => this._onMessage(topic, payload));
      ['close', 'offline', 'error', 'reconnect'].forEach((ev) => c.on(ev, () => this._updateStatus()));
      this.clients.push(c);
    }
    this._hb = setInterval(() => {
      this._send('pr', this._presence());
      this._prune();
    }, 4000);
    this._bye = () => this._send('bye', {});
    window.addEventListener('pagehide', this._bye);
    document.addEventListener('visibilitychange', (this._vis = () => {
      if (document.visibilityState === 'visible') this._send('hi', this._presence());
    }));
  }

  stop() {
    this._stopped = true;
    try {
      this._send('bye', {});
    } catch {}
    clearInterval(this._hb);
    clearTimeout(this._snapT);
    this._unsubLocal();
    window.removeEventListener('pagehide', this._bye);
    document.removeEventListener('visibilitychange', this._vis);
    this.clients.forEach((c) => {
      try {
        c.end(true);
      } catch {}
    });
    this.clients = [];
  }

  setMe(me) {
    this.me = me;
    this._send('pr', this._presence());
  }

  setCursor(cur) {
    this.cursor = cur;
    const now = Date.now();
    clearTimeout(this._curT);
    const wait = Math.max(0, 70 - (now - this._lastCur));
    this._curT = setTimeout(() => {
      this._lastCur = Date.now();
      this._send('pr', this._presence());
    }, wait);
  }

  connectedCount() {
    return this.clients.filter((c) => c.connected).length;
  }

  _presence() {
    return { n: this.me.name, c: this.me.color, cur: this.cursor };
  }

  _setStatus(s) {
    if (this.status !== s) {
      this.status = s;
      this.onChange('status');
    }
  }
  _updateStatus() {
    this._setStatus(this.connectedCount() > 0 ? 'online' : 'connecting');
  }

  _send(t, payload) {
    this.clients.forEach((c) => this._sendOn(c, t, payload));
  }
  _sendOn(c, t, payload) {
    if (!c.connected) return;
    c.publish(this.base + '/m', JSON.stringify({ f: this.me.id, t, ...payload }), { qos: 0 });
  }
  _scheduleSnapshot() {
    clearTimeout(this._snapT);
    this._snapT = setTimeout(() => {
      const msg = JSON.stringify({ f: this.me.id, t: 'st', d: this.store.data });
      this.clients.forEach((c) => c.connected && c.publish(this.base + '/s', msg, { qos: 0, retain: true }));
    }, 900);
  }

  _onMessage(topic, payload) {
    let m;
    try {
      m = JSON.parse(payload.toString());
    } catch {
      return;
    }
    if (!m || m.f === this.me.id) return;
    if (topic.endsWith('/s')) {
      if (m.d) this.store.merge(m.d);
      return;
    }
    switch (m.t) {
      case 'hi':
        this._touch(m);
        this._send('st', { d: this.store.data });
        this._send('pr', this._presence());
        break;
      case 'pr':
        this._touch(m);
        break;
      case 'st':
      case 'd':
        if (m.d) this.store.merge(m.d);
        break;
      case 'bye':
        if (this.peers.has(m.f)) {
          const p = this.peers.get(m.f);
          this.peers.delete(m.f);
          this.onPeerLeave(p);
          this.onChange('peers');
        }
        break;
    }
  }

  _touch(m) {
    const isNew = !this.peers.has(m.f);
    const prev = this.peers.get(m.f);
    const p = { id: m.f, name: String(m.n || 'Gast').slice(0, 24), color: /^#[0-9a-f]{6}$/i.test(m.c) ? m.c : '#9aa0b8', cur: m.cur || null, seen: Date.now() };
    this.peers.set(m.f, p);
    if (isNew) this.onPeerJoin(p);
    const changed = isNew || !prev || prev.name !== p.name || prev.color !== p.color || JSON.stringify(prev.cur) !== JSON.stringify(p.cur);
    if (changed) this.onChange('peers');
  }

  _prune() {
    const now = Date.now();
    let changed = false;
    for (const [id, p] of this.peers) {
      if (now - p.seen > 13000) {
        this.peers.delete(id);
        this.onPeerLeave(p);
        changed = true;
      }
    }
    if (changed) this.onChange('peers');
  }
}
