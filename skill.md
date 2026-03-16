# Sui gRPC — Complete Reference for AI Coding Assistants

> Feed this file to your AI coding assistant (Claude, Cursor, Copilot, etc.) so it understands everything about Sui gRPC and can help you build with it immediately.

---

## What is Sui gRPC?

Sui's gRPC API is the primary interface for interacting with the Sui blockchain. It replaces the deprecated JSON-RPC (shutdown July 2026). It uses Protocol Buffers (protobuf) over HTTP/2 for fast, typed, binary-encoded communication with Sui full nodes.

## Setup Requirements (Node.js / TypeScript)

Every Sui gRPC project needs 3 things:

```bash
# 1. Install packages
npm install @grpc/grpc-js @grpc/proto-loader

# 2. Get proto files from official repo
git clone https://github.com/MystenLabs/sui-apis.git --depth=1
mkdir -p protos && cp -r sui-apis/proto/* protos/ && rm -rf sui-apis

# 3. Create the client (see below)
```

## Proto Loader Options

Always use these options when loading proto files:

```typescript
const PROTO_OPTIONS = {
  keepCase: true,           // Keep snake_case field names matching proto definitions
  longs: String,             // uint64/int64 as strings (JS can't handle >2^53)
  enums: String,             // Enum values as string names
  defaults: true,            // Include default values in responses
  oneofs: true,              // Support oneof fields
  includeDirs: ['protos'],   // Root directory for proto imports
};
```

## Creating a gRPC Client

```typescript
import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import * as path from 'path';

function createServiceClient(protoFile: string, serviceName: string, endpoint: string) {
  const packageDefinition = protoLoader.loadSync(
    path.join('protos/sui/rpc/v2', protoFile),
    {
      keepCase: true,
      longs: String,
      enums: String,
      defaults: true,
      oneofs: true,
      includeDirs: ['protos'],
    }
  );

  const proto = grpc.loadPackageDefinition(packageDefinition) as any;
  // Navigate: sui.rpc.v2.ServiceName
  const parts = serviceName.split('.');
  let service = proto;
  for (const part of parts) service = service[part];

  return new service(endpoint, grpc.credentials.createSsl());
}

// Create clients for each service you need
const ledger = createServiceClient('ledger_service.proto', 'sui.rpc.v2.LedgerService', 'fullnode.testnet.sui.io:443');
const state = createServiceClient('state_service.proto', 'sui.rpc.v2.StateService', 'fullnode.testnet.sui.io:443');
const subscription = createServiceClient('subscription_service.proto', 'sui.rpc.v2.SubscriptionService', 'fullnode.testnet.sui.io:443');
```

## Endpoints

| Endpoint | Network | Auth | Rate Limit |
|----------|---------|------|------------|
| `fullnode.testnet.sui.io:443` | Testnet | None | 100 req/30s |
| `fullnode.mainnet.sui.io:443` | Mainnet | None | 100 req/30s |

For paid providers (QuickNode, Dwellir, etc.):
```typescript
const metadata = new grpc.Metadata();
metadata.add('x-token', 'YOUR_API_KEY');
// Pass metadata as second argument to every call
```

## Credentials

Always use SSL for port 443:
```typescript
const credentials = grpc.credentials.createSsl();
```

For insecure connections (local development only):
```typescript
const credentials = grpc.credentials.createInsecure();
```

---

## All 7 Services and 22 Methods

### Service 1: LedgerService
**Proto file:** `ledger_service.proto`
**Purpose:** Read historical blockchain data — checkpoints, transactions, objects, epochs.

#### GetServiceInfo
```typescript
// No parameters needed
ledger.GetServiceInfo({}, metadata, (err, response) => {
  // response.chain_id: string — digest of genesis checkpoint
  // response.chain: string — "mainnet", "testnet"
  // response.epoch: uint64 (string)
  // response.checkpoint_height: uint64 (string)
  // response.timestamp: google.protobuf.Timestamp { seconds, nanos }
  // response.lowest_available_checkpoint: uint64 (string)
  // response.lowest_available_checkpoint_objects: uint64 (string)
  // response.server: string — software version
});
```

