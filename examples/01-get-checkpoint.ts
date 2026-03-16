/**
 * Example 01: Get a Checkpoint
 *
 * Demonstrates: Unary gRPC call, field masks, reading checkpoint data
 * Service: LedgerService.GetCheckpoint
 */

import { SuiGrpcClient } from '../src/client';

async function main() {
  console.log('--- Example 01: Get a Checkpoint ---\n');

  // Step 1: Create the client (connects to Sui testnet)
  const client = new SuiGrpcClient();

  try {
    // Step 2: Get the latest checkpoint (no sequence number = latest)
    // Note: gRPC responses wrap data under a top-level key (e.g., response.checkpoint)
    console.log('Fetching latest checkpoint...\n');
    const latestResp = await client.getCheckpoint(undefined, undefined, {
      paths: ['sequence_number', 'digest', 'summary']
    });
    const latest = latestResp.checkpoint;

    const seq = latest.sequence_number;
    console.log(`Latest Checkpoint: ${seq}`);
    console.log(`Digest: ${latest.digest}`);

    // Parse timestamp (protobuf Timestamp has seconds + nanos)
    if (latest.summary?.timestamp?.seconds) {
      const date = new Date(parseInt(latest.summary.timestamp.seconds) * 1000);
      console.log(`Timestamp: ${date.toISOString()}`);
    }
    console.log(`Epoch: ${latest.summary?.epoch || 'N/A'}`);
    console.log(`Network Total Txs: ${latest.summary?.total_network_transactions || 'N/A'}`);

    // Step 3: Get a specific checkpoint with transactions included
    console.log(`\nFetching checkpoint ${seq} with transactions...\n`);
    const cpResp = await client.getCheckpoint(seq, undefined, {
      paths: ['sequence_number', 'digest', 'transactions']
    });
    const checkpoint = cpResp.checkpoint;

    const txCount = checkpoint.transactions?.length || 0;
    console.log(`Transactions in checkpoint: ${txCount}`);

    if (txCount > 0) {
      console.log('\nFirst 3 transaction digests:');
      checkpoint.transactions.slice(0, 3).forEach((tx: any, i: number) => {
        console.log(`  ${i + 1}. ${tx.digest || 'N/A'}`);
      });
    }

    client.close();
  } catch (error: any) {
    console.error('Error:', error.message);
    client.close();
    process.exit(1);
  }
}

main();
