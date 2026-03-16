/**
 * Sui gRPC Client
 *
 * A wrapper class that connects to all 7 Sui gRPC services
 * and exposes all 22 methods with clean async/await APIs.
 *
 * Setup requirements:
 *   1. npm install @grpc/grpc-js @grpc/proto-loader
 *   2. Proto files in ./protos (from https://github.com/MystenLabs/sui-apis)
 *   3. Create client: new SuiGrpcClient('fullnode.testnet.sui.io:443')
 */

import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import * as path from 'path';

// ============================================================
// Available Sui gRPC Endpoints (Free, No Auth Required)
// ============================================================
export const SUI_TESTNET_GRPC = 'fullnode.testnet.sui.io:443';
export const SUI_MAINNET_GRPC = 'fullnode.mainnet.sui.io:443';
export const DEFAULT_ENDPOINT = SUI_TESTNET_GRPC;

// Proto file paths (relative to project root)
const PROTO_DIR = path.join(__dirname, '../protos');
const PROTO_FILES = {
  ledger: path.join(PROTO_DIR, 'sui/rpc/v2/ledger_service.proto'),
  state: path.join(PROTO_DIR, 'sui/rpc/v2/state_service.proto'),
  subscription: path.join(PROTO_DIR, 'sui/rpc/v2/subscription_service.proto'),
  transactionExecution: path.join(PROTO_DIR, 'sui/rpc/v2/transaction_execution_service.proto'),
  movePackage: path.join(PROTO_DIR, 'sui/rpc/v2/move_package_service.proto'),
  nameService: path.join(PROTO_DIR, 'sui/rpc/v2/name_service.proto'),
  signatureVerification: path.join(PROTO_DIR, 'sui/rpc/v2/signature_verification_service.proto'),
};

// Proto loader options — these control how proto files are parsed
const PROTO_OPTIONS = {
  keepCase: true,        // Keep field names as snake_case (matching proto definitions)
  longs: String,          // Represent int64/uint64 as strings (JS can't handle big ints natively)
  enums: String,          // Represent enums as their string names instead of numbers
  defaults: true,         // Include default values in responses
  oneofs: true,           // Support oneof fields (e.g., checkpoint_id can be sequence_number OR digest)
  includeDirs: [PROTO_DIR], // Where to find imported proto files
};

/**
 * Sui gRPC Client — wraps all 7 services into one class
 */
export class SuiGrpcClient {
  private ledgerService: any;
  private stateService: any;
  private subscriptionService: any;
  private txExecutionService: any;
  private movePackageService: any;
  private nameService: any;
  private signatureService: any;
  private credentials: grpc.ChannelCredentials;
  private metadata: grpc.Metadata;

  constructor(endpoint: string = DEFAULT_ENDPOINT) {
    // SSL credentials for secure connection (required for port 443)
    this.credentials = grpc.credentials.createSsl();

    // Metadata — empty for free endpoints, add 'x-token' for paid providers
    this.metadata = new grpc.Metadata();

    // Load all 7 services
    this.ledgerService = this.loadService(PROTO_FILES.ledger, 'sui.rpc.v2.LedgerService', endpoint);
    this.stateService = this.loadService(PROTO_FILES.state, 'sui.rpc.v2.StateService', endpoint);
    this.subscriptionService = this.loadService(PROTO_FILES.subscription, 'sui.rpc.v2.SubscriptionService', endpoint);
    this.txExecutionService = this.loadService(PROTO_FILES.transactionExecution, 'sui.rpc.v2.TransactionExecutionService', endpoint);
    this.movePackageService = this.loadService(PROTO_FILES.movePackage, 'sui.rpc.v2.MovePackageService', endpoint);
    this.nameService = this.loadService(PROTO_FILES.nameService, 'sui.rpc.v2.NameService', endpoint);
    this.signatureService = this.loadService(PROTO_FILES.signatureVerification, 'sui.rpc.v2.SignatureVerificationService', endpoint);
  }

  /**
   * Load a gRPC service from a proto file.
   * This is the core pattern: load proto → get definition → create client.
   */
  private loadService(protoPath: string, serviceName: string, endpoint: string): any {
    const packageDefinition = protoLoader.loadSync(protoPath, PROTO_OPTIONS);
    const protoDescriptor = grpc.loadPackageDefinition(packageDefinition) as any;

    // Navigate the package tree: sui.rpc.v2.ServiceName
    const parts = serviceName.split('.');
    let service = protoDescriptor;
    for (const part of parts) {
      service = service[part];
    }

    return new service(endpoint, this.credentials);
  }

