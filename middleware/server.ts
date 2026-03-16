/**
 * gRPC-to-WebSocket Middleware
 *
 * This is the bridge between gRPC (which browsers can't use) and your frontend.
 *
 * Architecture:
 *   Browser (React) ←→ WebSocket ←→ This Server ←→ gRPC ←→ Sui Node
 *
 * What it does:
 *   1. Connects to a Sui node via gRPC
 *   2. Streams checkpoints in real-time
 *   3. Filters for relevant events (balance changes, contract events)
 *   4. Pushes updates to connected browsers via WebSocket
 *
 * Run: npx ts-node middleware/server.ts
 */

import { WebSocketServer, WebSocket } from 'ws';
import { SuiGrpcClient } from '../src/client';

// Configuration
const WS_PORT = parseInt(process.env.WS_PORT || '8080');
const GRPC_ENDPOINT = process.env.GRPC_ENDPOINT || 'fullnode.testnet.sui.io:443';

// Optional: filter for a specific contract package ID
const WATCH_PACKAGE_ID = process.env.WATCH_PACKAGE_ID || '';

// Optional: filter for a specific wallet address
const WATCH_ADDRESS = process.env.WATCH_ADDRESS || '';

// ============================================================
// WebSocket Server Setup
// ============================================================

const wss = new WebSocketServer({ port: WS_PORT });
const clients = new Set<WebSocket>();

let stats = {
  checkpointsProcessed: 0,
  eventsStreamed: 0,
  startTime: Date.now(),
};

wss.on('connection', (ws: WebSocket) => {
  clients.add(ws);
  console.log(`Client connected (${clients.size} total)`);

  // Send welcome message
  ws.send(JSON.stringify({
    type: 'connected',
    data: {
      endpoint: GRPC_ENDPOINT,
      watchPackage: WATCH_PACKAGE_ID || 'none',
      watchAddress: WATCH_ADDRESS || 'none',
      stats,
    }
  }));

  ws.on('close', () => {
    clients.delete(ws);
    console.log(`Client disconnected (${clients.size} remaining)`);
  });

  ws.on('error', () => {
    clients.delete(ws);
  });
});

function broadcast(event: any): void {
  const message = JSON.stringify(event);
  clients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  });
  stats.eventsStreamed++;
}

// ============================================================
// gRPC Client + Checkpoint Streaming
// ============================================================

const grpcClient = new SuiGrpcClient(GRPC_ENDPOINT);

function startStreaming(): void {
  console.log(`\nStarting gRPC stream from ${GRPC_ENDPOINT}`);
  if (WATCH_PACKAGE_ID) console.log(`Filtering for package: ${WATCH_PACKAGE_ID}`);
  if (WATCH_ADDRESS) console.log(`Filtering for address: ${WATCH_ADDRESS}`);
  console.log(`WebSocket server on ws://localhost:${WS_PORT}\n`);

  const stream = grpcClient.subscribeCheckpoints({
    paths: [
      'sequence_number',
      'digest',
      'summary.timestamp',
      'transactions.digest',
      'transactions.events',
      'transactions.events.events',
      'transactions.events.events.event_type',
      'transactions.events.events.json',
      'transactions.effects',
      'transactions.effects.status',
      'transactions.effects.gas_used',
      'transactions.effects.balance_changes',
    ]
  });

  stream.on('data', (data: any) => {
    const checkpoint = data.checkpoint;
    if (!checkpoint) return;

    stats.checkpointsProcessed++;
    const seq = checkpoint.sequence_number || 'N/A';

    // Always broadcast checkpoint notification
    broadcast({
      type: 'checkpoint',
      data: { sequence_number: seq, digest: checkpoint.digest }
    });

    if (!checkpoint.transactions) return;

    checkpoint.transactions.forEach((tx: any) => {
      // Check for contract events
      if (WATCH_PACKAGE_ID && tx.events) {
        const eventsStr = JSON.stringify(tx.events);
        if (eventsStr.includes(WATCH_PACKAGE_ID)) {
          broadcast({
            type: 'contract_event',
            data: {
              checkpoint: seq,
              txDigest: tx.digest,
              events: tx.events,
              status: tx.effects?.status?.status,
            }
          });
          console.log(`Contract event in checkpoint ${seq}, tx ${tx.digest}`);
        }
      }

      // Check for balance changes on watched address
      if (WATCH_ADDRESS && tx.effects) {
        const effectsStr = JSON.stringify(tx.effects);
        if (effectsStr.includes(WATCH_ADDRESS)) {
          broadcast({
            type: 'balance_change',
            data: {
              checkpoint: seq,
              txDigest: tx.digest,
              effects: tx.effects,
            }
          });
          console.log(`Balance change for watched address in checkpoint ${seq}`);
        }
      }
    });

    // Progress log every 100 checkpoints
    if (stats.checkpointsProcessed % 100 === 0) {
      const uptime = ((Date.now() - stats.startTime) / 1000).toFixed(0);
      console.log(`[${uptime}s] ${stats.checkpointsProcessed} checkpoints, ${stats.eventsStreamed} events, ${clients.size} clients`);
    }
  });

  stream.on('error', (error: any) => {
    console.error('gRPC stream error:', error.message);
    // Reconnect after 3 seconds
    setTimeout(startStreaming, 3000);
  });

  stream.on('end', () => {
    console.log('gRPC stream ended. Reconnecting...');
    setTimeout(startStreaming, 1000);
  });
}

// ============================================================
// Start
// ============================================================

console.log('='.repeat(60));
console.log('gRPC-to-WebSocket Middleware');
console.log('='.repeat(60));

startStreaming();

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\nShutting down...');
  grpcClient.close();
  wss.close();
  process.exit(0);
});
