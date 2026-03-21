/**
 * ERC-8004 Authentication Service
 *
 * Handles EIP-191 and ERC-1271 signature generation for feedback authentication.
 * Supports both traditional EOA wallets (via private key) and CDP Smart Wallets
 * (via WalletAdapter interface).
 */

import {
  keccak256,
  encodeAbiParameters,
  parseAbiParameters,
  verifyMessage,
  type Address,
  type Hash,
  type Hex,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { createPluginModuleLogger } from "@phantasy/agent/plugin-runtime";
import type { FeedbackAuthPayload } from "../contracts/erc8004/types";
import type { WalletAdapter } from "./erc8004-wallet-adapter";

const log = createPluginModuleLogger("ERC8004AuthService");

export class ERC8004AuthService {
  /**
   * Generate the message hash for feedback authentication
   * This is the hash that needs to be signed
   */
  static generateFeedbackMessageHash(payload: FeedbackAuthPayload): Hex {
    return keccak256(
      encodeAbiParameters(
        parseAbiParameters(
          "uint256, address, uint64, uint64, uint256, address",
        ),
        [
          payload.agentId,
          payload.clientAddress,
          payload.indexLimit,
          payload.expiry,
          payload.chainId,
          payload.identityRegistry,
        ],
      ),
    );
  }

  /**
   * Generate EIP-191 signed message for feedback authentication using a WalletAdapter
   * This method supports both CDP Smart Wallets and EOA wallets
   *
   * @param payload - The feedback auth payload to sign
   * @param walletAdapter - The wallet adapter (CDP or EOA)
   * @returns The signature hex string
   */
  static async generateFeedbackAuthWithAdapter(
    payload: FeedbackAuthPayload,
    walletAdapter: WalletAdapter,
  ): Promise<Hex> {
    const signerAddress = await walletAdapter.getAddress();

    log.info("Generating feedback authentication signature via adapter", {
      agentId: payload.agentId.toString(),
      clientAddress: payload.clientAddress,
      signer: signerAddress,
    });

    // Generate the message hash
    const messageHash = this.generateFeedbackMessageHash(payload);

    // Sign with the wallet adapter (works for both CDP and EOA)
    const signature = await walletAdapter.signMessage({
      message: { raw: messageHash },
    });

    log.info("Feedback authentication signature generated", {
      messageHash,
      signer: signerAddress,
    });

    return signature;
  }

  /**
   * Generate EIP-191 signed message for feedback authentication using a private key
   * Legacy method - use generateFeedbackAuthWithAdapter for CDP wallet support
   *
   * @deprecated Use generateFeedbackAuthWithAdapter instead for CDP wallet support
   */
  static async generateFeedbackAuth(
    payload: FeedbackAuthPayload,
    privateKey: string,
  ): Promise<Hex> {
    log.info("Generating feedback authentication signature (legacy)", {
      agentId: payload.agentId.toString(),
      clientAddress: payload.clientAddress,
    });

    // Generate the message hash
    const messageHash = this.generateFeedbackMessageHash(payload);

    // Create account from private key
    const account = privateKeyToAccount(privateKey as Hash);

    // Sign with EIP-191 prefix
    const signature = await account.signMessage({
      message: { raw: messageHash },
    });

    log.info("Feedback authentication signature generated", {
      messageHash,
      signer: account.address,
    });

    return signature;
  }

  /**
   * Verify feedback authentication signature
   */
  static async verifyFeedbackAuth(
    payload: FeedbackAuthPayload,
    signature: Hex,
    expectedSigner: Address,
  ): Promise<boolean> {
    try {
      const messageHash = this.generateFeedbackMessageHash(payload);

      const valid = await verifyMessage({
        address: expectedSigner,
        message: { raw: messageHash },
        signature,
      });

      if (!valid) {
        log.warn("Feedback auth signature mismatch", {
          expectedSigner,
          agentId: payload.agentId.toString(),
        });
      }

      return valid;
    } catch (error) {
      log.error("Failed to verify feedback auth", { error });
      return false;
    }
  }

  /**
   * Check if feedback auth is expired
   */
  static isExpired(expiry: bigint): boolean {
    const now = BigInt(Math.floor(Date.now() / 1000));
    return now > expiry;
  }

  /**
   * Generate expiry timestamp (current time + duration in seconds)
   */
  static generateExpiry(durationSeconds: number = 3600): bigint {
    return BigInt(Math.floor(Date.now() / 1000) + durationSeconds);
  }

  /**
   * Create feedback auth payload with defaults
   */
  static createFeedbackAuthPayload(
    agentId: bigint,
    clientAddress: Address,
    identityRegistry: Address,
    chainId: bigint,
    options: {
      indexLimit?: bigint;
      expiryDuration?: number;
    } = {},
  ): FeedbackAuthPayload {
    return {
      agentId,
      clientAddress,
      indexLimit: options.indexLimit || BigInt(100),
      expiry: this.generateExpiry(options.expiryDuration),
      chainId,
      identityRegistry,
    };
  }
}
