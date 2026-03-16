/**
 * Example 06: Inspect a Smart Contract (Move Package)
 *
 * Demonstrates: GetPackage, GetFunction, GetDatatype, ListPackageVersions
 * Service: MovePackageService
 *
 * This lets you view the structure of any deployed Move smart contract
 * without needing the source code.
 */

import { SuiGrpcClient } from '../src/client';

// Sui Framework package — always available on all networks
const SUI_FRAMEWORK = '0x0000000000000000000000000000000000000000000000000000000000000002';

async function main() {
  console.log('--- Example 06: Inspect a Smart Contract ---\n');

  const client = new SuiGrpcClient();

  try {
    // 1. Get package info
    console.log('1. Get Package (Sui Framework 0x2):');
    const pkg = await client.getPackage(SUI_FRAMEWORK);

    if (pkg.package) {
      const modules = pkg.package.modules;
      if (modules) {
        const moduleNames = Object.keys(modules);
        console.log(`   Modules found: ${moduleNames.length}`);
        console.log(`   First 10: ${moduleNames.slice(0, 10).join(', ')}`);
      }
    }
    console.log('');

    // 2. Get a function signature
    console.log('2. Get Function (coin::value):');
    const func = await client.getFunction(SUI_FRAMEWORK, 'coin', 'value');
    if (func.function) {
      const f = func.function;
      console.log(`   Name: ${f.name || 'N/A'}`);
      console.log(`   Visibility: ${f.visibility || 'N/A'}`);
      console.log(`   Parameters: ${JSON.stringify(f.parameters || [])}`);
      console.log(`   Return: ${JSON.stringify(f.return_ || f.return || [])}`);
    }
    console.log('');

    // 3. Get a datatype (struct) definition
    console.log('3. Get Datatype (coin::Coin):');
    const datatype = await client.getDatatype(SUI_FRAMEWORK, 'coin', 'Coin');
    if (datatype.datatype) {
      const dt = datatype.datatype;
      console.log(`   Name: ${dt.name || 'N/A'}`);
      console.log(`   Type Parameters: ${JSON.stringify(dt.type_parameters || [])}`);
      if (dt.struct_) {
        console.log(`   Fields: ${JSON.stringify(dt.struct_.fields || [])}`);
      } else if (dt.struct) {
        console.log(`   Fields: ${JSON.stringify(dt.struct.fields || [])}`);
      }
    }
    console.log('');

    // 4. List package versions
    console.log('4. List Package Versions (Sui Framework):');
    const versions = await client.listPackageVersions(SUI_FRAMEWORK, 5);
    if (versions.versions && versions.versions.length > 0) {
      versions.versions.forEach((v: any) => {
        console.log(`   Version ${v.version}: ${v.package_id}`);
      });
    } else {
      console.log('   Only 1 version (original)');
    }

    client.close();
  } catch (error: any) {
    console.error('Error:', error.message);
    client.close();
    process.exit(1);
  }
}

main();
