/**
 * ERC8004 Wallet Adapter
 *
 * Provides a unified interface for ERC-8004 operations that works with:
 * - CDP Smart Wallets (via AgentKit)
 * - Traditional EOA wallets (via Viem)
 */

import {
  createWalletClient,
  createPublicClient,
  http,
  encodeFunctionData,
  type Address,
  type Hash,
  type Hex,
  type WalletClient,
  type PublicClient,
  type Chain,
  type Abi,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { createPluginModuleLogger } from "@phantasy/agent/plugin-runtime";
const log = createPluginModuleLogger("ERC8004WalletAdapter");


/**
 * Minimal interface for CDP Smart Wallet instances from @coinbase/agentkit.
 * The actual type is not directly importable since agentkit is lazy-loaded.
 */
export interface CDPWalletLike {
  address?: Address;
  getAddress?: () => Promise<Address>;
  sendTransaction: (params: { to: Address; data: Hex }) => Promise<{ hash?: Hash; transactionHash?: Hash }>;
  signMessage?: (message: string) => Promise<Hex>;
  sign?: (message: string) => Promise<Hex>;
  personalSign?: (message: string) => Promise<Hex>;
  [key: string]: unknown;
}

export interface WriteContractParams {
  address: Address;
  abi: Abi;
  functionName: string;
  args?: unknown[];
  chain?: Chain;
}

export interface SignMessageParams {
  message: string | { raw: Hex };
}

export interface WalletAdapter {
  getAddress(): Promise<Address>;
  writeContract(params: WriteContractParams): Promise<Hash>;
  signMessage(params: SignMessageParams): Promise<Hex>;
  getChain(): Chain;
}

/**
 * CDP Wallet Adapter
 * Uses AgentKit's CDP wallet with manual ABI encoding
 */
export class CDPWalletAdapter implements WalletAdapter {
  private cdpWallet: CDPWalletLike;
  private chain: Chain;

  constructor(cdpWallet: CDPWalletLike, chain: Chain) {
    this.cdpWallet = cdpWallet;
    this.chain = chain;
  }

  async getAddress(): Promise<Address> {
    // CDP wallet exposes address directly
    if (this.cdpWallet.address) {
      return this.cdpWallet.address as Address;
    }

    // Or via getAddress method
    if (typeof this.cdpWallet.getAddress === "function") {
      return await this.cdpWallet.getAddress();
    }

    throw new Error("CDP wallet does not expose address");
  }

  async writeContract(params: WriteContractParams): Promise<Hash> {
    const { address, abi, functionName, args = [] } = params;

    log.info(`🔧 [CDP] Encoding contract call`, {
      contract: address,
      function: functionName,
      argsCount: args.length,
    });

    // Encode the function call using Viem
    const data = encodeFunctionData({
      abi,
      functionName,
      args,
    });

    log.info(`📡 [CDP] Sending transaction to CDP wallet`, {
      to: address,
      dataLength: data.length,
      hasData: !!data,
    });

    try {
      // Use CDP wallet's sendTransaction method
      const tx = await this.cdpWallet.sendTransaction({
        to: address,
        data,
      });

      log.info(`✅ [CDP] Transaction object received from CDP wallet`, {
        hasTx: !!tx,
        txKeys: tx ? Object.keys(tx) : [],
      });

      // CDP wallet returns transaction object with hash
      const hash = tx.hash || tx.transactionHash || tx;

      if (!hash) {
        log.error(`❌ [CDP] No transaction hash found in response`, { tx });
        throw new Error(
          "CDP wallet did not return a transaction hash. Transaction may have failed.",
        );
      }

      log.info(`✅ [CDP] Transaction submitted successfully`, {
        hash,
        hashType: typeof hash,
      });

      return hash as Hash;
    } catch (error) {
      log.error(`❌ [CDP] Transaction submission failed`, {
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        contract: address,
        function: functionName,
      });
      throw error;
    }
  }

  async signMessage(params: SignMessageParams): Promise<Hex> {
    const { message } = params;

    log.info(`🔏 [CDP] Signing message with CDP wallet`);

    try {
      // CDP wallets support signMessage through their API
      // The message can be a string or a raw hex hash
      let messageToSign: string;

      if (typeof message === "string") {
        messageToSign = message;
      } else if (message.raw) {
        // For raw hex messages, we need to convert to a format CDP accepts
        messageToSign = message.raw;
      } else {
        throw new Error("Invalid message format");
      }

      // CDP wallet's signMessage method
      // Different CDP wallet implementations may have slightly different APIs
      let signature: Hex;

      if (typeof this.cdpWallet.signMessage === "function") {
        // Standard signMessage method
        signature = await this.cdpWallet.signMessage(messageToSign);
      } else if (typeof this.cdpWallet.sign === "function") {
        // Alternative sign method
        signature = await this.cdpWallet.sign(messageToSign);
      } else if (typeof this.cdpWallet.personalSign === "function") {
        // Personal sign (EIP-191)
        signature = await this.cdpWallet.personalSign(messageToSign);
      } else {
        throw new Error(
          "CDP wallet does not support message signing. Available methods: " +
          Object.keys(this.cdpWallet).filter(k => typeof this.cdpWallet[k] === 'function').join(', ')
        );
      }

      log.info(`✅ [CDP] Message signed successfully`, {
        signatureLength: signature?.length,
      });

      return signature as Hex;
    } catch (error) {
      log.error(`❌ [CDP] Message signing failed`, {
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  getChain(): Chain {
    return this.chain;
  }
}

/**
 * EOA Wallet Adapter
 * Uses traditional Viem WalletClient with private key
 */
export class EOAWalletAdapter implements WalletAdapter {
  private walletClient: WalletClient;
  private chain: Chain;

  constructor(privateKey: string, chain: Chain, rpcUrl: string) {
    const account = privateKeyToAccount(privateKey as Hash);

    this.walletClient = createWalletClient({
      account,
      chain,
      transport: http(rpcUrl),
    });

    this.chain = chain;

    log.info(`[EOA] Wallet initialized`, {
      address: account.address,
      chain: chain.name,
    });
  }

  async getAddress(): Promise<Address> {
    return this.walletClient.account!.address;
  }

  async writeContract(params: WriteContractParams): Promise<Hash> {
    const { address, abi, functionName, args = [] } = params;

    log.info(`[EOA] Writing contract`, {
      contract: address,
      function: functionName,
    });

    // Use Viem's native writeContract
    // Viem's writeContract requires `account` in the type but it's already on the client
    const hash = await this.walletClient.writeContract({
      address,
      abi,
      functionName,
      args,
      chain: this.chain,
      account: this.walletClient.account!,
    });

    log.info(`[EOA] Transaction sent`, { hash });

    return hash;
  }

  async signMessage(params: SignMessageParams): Promise<Hex> {
    const { message } = params;

    log.info(`🔏 [EOA] Signing message`);

    // Use Viem's signMessage with the account
    const signature = await this.walletClient.signMessage({
      account: this.walletClient.account!,
      message: typeof message === "string" ? message : message,
    });

    log.info(`✅ [EOA] Message signed successfully`);

    return signature;
  }

  getChain(): Chain {
    return this.chain;
  }
}

/**
 * Factory function to create appropriate wallet adapter
 */
export async function createWalletAdapter(options: {
  cdpWallet?: CDPWalletLike;
  privateKey?: string;
  chain: Chain;
  rpcUrl: string;
}): Promise<WalletAdapter> {
  const { cdpWallet, privateKey, chain, rpcUrl } = options;

  // Prefer CDP wallet if available
  if (cdpWallet) {
    log.info("Creating CDP wallet adapter");
    return new CDPWalletAdapter(cdpWallet, chain);
  }

  // Fallback to EOA with private key
  if (privateKey) {
    log.info("Creating EOA wallet adapter");
    return new EOAWalletAdapter(privateKey, chain, rpcUrl);
  }

  throw new Error(
    "No wallet available: provide either cdpWallet or privateKey",
  );
}
