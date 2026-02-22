import { BasePlugin, PluginManifest, PluginTool } from "@phantasy/core";

export class Uerc8004Plugin extends BasePlugin {
  readonly name = "erc8004";
  readonly version = "1.0.0";

  getManifest(): PluginManifest {
    return {
      name: this.name,
      version: this.version,
      description: "erc8004 plugin for Phantasy",
      author: "Phantasy",
      license: "BUSL-1.1",
      repository: "https://github.com/phantasy-bot/plugin-erc8004",
    };
  }

  getTools(): PluginTool[] {
    return [];
  }

  async initialize(): Promise<void> {
    console.log("[Uerc8004Plugin] Initialized");
  }
}

export default Uerc8004Plugin;