#### GetCheckpoint
```typescript
ledger.GetCheckpoint({
  // One of (both optional — if neither, returns latest):
  sequence_number: '311619028',   // uint64 as string
  // OR
  digest: 'GmS8QMRi...',        // base58 string
  // Optional:
  read_mask: { paths: ['sequence_number', 'digest', 'summary', 'transactions'] }
}, metadata, (err, response) => {
  // response.checkpoint.sequence_number
  // response.checkpoint.digest
  // response.checkpoint.summary.timestamp { seconds, nanos }
  // response.checkpoint.summary.epoch
  // response.checkpoint.summary.total_network_transactions
  // response.checkpoint.summary.epoch_rolling_gas_cost_summary
  // response.checkpoint.transactions[] — array of ExecutedTransaction
});
```

#### GetTransaction
```typescript
ledger.GetTransaction({
  digest: 'EViiqJZ5eP6d...',  // Required. Base58 transaction digest
  read_mask: { paths: ['digest', 'timestamp', 'checkpoint', 'effects', 'events'] }
}, metadata, (err, response) => {
  // response.transaction.digest
  // response.transaction.timestamp { seconds, nanos }
  // response.transaction.checkpoint: uint64 (string)
  // response.transaction.effects.status.status — "SUCCESS" or "FAILURE"
  // response.transaction.effects.gas_used { computation_cost, storage_cost, storage_rebate, non_refundable_storage_fee }
  // response.transaction.events.events[] — array of Event
  // response.transaction.effects.balance_changes[]
});
```

#### BatchGetTransactions
```typescript
ledger.BatchGetTransactions({
  digests: ['digest1', 'digest2', 'digest3'],  // Required
  read_mask: { paths: ['digest', 'effects.status'] }
}, metadata, (err, response) => {
  // response.transactions[] — array of GetTransactionResult
  // Each: result.transaction (ExecutedTransaction) OR result.error (google.rpc.Status)
});
```

#### GetObject
```typescript
ledger.GetObject({
  object_id: '0x0000...0006',  // Required
  version: 123,                 // Optional — specific version
  read_mask: { paths: ['object_id', 'version', 'digest', 'object_type', 'owner'] }
}, metadata, (err, response) => {
  // response.object.object_id
  // response.object.version
  // response.object.digest
  // response.object.object_type — e.g. "0x2::coin::Coin<0x2::sui::SUI>"
  // response.object.owner.address_owner — address string
  // response.object.owner.object_owner — object ID string
  // response.object.owner.shared — { initial_shared_version }
  // response.object.owner.immutable — {}
});
```

#### BatchGetObjects
```typescript
ledger.BatchGetObjects({
  requests: [
    { object_id: '0x...1' },
    { object_id: '0x...2', version: 5 },
  ],
  read_mask: { paths: ['object_id', 'version', 'object_type'] }
}, metadata, (err, response) => {
  // response.objects[] — array of GetObjectResult
  // Each: result.object (Object) OR result.error (google.rpc.Status)
});
```

#### GetEpoch
```typescript
ledger.GetEpoch({
  epoch: 1041,  // Optional — current epoch if omitted
  read_mask: { paths: ['epoch', 'first_checkpoint', 'start_timestamp'] }
}, metadata, (err, response) => {
  // response.epoch.epoch
  // response.epoch.first_checkpoint
  // response.epoch.start_timestamp { seconds, nanos }
});
```

---

### Service 2: StateService
**Proto file:** `state_service.proto`
**Purpose:** Query current on-chain state — balances, objects, dynamic fields.

#### GetBalance
```typescript
state.GetBalance({
  owner: '0x5b45da03d42b...',    // Required
  coin_type: '0x2::sui::SUI'     // Required
}, metadata, (err, response) => {
  // response.balance.coin_type: string
  // response.balance.balance: uint64 (string) — in smallest unit (MIST for SUI)
  // 1 SUI = 1,000,000,000 MIST (9 decimals)
});
```

