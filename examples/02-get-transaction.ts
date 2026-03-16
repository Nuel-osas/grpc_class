/**
 * Example 02: Get a Transaction
 *
 * Demonstrates: Getting a transaction by digest, reading effects/events/gas
 * Service: LedgerService.GetTransaction
 */

import { SuiGrpcClient } from '../src/client';

async function main() {
  console.log('--- Example 02: Get a Transaction ---\n');

  const client = new SuiGrpcClient();

  try {
    // First, get a checkpoint to find a transaction digest
    console.log('Getting latest checkpoint to find a transaction...');
    const cpResp = await client.getCheckpoint(undefined, undefined, {
      paths: ['sequence_number', 'transactions']
    });
    const checkpoint = cpResp.checkpoint;

    if (!checkpoint.transactions || checkpoint.transactions.length === 0) {
      console.log('No transactions in latest checkpoint. Try again.');
      client.close();
      return;
    }

    const txDigest = checkpoint.transactions[0].digest;
    console.log(`Found transaction: ${txDigest}\n`);

    // Get full transaction details — response is wrapped under .transaction
    const txResp = await client.getTransaction(txDigest, {
      paths: [
        'digest',
        'timestamp',
        'checkpoint',
        'effects',
        'effects.status',
        'effects.gas_used',
        'events'
      ]
    });

    const tx = txResp.transaction;
    console.log('Transaction Details:');
    console.log(`  Digest: ${tx.digest}`);
    console.log(`  Checkpoint: ${tx.checkpoint || 'N/A'}`);

    if (tx.timestamp?.seconds) {
      console.log(`  Timestamp: ${new Date(parseInt(tx.timestamp.seconds) * 1000).toISOString()}`);
    }

    if (tx.effects) {
      console.log(`  Status: ${tx.effects.status?.status || 'N/A'}`);
      if (tx.effects.gas_used) {
        const gas = tx.effects.gas_used;
        console.log(`  Gas - Computation: ${gas.computation_cost || 'N/A'}`);
        console.log(`  Gas - Storage: ${gas.storage_cost || 'N/A'}`);
        console.log(`  Gas - Rebate: ${gas.storage_rebate || 'N/A'}`);
      }
    }

    // Now demonstrate batch: get 3 transactions at once
    if (checkpoint.transactions.length >= 3) {
      console.log('\n--- Batch Get Transactions (3 at once) ---\n');
      const digests = checkpoint.transactions.slice(0, 3).map((t: any) => t.digest);
      const batch = await client.batchGetTransactions(digests, {
        paths: ['digest', 'effects.status']
      });
      batch.transactions?.forEach((result: any, i: number) => {
        const t = result.transaction || result;
        console.log(`  ${i + 1}. ${t.digest} — ${t.effects?.status?.status || 'N/A'}`);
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
