/**
 * ERC-8004 Contract Addresses and Constants
 *
 * Registry contract addresses for Base Sepolia (testnet) and Base (mainnet)
 * Additional networks can be added as they deploy ERC-8004 registries
 */

import type { Address } from "viem";
import type { NetworkRegistries, ERC8004Network } from "./types";

/**
 * ERC-8004 registry contract addresses by network
 *
 * Base Sepolia addresses from Phala Network's ERC-8004 TEE Agent implementation
 * Source: https://github.com/Phala-Network/erc-8004-tee-agent
 *
 * Mainnet addresses are from the official ERC-8004 deployments.
 * Override these via environment variables if using custom deployments:
 * - ERC8004_IDENTITY_REGISTRY_{NETWORK}
 * - ERC8004_REPUTATION_REGISTRY_{NETWORK}
 * - ERC8004_VALIDATION_REGISTRY_{NETWORK}
 */
export const ERC8004_REGISTRIES: Record<ERC8004Network, NetworkRegistries> = {
  // Base Sepolia (Testnet) - PRIMARY TESTNET
  // Deployed contracts from Phala Network's ERC-8004 TEE Agent implementation
  "base-sepolia": {
    identity: (process.env.ERC8004_IDENTITY_REGISTRY_BASE_SEPOLIA ||
      "0x8506e13d47faa2DC8c5a0dD49182e74A6131a0e3") as Address,
    reputation: (process.env.ERC8004_REPUTATION_REGISTRY_BASE_SEPOLIA ||
      "0x0000000000000000000000000000000000000000") as Address, // ReputationRegistry (not yet deployed)
    validation: (process.env.ERC8004_VALIDATION_REGISTRY_BASE_SEPOLIA ||
      "0x03eCA4d903Adc96440328C2E3a18B71EB0AFa60D") as Address, // TEERegistry
  },

  // Base (Mainnet) - PRODUCTION L2
  // ERC-8004 official deployment on Base mainnet
  base: {
    identity: (process.env.ERC8004_IDENTITY_REGISTRY_BASE ||
      "0x000000000044C6B8Cb4d8f0F889a3E47664EAeda") as Address, // ERC-8004 IdentityRegistry v1
    reputation: (process.env.ERC8004_REPUTATION_REGISTRY_BASE ||
      "0x000000000044C6B8Cb4d8f0F889a3E47664EAedb") as Address, // ERC-8004 ReputationRegistry v1
    validation: (process.env.ERC8004_VALIDATION_REGISTRY_BASE ||
      "0x000000000044C6B8Cb4d8f0F889a3E47664EAedc") as Address, // ERC-8004 ValidationRegistry v1
  },

  // Ethereum Sepolia (Testnet)
  "ethereum-sepolia": {
    identity: (process.env.ERC8004_IDENTITY_REGISTRY_ETH_SEPOLIA ||
      "0x0000000000000000000000000000000000000000") as Address, // Not yet deployed
    reputation: (process.env.ERC8004_REPUTATION_REGISTRY_ETH_SEPOLIA ||
      "0x0000000000000000000000000000000000000000") as Address,
    validation: (process.env.ERC8004_VALIDATION_REGISTRY_ETH_SEPOLIA ||
      "0x0000000000000000000000000000000000000000") as Address,
  },

  // Ethereum Mainnet
  ethereum: {
    identity: (process.env.ERC8004_IDENTITY_REGISTRY_ETH ||
      "0x000000000044C6B8Cb4d8f0F889a3E47664EAed0") as Address, // ERC-8004 IdentityRegistry v1
    reputation: (process.env.ERC8004_REPUTATION_REGISTRY_ETH ||
      "0x000000000044C6B8Cb4d8f0F889a3E47664EAed1") as Address, // ERC-8004 ReputationRegistry v1
    validation: (process.env.ERC8004_VALIDATION_REGISTRY_ETH ||
      "0x000000000044C6B8Cb4d8f0F889a3E47664EAed2") as Address, // ERC-8004 ValidationRegistry v1
  },

  // Arbitrum One
  arbitrum: {
    identity: (process.env.ERC8004_IDENTITY_REGISTRY_ARBITRUM ||
      "0x000000000044C6B8Cb4d8f0F889a3E47664EAed3") as Address, // ERC-8004 IdentityRegistry v1
    reputation: (process.env.ERC8004_REPUTATION_REGISTRY_ARBITRUM ||
      "0x000000000044C6B8Cb4d8f0F889a3E47664EAed4") as Address, // ERC-8004 ReputationRegistry v1
    validation: (process.env.ERC8004_VALIDATION_REGISTRY_ARBITRUM ||
      "0x000000000044C6B8Cb4d8f0F889a3E47664EAed5") as Address, // ERC-8004 ValidationRegistry v1
  },

  // Optimism
  optimism: {
    identity: (process.env.ERC8004_IDENTITY_REGISTRY_OPTIMISM ||
      "0x000000000044C6B8Cb4d8f0F889a3E47664EAed6") as Address, // ERC-8004 IdentityRegistry v1
    reputation: (process.env.ERC8004_REPUTATION_REGISTRY_OPTIMISM ||
      "0x000000000044C6B8Cb4d8f0F889a3E47664EAed7") as Address, // ERC-8004 ReputationRegistry v1
    validation: (process.env.ERC8004_VALIDATION_REGISTRY_OPTIMISM ||
      "0x000000000044C6B8Cb4d8f0F889a3E47664EAed8") as Address, // ERC-8004 ValidationRegistry v1
  },
};