#### ListBalances
```typescript
state.ListBalances({
  owner: '0x5b45da03d42b...',  // Required
  page_size: 50,                // Optional (default 50, max 1000)
  page_token: Buffer.from('...') // Optional — from previous response
}, metadata, (err, response) => {
  // response.balances[] — array of Balance { coin_type, balance }
  // response.next_page_token — bytes, pass to next call for pagination
});
```

#### GetCoinInfo
```typescript
state.GetCoinInfo({
  coin_type: '0x2::sui::SUI'  // Required
}, metadata, (err, response) => {
  // response.coin_type
  // response.metadata.id — CoinMetadata object ID
  // response.metadata.decimals — uint32
  // response.metadata.name
  // response.metadata.symbol
  // response.metadata.description
  // response.metadata.icon_url
  // response.treasury.id — TreasuryCap object ID
  // response.treasury.total_supply — uint64 (string)
  // response.regulated_metadata — if coin is regulated
});
```

#### ListOwnedObjects
```typescript
state.ListOwnedObjects({
  owner: '0x5b45da03d42b...',     // Required
  page_size: 50,                   // Optional (default 50, max 1000)
  page_token: Buffer.from('...'),  // Optional
  read_mask: { paths: ['object_id', 'version', 'object_type', 'owner'] },
  object_type: '0x2::coin::Coin'   // Optional — filter by type
  // Note: '0x2::coin::Coin' returns ALL Coin<T>, '0x2::coin::Coin<0x2::sui::SUI>' returns only SUI coins
}, metadata, (err, response) => {
  // response.objects[] — array of Object
  // response.next_page_token — bytes
});
```

#### ListDynamicFields
```typescript
state.ListDynamicFields({
  parent: '0xabc123...',          // Required — UID of parent object
  page_size: 50,                   // Optional
  page_token: Buffer.from('...'),  // Optional
  read_mask: { paths: ['parent', 'field_id', 'name', 'value', 'value_type'] }
}, metadata, (err, response) => {
  // response.dynamic_fields[] — array of DynamicField
  //   .kind — "FIELD" or "OBJECT"
  //   .parent — parent object ID
  //   .field_id — this field's object ID
  //   .field_object — the field Object itself
  //   .name — Bcs { name, value } — the dynamic field key
  //   .value — Bcs { name, value } — the dynamic field value
  //   .value_type — string type of the value
  //   .child_id — if dynamic object field, the child object ID
  //   .child_object — the child Object
  // response.next_page_token
});
```

---

### Service 3: SubscriptionService
**Proto file:** `subscription_service.proto`
**Purpose:** Real-time streaming of checkpoints. This is the ONLY streaming method.

#### SubscribeCheckpoints
```typescript
// This returns a STREAM, not a callback
const stream = subscription.SubscribeCheckpoints({
  read_mask: { paths: ['sequence_number', 'digest', 'summary.timestamp', 'transactions'] }
}, metadata);

// Stream events
stream.on('data', (response) => {
  // response.cursor — uint64 (string), checkpoint sequence number
  // response.checkpoint — same structure as GetCheckpoint response
  // response.checkpoint.sequence_number
  // response.checkpoint.digest
  // response.checkpoint.summary.timestamp
  // response.checkpoint.transactions[]
});

stream.on('error', (error) => {
  // error.code — gRPC status code (number)
  // error.message — error description
  // Common: code 14 = UNAVAILABLE (reconnect)
});

stream.on('end', () => {
  // Stream ended gracefully
});

// To stop the stream:
stream.cancel();
```

**Important behavior:**
- Stream starts from the **latest** checkpoint when you subscribe
- Checkpoints arrive **in-order** with **no gaps**
- New checkpoint approximately every **1-2 seconds**
- If connection drops, you need to resubscribe — use `GetCheckpoint` to fill gaps

---

### Service 4: TransactionExecutionService
**Proto file:** `transaction_execution_service.proto`
**Purpose:** Execute and simulate transactions.

