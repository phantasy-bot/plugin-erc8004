/**
 * ERC-8004 Contract Exports
 *
 * Central export point for all ERC-8004 contract-related code
 */

// ABIs
export { default as IdentityRegistryABI } from "./abis/IdentityRegistry.json";
export { default as ReputationRegistryABI } from "./abis/ReputationRegistry.json";
export { default as ValidationRegistryABI } from "./abis/ValidationRegistry.json";

// Types
export type {
  MetadataEntry,
  AgentRegistration,
  FeedbackEntry,
  FeedbackSubmission,
  FeedbackAuthPayload,
  ReputationSummary,
  FeedbackResponse,
  ValidationEntry,
  ValidationRequest,
  ValidationResponse,
  ValidationSummary,
  AgentEndpoint,
  TrustModel,
  AgentCapability,
  AgentMetadata,
  NetworkRegistries,
  ERC8004Network,
  ERC8004Config,
  TransactionResult,
} from "./types";

// Constants
export {
  ERC8004_REGISTRIES,
  CHAIN_IDS,
  NETWORK_NAMES,
  RPC_URLS,
  EXPLORER_URLS,
  FEEDBACK_TAGS,
  VALIDATION_TAGS,
  formatAgentId,
  parseAgentId,
  getNetworkFromChainId,
} from "./constants";
