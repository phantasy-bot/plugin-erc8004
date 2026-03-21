/**
 * ERC-8004 Service
 *
 * Core service for interacting with ERC-8004 registries:
 * - Identity Registry (agent registration)
 * - Reputation Registry (feedback system)
 * - Validation Registry (cryptographic validation)
 */

import {
  createPublicClient,
  http,
  type Abi,
  type Address,
  type Hash,
  type PublicClient,
} from "viem";
import {
  base,
  baseSepolia,
  mainnet,
  sepolia,
  arbitrum,
  optimism,
} from "viem/chains";
import type { AgentConfig } from "@phantasy/agent/plugin-runtime";
import {
  IdentityRegistryABI,
  ReputationRegistryABI,
  ValidationRegistryABI,
  ERC8004_REGISTRIES,
  RPC_URLS,
  CHAIN_IDS,
  formatAgentId,
  type ERC8004Network,
  type AgentRegistration,
  type MetadataEntry,
  type FeedbackSubmission,
  type ReputationSummary,
  type FeedbackResponse,
  type ValidationRequest,
  type ValidationResponse,
  type ValidationSummary,
  type TransactionResult,
} from "../contracts/erc8004";
import { createPluginModuleLogger } from "@phantasy/agent/plugin-runtime";
import {
  createWalletAdapter,
  type WalletAdapter,
  type CDPWalletLike,
} from "./erc8004-wallet-adapter";

const log = createPluginModuleLogger("ERC8004Service");

const CHAIN_MAP = {
  base,
  "base-sepolia": baseSepolia,
  ethereum: mainnet,
  "ethereum-sepolia": sepolia,
  arbitrum,
  optimism,
};

export class ERC8004Service {
  private agentConfig: AgentConfig;
  private walletAddress?: Address;
  private privateKey?: string;
  private cdpWallet?: CDPWalletLike;

  constructor(
    agentConfig: AgentConfig,
    options?: {
      privateKey?: string;
      cdpWallet?: CDPWalletLike;
    },
  ) {
    this.agentConfig = agentConfig;
    this.privateKey = options?.privateKey;
    this.cdpWallet = options?.cdpWallet;

    if (!this.privateKey && !this.cdpWallet) {
      log.warn(
        "ERC8004Service initialized without wallet - operations will fail",
      );
    }
  }

  // ============================================================================
  // Client Creation
  // ============================================================================

  private getPublicClient(network: ERC8004Network): PublicClient {
    const chain = CHAIN_MAP[network];
    // PublicClient generic params don't match exactly; cast is safe since
    // chain and transport are correctly configured for the target network.
    return createPublicClient({
      chain,
      transport: http(RPC_URLS[network]),
    }) as unknown as PublicClient;
  }

  private async getWalletAdapter(
    network: ERC8004Network,
  ): Promise<WalletAdapter> {
    const chain = CHAIN_MAP[network];
    const rpcUrl = RPC_URLS[network];

    return await createWalletAdapter({
      cdpWallet: this.cdpWallet,
      privateKey: this.privateKey,
      chain,
      rpcUrl,
    });
  }

  // ============================================================================
  // Identity Registry Methods
  // ============================================================================

