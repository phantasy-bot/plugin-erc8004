/**
 * Agent Metadata Service
 *
 * Generates ERC-8004 compliant agent metadata JSON
 * Provides /agent.json and /.well-known/agent.json endpoints
 */

import type { AgentConfig } from "@phantasy/agent/plugin-runtime";
import type {
  AgentMetadata,
  AgentEndpoint,
  AgentCapability,
  TrustModel,
} from "./contracts/erc8004/types";
import type { Address } from "viem";
import { createPluginModuleLogger } from "@phantasy/agent/plugin-runtime";

const log = createPluginModuleLogger("AgentMetadataService");

export class AgentMetadataService {
  /**
   * Generate ERC-8004 compliant agent metadata
   */
  static generateMetadata(
    agentConfig: AgentConfig,
    baseUrl: string,
  ): AgentMetadata {
    const endpoints = this.buildEndpoints(agentConfig, baseUrl);
    const capabilities = this.detectCapabilities(agentConfig);
    const trustModels = this.getTrustModels(agentConfig);
    const registrations = this.getRegistrations(agentConfig);

    const metadata: AgentMetadata = {
      type: "https://eips.ethereum.org/EIPS/eip-8004#registration-v1",
      name: agentConfig.name || "Phantasy",
      description:
        agentConfig.bio ||
        agentConfig.personality ||
        "Production-ready autonomous runtime",
      image: this.getStaticAvatarUrl(agentConfig),
      endpoints,
      registrations,
      supportedTrust: trustModels,
      capabilities,
      metadata: {
        version: "1.0.0",
        created: new Date().toISOString(),
        agent_id: agentConfig.id,
        language: agentConfig.language || "en",
        supported_languages: agentConfig.supportedLanguages || ["en"],
      },
    };

    log.info("Generated agent metadata", {
      name: metadata.name,
      endpoints: endpoints.length,
      capabilities: capabilities.length,
      registrations: registrations.length,
    });

    return metadata;
  }

  /**
   * Build endpoint list from agent configuration
   */
  private static buildEndpoints(
    agentConfig: AgentConfig,
    baseUrl: string,
  ): AgentEndpoint[] {
    const endpoints: AgentEndpoint[] = [];

    // OpenAI-compatible endpoint
    if (agentConfig.custom_api_enabled) {
      endpoints.push({
        type: "openai",
        url: `${baseUrl}/api/integrations/chat`,
      });
    }

    // Wallet endpoint (if wallet plugins are enabled)
    // Note: Wallet address resolution requires runtime plugin context.
    // The address is populated by the caller when PluginManager is available.
    const walletPlugins = ["wallet", "wallet-coinbase", "agentkit"].some(
      (plugin) => agentConfig.plugins?.includes(plugin),
    );

    if (walletPlugins) {
      endpoints.push({
        type: "wallet",
      });
    }

    return endpoints;
  }

  /**
   * Detect agent capabilities from configuration
   */
  private static detectCapabilities(
    agentConfig: AgentConfig,
  ): AgentCapability[] {
    const capabilities: Set<AgentCapability> = new Set();

    // Chat is always supported
    capabilities.add("chat");

    // Vision (if using vision-capable models)
    const visionPlugins = ["image", "scene-image", "tool-image"];
    if (visionPlugins.some((plugin) => agentConfig.plugins?.includes(plugin))) {
      capabilities.add("vision");
      capabilities.add("image");
    }

    // Code execution
    if (agentConfig.plugins?.includes("code-execution")) {
      capabilities.add("code");
    }

    // Transaction/Wallet capabilities
    const txPlugins = ["wallet", "wallet-coinbase", "agentkit"];
    if (txPlugins.some((plugin) => agentConfig.plugins?.includes(plugin))) {
      capabilities.add("transaction");
    }

    // Audio capabilities
    if (agentConfig.voice_provider || agentConfig.plugins?.includes("voice")) {
      capabilities.add("audio");
    }

    return Array.from(capabilities);
  }

  /**
   * Get trust models from ERC-8004 config
   */
  private static getTrustModels(agentConfig: AgentConfig): TrustModel[] {
    if (!agentConfig.erc8004Config?.enabled) {
      return ["reputation"]; // Default trust model
    }

    return agentConfig.erc8004Config.trustModels || ["reputation"];
  }

  /**
   * Get agent registrations from ERC-8004 config
   */
  private static getRegistrations(agentConfig: AgentConfig): Array<{
    chainId: number;
    registry: Address;
    agentId: string;
  }> {
    if (!agentConfig.erc8004Config?.enabled) {
      return [];
    }

    return (agentConfig.erc8004Config.registrations || []).map((reg) => ({
      chainId: reg.chainId,
      registry: reg.identityRegistry as Address,
      agentId: reg.agentId || "0", // Default to 0 if not registered yet
    }));
  }

  /**
   * Update metadata when configuration changes
   */
  static async updateMetadata(
    agentConfig: AgentConfig,
    baseUrl: string,
  ): Promise<AgentMetadata> {
    const metadata = this.generateMetadata(agentConfig, baseUrl);

    // Metadata persistence (IPFS upload, file save) is handled by the caller
    // based on the agent's erc8004Config.metadataUri setting.

    log.info("Updated agent metadata", { name: metadata.name });

    return metadata;
  }

  /**
   * Get static avatar URL from unified avatars config
   */
  private static getStaticAvatarUrl(agentConfig: AgentConfig): string | undefined {
    // Try to get from unified avatars structure
    if (agentConfig.avatars) {
      // Prefer static image for metadata
      if (agentConfig.avatars.pngtuber?.url) {
        return agentConfig.avatars.pngtuber.url;
      }
      // Fallback to VRM preview or Live2D thumbnail if available
      // (These would need thumbnail URLs added to the config)
    }
    return undefined;
  }

  /**
   * Get metadata URI for agent
   */
  static getMetadataUri(agentConfig: AgentConfig, baseUrl: string): string {
    // If custom URI is configured, use it
    if (agentConfig.erc8004Config?.metadataUri) {
      return agentConfig.erc8004Config.metadataUri;
    }

    // Default to agent.json endpoint
    return `${baseUrl}/agent.json`;
  }
}
