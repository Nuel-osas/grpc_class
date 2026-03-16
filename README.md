# Sui gRPC Class

Learn how to use gRPC with the Sui blockchain — from setup to streaming to production middleware.

## Quick Setup

```bash
# 1. Install dependencies
npm install

# 2. Get the official Sui proto files
npm run setup:protos

# 3. Run any example
npm run example:01
```

## Project Structure

```
grpc_class/
├── LESSON_NOTES.md              # Full 2-hour lesson notes
├── src/
│   └── client.ts                # gRPC client wrapping all 7 services (22 methods)
├── examples/
│   ├── 01-get-checkpoint.ts     # Get a checkpoint (unary call)
│   ├── 02-get-transaction.ts    # Get transaction details + batch
│   ├── 03-get-balance.ts        # Balances, coin info, owned objects
│   ├── 04-get-object.ts         # Get object + batch get objects
│   ├── 05-stream-checkpoints.ts # Stream live checkpoints (THE key demo)
│   ├── 06-inspect-package.ts    # Inspect smart contract structure
│   ├── 07-other-services.ts     # ServiceInfo, Epoch, NameService
│   └── 08-filter-contract-events.ts # Stream + filter for contract events
├── middleware/
│   ├── server.ts                # gRPC-to-WebSocket bridge for frontends
│   └── frontend-example.html    # Browser page that connects to middleware
└── protos/                      # Sui proto files (run setup:protos to populate)
```

## Examples

| # | Command | What It Demos |
|---|---------|---------------|
| 01 | `npm run example:01` | Get checkpoint — basic unary call |
| 02 | `npm run example:02` | Get transaction + batch transactions |
| 03 | `npm run example:03` | Get balance, list balances, coin info, owned objects |
| 04 | `npm run example:04` | Get object + batch get objects |
| 05 | `npm run example:05` | Stream live checkpoints (30s) |
| 06 | `npm run example:06` | Inspect a Move smart contract |
| 07 | `npm run example:07` | Node info, epoch, SuiNS name lookup |
| 08 | `npm run example:08` | Stream + filter for contract events (2min) |

## Middleware

The middleware bridges gRPC to the browser via WebSocket:

```bash
# Start the middleware server
npm run middleware

# Then open middleware/frontend-example.html in your browser
```

Optional environment variables:
```bash
GRPC_ENDPOINT=fullnode.testnet.sui.io:443
WS_PORT=8080
WATCH_PACKAGE_ID=0x...    # Filter for a specific contract
WATCH_ADDRESS=0x...       # Filter for a specific wallet
```

## The 7 Sui gRPC Services

| Service | Methods | Purpose |
|---------|---------|---------|
| LedgerService | 7 | Read historical data (checkpoints, transactions, objects) |
| StateService | 5 | Query current state (balances, owned objects, dynamic fields) |
| SubscriptionService | 1 | Real-time checkpoint streaming |
| TransactionExecutionService | 2 | Execute & simulate transactions |
| MovePackageService | 4 | Inspect smart contracts |
| NameService | 2 | SuiNS name resolution |
| SignatureVerificationService | 1 | Signature validation |

## Endpoints (Free, No Auth)

| Endpoint | Network |
|----------|---------|
| `fullnode.testnet.sui.io:443` | Testnet |
| `fullnode.mainnet.sui.io:443` | Mainnet |
