# Sui gRPC Class - Lesson Notes

> Duration: 2 Hours
> Format: Educational session with live demos
> Prerequisites: Basic familiarity with APIs, TypeScript/JavaScript

---

## Lesson Outline (2 Hours)

| Time | Module | Duration |
|------|--------|----------|
| 0:00 | Module 1: What is gRPC? | 15 min |
| 0:15 | Module 2: gRPC vs JSON-RPC on Sui | 10 min |
| 0:25 | Module 3: Setting Up a gRPC Client | 15 min |
| 0:40 | Module 4: The 7 Sui gRPC Services & 22 Methods | 15 min |
| 0:55 | **Break** | 5 min |
| 1:00 | Module 5: Live Demos — Reading Data & Streaming | 20 min |
| 1:20 | Module 6: Filtering for Smart Contract Events | 10 min |
| 1:30 | Module 7: Middleware — Using gRPC in a Frontend | 15 min |
| 1:45 | Module 8: The Killer Use Case — Shared Object Streaming | 10 min |
| 1:55 | Q&A | 5 min |

---

## Module 1: What is gRPC? (15 min)

### Talk Track

gRPC stands for **Google Remote Procedure Call**. It's a way for one program to call a function on another program — across the network — as if it were a local function call.

Three things make it different from what you're used to (REST/JSON APIs):

**1. It uses Protobuf (Protocol Buffers) instead of JSON**

JSON is text:
```json
{
  "sequence_number": "222818464",
  "digest": "abc123def456",
  "timestamp": "1710000000000"
}
```
That's ~120 bytes of human-readable text that has to be parsed character by character.

Protobuf is binary — the same data is ~30 bytes, and it's decoded instantly into typed objects. 5-10x smaller, much faster to parse.

**2. It runs on HTTP/2 instead of HTTP/1.1**

HTTP/1.1 (what REST uses): one request at a time per connection. Send request, wait for response, then send the next one.

HTTP/2 (what gRPC uses): multiple requests on a single connection, all at once. One persistent connection handles everything — no reconnecting, no waiting in line.

**3. It supports streaming**

REST: you ask a question, you get one answer. Want updates? Ask again (polling).

gRPC: you can open a stream where the server pushes data to you continuously. No polling needed.

### Key Visual

```
REST/JSON-RPC:
  Your code → "What's the latest checkpoint?" → Server responds → done
  Your code → "What's the latest checkpoint?" → Server responds → done  (10s later)
  Your code → "What's the latest checkpoint?" → Server responds → done  (10s later)
  (this is polling — wasteful when nothing changed)

gRPC Streaming:
  Your code → "Tell me when checkpoints happen" → Server streams:
    → Checkpoint 100
    → Checkpoint 101
    → Checkpoint 102
    → ...continues until you disconnect
  (push-based — only sends when there's new data)
```

---

## Module 2: gRPC vs JSON-RPC on Sui (10 min)

### Talk Track

Sui is **deprecating JSON-RPC by July 2026**. gRPC is the replacement.

But here's the thing — if you're using the **Sui TypeScript SDK** (`@mysten/sui`), you might not need to care. The SDK will switch from JSON-RPC to gRPC internally. Your code stays the same.

**So who needs to care?**

1. Anyone making **raw JSON-RPC calls** (direct `fetch()` to `sui_getObject`, etc.) — that code breaks in July 2026
2. Anyone who needs **real-time streaming** — the SDK doesn't offer this
3. Anyone building **indexers, bots, or monitoring tools** — gRPC is significantly better for these

### Comparison Table (show on screen)

| Feature | JSON-RPC | gRPC |
|---------|----------|------|
| Data format | JSON text (~200 bytes) | Binary protobuf (~40 bytes) |
| Connection | New HTTP/1.1 per request | Single persistent HTTP/2 |
| Parallelism | Sequential | Multiplexed |
| Field selection | Returns everything | Field masks — pick what you need |
| Type safety | None (raw JSON) | Proto files generate typed clients |
| Batching | Multiple calls | Built-in batch methods |
| Streaming | Not possible | Real-time server push |