#### ExecuteTransaction
```typescript
txExecution.ExecuteTransaction({
  transaction: { /* Transaction proto */ },  // Required — serialized transaction
  signatures: [{ /* UserSignature */ }],      // Required — array of signatures
  read_mask: { paths: ['effects.status', 'checkpoint'] }
}, metadata, (err, response) => {
  // response.transaction — ExecutedTransaction
});
```

**Note:** In practice, you build and sign transactions using the Sui TypeScript SDK (`@mysten/sui`), not raw gRPC. The SDK handles gas selection, coin merging, and BCS serialization. gRPC's ExecuteTransaction expects already-serialized data.

#### SimulateTransaction
```typescript
txExecution.SimulateTransaction({
  transaction: { /* Transaction proto */ },  // Required
  read_mask: { paths: ['effects', 'events'] },
  checks: 'ENABLED',      // or 'DISABLED' to skip validation
  do_gas_selection: true   // Auto-select gas payment
}, metadata, (err, response) => {
  // response.transaction — ExecutedTransaction (simulated)
  // response.command_outputs[] — intermediate results from each command
  //   .return_values[] — CommandOutput { argument, value (Bcs), json }
  //   .mutated_by_ref[] — CommandOutput
});
```

---

### Service 5: MovePackageService
**Proto file:** `move_package_service.proto`
**Purpose:** Inspect Move smart contracts deployed on Sui.

#### GetPackage
```typescript
movePackage.GetPackage({
  package_id: '0x0000...0002'  // Required
}, metadata, (err, response) => {
  // response.package.modules — map of module name → module data
});
```

#### GetFunction
```typescript
movePackage.GetFunction({
  package_id: '0x0000...0002',  // Required
  module_name: 'coin',           // Required
  name: 'value'                  // Required
}, metadata, (err, response) => {
  // response.function.name
  // response.function.visibility
  // response.function.parameters[]
  // response.function.return[]
  // response.function.type_parameters[]
});
```

#### GetDatatype
```typescript
movePackage.GetDatatype({
  package_id: '0x0000...0002',  // Required
  module_name: 'coin',           // Required
  name: 'Coin'                   // Required
}, metadata, (err, response) => {
  // response.datatype.name
  // response.datatype.type_parameters[]
  // response.datatype.struct.fields[] — for structs
  // response.datatype.enum.variants[] — for enums
});
```

#### ListPackageVersions
```typescript
movePackage.ListPackageVersions({
  package_id: '0x0000...0002',  // Required — any version of the package
  page_size: 1000,               // Optional (default 1000, max 10000)
  page_token: Buffer.from('...') // Optional
}, metadata, (err, response) => {
  // response.versions[] — array of { package_id, version }
  // response.next_page_token
});
```

---

### Service 6: NameService
**Proto file:** `name_service.proto`
**Purpose:** Resolve SuiNS names (Sui Name Service, like ENS for Sui).

#### LookupName
```typescript
nameService.LookupName({
  name: '@alice'  // Required — supports "@alice" and "alice.sui" formats
}, metadata, (err, response) => {
  // response.record.id
  // response.record.name — "alice.sui"
  // response.record.registration_nft_id
  // response.record.expiration_timestamp { seconds, nanos }
  // response.record.target_address — the resolved Sui address
  // response.record.data — map<string, string> additional data
});
```

#### ReverseLookupName
```typescript
nameService.ReverseLookupName({
  address: '0x5b45da03d42b...'  // Required
}, metadata, (err, response) => {
  // response.record — same NameRecord structure as LookupName
});
```

---

### Service 7: SignatureVerificationService
**Proto file:** `signature_verification_service.proto`
**Purpose:** Verify signatures without executing on-chain.

#### VerifySignature
```typescript
sigVerification.VerifySignature({
  message: { name: 'PersonalMessage', value: Buffer.from('...') },  // Required — Bcs
  signature: { /* UserSignature */ },  // Required
  address: '0x...',                     // Optional — validate against this address
  jwks: []                              // Optional — JWKs for zkLogin verification
}, metadata, (err, response) => {
  // response.is_valid: boolean
  // response.reason: string — if invalid, why
});
```

