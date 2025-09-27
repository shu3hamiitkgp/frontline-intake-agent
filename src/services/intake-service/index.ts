/**
 * [VIEW] for intake-service
 *
 * PRD REQUIREMENTS:
 * - Handles the streaming connection (e.g., WebSocket) for the voice agent and exports the service.
 *
 * MUST IMPLEMENT:
 * - WebSocket server to handle streaming audio from the client.
 * - Logic to call the controller to handle the conversation.
 *
 * INTERFACES TO EXPORT:
 * - None (the service is accessed via WebSocket)
 *
 * IMPORTS NEEDED:
 * - From controller.ts: handleConversation
 *
 * BUSINESS RULES:
 * - None
 *
 * ERROR HANDLING:
 * - Handle WebSocket connection errors.
 *
 * INTEGRATION POINTS:
 * - controller.ts
 */

import { IntakeController } from './controller';
import { WebSocketServer } from 'ws';

const controller = new IntakeController();

const wss = new WebSocketServer({ port: 8080 });

wss.on('connection', ws => {
  const sessionId = ''; // Or generate a unique session ID
  ws.on('message', async (message: any) => {
    try {
      const response = await controller.handleConversation(sessionId, message);
      ws.send(JSON.stringify(response));
    } catch (error) {
      console.error('Error handling conversation:', error);
      ws.send(JSON.stringify({ error: 'An error occurred.' }));
    }
  });
});

console.log('WebSocket server started on port 8080');
