// Verbindung über Vermittlungsserver (MQTT über WebSocket). Funktioniert auch im Mobilfunknetz,
// weil jedes Handy nur eine normale Webverbindung nach außen braucht.
import mqtt from 'mqtt';

const test = new URLSearchParams(location.search).get('broker'); // nur für lokale Tests
export const BROKERS = test ? test.split(',') : ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const ROOT = 'burgenkampf/v2/';

function open(url, subs, onMsg, onState) {
  const c = mqtt.connect(url, { reconnectPeriod: 1500, connectTimeout: 8000, keepalive: 20, clean: true, queueQoSZero: false });
  const link = {
    up: false,
    pub: (topic, m) => { if (c.connected) c.publish(topic, JSON.stringify(m), { qos: 0 }); },
    end: () => c.end(true),
    kick: () => { if (!c.connected) c.reconnect(); }
  };
  c.on('connect', () => c.subscribe(subs, () => { link.up = true; onState(link); }));
  c.on('close', () => { link.up = false; onState(link); });
  c.on('error', () => {});
  c.on('message', (topic, data) => { let m; try { m = JSON.parse(data.toString()); } catch { return; } onMsg(m, link); });
  return link;
}
// Nach dem Zurückwechseln in die App sofort neu verbinden
const wake = links => addEventListener('visibilitychange', () => { if (!document.hidden) links.forEach(l => l.kick()); });

export function hostNet(room, onMsg, onState) {
  const base = ROOT + room + '/';
  const via = new Map(); // Mitspieler -> über welchen Server
  const links = BROKERS.map(u => open(u, base + 'host', (m, link) => {
    if (typeof m.from !== 'string') return;
    via.set(m.from, link); onMsg(m);
  }, () => onState(links.some(l => l.up))));
  wake(links);
  return {
    send: (id, m) => via.get(id)?.pub(base + 'c/' + id, m),
    all: m => new Set(via.values()).forEach(l => l.pub(base + 'all', m)),
    forget: id => via.delete(id)
  };
}

export function clientNet(room, me, onMsg, onState) {
  const base = ROOT + room + '/';
  let chosen = null, heard = 0;
  const links = BROKERS.map(u => open(u, [base + 'all', base + 'c/' + me], (m, link) => {
    // Fällt der gewählte Server aus, auf den anderen wechseln
    if (!chosen || !chosen.up || Date.now()-heard > 3000) chosen = link;
    if (link === chosen) { heard = Date.now(); onMsg(m); }
  }, () => onState(links.some(l => l.up))));
  wake(links);
  return {
    send: m => { const msg = { ...m, from: me }; if (chosen?.up && Date.now()-heard < 3000) chosen.pub(base + 'host', msg); else links.forEach(l => l.pub(base + 'host', msg)); },
    end: () => links.forEach(l => l.end())
  };
}
