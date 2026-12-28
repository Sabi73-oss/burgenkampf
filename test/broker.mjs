import { Aedes } from 'aedes';
import { createServer } from 'http';
import { WebSocketServer, createWebSocketStream } from 'ws';
const a = Aedes.createBroker ? await Aedes.createBroker() : new Aedes();
const s = createServer();
new WebSocketServer({ server: s }).on('connection', ws => a.handle(createWebSocketStream(ws)));
s.listen(+process.argv[2] || 9001, '127.0.0.1');
