/**
 * ERC-8004 TypeScript Type Definitions
 *
 * Type-safe interfaces for ERC-8004 "Trustless Agents" standard
 * https://eips.ethereum.org/EIPS/eip-8004
 */

import type { Address, Hash, Hex } from "viem";

// ============================================================================
// Identity Registry Types
// ============================================================================

/**
 * On-chain metadata entry (key-value pair)
 */
export interface MetadataEntry {
  key: Hash; // bytes32
  value: string;
}

/**
 * Agent registration result
 */
export interface AgentRegistration {
  agentId: bigint;
  chainId: number;
  identityRegistry: Address;
  reputationRegistry: Address;
  validationRegistry: Address;
  tokenURI: string;
  owner: Address;
  registeredAt: Date;
}

// ============================================================================
// Reputation Registry Types
// ============================================================================

/**
 * Feedback entry structure
 */
export interface FeedbackEntry {
  score: number; // 0-100
  tag1: Hash;
  tag2: Hash;
  fileuri: string;
  filehash: Hash;
  timestamp: bigint;
  revoked: boolean;
  responseUri: string;
  responseHash: Hash;
}

/**
 * Feedback submission parameters
 */
export interface FeedbackSubmission {
  agentId: bigint;
  score: number; // 0-100
  tag1?: Hash;
  tag2?: Hash;
  fileuri?: string;
  filehash?: Hash;
  feedbackAuth: Hex; // EIP-191 or ERC-1271 signature
}

/**
 * Feedback authentication payload (for signature generation)
 */
export interface FeedbackAuthPayload {
  agentId: bigint;
  clientAddress: Address;
  indexLimit: bigint;
  expiry: bigint;
  chainId: bigint;
  identityRegistry: Address;
}

/**
 * Reputation summary
 */
export interface ReputationSummary {
  agentId: bigint;
  count: bigint;
  averageScore: bigint; // Scaled by 100 (e.g., 8500 = 85.00)
}

/**
 * Feedback response parameters
 */
export interface FeedbackResponse {
  agentId: bigint;
  clientAddress: Address;
  feedbackIndex: bigint;
  responseUri: string;
  responseHash: Hash;
}

// ============================================================================
// Validation Registry Types
// ============================================================================

/**
 * Validation entry structure
 */
export interface ValidationEntry {
  requester: Address;
  validator: Address;
  agentId: bigint;
  requestUri: string;
  requestHash: Hash;
  response: number; // 0-100
  responseUri: string;
  responseHash: Hash;
  tag: Hash;
  timestamp: bigint;
  responded: boolean;
}

/**
 * Validation request parameters
 */
export interface ValidationRequest {
  validatorAddress: Address;
  agentId: bigint;
  requestUri: string;
  requestHash: Hash;
}

/**
 * Validation response parameters
 */
export interface ValidationResponse {
  requestHash: Hash;
  response: number; // 0-100
  responseUri: string;
  responseHash: Hash;
  tag: Hash;
}

/**
 * Validation summary
 */
export interface ValidationSummary {
  agentId: bigint;
  requestCount: bigint;
  responseCount: bigint;
  averageScore: bigint;
}

// ============================================================================
// Agent Metadata (Off-chain JSON)
// ============================================================================

/**
 * Agent endpoint definition
 */
export interface AgentEndpoint {
  type: "mcp" | "a2a" | "openai" | "wallet" | string;
  url?: string;
  address?: Address; // For wallet type
}

/**
 * Trust model types
 */
export type TrustModel = "reputation" | "crypto-economic" | "tee-attestation";

/**
 * Agent capabilities
 */
export type AgentCapability =
  | "chat"
  | "vision"
  | "code"
  | "transaction"
  | "audio"
  | "image"
  | string;

/**
 * Agent registration metadata (off-chain JSON at tokenURI)
 */
export interface AgentMetadata {
  type: "https://eips.ethereum.org/EIPS/eip-8004#registration-v1";
  name: string;
  description: string;
  image?: string;
  endpoints: AgentEndpoint[];
  registrations: Array<{
    chainId: number;
    registry: Address;
    agentId: string;
  }>;
  supportedTrust: TrustModel[];
  capabilities: AgentCapability[];
  metadata?: {
    version?: string;
    created?: string;
    [key: string]: any;
  };
}

// ============================================================================
// Network Configuration
// ============================================================================

/**
 * Network-specific registry addresses
 */
export interface NetworkRegistries {
  identity: Address;
  reputation: Address;
  validation: Address;
}

/**
 * Supported networks for ERC-8004
 */
export type ERC8004Network =
  | "base"
  | "base-sepolia"
  | "ethereum"
  | "ethereum-sepolia"
  | "arbitrum"
  | "optimism";

// ============================================================================
// Service Layer Types
// ============================================================================

/**
 * ERC-8004 service configuration
 */
export interface ERC8004Config {
  enabled: boolean;
  networks: ERC8004Network[];
  registrations: AgentRegistration[];
  trustModels: TrustModel[];
  metadataUri?: string;
  autoSync: boolean;
  privateKey?: string;
}

/**
 * Transaction result
 */
export interface TransactionResult {
  hash: Hash;
  blockNumber?: bigint;
  success: boolean;
  error?: string;
}