### The SDK Question

> "If the SDK handles everything, why learn gRPC?"

Because the SDK is a convenience wrapper for **common operations**. It covers maybe 10 of the 22 gRPC methods. And the big one it doesn't cover is **streaming** — which is the most powerful feature of gRPC.

| SDK covers | SDK does NOT cover |
|------------|-------------------|
| GetObject, GetTransaction | **SubscribeCheckpoints (streaming)** |
| GetBalance, ListBalances | BatchGetObjects, BatchGetTransactions |
| ListOwnedObjects | GetEpoch, GetServiceInfo |
| ExecuteTransaction | ListDynamicFields |
| SimulateTransaction | GetPackage, GetFunction, GetDatatype |

---

## Module 3: Setting Up a gRPC Client (15 min)

### Talk Track

To use gRPC, you always need 3 things. You cannot skip any of them:

```
1. Packages       →  The engine (npm install)
2. Proto files    →  The menu (what methods exist, what data looks like)
3. Client setup   →  The connection (point at a Sui node)
```

This is true for **any** gRPC server, not just Sui. Whether you're connecting to Google APIs, Stripe, or a blockchain — same 3 steps.

### Step 1: Install Packages

```bash
npm install @grpc/grpc-js @grpc/proto-loader
```

- `@grpc/grpc-js` — the gRPC engine for Node.js
- `@grpc/proto-loader` — reads proto files and makes them usable in JavaScript

### Step 2: Get Proto Files

```bash
git clone https://github.com/MystenLabs/sui-apis.git --depth=1
cp -r sui-apis/proto protos
rm -rf sui-apis
```

This gives you 32 proto files. These are the **contract** between your code and the Sui node. They define:
- What methods exist
- What data you send in each request
- What data comes back in each response

**Without proto files, your client doesn't know what to do.** It's like going to a restaurant without a menu.

### Step 3: Create the Client

```typescript
import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';

// 1. Load the proto file
const packageDefinition = protoLoader.loadSync(
  'protos/sui/rpc/v2/ledger_service.proto',
  {
    keepCase: true,        // snake_case field names
    longs: String,          // big numbers as strings
    enums: String,          // enum names as strings
    defaults: true,         // include default values
    oneofs: true,           // support oneof fields
    includeDirs: ['protos'], // where to find imported protos
  }
);

// 2. Get the service constructor
const proto = grpc.loadPackageDefinition(packageDefinition);
const LedgerService = proto.sui.rpc.v2.LedgerService;

// 3. Create the client
const client = new LedgerService(
  'fullnode.testnet.sui.io:443',
  grpc.credentials.createSsl()
);
```

### Explain Each Part

- **`protoLoader.loadSync()`** — reads the proto file and converts it to a JavaScript-usable definition
- **`grpc.loadPackageDefinition()`** — takes that definition and creates service constructors
- **`new LedgerService(endpoint, credentials)`** — creates the actual client connected to a Sui node
- **`grpc.credentials.createSsl()`** — enables TLS/SSL (required for port 443)

### Available Endpoints (Free, No Auth)

| Endpoint | Network |
|----------|---------|
| `fullnode.testnet.sui.io:443` | Testnet |
| `fullnode.mainnet.sui.io:443` | Mainnet |

For paid providers (QuickNode, etc.), you add an auth token:
```typescript
const metadata = new grpc.Metadata();
metadata.add('x-token', 'YOUR_API_KEY');
```

---

## Module 4: The 7 Sui gRPC Services & 22 Methods (15 min)

### Talk Track

Sui's gRPC API is organized into 7 services. Each service groups related methods. Think of services as categories on a restaurant menu.

### Service 1: LedgerService (7 methods)
> Read historical blockchain data