  /**
   * Helper to wrap gRPC callback-style calls in Promises
   */
  private callUnary(service: any, method: string, request: any): Promise<any> {
    return new Promise((resolve, reject) => {
      service[method](request, this.metadata, (err: any, response: any) => {
        if (err) reject(err);
        else resolve(response);
      });
    });
  }

  // ============================================================
  // SERVICE 1: LedgerService (7 methods)
  // Historical blockchain data
  // ============================================================

  /** Get node info: chain ID, epoch, checkpoint height, software version */
  async getServiceInfo(): Promise<any> {
    return this.callUnary(this.ledgerService, 'GetServiceInfo', {});
  }

  /** Fetch any object by ID, optionally at a specific version */
  async getObject(objectId: string, version?: number, readMask?: { paths: string[] }): Promise<any> {
    const request: any = { object_id: objectId };
    if (version) request.version = version;
    if (readMask) request.read_mask = readMask;
    return this.callUnary(this.ledgerService, 'GetObject', request);
  }

  /** Batch fetch multiple objects in one call */
  async batchGetObjects(objectIds: string[], readMask?: { paths: string[] }): Promise<any> {
    const requests = objectIds.map(id => ({ object_id: id }));
    const request: any = { requests };
    if (readMask) request.read_mask = readMask;
    return this.callUnary(this.ledgerService, 'BatchGetObjects', request);
  }

  /** Get transaction details by digest */
  async getTransaction(digest: string, readMask?: { paths: string[] }): Promise<any> {
    const request: any = { digest };
    if (readMask) request.read_mask = readMask;
    return this.callUnary(this.ledgerService, 'GetTransaction', request);
  }

  /** Batch fetch multiple transactions in one call */
  async batchGetTransactions(digests: string[], readMask?: { paths: string[] }): Promise<any> {
    const request: any = { digests };
    if (readMask) request.read_mask = readMask;
    return this.callUnary(this.ledgerService, 'BatchGetTransactions', request);
  }

  /** Get checkpoint by sequence number or digest. If neither, returns latest. */
  async getCheckpoint(sequenceNumber?: string, digest?: string, readMask?: { paths: string[] }): Promise<any> {
    const request: any = {};
    if (sequenceNumber) request.sequence_number = sequenceNumber;
    if (digest) request.digest = digest;
    if (readMask) request.read_mask = readMask;
    return this.callUnary(this.ledgerService, 'GetCheckpoint', request);
  }

  /** Get epoch details. If no epoch specified, returns current. */
  async getEpoch(epoch?: number, readMask?: { paths: string[] }): Promise<any> {
    const request: any = {};
    if (epoch !== undefined) request.epoch = epoch;
    if (readMask) request.read_mask = readMask;
    return this.callUnary(this.ledgerService, 'GetEpoch', request);
  }

  // ============================================================
  // SERVICE 2: StateService (5 methods)
  // Current on-chain state
  // ============================================================

  /** List dynamic fields on an object */
  async listDynamicFields(parent: string, pageSize?: number, pageToken?: string, readMask?: { paths: string[] }): Promise<any> {
    const request: any = { parent };
    if (pageSize) request.page_size = pageSize;
    if (pageToken) request.page_token = pageToken;
    if (readMask) request.read_mask = readMask;
    return this.callUnary(this.stateService, 'ListDynamicFields', request);
  }

  /** List objects owned by an address, optionally filtered by type */
  async listOwnedObjects(owner: string, pageSize?: number, pageToken?: string, readMask?: { paths: string[] }, objectType?: string): Promise<any> {
    const request: any = { owner };
    if (pageSize) request.page_size = pageSize;
    if (pageToken) request.page_token = pageToken;
    if (readMask) request.read_mask = readMask;
    if (objectType) request.object_type = objectType;
    return this.callUnary(this.stateService, 'ListOwnedObjects', request);
  }

  /** Get coin metadata: decimals, name, symbol, supply */
  async getCoinInfo(coinType: string): Promise<any> {
    return this.callUnary(this.stateService, 'GetCoinInfo', { coin_type: coinType });
  }

