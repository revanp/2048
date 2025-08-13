
import { WebSocketServer, WebSocket } from 'ws';

const wss = new WebSocketServer({ port: 8080 });

wss.on('connection', function connection(ws: WebSocket) {
  // console.log('Client connected');

  ws.on('error', console.error);

  ws.on('message', function message(data: Buffer) {
    // console.log('received: %s', data);
    wss.clients.forEach(function each(client) {
      if (client !== ws && client.readyState === WebSocket.OPEN) {
        client.send(data.toString());
      }
    });
  });

  ws.on('close', () => {
    // console.log('Client disconnected');
  });
});

console.log('WebSocket server started on port 8080');