| Method | What It Does |
|--------|-------------|
| `GetServiceInfo()` | Node health check — chain ID, epoch, checkpoint height |
| `GetObject(object_id)` | Fetch any object by ID |
| `BatchGetObjects(ids[])` | Fetch multiple objects in one call |
| `GetTransaction(digest)` | Get transaction details |
| `BatchGetTransactions(digests[])` | Fetch multiple transactions in one call |
| `GetCheckpoint(seq \| digest)` | Get a checkpoint (latest if no ID) |
| `GetEpoch(epoch?)` | Get epoch details |

### Service 2: StateService (5 methods)
> Query current on-chain state

| Method | What It Does |
|--------|-------------|
| `ListDynamicFields(parent)` | List dynamic fields on an object |
| `ListOwnedObjects(owner)` | List all objects owned by an address |
| `GetCoinInfo(coin_type)` | Get coin metadata (decimals, symbol, etc.) |
| `GetBalance(owner, coin_type)` | Get balance for a specific token |
| `ListBalances(owner)` | Get all token balances for an address |

### Service 3: SubscriptionService (1 method)
> Real-time streaming — THE reason for gRPC

| Method | What It Does |
|--------|-------------|
| `SubscribeCheckpoints()` | Stream live checkpoints — in-order, no gaps, push-based |

### Service 4: TransactionExecutionService (2 methods)
> Submit and simulate transactions

| Method | What It Does |
|--------|-------------|
| `ExecuteTransaction(tx, signatures)` | Execute a signed transaction |
| `SimulateTransaction(tx)` | Dry-run without executing (no gas cost) |

### Service 5: MovePackageService (4 methods)
> Inspect smart contracts

| Method | What It Does |
|--------|-------------|
| `GetPackage(id)` | Get full package metadata |
| `GetDatatype(pkg, module, name)` | Get a struct/enum definition |
| `GetFunction(pkg, module, name)` | Get a function signature |
| `ListPackageVersions(id)` | List all versions of a package |

### Service 6: NameService (2 methods)
> SuiNS name resolution (like ENS for Sui)

| Method | What It Does |
|--------|-------------|
| `LookupName(name)` | Resolve `@alice` or `alice.sui` to an address |
| `ReverseLookupName(address)` | Get the SuiNS name for an address |

### Service 7: SignatureVerificationService (1 method)
> Validate signatures

| Method | What It Does |
|--------|-------------|
| `VerifySignature(message, signature)` | Verify a signature (supports zkLogin) |

### Key Point: Unary vs Streaming

21 out of 22 methods are **unary** — request in, response out. Same concept as a normal API call. Only `SubscribeCheckpoints` streams.

So the advantage of gRPC for unary calls isn't streaming — it's speed, smaller payloads, field masks, and type safety.

### Field Masks — A gRPC Superpower

Every method supports field masks. Instead of getting everything:

```typescript
// Without field mask — returns EVERYTHING (huge response)
client.GetCheckpoint({});

// With field mask — returns only what you asked for
client.GetCheckpoint({
  read_mask: {
    paths: ['sequence_number', 'digest', 'summary.timestamp']
  }
});
```

Common field paths:
- **Checkpoint**: `sequence_number`, `digest`, `summary`, `summary.timestamp`, `summary.epoch`, `transactions`
- **Transaction**: `digest`, `effects`, `events`, `effects.status`, `effects.gas_used`
- **Object**: `object_id`, `version`, `digest`, `object_type`, `owner`

---

## Module 5: Live Demos — Reading Data & Streaming (20 min)

### Demo 1: Get a Checkpoint (Unary Call)

> Show `examples/01-get-checkpoint.ts`

```bash
npx ts-node examples/01-get-checkpoint.ts
```

Walk through:
- Creating the client
- Calling `GetCheckpoint` with field masks
- Reading the response (sequence number, digest, timestamp, transactions)

### Demo 2: Get a Transaction

> Show `examples/02-get-transaction.ts`

```bash
npx ts-node examples/02-get-transaction.ts
```

Walk through:
- Getting a transaction digest from a checkpoint
- Calling `GetTransaction` with field masks
- Reading effects, status, gas usage

### Demo 3: Query Wallet Data

> Show `examples/03-get-balance.ts`