---

## Field Masks

Every method supports `read_mask` to request only specific fields. This reduces response size significantly.

```typescript
// Default (no mask) — returns minimal fields only (e.g., object_id, version, digest)
{ }

// Request specific fields
{ read_mask: { paths: ['sequence_number', 'digest', 'summary.timestamp'] } }
```

### Common Field Paths

**Checkpoint:**
- `sequence_number`, `digest`
- `summary` (includes all summary fields)
- `summary.timestamp`, `summary.epoch`, `summary.total_network_transactions`
- `summary.epoch_rolling_gas_cost_summary`
- `transactions` (includes all transaction data)

**ExecutedTransaction:**
- `digest`, `timestamp`, `checkpoint`
- `effects`, `effects.status`, `effects.gas_used`
- `effects.balance_changes`
- `events`, `events.events`, `events.events.event_type`, `events.events.json`
- `transaction` (the transaction input data)

**Object:**
- `object_id`, `version`, `digest`
- `object_type`
- `owner` (includes all owner variants)
- `bcs` (raw BCS data)

**When streaming with transactions and events:**
```typescript
{
  read_mask: {
    paths: [
      'sequence_number',
      'digest',
      'summary.timestamp',
      'transactions',
      'transactions.digest',
      'transactions.timestamp',
      'transactions.events',
      'transactions.events.events',
      'transactions.events.events.event_type',
      'transactions.events.events.json',
      'transactions.effects.status',
      'transactions.effects.gas_used',
      'transactions.effects.balance_changes',
    ]
  }
}
```

---

## Response Structures

### Timestamps
All timestamps are `google.protobuf.Timestamp`:
```typescript
// response.summary.timestamp
{ seconds: "1773704272", nanos: 735000000 }

// Convert to JavaScript Date:
const date = new Date(parseInt(timestamp.seconds) * 1000);
```

### Big Numbers
All uint64 values come as strings (because `longs: String` in proto options):
```typescript
response.checkpoint.sequence_number  // "311619028" — string, not number
Number(response.balance.balance)     // Convert when needed
```

### Oneof Fields
Responses include `_fieldname` properties indicating which oneof variant is set:
```typescript
response._checkpoint  // "checkpoint" — indicates checkpoint field is set
response._digest      // "digest" — indicates which checkpoint_id variant was used
```

### Event Data (Protobuf Value Parsing)
Event JSON data comes wrapped in `google.protobuf.Value` types:
```typescript
// Raw from gRPC:
event.json = {
  structValue: {
    fields: {
      player: { stringValue: "0x123..." },
      score: { numberValue: 42 },
      active: { boolValue: true }
    }
  }
}

// Parser to unwrap:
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
```

---

## Two Call Patterns

### Unary (21 methods) — Request/Response
```typescript
// Callback style (native gRPC)
client.GetCheckpoint(request, metadata, (err, response) => { });

// Promise wrapper (recommended)
function callUnary(service: any, method: string, request: any): Promise<any> {
  return new Promise((resolve, reject) => {
    service[method](request, new grpc.Metadata(), (err: any, res: any) => {
      if (err) reject(err);
      else resolve(res);
    });
  });
}

const checkpoint = await callUnary(ledger, 'GetCheckpoint', { read_mask: { paths: ['sequence_number'] } });
```

### Server Streaming (1 method) — Continuous Push
```typescript
const stream = client.SubscribeCheckpoints(request, metadata);

stream.on('data', (response) => { /* called for each checkpoint */ });
stream.on('error', (error) => { /* handle errors, reconnect */ });
stream.on('end', () => { /* stream ended */ });

// Stop streaming:
stream.cancel();
```

---

## gRPC Status Codes

| Code | Name | Meaning | Action |
|------|------|---------|--------|
| 0 | OK | Success | — |
| 3 | INVALID_ARGUMENT | Bad parameters | Fix request |
| 5 | NOT_FOUND | Object/tx doesn't exist | Check ID |
| 8 | RESOURCE_EXHAUSTED | Rate limited | Back off and retry |
| 13 | INTERNAL | Server error | Retry |
| 14 | UNAVAILABLE | Server temporarily down | Retry with backoff |

