/**
 * Example 04: Get Object & Batch Get Objects
 *
 * Demonstrates: GetObject, BatchGetObjects, reading object data
 * Service: LedgerService
 */

import { SuiGrpcClient } from '../src/client';

// Well-known Sui objects
const SUI_SYSTEM_STATE = '0x0000000000000000000000000000000000000000000000000000000000000005';
const SUI_CLOCK = '0x0000000000000000000000000000000000000000000000000000000000000006';

async function main() {
  console.log('--- Example 04: Get Object ---\n');

  const client = new SuiGrpcClient();

  try {
    // 1. Get a single object
    console.log('1. Get Sui Clock Object (0x6):');
    const clock = await client.getObject(SUI_CLOCK, undefined, {
      paths: ['object_id', 'version', 'digest', 'object_type', 'owner']
    });

    if (clock.object) {
      const obj = clock.object;
      console.log(`   Object ID: ${obj.object_id}`);
      console.log(`   Version: ${obj.version}`);
      console.log(`   Digest: ${obj.digest}`);
      console.log(`   Type: ${obj.object_type || 'N/A'}`);
      if (obj.owner?.shared) {
        console.log('   Owner: Shared Object');
      } else if (obj.owner?.immutable) {
        console.log('   Owner: Immutable');
      }
    }
    console.log('');

    // 2. Batch get multiple objects
    console.log('2. Batch Get Objects (Clock + System State):');
    const batch = await client.batchGetObjects(
      [SUI_CLOCK, SUI_SYSTEM_STATE],
      { paths: ['object_id', 'version', 'object_type'] }
    );

    if (batch.objects) {
      batch.objects.forEach((result: any, i: number) => {
        const obj = result.object;
        if (obj) {
          console.log(`   ${i + 1}. ${obj.object_id}`);
          console.log(`      Type: ${obj.object_type || 'N/A'}`);
          console.log(`      Version: ${obj.version}`);
        } else if (result.error) {
          console.log(`   ${i + 1}. Error: ${result.error.message}`);
        }
      });
    }
    console.log('');

    // 3. Get object from a user's owned objects
    console.log('3. Get first owned object for a wallet:');
    const WALLET = '0x5b45da03d42b064f5e051741b6fed3b29eb817c7923b83b92f37a1d2abf4fbab';
    const owned = await client.listOwnedObjects(WALLET, 1, undefined, {
      paths: ['object_id']
    });

    if (owned.objects && owned.objects.length > 0) {
      const objectId = owned.objects[0].object_id;
      console.log(`   Found object: ${objectId}`);

      const detail = await client.getObject(objectId, undefined, {
        paths: ['object_id', 'version', 'digest', 'object_type', 'owner']
      });

      if (detail.object) {
        console.log(`   Type: ${detail.object.object_type || 'N/A'}`);
        console.log(`   Version: ${detail.object.version}`);
      }
    } else {
      console.log('   No objects found for this wallet');
    }

    client.close();
  } catch (error: any) {
    console.error('Error:', error.message);
    client.close();
    process.exit(1);
  }
}

main();