```bash
npx ts-node examples/03-get-balance.ts
```

Walk through:
- Calling `GetBalance` for SUI
- Calling `ListBalances` for all tokens
- Calling `ListOwnedObjects`
- Calling `GetCoinInfo`

### Demo 4: Get Object

> Show `examples/04-get-object.ts`

```bash
npx ts-node examples/04-get-object.ts
```

Walk through:
- Fetching an object by ID
- Using `BatchGetObjects` for multiple objects
- Reading object type, version, owner

### Demo 5: Stream Checkpoints (The Star Demo)

> Show `examples/05-stream-checkpoints.ts`

```bash
npx ts-node examples/05-stream-checkpoints.ts
```

Walk through:
- The difference between `stream.on('data')` vs a callback
- How checkpoints arrive every ~1-2 seconds
- Field masks on streaming
- How to cancel a stream

### Demo 6: Inspect a Smart Contract

> Show `examples/06-inspect-package.ts`

```bash
npx ts-node examples/06-inspect-package.ts
```

Walk through:
- `GetPackage` — view modules in a contract
- `GetFunction` — view function signatures
- `GetDatatype` — view struct definitions

### Demo 7: Other Services

> Show `examples/07-other-services.ts`

```bash
npx ts-node examples/07-other-services.ts
```

Walk through:
- `GetServiceInfo` — node health check
- `GetEpoch` — current epoch info
- `LookupName` / `ReverseLookupName` — SuiNS resolution
- `SimulateTransaction` — dry-run concept

---

## Module 6: Filtering for Smart Contract Events (10 min)

### Talk Track

Streaming checkpoints is powerful, but you get **every** checkpoint with **every** transaction. Most of them aren't relevant to you. You need to filter.

### Demo: Monitor a Specific Contract

> Show `examples/08-filter-contract-events.ts`

```bash
npx ts-node examples/08-filter-contract-events.ts
```

The pattern:
1. Subscribe to checkpoints with transaction + event data
2. For each checkpoint, loop through transactions
3. Check if the transaction involves your contract's package ID
4. If yes, parse the event type and data

```typescript
// Subscribe with event data
const stream = client.subscribeCheckpoints({
  paths: [
    'sequence_number',
    'transactions.digest',
    'transactions.events',
    'transactions.effects.status'
  ]
});

// Filter for your contract
stream.on('data', (data) => {
  data.checkpoint.transactions?.forEach(tx => {
    const txStr = JSON.stringify(tx);
    if (txStr.includes(YOUR_PACKAGE_ID)) {
      // This transaction is from your contract!
      console.log('Contract event found:', tx.events);
    }
  });
});
```

### Key Point

The server sends all checkpoints — the filtering happens **on your side**. This is still efficient because:
- Field masks reduce each checkpoint to only the data you need
- The stream is push-based — no polling overhead
- Processing is instant — you're just checking a string

---

## Module 7: Middleware — Using gRPC in a Frontend (15 min)

### Talk Track

Here's the catch: **browsers cannot speak gRPC**. Browsers use HTTP/1.1 for fetch requests. gRPC needs HTTP/2 with binary protobuf. They're incompatible.

So if you want gRPC data in your React/Next.js frontend, you need a **middleware** — a Node.js backend server that acts as a translator.

```
Browser (React)  ←→  WebSocket  ←→  Middleware (Node.js)  ←→  gRPC  ←→  Sui Node
```

### The Middleware Does 3 Things

1. **Connects** to the Sui node via gRPC
2. **Filters** for relevant data (your contract, your wallet, etc.)
3. **Pushes** updates to the frontend via WebSocket

### Demo: WebSocket Middleware

> Show `middleware/server.ts`

```bash
npx ts-node middleware/server.ts
```

Walk through the code:
- Setting up the gRPC client (same 3 steps)
- Setting up a WebSocket server
- Subscribing to checkpoints
- Filtering events
- Broadcasting to connected browsers

### The Architecture