  /**
   * Register agent on ERC-8004 identity registry
   */
  async registerAgent(
    network: ERC8004Network,
    tokenURI: string,
    metadata?: MetadataEntry[],
  ): Promise<AgentRegistration> {
    log.info("🚀 [ERC8004Service] Starting agent registration", {
      network,
      tokenURI,
      hasMetadata: !!metadata,
      metadataCount: metadata?.length || 0,
    });

    log.info("🔌 [ERC8004Service] Creating wallet adapter...", { network });
    const walletAdapter = await this.getWalletAdapter(network);
    log.info("✅ [ERC8004Service] Wallet adapter created", {
      adapterType: walletAdapter.constructor.name,
    });

    log.info("🌐 [ERC8004Service] Creating public client...", { network });
    const publicClient = this.getPublicClient(network);
    const registries = ERC8004_REGISTRIES[network];

    log.info("📋 [ERC8004Service] Registry addresses", {
      identity: registries.identity,
      reputation: registries.reputation,
      validation: registries.validation,
    });

    // Validate that identity registry is not zero address
    if (registries.identity === "0x0000000000000000000000000000000000000000") {
      throw new Error(
        `ERC-8004 IdentityRegistry not deployed on ${network}. Please deploy contracts first or use a different network.`,
      );
    }

    // Check wallet balance before attempting registration
    try {
      const walletAddress = await walletAdapter.getAddress();
      log.info("💰 [ERC8004Service] Checking wallet balance...", {
        address: walletAddress,
        network,
      });

      const balance = await publicClient.getBalance({ address: walletAddress });
      const balanceInEth = Number(balance) / 1e18;

      log.info("💰 [ERC8004Service] Wallet balance", {
        address: walletAddress,
        balance: balance.toString(),
        balanceEth: balanceInEth.toFixed(6),
        network,
      });

      // Base Sepolia registration requires ~0.0001 ETH fee + gas (~0.0005 ETH total)
      const minimumRequired = 0.001; // 0.001 ETH to be safe
      if (balanceInEth < minimumRequired) {
        const faucetUrl =
          network === "base-sepolia"
            ? "https://www.coinbase.com/faucets/base-sepolia"
            : "https://faucet.quicknode.com/base/sepolia";

        throw new Error(
          `Insufficient balance for registration. Wallet ${walletAddress} has ${balanceInEth.toFixed(6)} ETH but needs at least ${minimumRequired} ETH.\n\n` +
            `Please fund your wallet using the Base Sepolia faucet:\n${faucetUrl}\n\n` +
            `Then try registration again.`,
        );
      }

      log.info("✅ [ERC8004Service] Wallet has sufficient balance", {
        balanceEth: balanceInEth.toFixed(6),
        minimumRequired,
      });
    } catch (balanceError) {
      // If balance check fails, log but continue (might be a read issue)
      log.warn("⚠️ [ERC8004Service] Failed to check wallet balance", {
        error:
          balanceError instanceof Error
            ? balanceError.message
            : String(balanceError),
      });

      // Re-throw if it's our "Insufficient balance" error
      if (
        balanceError instanceof Error &&
        balanceError.message.includes("Insufficient balance")
      ) {
        throw balanceError;
      }
    }

    try {
      // Call register function
      // Note: Base Sepolia requires 0.0001 ETH fee for registration
      log.info("📝 [ERC8004Service] Preparing contract write...", {
        contract: registries.identity,
        function: "register",
        hasMetadata: !!metadata,
        note: "Registration requires ~0.0001 ETH fee + gas on Base Sepolia",
      });

      const hash = await walletAdapter.writeContract({
        address: registries.identity,
        abi: IdentityRegistryABI as unknown as Abi,
        functionName: metadata ? "register" : "register",
        args: metadata ? [tokenURI, metadata] : [tokenURI],
      });

      log.info("✅ [ERC8004Service] Transaction submitted successfully", {
        hash,
        network,
      });

      // Wait for transaction receipt with extended timeout for Base Sepolia
      log.info("⏳ [ERC8004Service] Waiting for transaction confirmation...", {
        hash,
        network,
        note: "This may take 30-60 seconds on Base Sepolia",
      });

      const receipt = await publicClient.waitForTransactionReceipt({
        hash,
        timeout: 120_000, // 2 minutes timeout (Base Sepolia can be slow)
        pollingInterval: 2_000, // Check every 2 seconds
        confirmations: 1, // Wait for 1 confirmation
      });

      log.info("✅ [ERC8004Service] Transaction confirmed", {
        hash,
        blockNumber: receipt.blockNumber.toString(),
        status: receipt.status,
        gasUsed: receipt.gasUsed?.toString(),
      });

      // Parse Transfer event to get agentId
      const transferEvent = receipt.logs.find(
        (log) =>
          log.topics[0] ===
          "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef", // Transfer event signature
      );

      if (!transferEvent || !transferEvent.topics[3]) {
        throw new Error("Failed to parse agentId from transaction");
      }

      const agentId = BigInt(transferEvent.topics[3]);

      const walletAddress = await walletAdapter.getAddress();

      const registration: AgentRegistration = {
        agentId,
        chainId: CHAIN_IDS[network],
        identityRegistry: registries.identity,
        reputationRegistry: registries.reputation,
        validationRegistry: registries.validation,
        tokenURI,
        owner: walletAddress,
        registeredAt: new Date(),
      };

      log.info("Agent registered successfully", {
        agentId: agentId.toString(),
        uniqueId: formatAgentId(
          CHAIN_IDS[network],
          registries.identity,
          agentId,
        ),
      });

      return registration;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);

      log.error("❌ [ERC8004Service] Registration failed", {
        error: errorMessage,
        stack: error instanceof Error ? error.stack : undefined,
        errorType:
          error instanceof Error ? error.constructor.name : typeof error,
        network,
        tokenURI,
      });

      // Provide helpful error messages for common issues
      if (errorMessage.includes("failed to estimate gas")) {
        const walletAddress = await walletAdapter.getAddress();
        throw new Error(
          `Failed to estimate gas for registration transaction. This usually means:\n\n` +
            `1. Insufficient ETH in wallet ${walletAddress}\n` +
            `   - Need at least 0.001 ETH for fee + gas\n` +
            `   - Get testnet ETH: https://www.coinbase.com/faucets/base-sepolia\n\n` +
            `2. Contract call will revert (check tokenURI is accessible)\n` +
            `   - TokenURI: ${tokenURI}\n` +
            `   - Make sure it returns valid JSON\n\n` +
            `Original error: ${errorMessage}`,
        );
      }

      if (errorMessage.includes("execution reverted")) {
        throw new Error(
          `Registration transaction reverted. Possible causes:\n\n` +
            `1. Insufficient wallet balance (need 0.001 ETH)\n` +
            `2. Invalid tokenURI or metadata\n` +
            `3. Contract requirements not met\n\n` +
            `Original error: ${errorMessage}`,
        );
      }

      throw error;
    }
  }

  /**
   * Update agent metadata
   */
  async updateMetadata(
    network: ERC8004Network,
    agentId: bigint,
    metadata: MetadataEntry[],
  ): Promise<TransactionResult> {
    log.info("Updating agent metadata", {
      network,
      agentId: agentId.toString(),
    });

    const walletAdapter = await this.getWalletAdapter(network);
    const publicClient = this.getPublicClient(network);
    const registries = ERC8004_REGISTRIES[network];

    try {
      const hash = await walletAdapter.writeContract({
        address: registries.identity,
        abi: IdentityRegistryABI as unknown as Abi,
        functionName: "setMetadata",
        args: [agentId, metadata],
      });

      const receipt = await publicClient.waitForTransactionReceipt({
        hash,
        timeout: 120_000,
        pollingInterval: 2_000,
        confirmations: 1,
      });

      return {
        hash,
        blockNumber: receipt.blockNumber,
        success: receipt.status === "success",
      };
    } catch (error) {
      log.error("Failed to update metadata", { error });
      return {
        hash: "0x0" as Hash,
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Get agent metadata
   */
  async getAgentMetadata(
    network: ERC8004Network,
    agentId: bigint,
  ): Promise<MetadataEntry[]> {
    const publicClient = this.getPublicClient(network);
    const registries = ERC8004_REGISTRIES[network];

    const metadata = await publicClient.readContract({
      address: registries.identity,
      abi: IdentityRegistryABI,
      functionName: "getMetadata",
      args: [agentId],
    });

    return metadata as MetadataEntry[];
  }

  /**
   * Get agent owner
   */
  async getAgentOwner(
    network: ERC8004Network,
    agentId: bigint,
  ): Promise<Address> {
    const publicClient = this.getPublicClient(network);
    const registries = ERC8004_REGISTRIES[network];

    const owner = await publicClient.readContract({
      address: registries.identity,
      abi: IdentityRegistryABI,
      functionName: "ownerOf",
      args: [agentId],
    });

    return owner as Address;
  }

  // ============================================================================
  // Reputation Registry Methods
  // ============================================================================

  /**
   * Submit feedback for an agent
   */
  async submitFeedback(
    network: ERC8004Network,
    feedback: FeedbackSubmission,
  ): Promise<TransactionResult> {
    log.info("Submitting feedback", {
      network,
      agentId: feedback.agentId.toString(),
      score: feedback.score,
    });

    const walletAdapter = await this.getWalletAdapter(network);
    const publicClient = this.getPublicClient(network);
    const registries = ERC8004_REGISTRIES[network];

    try {
      const hash = await walletAdapter.writeContract({
        address: registries.reputation,
        abi: ReputationRegistryABI as unknown as Abi,
        functionName: "giveFeedback",
        args: [
          feedback.agentId,
          feedback.score,
          feedback.tag1 ||
            ("0x0000000000000000000000000000000000000000000000000000000000000000" as Hash),
          feedback.tag2 ||
            ("0x0000000000000000000000000000000000000000000000000000000000000000" as Hash),
          feedback.fileuri || "",
          feedback.filehash ||
            ("0x0000000000000000000000000000000000000000000000000000000000000000" as Hash),
          feedback.feedbackAuth,
        ],
      });

      const receipt = await publicClient.waitForTransactionReceipt({
        hash,
        timeout: 120_000,
        pollingInterval: 2_000,
        confirmations: 1,
      });

      return {
        hash,
        blockNumber: receipt.blockNumber,
        success: receipt.status === "success",
      };
    } catch (error) {
      log.error("Failed to submit feedback", { error });
      return {
        hash: "0x0" as Hash,
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Get reputation summary for agent
   */
  async getReputation(
    network: ERC8004Network,
    agentId: bigint,
  ): Promise<ReputationSummary> {
    const publicClient = this.getPublicClient(network);
    const registries = ERC8004_REGISTRIES[network];

    const [count, averageScore] = (await publicClient.readContract({
      address: registries.reputation,
      abi: ReputationRegistryABI,
      functionName: "getSummary",
      args: [agentId],
    })) as [bigint, bigint];

    return {
      agentId,
      count: count as bigint,
      averageScore: averageScore as bigint,
    };
  }

  /**
   * Respond to feedback
   */
  async respondToFeedback(
    network: ERC8004Network,
    response: FeedbackResponse,
  ): Promise<TransactionResult> {
    log.info("Responding to feedback", {
      network,
      agentId: response.agentId.toString(),
    });

    const walletAdapter = await this.getWalletAdapter(network);
    const publicClient = this.getPublicClient(network);
    const registries = ERC8004_REGISTRIES[network];

    try {
      const hash = await walletAdapter.writeContract({
        address: registries.reputation,
        abi: ReputationRegistryABI as unknown as Abi,
        functionName: "appendResponse",
        args: [
          response.agentId,
          response.clientAddress,
          response.feedbackIndex,
          response.responseUri,
          response.responseHash,
        ],
      });

      const receipt = await publicClient.waitForTransactionReceipt({
        hash,
        timeout: 120_000,
        pollingInterval: 2_000,
        confirmations: 1,
      });

      return {
        hash,
        blockNumber: receipt.blockNumber,
        success: receipt.status === "success",
      };
    } catch (error) {
      log.error("Failed to respond to feedback", { error });
      return {
        hash: "0x0" as Hash,
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  // ============================================================================
  // Validation Registry Methods
  // ============================================================================

  /**
   * Request validation from validator
   */
  async requestValidation(
    network: ERC8004Network,
    request: ValidationRequest,
  ): Promise<TransactionResult> {
    log.info("Requesting validation", {
      network,
      agentId: request.agentId.toString(),
      validator: request.validatorAddress,
    });

    const walletAdapter = await this.getWalletAdapter(network);
    const publicClient = this.getPublicClient(network);
    const registries = ERC8004_REGISTRIES[network];

    try {
      const hash = await walletAdapter.writeContract({
        address: registries.validation,
        abi: ValidationRegistryABI as unknown as Abi,
        functionName: "validationRequest",
        args: [
          request.validatorAddress,
          request.agentId,
          request.requestUri,
          request.requestHash,
        ],
      });

      const receipt = await publicClient.waitForTransactionReceipt({
        hash,
        timeout: 120_000,
        pollingInterval: 2_000,
        confirmations: 1,
      });

      return {
        hash,
        blockNumber: receipt.blockNumber,
        success: receipt.status === "success",
      };
    } catch (error) {
      log.error("Failed to request validation", { error });
      return {
        hash: "0x0" as Hash,
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Submit validation response (validator only)
   */
  async submitValidationResponse(
    network: ERC8004Network,
    response: ValidationResponse,
  ): Promise<TransactionResult> {
    log.info("Submitting validation response", { network });

    const walletAdapter = await this.getWalletAdapter(network);
    const publicClient = this.getPublicClient(network);
    const registries = ERC8004_REGISTRIES[network];

    try {
      const hash = await walletAdapter.writeContract({
        address: registries.validation,
        abi: ValidationRegistryABI as unknown as Abi,
        functionName: "validationResponse",
        args: [
          response.requestHash,
          response.response,
          response.responseUri,
          response.responseHash,
          response.tag,
        ],
      });

      const receipt = await publicClient.waitForTransactionReceipt({
        hash,
        timeout: 120_000,
        pollingInterval: 2_000,
        confirmations: 1,
      });

      return {
        hash,
        blockNumber: receipt.blockNumber,
        success: receipt.status === "success",
      };
    } catch (error) {
      log.error("Failed to submit validation response", { error });
      return {
        hash: "0x0" as Hash,
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Get validation summary for agent
   */
  async getValidationSummary(
    network: ERC8004Network,
    agentId: bigint,
  ): Promise<ValidationSummary> {
    const publicClient = this.getPublicClient(network);
    const registries = ERC8004_REGISTRIES[network];

    const [requestCount, responseCount, averageScore] =
      (await publicClient.readContract({
        address: registries.validation,
        abi: ValidationRegistryABI,
        functionName: "getSummary",
        args: [agentId],
      })) as [bigint, bigint, bigint];

    return {
      agentId,
      requestCount: requestCount as bigint,
      responseCount: responseCount as bigint,
      averageScore: averageScore as bigint,
    };
  }

  // ============================================================================
  // Multi-Chain Support
  // ============================================================================

  /**
   * Register agent on multiple chains
   */
  async registerOnMultipleChains(
    networks: ERC8004Network[],
    tokenURI: string,
  ): Promise<AgentRegistration[]> {
    const registrations: AgentRegistration[] = [];

    for (const network of networks) {
      try {
        const registration = await this.registerAgent(network, tokenURI);
        registrations.push(registration);
      } catch (error) {
        log.error(`Failed to register on ${network}`, { error });
      }
    }

    return registrations;
  }

  /**
   * Get all registrations for current agent
   */
  getRegistrations(): AgentRegistration[] {
    return (
      this.agentConfig.erc8004Config?.registrations.map((reg) => ({
        agentId: BigInt(reg.agentId || "0"),
        chainId: reg.chainId,
        identityRegistry: reg.identityRegistry as Address,
        reputationRegistry: reg.reputationRegistry as Address,
        validationRegistry: reg.validationRegistry as Address,
        tokenURI: this.agentConfig.erc8004Config?.metadataUri || "",
        owner: this.walletAddress || ("0x0" as Address),
        registeredAt: reg.registeredAt
          ? new Date(reg.registeredAt)
          : new Date(),
      })) || []
    );
  }
}
