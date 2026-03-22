import type {
  AgentConfig,
  ERC8004Config,
} from "@phantasy/agent/plugin-runtime";
import {
  CHAIN_IDS,
  type ERC8004Network,
} from "./contracts/erc8004";
import {
  createDatabase,
  createPluginAdminRouteContext,
  createPluginModuleLogger,
  getActiveAgentId,
  getConfigManagementService,
} from "@phantasy/agent/plugin-runtime";
import { ERC8004Repository } from "./runtime/erc8004-repository";
import { ERC8004Service } from "./runtime/erc8004-service";

const log = createPluginModuleLogger("ERC8004Routes");

const ERC8004_NETWORKS: ERC8004Network[] = [
  "base",
  "base-sepolia",
  "ethereum",
  "ethereum-sepolia",
  "arbitrum",
  "optimism",
];

type ERC8004PluginConfig = Record<string, unknown>;
type ERC8004TrustModel =
  NonNullable<ERC8004Config["trustModels"]>[number];
type ERC8004RegistrationConfig =
  NonNullable<ERC8004Config["registrations"]>[number];
type NormalizedERC8004Config = ERC8004Config & {
  defaultNetwork: ERC8004Network;
  privateKeyConfigured?: boolean;
};

type ERC8004RouteOptions = {
  agentConfig?: AgentConfig;
  config: ERC8004PluginConfig;
  applyPersistedConfig?: (
    agentConfig: AgentConfig,
    pluginConfig: ERC8004Config,
  ) => Promise<void> | void;
};

function jsonResponse(
  body: unknown,
  status: number = 200,
  headers: HeadersInit = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function getString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : undefined;
}

function getStringArray(value: unknown, fallback: string[]): string[] {
  if (!Array.isArray(value)) {
    return fallback;
  }

  const normalized = value
    .map((entry) => getString(entry))
    .filter((entry): entry is string => Boolean(entry));
  return normalized.length > 0 ? normalized : fallback;
}

function getNetworkArray(
  value: unknown,
  fallback: ERC8004Network[],
): ERC8004Network[] {
  const values = getStringArray(value, fallback);
  const networks = values.filter((entry): entry is ERC8004Network =>
    ERC8004_NETWORKS.includes(entry as ERC8004Network),
  );
  return networks.length > 0 ? networks : fallback;
}

const ERC8004_TRUST_MODELS: ERC8004TrustModel[] = [
  "reputation",
  "crypto-economic",
  "tee-attestation",
];

function getTrustModelArray(
  value: unknown,
  fallback: ERC8004TrustModel[],
): ERC8004TrustModel[] {
  const values = getStringArray(value, fallback);
  const trustModels = values.filter((entry): entry is ERC8004TrustModel =>
    ERC8004_TRUST_MODELS.includes(entry as ERC8004TrustModel),
  );
  return trustModels.length > 0 ? trustModels : fallback;
}

function normalizeERC8004Config(
  config: ERC8004PluginConfig,
): NormalizedERC8004Config {
  const privateKey = getString(config.privateKey);
  const networks = getNetworkArray(config.networks, ["base-sepolia"]);
  const registrations: ERC8004RegistrationConfig[] = Array.isArray(config.registrations)
    ? config.registrations
        .filter(
          (
            entry,
          ): entry is ERC8004RegistrationConfig =>
            Boolean(entry && typeof entry === "object"),
        )
        .map((entry) => ({
          chainId: Number(entry.chainId),
          agentId: getString(entry.agentId),
          identityRegistry: String(entry.identityRegistry || ""),
          reputationRegistry: String(entry.reputationRegistry || ""),
          validationRegistry: String(entry.validationRegistry || ""),
          registeredAt: getString(entry.registeredAt),
        }))
    : [];

  return {
    enabled: config.enabled !== false,
    networks,
    defaultNetwork:
      parseNetwork(getString(config.defaultNetwork)) || networks[0] || "base-sepolia",
    trustModels: getTrustModelArray(config.trustModels, ["reputation"]),
    metadataUri: getString(config.metadataUri),
    autoSync: config.autoSync !== false,
    registrations,
    privateKeyConfigured: Boolean(privateKey),
  };
}

function parseNetwork(value: string | null | undefined): ERC8004Network | null {
  const network = getString(value);
  if (!network) {
    return null;
  }

  return ERC8004_NETWORKS.includes(network as ERC8004Network)
    ? (network as ERC8004Network)
    : null;
}

function formatRegistrationRow(
  agentId: string,
  registration: {
    chainId: number;
    agentId?: string;
    identityRegistry: string;
    reputationRegistry: string;
    validationRegistry: string;
    registeredAt?: string;
  },
  index: number,
) {
  return {
    id: index + 1,
    agent_id: agentId,
    chain_id: registration.chainId,
    erc8004_agent_id: registration.agentId,
    identity_registry: registration.identityRegistry,
    reputation_registry: registration.reputationRegistry,
    validation_registry: registration.validationRegistry,
    metadata_uri: undefined,
    owner_address: undefined,
    registered_at:
      registration.registeredAt || new Date(0).toISOString(),
  };
}