```
Frontend (React/Next.js)
    |
    ├── Sui SDK → for transactions (MoveCalls, signing)
    |             the SDK handles gas, signing, submission
    |
    └── WebSocket → connects to your middleware
                    receives real-time updates
                    (balance changes, new transactions, events)

Middleware (Node.js)
    |
    └── gRPC Client → streams from Sui node
                       filters for relevant data
                       pushes to frontend via WebSocket

Sui Node
    |
    └── gRPC Server → serves all 22 methods + streaming
```

### What the Middleware Does NOT Do

- Sign transactions (the wallet does this in the browser)
- Build MoveCalls (the SDK does this in the frontend)
- Replace the SDK (they're teammates, not competitors)

---

## Module 8: The Killer Use Case — Shared Object Streaming (10 min)

### Talk Track

This is the **#1 practical reason** gRPC matters. Everything else — reading balances, fetching objects — the SDK handles fine. But this use case? Only gRPC solves it well.

### The Problem: Stale Data on Shared Objects

Shared objects on Sui can be mutated by anyone. When you build a transaction using old data (stale object version), it fails.

```
Polling approach (SDK):
  1. Fetch pool state          → version 50
  2. Someone else swaps        → pool is now version 51
  3. You submit swap using v50 → FAILS: "object version mismatch"
  4. Fetch again, rebuild, retry...
```

### The Solution: gRPC Streaming

```
Streaming approach (gRPC):
  1. Stream checkpoints continuously
  2. Detect pool state change → now version 51
  3. Build swap using v51 → SUCCESS
```

You see the change the **instant** it happens. No delay, no stale data.

### The Full Flow

gRPC doesn't replace the SDK — it feeds it fresher data:

```
gRPC stream → detects shared object changed (new version)
    ↓
Your code → uses fresh version to build transaction
    ↓
SDK → constructs the MoveCall
    ↓
Wallet → signs it
    ↓
SDK → submits it
    ↓
SUCCESS (first try, no retries)
```

### Can You Pay More Gas for Priority?

No. Sui doesn't work like Ethereum. Validators use **consensus** to order transactions on shared objects. Gas price doesn't affect ordering.

The edge comes from **speed of submission** — seeing the change first (gRPC streaming) and submitting first (low latency).

### Where This Matters

- **DEX arbitrage bots** — seeing a price change 100ms earlier = profit
- **High-frequency trading** — always need latest pool state
- **On-chain gaming** — shared game state changes constantly
- **Auctions** — competing to mutate the same object

---

## Q&A (5 min)

### Common Questions to Prepare For

**Q: Do I need gRPC for a basic dApp?**
A: No. The Sui SDK handles everything for standard dApps. You need gRPC for streaming, monitoring, and high-performance use cases.

**Q: Can I use gRPC directly in React?**
A: No. Browsers can't speak gRPC. You need a middleware server in between.

**Q: Should I worry about JSON-RPC deprecation?**
A: Only if you make raw JSON-RPC calls. If you use the Sui SDK, it handles the migration internally.

**Q: Is gRPC free to use?**
A: Yes. Official Sui endpoints (`fullnode.testnet.sui.io:443`) are free and don't require authentication. They are rate-limited though (100 requests per 30 seconds).

**Q: Can gRPC make MoveCalls?**
A: Technically yes — `TransactionExecutionService.ExecuteTransaction()` exists. But in practice, you use the Sui SDK + wallet for transactions, and gRPC for reading/streaming data.

---

## Key Takeaways for Students

1. **gRPC is the future of Sui data access** — JSON-RPC is deprecated by July 2026
2. **3 steps to set up**: packages, proto files, client — you can't skip any
3. **7 services, 22 methods** — but 21 are unary (request/response), only 1 streams
4. **The SDK handles most things** — gRPC is for streaming, monitoring, and performance
5. **Browsers can't speak gRPC** — you need middleware for frontend apps
6. **The killer use case**: streaming shared object state for fresher data on mutations
7. **gRPC + SDK are teammates** — gRPC is the eyes (sees changes), SDK is the hands (executes transactions)
