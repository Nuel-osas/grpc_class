/**
 * Example 03: Get Balance & Wallet Data
 *
 * Demonstrates: GetBalance, ListBalances, ListOwnedObjects, GetCoinInfo
 * Service: StateService
 */

import { SuiGrpcClient } from '../src/client';

// Replace with any Sui address
const WALLET_ADDRESS = '0x5b45da03d42b064f5e051741b6fed3b29eb817c7923b83b92f37a1d2abf4fbab';
const SUI_COIN_TYPE = '0x2::sui::SUI';

async function main() {
  console.log('--- Example 03: Get Balance & Wallet Data ---\n');
  console.log(`Wallet: ${WALLET_ADDRESS}\n`);

  const client = new SuiGrpcClient();

  try {
    // 1. Get SUI balance
    console.log('1. Get SUI Balance:');
    const balance = await client.getBalance(WALLET_ADDRESS, SUI_COIN_TYPE);
    if (balance.balance) {
      const suiAmount = Number(balance.balance.balance) / 1_000_000_000;
      console.log(`   ${suiAmount.toFixed(4)} SUI\n`);
    } else {
      console.log('   No SUI balance found\n');
    }

    // 2. List all balances
    console.log('2. List All Balances:');
    const allBalances = await client.listBalances(WALLET_ADDRESS, 10);
    if (allBalances.balances && allBalances.balances.length > 0) {
      allBalances.balances.forEach((b: any) => {
        const coinType = b.coin_type || 'Unknown';
        const shortType = coinType.length > 60 ? '...' + coinType.slice(-40) : coinType;
        console.log(`   ${shortType}: ${b.balance || '0'}`);
      });
    } else {
      console.log('   No balances found');
    }
    console.log('');

    // 3. Get SUI coin info
    console.log('3. Get Coin Info (SUI):');
    const coinInfo = await client.getCoinInfo(SUI_COIN_TYPE);
    if (coinInfo.metadata) {
      console.log(`   Name: ${coinInfo.metadata.name || 'N/A'}`);
      console.log(`   Symbol: ${coinInfo.metadata.symbol || 'N/A'}`);
      console.log(`   Decimals: ${coinInfo.metadata.decimals || 'N/A'}`);
      console.log(`   Description: ${coinInfo.metadata.description || 'N/A'}`);
    }
    console.log('');

    // 4. List owned objects
    console.log('4. List Owned Objects (first 5):');
    const objects = await client.listOwnedObjects(WALLET_ADDRESS, 5, undefined, {
      paths: ['object_id', 'version', 'object_type', 'owner']
    });
    if (objects.objects && objects.objects.length > 0) {
      objects.objects.forEach((obj: any, i: number) => {
        console.log(`   ${i + 1}. ${obj.object_id || 'N/A'}`);
        console.log(`      Type: ${obj.object_type || 'N/A'}`);
        console.log(`      Version: ${obj.version || 'N/A'}`);
      });
    } else {
      console.log('   No objects found');
    }

    client.close();
  } catch (error: any) {
    console.error('Error:', error.message);
    client.close();
    process.exit(1);
  }
}

main();