async function getERC8004Repository(): Promise<ERC8004Repository | null> {
  try {
    const db = await createDatabase();
    if (typeof db.query !== "function") {
      return null;
    }
    return new ERC8004Repository(db);
  } catch (error) {
    log.warn("Failed to open ERC-8004 repository", {
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}

async function resolveAgentConfig(
  env: Record<string, string | undefined>,
  existing?: AgentConfig,
): Promise<AgentConfig> {
  if (existing?.id) {
    return existing;
  }

  const agentId = getActiveAgentId();
  return getConfigManagementService(env).getAgentConfig(agentId);
}

async function persistERC8004Config(
  env: Record<string, string | undefined>,
  agentConfig: AgentConfig,
  nextConfig: ERC8004Config,
): Promise<AgentConfig> {
  const configService = getConfigManagementService(env);
  const agentId = agentConfig.id || getActiveAgentId();
  const currentConfig = await configService.getAgentConfig(agentId);
  const updatedAgentConfig = {
    ...currentConfig,
    erc8004Config: nextConfig,
  } satisfies AgentConfig;
  await configService.saveAgentConfig(agentId, updatedAgentConfig);
  configService.clearCache(agentId);
  return updatedAgentConfig;
}

function createERC8004Service(
  agentConfig: AgentConfig,
  config: ERC8004Config & { privateKey?: string },
): ERC8004Service {
  return new ERC8004Service(agentConfig, {
    privateKey: getString(config.privateKey),
  });
}

export async function handleERC8004Route(
  request: Request,
  path: string,
  options: ERC8004RouteOptions,
): Promise<Response | null> {
  const context = createPluginAdminRouteContext(
    request,
    path,
    "/admin/api/plugins/erc8004",
  );
  const env = context.env as Record<string, string | undefined>;
  const normalizedConfig = normalizeERC8004Config(options.config);
  const runtimeAgentId = options.agentConfig?.id || getActiveAgentId();

  if (context.path === "/admin/api/plugins/erc8004/config" && request.method === "GET") {
    return jsonResponse(normalizedConfig, 200, context.headers);
  }

  if (
    context.path === "/admin/api/plugins/erc8004/registrations" &&
    request.method === "GET"
  ) {
    const repository = await getERC8004Repository();
    if (repository) {
      const registrations = await repository.getRegistrationsByAgentId(runtimeAgentId);
      return jsonResponse(registrations, 200, context.headers);
    }

    return jsonResponse(
      normalizedConfig.registrations.map((registration, index) =>
        formatRegistrationRow(runtimeAgentId, registration, index),
      ),
      200,
      context.headers,
    );
  }

  const reputationMatch = context.path.match(
    /^\/admin\/api\/plugins\/erc8004\/reputation\/([^/]+)\/([^/]+)$/,
  );
  if (reputationMatch && request.method === "GET") {
    const network = parseNetwork(reputationMatch[1]);
    const erc8004AgentId = getString(reputationMatch[2]);

    if (!network || !erc8004AgentId) {
      return jsonResponse({ error: "Invalid ERC-8004 reputation request" }, 400, context.headers);
    }

    const repository = await getERC8004Repository();
    const matchingRegistration = normalizedConfig.registrations.find(
      (registration) =>
        registration.chainId === CHAIN_IDS[network] &&
        registration.agentId === erc8004AgentId,
    );
    if (repository && matchingRegistration) {
      const summary = await repository.getReputationSummary(
        runtimeAgentId,
        CHAIN_IDS[network],
      );
      if (summary) {
        return jsonResponse(
          {
            agent_id: erc8004AgentId,
            feedback_count: summary.feedback_count,
            average_score: Number(summary.average_score || 0),
            min_score: Number(summary.min_score || 0),
            max_score: Number(summary.max_score || 0),
            unique_clients: summary.unique_clients,
          },
          200,
          context.headers,
        );
      }
    }

    const agentConfig = await resolveAgentConfig(env, options.agentConfig);
    const service = createERC8004Service(agentConfig, normalizedConfig);
    const summary = await service.getReputation(network, BigInt(erc8004AgentId));
    return jsonResponse(
      {
        agent_id: erc8004AgentId,
        feedback_count: Number(summary.count),
        average_score: Number(summary.averageScore) / 100,
        min_score: 0,
        max_score: 100,
        unique_clients: 0,
      },
      200,
      context.headers,
    );
  }

  if (
    context.path === "/admin/api/plugins/erc8004/validations" &&
    request.method === "GET"
  ) {
    const repository = await getERC8004Repository();
    if (!repository) {
      return jsonResponse([], 200, context.headers);
    }

    const validations = await repository.getValidationsByAgent(runtimeAgentId);
    return jsonResponse(validations, 200, context.headers);
  }

  if (
    context.path === "/admin/api/plugins/erc8004/register" &&
    request.method === "POST"
  ) {
    const body = await request.json().catch(() => ({}));
    const network =
      parseNetwork((body as Record<string, unknown>).network as string) ||
      parseNetwork(normalizedConfig.defaultNetwork) ||
      "base-sepolia";
    const agentConfig = await resolveAgentConfig(env, options.agentConfig);
    const service = createERC8004Service(agentConfig, {
      ...normalizedConfig,
      privateKey: getString(options.config.privateKey),
    });
    const metadataUri =
      normalizedConfig.metadataUri || new URL("/agent.json", request.url).toString();
    const registration = await service.registerAgent(network, metadataUri);

    const nextRegistrations = [
      ...(normalizedConfig.registrations || []).filter(
        (existing) => existing.chainId !== registration.chainId,
      ),
      {
        chainId: registration.chainId,
        agentId: registration.agentId.toString(),
        identityRegistry: registration.identityRegistry,
        reputationRegistry: registration.reputationRegistry,
        validationRegistry: registration.validationRegistry,
        registeredAt: registration.registeredAt.toISOString(),
      },
    ].sort((left, right) => left.chainId - right.chainId);

    const nextConfig: ERC8004Config = {
      ...normalizedConfig,
      enabled: true,
      metadataUri,
      registrations: nextRegistrations,
      networks: Array.from(new Set([...(normalizedConfig.networks || []), network])),
      trustModels: normalizedConfig.trustModels || ["reputation"],
      autoSync: normalizedConfig.autoSync,
    };

    const updatedAgentConfig = await persistERC8004Config(
      env,
      agentConfig,
      nextConfig,
    );
    await options.applyPersistedConfig?.(updatedAgentConfig, nextConfig);

    const repository = await getERC8004Repository();
    if (repository) {
      await repository.createRegistration({
        agent_id: updatedAgentConfig.id,
        chain_id: registration.chainId,
        erc8004_agent_id: registration.agentId.toString(),
        identity_registry: registration.identityRegistry,
        reputation_registry: registration.reputationRegistry,
        validation_registry: registration.validationRegistry,
        metadata_uri: metadataUri,
        owner_address: registration.owner,
      });
    }

    return jsonResponse(
      {
        success: true,
        network,
        registration: {
          chainId: registration.chainId,
          agentId: registration.agentId.toString(),
          identityRegistry: registration.identityRegistry,
          reputationRegistry: registration.reputationRegistry,
          validationRegistry: registration.validationRegistry,
          owner: registration.owner,
          metadataUri,
          registeredAt: registration.registeredAt.toISOString(),
        },
      },
      200,
      context.headers,
    );
  }

  if (
    context.path === "/admin/api/plugins/erc8004/validation/request" &&
    request.method === "POST"
  ) {
    const body = await request.json().catch(() => ({}));
    const network =
      parseNetwork((body as Record<string, unknown>).network as string) ||
      parseNetwork(normalizedConfig.defaultNetwork);
    const erc8004AgentId = getString((body as Record<string, unknown>).agentId);
    const validatorAddress = getString(
      (body as Record<string, unknown>).validatorAddress,
    );
    const requestUri = getString((body as Record<string, unknown>).requestUri);
    const requestHash = getString((body as Record<string, unknown>).requestHash);

    if (!network || !erc8004AgentId || !validatorAddress || !requestUri || !requestHash) {
      return jsonResponse(
        { error: "network, agentId, validatorAddress, requestUri, and requestHash are required" },
        400,
        context.headers,
      );
    }

    const agentConfig = await resolveAgentConfig(env, options.agentConfig);
    const service = createERC8004Service(agentConfig, {
      ...normalizedConfig,
      privateKey: getString(options.config.privateKey),
    });
    const result = await service.requestValidation(network, {
      validatorAddress: validatorAddress as `0x${string}`,
      agentId: BigInt(erc8004AgentId),
      requestUri,
      requestHash: requestHash as `0x${string}`,
    });

    const repository = await getERC8004Repository();
    if (repository && result.success) {
      let requesterAddress = "";
      try {
        requesterAddress = String(
          await service.getAgentOwner(network, BigInt(erc8004AgentId)),
        );
      } catch {
        requesterAddress = "";
      }

      await repository.createValidation({
        agent_id: runtimeAgentId,
        erc8004_agent_id: erc8004AgentId,
        chain_id: CHAIN_IDS[network],
        requester_address: requesterAddress,
        validator_address: validatorAddress,
        request_hash: requestHash,
        request_uri: requestUri,
        request_tx_hash: result.hash,
        request_block_number: result.blockNumber
          ? Number(result.blockNumber)
          : undefined,
      });
    }

    return jsonResponse(
      {
        success: result.success,
        requestHash,
        transaction: {
          hash: result.hash,
          blockNumber: result.blockNumber?.toString() || null,
          error: result.error,
        },
      },
      result.success ? 200 : 500,
      context.headers,
    );
  }

  return null;
}
