import { BasePlugin, type PluginTool } from "@phantasy/agent/plugins";
import { handleERC8004Route } from "./erc8004-routes";

export class ERC8004Plugin extends BasePlugin {
  name = "erc8004";
  version = "0.1.0";
  description = "ERC-8004 identity, validation, and reputation integration.";

  protected displayName = "ERC-8004";
  protected category = "protocol";
  protected tags = ["erc8004", "identity", "protocol", "web3"];
  protected permissions = ["internet"];
  protected workspace = "business" as const;
  protected extensionKind = "integration" as const;
  protected adminSurface = {
    tabId: "erc8004",
    label: "ERC-8004",
    section: "business",
    workspace: "business",
    kind: "generic",
    keywords: ["erc8004", "identity", "protocol", "web3"],
  } as const;
  protected configSchema = {
    type: "object",
    properties: {
      enabled: { type: "boolean", default: true },
      defaultNetwork: { type: "string", default: "base-sepolia" },
      autoSync: { type: "boolean", default: false },
    },
  };

  getTools(): PluginTool[] {
    return [];
  }

  async handleCustomEndpoint(
    request: Request,
    path: string,
  ): Promise<Response | null> {
    return handleERC8004Route(request, path, {
      agentConfig: this.agentConfig,
      config: this.getConfig() as Record<string, unknown>,
      applyPersistedConfig: async (agentConfig, pluginConfig) => {
        this.agentConfig = agentConfig;
        await this.onConfigUpdated(pluginConfig);
      },
    });
  }
}

export default ERC8004Plugin;
