import { BasePlugin, type PluginTool } from "@phantasy/agent/plugins";

export class Erc8004Plugin extends BasePlugin {
  name = "erc8004";
  version = "2.0.0";
  description = "ERC-8004 identity and registry integration plugin for Phantasy.";

  protected displayName = "ERC-8004";
  protected category = "protocol";
  protected tags = ["erc8004","identity","protocol","web3"];
  protected permissions = ["internet"];
  protected workspace = "business" as const;
  protected extensionKind = "integration" as const;
  protected adminSurface =   {
    "tabId": "erc8004",
    "label": "ERC-8004",
    "section": "business",
    "workspace": "business",
    "kind": "generic",
    "keywords": [
      "erc8004",
      "identity",
      "protocol",
      "web3"
    ]
  } as const;
  protected configSchema =   {
    "type": "object",
    "properties": {
      "enabled": {
        "type": "boolean",
        "default": true
      }
    }
  };

  getTools(): PluginTool[] {
    return [];
  }
}

export default Erc8004Plugin;