---

## Filtering Contract Events from Stream

The most common pattern — stream checkpoints and filter for your contract:

```typescript
const PACKAGE_ID = '0xYourContractPackageId';

const stream = subscription.SubscribeCheckpoints({
  read_mask: {
    paths: [
      'sequence_number',
      'transactions.digest',
      'transactions.events',
      'transactions.events.events',
      'transactions.events.events.event_type',
      'transactions.events.events.json',
      'transactions.effects.status',
    ]
  }
}, metadata);

stream.on('data', (data) => {
  const checkpoint = data.checkpoint;
  if (!checkpoint?.transactions) return;

  checkpoint.transactions.forEach((tx) => {
    if (!tx.events) return;

    // Events may be nested differently
    let events = [];
    if (Array.isArray(tx.events)) events = tx.events;
    else if (tx.events.events) events = tx.events.events;
    else events = [tx.events];

    events.forEach((event) => {
      const eventStr = JSON.stringify(event);
      if (!eventStr.includes(PACKAGE_ID)) return;

      // This event is from your contract
      const eventType = event.event_type || '';
      const shortType = eventType.split('::').pop();
      const eventData = event.json ? parseProtobufValue(event.json) : event;

      console.log(`${shortType}:`, eventData);
    });
  });
});
```

---

## Middleware Pattern (gRPC → WebSocket → Browser)

Browsers cannot use gRPC directly. Use a Node.js middleware:

```typescript
import { WebSocketServer, WebSocket } from 'ws';

// WebSocket server for browsers
const wss = new WebSocketServer({ port: 8080 });
const clients = new Set<WebSocket>();

wss.on('connection', (ws) => {
  clients.add(ws);
  ws.on('close', () => clients.delete(ws));
});

function broadcast(event: any) {
  const msg = JSON.stringify(event);
  clients.forEach(c => { if (c.readyState === WebSocket.OPEN) c.send(msg); });
}

// gRPC stream → filter → broadcast to browsers
const stream = subscription.SubscribeCheckpoints({ read_mask: { paths: [...] } }, metadata);
stream.on('data', (data) => {
  // Filter and broadcast relevant events
  broadcast({ type: 'checkpoint', data: data.checkpoint });
});
```

Frontend connects:
```javascript
const ws = new WebSocket('ws://localhost:8080');
ws.onmessage = (msg) => {
  const event = JSON.parse(msg.data);
  // Update UI with real-time data
};
```

---

## gRPC vs Sui SDK

| Task | Use gRPC | Use SDK (@mysten/sui) |
|------|----------|----------------------|
| Stream live data | Yes — SubscribeCheckpoints | No — SDK can't stream |
| Read balances/objects | Either works | Easier with SDK |
| Build transactions | No — use SDK | Yes |
| Sign transactions | No — use wallet | Yes (with wallet adapter) |
| Execute transactions | Technically yes | Yes — much easier |
| Gas coin selection | No | Yes — automatic |
| Monitor contracts | Yes — streaming | Possible but polling-based |
| Indexers/bots | Yes — best choice | Possible but less efficient |

**In practice, most dApps use both:** SDK for transactions, gRPC for streaming.

---

## Proto Files Reference

All proto files are in `protos/sui/rpc/v2/` from https://github.com/MystenLabs/sui-apis

**Service definitions (7 files):**
- `ledger_service.proto` — GetServiceInfo, GetObject, BatchGetObjects, GetTransaction, BatchGetTransactions, GetCheckpoint, GetEpoch
- `state_service.proto` — ListDynamicFields, ListOwnedObjects, GetCoinInfo, GetBalance, ListBalances
- `subscription_service.proto` — SubscribeCheckpoints
- `transaction_execution_service.proto` — ExecuteTransaction, SimulateTransaction
- `move_package_service.proto` — GetPackage, GetDatatype, GetFunction, ListPackageVersions
- `name_service.proto` — LookupName, ReverseLookupName
- `signature_verification_service.proto` — VerifySignature

