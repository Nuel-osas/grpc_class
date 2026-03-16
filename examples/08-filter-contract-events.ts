/**
 * Example 08: Filter for Smart Contract Events
 *
 * Demonstrates: Streaming + filtering for a specific contract's events
 * Service: SubscriptionService + event parsing
 *
 * This is the practical combination of streaming + filtering.
 * In production, this is how you'd monitor your dApp's smart contract.
 */

import { SuiGrpcClient } from '../src/client';

// Replace with your contract's package ID
const PACKAGE_ID = process.env.PACKAGE_ID || '0x67aa95b6ed25c50bf667ebbd638809883df56b79b35998bcda43247e12b93941';

/**
 * Parse google.protobuf.Value to plain JS value.
 * gRPC wraps event data in protobuf Value types like {stringValue: "x"}.
 * This unwraps them into normal JavaScript values.
 */
function parseProtobufValue(value: any): any {
  if (value === null || value === undefined) return value;
  if (value.stringValue !== undefined) return value.stringValue;
  if (value.numberValue !== undefined) return value.numberValue;
  if (value.boolValue !== undefined) return value.boolValue;
  if (value.nullValue !== undefined) return null;
  if (value.structValue) return parseProtobufStruct(value.structValue);
  if (value.listValue?.values) return value.listValue.values.map(parseProtobufValue);
  if (value.fields) return parseProtobufStruct(value);
  return value;
}

function parseProtobufStruct(struct: any): any {
  if (!struct?.fields) return struct;
  const result: Record<string, any> = {};
  for (const [key, val] of Object.entries(struct.fields)) {
    result[key] = parseProtobufValue(val);
  }
  return result;
}

async function main() {
  console.log('--- Example 08: Filter for Smart Contract Events ---\n');
  console.log(`Monitoring package: ${PACKAGE_ID}`);
  console.log('Streaming for 2 minutes...\n');

  const client = new SuiGrpcClient();

  // Subscribe with transaction and event data
  const stream = client.subscribeCheckpoints({
    paths: [
      'sequence_number',
      'digest',
      'summary.timestamp',
      'transactions.digest',
      'transactions.events',
      'transactions.events.events',
      'transactions.events.events.event_type',
      'transactions.events.events.json',
      'transactions.effects.status',
    ]
  });

  let checkpointCount = 0;
  let contractEventCount = 0;

  stream.on('data', (data: any) => {
    checkpointCount++;
    const checkpoint = data.checkpoint;
    if (!checkpoint?.transactions) return;

    // Loop through all transactions in this checkpoint
    checkpoint.transactions.forEach((tx: any) => {
      if (!tx.events) return;

      // Events can be nested in different structures
      let events: any[] = [];
      if (Array.isArray(tx.events)) {
        events = tx.events;
      } else if (tx.events.events && Array.isArray(tx.events.events)) {
        events = tx.events.events;
      } else {
        events = [tx.events];
      }

      // Check each event for our contract's package ID
      events.forEach((event: any) => {
        const eventStr = JSON.stringify(event);
        if (!eventStr.includes(PACKAGE_ID)) return;

        // Found a contract event!
        contractEventCount++;

        const eventType = event.event_type || event.type || 'Unknown';
        const shortType = eventType.split('::').pop() || eventType;

        // Parse the event data
        let eventData: any = {};
        if (event.json) {
          eventData = parseProtobufValue(event.json);
        } else if (event.parsed_json) {
          eventData = event.parsed_json;
        }

        console.log(`Contract Event #${contractEventCount}:`);
        console.log(`  Type: ${shortType}`);
        console.log(`  Checkpoint: ${checkpoint.sequence_number}`);
        console.log(`  Transaction: ${tx.digest}`);
        console.log(`  Data: ${JSON.stringify(eventData, null, 2)}\n`);
      });
    });

    // Progress update every 50 checkpoints
    if (checkpointCount % 50 === 0) {
      console.log(`[Progress] ${checkpointCount} checkpoints scanned, ${contractEventCount} contract events found`);
    }
  });

  stream.on('error', (error: any) => {
    console.error('Stream error:', error.message);
  });

  // Stop after 2 minutes
  setTimeout(() => {
    console.log(`\n--- Summary ---`);
    console.log(`Checkpoints scanned: ${checkpointCount}`);
    console.log(`Contract events found: ${contractEventCount}`);
    stream.cancel();
    client.close();
    process.exit(0);
  }, 120_000);
}

main();
