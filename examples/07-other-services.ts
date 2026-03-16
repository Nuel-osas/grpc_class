/**
 * Example 07: Other Services
 *
 * Demonstrates: GetServiceInfo, GetEpoch, LookupName, ReverseLookupName
 * Services: LedgerService, NameService
 *
 * These are the less common but still useful methods.
 */

import { SuiGrpcClient } from '../src/client';

async function main() {
  console.log('--- Example 07: Other Services ---\n');

  const client = new SuiGrpcClient();

  try {
    // 1. GetServiceInfo — Node health check
    console.log('1. Get Service Info (Node Health):');
    const info = await client.getServiceInfo();
    console.log(`   Chain: ${info.chain || 'N/A'}`);
    console.log(`   Chain ID: ${info.chain_id || 'N/A'}`);
    console.log(`   Epoch: ${info.epoch || 'N/A'}`);
    console.log(`   Checkpoint Height: ${info.checkpoint_height || 'N/A'}`);
    console.log(`   Server: ${info.server || 'N/A'}`);
    console.log(`   Lowest Available Checkpoint: ${info.lowest_available_checkpoint || 'N/A'}`);
    console.log('');

    // 2. GetEpoch — Current epoch details
    console.log('2. Get Current Epoch:');
    const epoch = await client.getEpoch(undefined, {
      paths: ['epoch', 'first_checkpoint', 'start_timestamp']
    });
    if (epoch.epoch) {
      const e = epoch.epoch;
      console.log(`   Epoch: ${e.epoch || 'N/A'}`);
      console.log(`   First Checkpoint: ${e.first_checkpoint || 'N/A'}`);
      if (e.start_timestamp?.seconds) {
        console.log(`   Started: ${new Date(parseInt(e.start_timestamp.seconds) * 1000).toISOString()}`);
      }
    }
    console.log('');

    // 3. NameService — SuiNS Resolution
    console.log('3. SuiNS Name Lookup:');
    try {
      const nameResult = await client.lookupName('sui.sui');
      if (nameResult.record) {
        console.log(`   Name: ${nameResult.record.name || 'N/A'}`);
        console.log(`   Target Address: ${nameResult.record.target_address || 'N/A'}`);
        if (nameResult.record.expiration_timestamp?.seconds) {
          console.log(`   Expires: ${new Date(parseInt(nameResult.record.expiration_timestamp.seconds) * 1000).toISOString()}`);
        }
      } else {
        console.log('   No record found for this name');
      }
    } catch (e: any) {
      console.log(`   Name lookup not available: ${e.message}`);
    }
    console.log('');

    // 4. SimulateTransaction — concept only (needs a built transaction)
    console.log('4. SimulateTransaction:');
    console.log('   This method dry-runs a transaction without executing it.');
    console.log('   Requires a serialized Transaction object (typically built with the Sui SDK).');
    console.log('   Useful for: gas estimation, testing MoveCall parameters, validating before signing.');
    console.log('');

    // 5. VerifySignature — concept only (needs actual signature data)
    console.log('5. VerifySignature:');
    console.log('   Validates a signature against a message.');
    console.log('   Supports: Ed25519, Secp256k1, Secp256r1, Multisig, zkLogin');
    console.log('   Use case: verify a user signed a message without executing on-chain.');

    client.close();
  } catch (error: any) {
    console.error('Error:', error.message);
    client.close();
    process.exit(1);
  }
}

main();
