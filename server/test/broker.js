'use strict';
// A local MQTT-over-WebSocket broker for tests (and the rig): ws://127.0.0.1:<port>/mqtt
const http = require('http');
const { WebSocketServer, createWebSocketStream } = require('ws');
async function startBroker(port) {
  const mod = require('aedes');
  const aedes = typeof mod.createBroker === 'function' ? await mod.createBroker() : (mod.Aedes ? new mod.Aedes() : mod());
  const server = http.createServer();
  const wss = new WebSocketServer({ server });
  wss.on('connection', (ws) => { const s = createWebSocketStream(ws); aedes.handle(s); });
  await new Promise((r) => server.listen(port, '127.0.0.1', r));
  return { url: `ws://127.0.0.1:${port}/mqtt`, close: () => new Promise((r) => { wss.close(); server.close(() => aedes.close(r)); }) };
}
module.exports = { startBroker };
if (require.main === module) startBroker(Number(process.argv[2] || 9001)).then((b) => console.log('broker on', b.url));