  /** Get balance for a specific coin type owned by an address */
  async getBalance(owner: string, coinType: string): Promise<any> {
    return this.callUnary(this.stateService, 'GetBalance', { owner, coin_type: coinType });
  }

  /** List all coin balances for an address */
  async listBalances(owner: string, pageSize?: number, pageToken?: string): Promise<any> {
    const request: any = { owner };
    if (pageSize) request.page_size = pageSize;
    if (pageToken) request.page_token = pageToken;
    return this.callUnary(this.stateService, 'ListBalances', request);
  }

  // ============================================================
  // SERVICE 3: SubscriptionService (1 method)
  // Real-time streaming — THE reason for gRPC
  // ============================================================

  /** Stream live checkpoints. Returns a readable stream, not a promise. */
  subscribeCheckpoints(readMask?: { paths: string[] }): grpc.ClientReadableStream<any> {
    const request: any = {};
    if (readMask) request.read_mask = readMask;
    return this.subscriptionService.SubscribeCheckpoints(request, this.metadata);
  }

  // ============================================================
  // SERVICE 4: TransactionExecutionService (2 methods)
  // Submit and simulate transactions
  // ============================================================

  /** Execute a signed transaction */
  async executeTransaction(transaction: any, signatures: any[], readMask?: { paths: string[] }): Promise<any> {
    const request: any = { transaction, signatures };
    if (readMask) request.read_mask = readMask;
    return this.callUnary(this.txExecutionService, 'ExecuteTransaction', request);
  }

  /** Simulate a transaction without executing (dry-run, no gas cost) */
  async simulateTransaction(transaction: any, readMask?: { paths: string[] }): Promise<any> {
    const request: any = { transaction };
    if (readMask) request.read_mask = readMask;
    return this.callUnary(this.txExecutionService, 'SimulateTransaction', request);
  }

  // ============================================================
  // SERVICE 5: MovePackageService (4 methods)
  // Smart contract introspection
  // ============================================================

  /** Get full package metadata and modules */
  async getPackage(packageId: string): Promise<any> {
    return this.callUnary(this.movePackageService, 'GetPackage', { package_id: packageId });
  }

  /** Get a struct/enum definition from a package */
  async getDatatype(packageId: string, moduleName: string, name: string): Promise<any> {
    return this.callUnary(this.movePackageService, 'GetDatatype', {
      package_id: packageId, module_name: moduleName, name
    });
  }

  /** Get a function signature from a package */
  async getFunction(packageId: string, moduleName: string, name: string): Promise<any> {
    return this.callUnary(this.movePackageService, 'GetFunction', {
      package_id: packageId, module_name: moduleName, name
    });
  }

  /** List all versions of a package */
  async listPackageVersions(packageId: string, pageSize?: number, pageToken?: string): Promise<any> {
    const request: any = { package_id: packageId };
    if (pageSize) request.page_size = pageSize;
    if (pageToken) request.page_token = pageToken;
    return this.callUnary(this.movePackageService, 'ListPackageVersions', request);
  }

  // ============================================================
  // SERVICE 6: NameService (2 methods)
  // SuiNS name resolution
  // ============================================================

  /** Resolve a SuiNS name (@alice or alice.sui) to an address */
  async lookupName(name: string): Promise<any> {
    return this.callUnary(this.nameService, 'LookupName', { name });
  }

  /** Get the SuiNS name linked to an address */
  async reverseLookupName(address: string): Promise<any> {
    return this.callUnary(this.nameService, 'ReverseLookupName', { address });
  }

  // ============================================================
  // SERVICE 7: SignatureVerificationService (1 method)
  // Signature validation
  // ============================================================

  /** Verify a signature against a message */
  async verifySignature(message: any, signature: any, address?: string): Promise<any> {
    const request: any = { message, signature };
    if (address) request.address = address;
    return this.callUnary(this.signatureService, 'VerifySignature', request);
  }

  // ============================================================
  // Cleanup
  // ============================================================

  /** Close all service connections */
  close(): void {
    const services = [
      this.ledgerService,
      this.stateService,
      this.subscriptionService,
      this.txExecutionService,
      this.movePackageService,
      this.nameService,
      this.signatureService,
    ];
    services.forEach(s => { if (s) grpc.closeClient(s); });
  }
}