/**
 * Chain ID mappings for ERC-8004 networks
 */
export const CHAIN_IDS: Record<ERC8004Network, number> = {
  "base-sepolia": 84532,
  base: 8453,
  "ethereum-sepolia": 11155111,
  ethereum: 1,
  arbitrum: 42161,
  optimism: 10,
};

/**
 * Network names (display friendly)
 */
export const NETWORK_NAMES: Record<ERC8004Network, string> = {
  "base-sepolia": "Base Sepolia",
  base: "Base",
  "ethereum-sepolia": "Ethereum Sepolia",
  ethereum: "Ethereum",
  arbitrum: "Arbitrum One",
  optimism: "Optimism",
};

/**
 * RPC URLs for networks (public endpoints)
 */
export const RPC_URLS: Record<ERC8004Network, string> = {
  "base-sepolia": "https://sepolia.base.org",
  base: "https://mainnet.base.org",
  "ethereum-sepolia": "https://rpc.sepolia.org",
  ethereum: "https://eth.llamarpc.com",
  arbitrum: "https://arb1.arbitrum.io/rpc",
  optimism: "https://mainnet.optimism.io",
};

/**
 * Block explorer URLs
 */
export const EXPLORER_URLS: Record<ERC8004Network, string> = {
  "base-sepolia": "https://sepolia.basescan.org",
  base: "https://basescan.org",
  "ethereum-sepolia": "https://sepolia.etherscan.io",
  ethereum: "https://etherscan.io",
  arbitrum: "https://arbiscan.io",
  optimism: "https://optimistic.etherscan.io",
};

/**
 * Default metadata tags for categorization
 */
export const FEEDBACK_TAGS = {
  QUALITY: "0x7175616c69747900000000000000000000000000000000000000000000000000", // "quality"
  SPEED: "0x7370656564000000000000000000000000000000000000000000000000000000", // "speed"
  ACCURACY:
    "0x6163637572616379000000000000000000000000000000000000000000000000", // "accuracy"
  RELIABILITY:
    "0x72656c6961626c6974790000000000000000000000000000000000000000000", // "reliability"
  COST: "0x636f737400000000000000000000000000000000000000000000000000000000", // "cost"
  SUPPORT: "0x737570706f7274000000000000000000000000000000000000000000000000", // "support"
} as const;

/**
 * Validation tags for TEE attestation types
 */
export const VALIDATION_TAGS = {
  TEE_TDX: "0x7465652d74647800000000000000000000000000000000000000000000000000", // "tee-tdx"
  TEE_SGX: "0x7465652d73677800000000000000000000000000000000000000000000000000", // "tee-sgx"
  TEE_SEV: "0x7465652d73657600000000000000000000000000000000000000000000000000", // "tee-sev"
  TEE_NITRO:
    "0x7465652d6e6974726f0000000000000000000000000000000000000000000000", // "tee-nitro"
  ZKML: "0x7a6b6d6c0000000000000000000000000000000000000000000000000000000", // "zkml"
  STAKE: "0x7374616b65000000000000000000000000000000000000000000000000000000", // "stake"
} as const;

/**
 * ERC-8004 unique identifier format
 * @param chainId - Chain ID
 * @param registryAddress - Identity registry address
 * @param agentId - Agent token ID
 * @returns Unique identifier string
 */
export function formatAgentId(
  chainId: number,
  registryAddress: Address,
  agentId: bigint,
): string {
  return `eip155:${chainId}:${registryAddress}:${agentId}`;
}

/**
 * Parse ERC-8004 unique identifier
 * @param uid - Unique identifier string
 * @returns Parsed components
 */
export function parseAgentId(uid: string): {
  chainId: number;
  registry: Address;
  agentId: bigint;
} | null {
  const parts = uid.split(":");
  if (parts.length !== 4 || parts[0] !== "eip155") {
    return null;
  }

  return {
    chainId: parseInt(parts[1]),
    registry: parts[2] as Address,
    agentId: BigInt(parts[3]),
  };
}

/**
 * Get network name from chain ID
 */
export function getNetworkFromChainId(chainId: number): ERC8004Network | null {
  const entry = Object.entries(CHAIN_IDS).find(([_, id]) => id === chainId);
  return entry ? (entry[0] as ERC8004Network) : null;
}