**Data model definitions (25 files):**
- `checkpoint.proto` — Checkpoint message
- `checkpoint_summary.proto` — CheckpointSummary with timestamp, epoch, gas costs
- `checkpoint_contents.proto` — CheckpointContents
- `executed_transaction.proto` — ExecutedTransaction with digest, effects, events
- `transaction.proto` — Transaction input data (commands, sender, gas)
- `effects.proto` — TransactionEffects (status, gas_used, balance_changes, modified objects)
- `execution_status.proto` — ExecutionStatus (success/failure)
- `error_reason.proto` — Error reason enums
- `event.proto` — Event (event_type, json data)
- `object.proto` — Object (object_id, version, type, owner, content)
- `object_reference.proto` — ObjectReference (id, version, digest)
- `owner.proto` — Owner types (address, object, shared, immutable)
- `epoch.proto` — Epoch info (validators, timing)
- `system_state.proto` — System state
- `protocol_config.proto` — Protocol configuration
- `gas_cost_summary.proto` — Gas breakdown
- `balance_change.proto` — Balance change info
- `signature.proto` — Signature types
- `signature_scheme.proto` — Signature scheme enums
- `jwk.proto` — JWK for zkLogin
- `move_package.proto` — Package, Module, Function, Datatype descriptors
- `name_service.proto` — NameRecord
- `argument.proto` — Transaction argument types
- `input.proto` — Transaction input types
- `bcs.proto` — BCS (Binary Canonical Serialization) wrapper

**Google common protos (in `protos/google/`):**
- `google/protobuf/field_mask.proto`
- `google/protobuf/timestamp.proto`
- `google/protobuf/any.proto`
- `google/protobuf/duration.proto`
- `google/protobuf/struct.proto` (for event JSON data)
- `google/rpc/status.proto`
- `google/rpc/code.proto`
- `google/rpc/error_details.proto`

---

## Common Patterns

### Pagination
```typescript
let pageToken: string | undefined;
do {
  const response = await callUnary(state, 'ListOwnedObjects', {
    owner: '0x...',
    page_size: 50,
    page_token: pageToken,
  });
  // Process response.objects
  pageToken = response.next_page_token;
} while (pageToken);
```

### Reconnecting Streams
```typescript
function connectStream() {
  const stream = subscription.SubscribeCheckpoints({ read_mask: { paths: [...] } }, metadata);
  stream.on('data', handleCheckpoint);
  stream.on('error', (err) => {
    console.error('Stream error:', err.message);
    setTimeout(connectStream, 3000); // Reconnect after 3s
  });
  stream.on('end', () => {
    setTimeout(connectStream, 1000); // Reconnect after 1s
  });
}
```

### Closing Connections
```typescript
// Always close clients when done
grpc.closeClient(ledgerClient);
grpc.closeClient(stateClient);
// etc.
```

---

## Key Gotchas

1. **Response envelope:** Responses wrap data under a key (e.g., `response.checkpoint`, `response.transaction`, `response.object`)
2. **uint64 as strings:** All large numbers are strings, not numbers. Always `parseInt()` or `Number()` when doing math.
3. **Timestamps:** Always `{ seconds: string, nanos: number }`. Convert with `new Date(parseInt(seconds) * 1000)`.
4. **Event data:** Wrapped in `google.protobuf.Value` — use the parser above to unwrap.
5. **Oneof metadata:** Extra `_fieldname` properties appear in responses — ignore them.
6. **Stream starts at latest:** `SubscribeCheckpoints` begins from the current checkpoint, not from the beginning.
7. **Field masks are paths on the inner object:** For checkpoints, paths are relative to the `Checkpoint` message, not the response wrapper.
8. **page_token is bytes:** Not a string. Pass it as-is from the previous response.
9. **Browsers can't use gRPC:** You need a middleware (WebSocket bridge) for frontend apps.
10. **The SDK handles transactions better:** Don't try to build/sign transactions via raw gRPC — use `@mysten/sui` SDK for that.
