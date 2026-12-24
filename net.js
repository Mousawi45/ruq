// Tiny MQTT-over-WebSocket client. No library, so phones load almost nothing.
// Every message goes through all brokers at once; the receiver drops duplicates.
const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const enc = new TextEncoder(), dec = new TextDecoder();
const rid = n => { let s = ''; const a = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; for (const x of crypto.getRandomValues(new Uint8Array(n))) s += a[x % a.length]; return s; };

class Mqtt {
  constructor(url, bus) { this.url = url; this.bus = bus; this.up = false; this.pend = new Map(); this.pid = 1; this.wait = 400; this.open(); }
  open() {
    clearTimeout(this.timer);
    let ws; try { ws = new WebSocket(this.url, 'mqtt'); } catch { return this.retry(); }
    this.ws = ws; ws.binaryType = 'arraybuffer'; this.buf = new Uint8Array(0); this.seen = Date.now();
    this.guard = setTimeout(() => { if (!this.up) ws.close(); }, 8000);
    ws.onopen = () => { const id = 'r' + rid(12); this.raw([0x10], [0, 4, 77, 81, 84, 84, 4, 2, 0, 40], this.str(id)); };
    ws.onmessage = e => { this.seen = Date.now(); this.feed(new Uint8Array(e.data)); };
    ws.onclose = () => { if (this.ws !== ws) return; clearTimeout(this.guard); clearInterval(this.ping); const was = this.up; this.up = false; if (was) this.bus.state(); this.retry(); };
  }
  retry() { clearTimeout(this.timer); this.timer = setTimeout(() => this.open(), this.wait * (0.6 + Math.random() * 0.8)); this.wait = Math.min(this.wait * 1.7, 5000); }
  wake() { if (!this.up) { this.wait = 400; if (!this.ws || this.ws.readyState > 1) this.open(); } else this.beat(); }
  beat() { const t = Date.now(); this.raw([0xC0]); setTimeout(() => { if (this.up && this.seen < t) this.ws.close(); }, 4000); }
  str(s) { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; }
  raw(head, ...parts) {
    if (!this.ws || this.ws.readyState !== 1) return;
    let n = 0; for (const p of parts) n += p.length; const len = []; let x = n;
    do { let d = x % 128; x = x >> 7; if (x) d |= 128; len.push(d); } while (x);
    const out = new Uint8Array(1 + len.length + n); out.set(head, 0); out.set(len, 1); let o = 1 + len.length;
    for (const p of parts) { out.set(p, o); o += p.length; } this.ws.send(out);
  }
  publish(topic, body, retain, key) { const id = this.next(); if (key) for (const [k, v] of this.pend) if (v.key === key) this.pend.delete(k); this.pend.set(id, { topic, body, retain, key }); if (this.up) this.out(id); }
  out(id, dup) { const m = this.pend.get(id); this.raw([0x32 | (m.retain ? 1 : 0) | (dup ? 8 : 0)], this.str(m.topic), [id >> 8, id & 255], enc.encode(m.body)); }
  next() { this.pid = this.pid % 65535 + 1; return this.pid; }
  feed(b) {
    if (this.buf.length) { const c = new Uint8Array(this.buf.length + b.length); c.set(this.buf); c.set(b, this.buf.length); b = c; }
    for (;;) {
      let i = 1, n = 0, m = 1, d; if (b.length < 2) break;
      do { d = b[i++]; if (d === undefined) { this.buf = b; return; } n += (d & 127) * m; m *= 128; } while (d & 128);
      if (b.length < i + n) break; this.packet(b[0], b.subarray(i, i + n)); b = b.slice(i + n);
    }
    this.buf = b;
  }
  packet(h, p) {
    const t = h >> 4;
    if (t === 2) {
      if (p[1]) return this.ws.close(); clearTimeout(this.guard); this.up = true; this.wait = 400;
      for (const s of this.bus.subs) { const id = this.next(); this.raw([0x82], [id >> 8, id & 255], this.str(s), [1]); }
      for (const id of this.pend.keys()) this.out(id, true);
      this.ping = setInterval(() => this.beat(), 15000); this.bus.state(true);
    } else if (t === 3) {
      const l = p[0] << 8 | p[1], topic = dec.decode(p.subarray(2, 2 + l)), q = h >> 1 & 3; let o = 2 + l;
      if (q) { this.raw([0x40], [p[o], p[o + 1]]); o += 2; } this.bus.take(topic, dec.decode(p.subarray(o)));
    } else if (t === 4) { const id = p[0] << 8 | p[1], m = this.pend.get(id); this.pend.delete(id); if (m) this.bus.acked(m); }
  }
}

// Bus: subscribe to topic endings, send to all brokers, drop duplicates by message id.
class Bus {
  constructor(room, subs, on, onState, brokers, host) {
    this.base = 'ruq2icu27/' + room + '/'; this.subs = subs.map(s => this.base + s); this.on = on; this.onState = onState; this.ids = new Set(); this.onAck = () => {};
    this.frame = !host && window.parent !== window; this.kids = [];
    window.addEventListener('message', e => { const d = e.data; if (!d || !d.ruq) return; if (d.hello) { if (!this.kids.includes(e.source)) this.kids.push(e.source); this.onKid && this.onKid(); return; } this.take(this.base + d.t, d.b); });
    this.links = this.frame ? [] : (brokers || BROKERS).map(u => new Mqtt(u, this));
    if (this.frame) { parent.postMessage({ ruq: 1, hello: 1 }, '*'); setTimeout(() => this.state(true)); }
    const wake = () => { if (!document.hidden) this.links.forEach(l => l.wake()); };
    document.addEventListener('visibilitychange', wake); window.addEventListener('online', wake); window.addEventListener('pageshow', wake);
  }
  get up() { return this.frame ? 1 : this.links.filter(l => l.up).length; }
  state(fresh) { this.onState(this.up, !!fresh); }
  acked(m) { this.onAck(m.key); }
  send(t, obj, retain, key) {
    const b = JSON.stringify({ ...obj, m: rid(8) });
    if (this.frame) { parent.postMessage({ ruq: 1, t, b }, '*'); setTimeout(() => this.onAck(key), 30); }
    for (const k of this.kids) k.postMessage({ ruq: 1, t, b }, '*');
    for (const l of this.links) l.publish(this.base + t, b, retain, key);
  }
  take(topic, body) {
    if (!topic.startsWith(this.base) || !body || body.length > 60000) return; let o; try { o = JSON.parse(body); } catch { return; }
    if (!o || typeof o !== 'object' || this.ids.has(o.m)) return; this.ids.add(o.m); if (this.ids.size > 6000) this.ids = new Set([...this.ids].slice(-2000));
    this.on(topic.slice(this.base.length), o);
  }
}
