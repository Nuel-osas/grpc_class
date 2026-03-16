/**
 * Example 05: Stream Live Checkpoints
 *
 * Demonstrates: Server-side streaming, the key difference from unary calls
 * Service: SubscriptionService.SubscribeCheckpoints
 *
 * This is THE feature that sets gRPC apart from JSON-RPC/REST.
 * Instead of polling, the server PUSHES new data to you.
 */

import { SuiGrpcClient } from '../src/client';

async function main() {
  console.log('--- Example 05: Stream Live Checkpoints ---\n');
  console.log('Streaming for 30 seconds... (new checkpoint every ~1-2s)\n');

  const client = new SuiGrpcClient();

  // Subscribe to checkpoints with specific fields only (field mask)
  const stream = client.subscribeCheckpoints({
    paths: ['sequence_number', 'digest', 'summary.timestamp', 'summary.epoch']
  });

  let count = 0;

  // This fires every time a new checkpoint is produced on-chain
  stream.on('data', (data: any) => {
    count++;
    const checkpoint = data.checkpoint;
    if (!checkpoint) return;

    const seq = checkpoint.sequence_number || 'N/A';
    const digest = checkpoint.digest || 'N/A';
    const epoch = checkpoint.summary?.epoch || 'N/A';

    let timestamp = 'N/A';
    if (checkpoint.summary?.timestamp?.seconds) {
      timestamp = new Date(parseInt(checkpoint.summary.timestamp.seconds) * 1000).toISOString();
    }

    console.log(`Checkpoint #${count}:`);
    console.log(`  Sequence: ${seq}`);
    console.log(`  Digest:   ${digest}`);
    console.log(`  Time:     ${timestamp}`);
    console.log(`  Epoch:    ${epoch}\n`);
  });

  stream.on('error', (error: any) => {
    console.error('Stream error:', error.message);
  });

  stream.on('end', () => {
    console.log('Stream ended.');
  });

  // Stop after 30 seconds
  setTimeout(() => {
    console.log(`\nTotal checkpoints received: ${count}`);
    console.log(`Average: ~${(count / 30).toFixed(1)} checkpoints per second`);
    stream.cancel();
    client.close();
    process.exit(0);
  }, 30_000);
}

main();
