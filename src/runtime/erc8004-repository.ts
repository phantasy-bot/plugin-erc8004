/**
 * ERC-8004 Repository
 *
 * Database operations for ERC-8004 registrations, feedback, and validations
 */

import type { Database } from "@phantasy/agent/plugin-runtime";

export interface ERC8004RegistrationRow {
  id: number;
  agent_id: string;
  chain_id: number;
  erc8004_agent_id?: string;
  identity_registry: string;
  reputation_registry: string;
  validation_registry: string;
  registration_tx_hash?: string;
  metadata_uri?: string;
  owner_address?: string;
  registered_at: Date;
  updated_at: Date;
}

export interface ERC8004FeedbackRow {
  id: number;
  agent_id: string;
  erc8004_agent_id: string;
  chain_id: number;
  client_address: string;
  feedback_index?: number;
  score: number;
  tag1?: string;
  tag2?: string;
  feedback_uri?: string;
  feedback_hash?: string;
  response_uri?: string;
  response_hash?: string;
  revoked: boolean;
  tx_hash?: string;
  block_number?: number;
  timestamp: Date;
  created_at: Date;
}

export interface ERC8004ValidationRow {
  id: number;
  agent_id: string;
  erc8004_agent_id: string;
  chain_id: number;
  requester_address: string;
  validator_address: string;
  request_hash: string;
  request_uri?: string;
  response_score?: number;
  response_uri?: string;
  response_hash?: string;
  validation_tag?: string;
  status: "pending" | "responded" | "expired";
  request_tx_hash?: string;
  response_tx_hash?: string;
  request_block_number?: number;
  response_block_number?: number;
  requested_at: Date;
  responded_at?: Date;
  created_at: Date;
  updated_at: Date;
}

export class ERC8004Repository {
  constructor(private db: Database) {
    // ERC8004Repository requires PostgreSQL with query() method
    if (!this.db.query) {
      throw new Error(
        "ERC8004Repository requires a database with query() method (PostgreSQL)",
      );
    }
  }

  /**
   * Type-safe query method that ensures database has query() support
   */
  private async query(text: string, values?: any[]): Promise<any> {
    if (!this.db.query) {
      throw new Error("Database does not support query() method");
    }
    return this.db.query(text, values);
  }

  // ============================================================================
  // Registrations
  // ============================================================================

  async createRegistration(registration: {
    agent_id: string;
    chain_id: number;
    erc8004_agent_id?: string;
    identity_registry: string;
    reputation_registry: string;
    validation_registry: string;
    registration_tx_hash?: string;
    metadata_uri?: string;
    owner_address?: string;
  }): Promise<ERC8004RegistrationRow> {
    const result = await this.query(
      `INSERT INTO erc8004_registrations (
        agent_id, chain_id, erc8004_agent_id, identity_registry,
        reputation_registry, validation_registry, registration_tx_hash,
        metadata_uri, owner_address
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      ON CONFLICT (agent_id, chain_id)
      DO UPDATE SET
        erc8004_agent_id = EXCLUDED.erc8004_agent_id,
        registration_tx_hash = EXCLUDED.registration_tx_hash,
        metadata_uri = EXCLUDED.metadata_uri,
        owner_address = EXCLUDED.owner_address,
        updated_at = NOW()
      RETURNING *`,
      [
        registration.agent_id,
        registration.chain_id,
        registration.erc8004_agent_id,
        registration.identity_registry,
        registration.reputation_registry,
        registration.validation_registry,
        registration.registration_tx_hash,
        registration.metadata_uri,
        registration.owner_address,
      ],
    );

    return result.rows[0];
  }

  async getRegistrationsByAgentId(
    agentId: string,
  ): Promise<ERC8004RegistrationRow[]> {
    const result = await this.query(
      `SELECT * FROM erc8004_registrations WHERE agent_id = $1 ORDER BY registered_at DESC`,
      [agentId],
    );

    return result.rows;
  }

  async getRegistrationByChain(
    agentId: string,
    chainId: number,
  ): Promise<ERC8004RegistrationRow | null> {
    const result = await this.query(
      `SELECT * FROM erc8004_registrations WHERE agent_id = $1 AND chain_id = $2`,
      [agentId, chainId],
    );

    return result.rows[0] || null;
  }

  async deleteRegistration(agentId: string, chainId: number): Promise<void> {
    await this.query(
      `DELETE FROM erc8004_registrations WHERE agent_id = $1 AND chain_id = $2`,
      [agentId, chainId],
    );
  }

  // ============================================================================
  // Feedback
  // ============================================================================

  async createFeedback(feedback: {
    agent_id: string;
    erc8004_agent_id: string;
    chain_id: number;
    client_address: string;
    feedback_index?: number;
    score: number;
    tag1?: string;
    tag2?: string;
    feedback_uri?: string;
    feedback_hash?: string;
    tx_hash?: string;
    block_number?: number;
  }): Promise<ERC8004FeedbackRow> {
    const result = await this.query(
      `INSERT INTO erc8004_feedback (
        agent_id, erc8004_agent_id, chain_id, client_address, feedback_index,
        score, tag1, tag2, feedback_uri, feedback_hash, tx_hash, block_number
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING *`,
      [
        feedback.agent_id,
        feedback.erc8004_agent_id,
        feedback.chain_id,
        feedback.client_address,
        feedback.feedback_index,
        feedback.score,
        feedback.tag1,
        feedback.tag2,
        feedback.feedback_uri,
        feedback.feedback_hash,
        feedback.tx_hash,
        feedback.block_number,
      ],
    );

    return result.rows[0];
  }

  async getFeedbackByAgent(
    agentId: string,
    chainId?: number,
  ): Promise<ERC8004FeedbackRow[]> {
    const query = chainId
      ? `SELECT * FROM erc8004_feedback WHERE agent_id = $1 AND chain_id = $2 AND NOT revoked ORDER BY timestamp DESC`
      : `SELECT * FROM erc8004_feedback WHERE agent_id = $1 AND NOT revoked ORDER BY timestamp DESC`;

    const params = chainId ? [agentId, chainId] : [agentId];
    const result = await this.query(query, params);

    return result.rows;
  }

  async getReputationSummary(
    agentId: string,
    chainId?: number,
  ): Promise<{
    feedback_count: number;
    average_score: number;
    min_score: number;
    max_score: number;
    unique_clients: number;
  } | null> {
    const query = chainId
      ? `SELECT * FROM erc8004_reputation_summary WHERE agent_id = $1 AND chain_id = $2`
      : `SELECT
          SUM(feedback_count)::int as feedback_count,
          AVG(average_score) as average_score,
          MIN(min_score)::int as min_score,
          MAX(max_score)::int as max_score,
          SUM(unique_clients)::int as unique_clients
        FROM erc8004_reputation_summary WHERE agent_id = $1`;

    const params = chainId ? [agentId, chainId] : [agentId];
    const result = await this.query(query, params);

    return result.rows[0] || null;
  }

  async updateFeedbackResponse(
    id: number,
    responseUri: string,
    responseHash: string,
  ): Promise<void> {
    await this.query(
      `UPDATE erc8004_feedback SET response_uri = $1, response_hash = $2 WHERE id = $3`,
      [responseUri, responseHash, id],
    );
  }

  async revokeFeedback(id: number): Promise<void> {
    await this.query(
      `UPDATE erc8004_feedback SET revoked = TRUE WHERE id = $1`,
      [id],
    );
  }

  // ============================================================================
  // Validations
  // ============================================================================

  async createValidation(validation: {
    agent_id: string;
    erc8004_agent_id: string;
    chain_id: number;
    requester_address: string;
    validator_address: string;
    request_hash: string;
    request_uri?: string;
    validation_tag?: string;
    request_tx_hash?: string;
    request_block_number?: number;
  }): Promise<ERC8004ValidationRow> {
    const result = await this.query(
      `INSERT INTO erc8004_validations (
        agent_id, erc8004_agent_id, chain_id, requester_address, validator_address,
        request_hash, request_uri, validation_tag, request_tx_hash, request_block_number
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *`,
      [
        validation.agent_id,
        validation.erc8004_agent_id,
        validation.chain_id,
        validation.requester_address,
        validation.validator_address,
        validation.request_hash,
        validation.request_uri,
        validation.validation_tag,
        validation.request_tx_hash,
        validation.request_block_number,
      ],
    );

    return result.rows[0];
  }

  async updateValidationResponse(
    requestHash: string,
    response: {
      response_score: number;
      response_uri?: string;
      response_hash?: string;
      response_tx_hash?: string;
      response_block_number?: number;
    },
  ): Promise<void> {
    await this.query(
      `UPDATE erc8004_validations SET
        status = 'responded',
        response_score = $1,
        response_uri = $2,
        response_hash = $3,
        response_tx_hash = $4,
        response_block_number = $5,
        responded_at = NOW()
      WHERE request_hash = $6`,
      [
        response.response_score,
        response.response_uri,
        response.response_hash,
        response.response_tx_hash,
        response.response_block_number,
        requestHash,
      ],
    );
  }

  async getValidationsByAgent(
    agentId: string,
    chainId?: number,
  ): Promise<ERC8004ValidationRow[]> {
    const query = chainId
      ? `SELECT * FROM erc8004_validations WHERE agent_id = $1 AND chain_id = $2 ORDER BY requested_at DESC`
      : `SELECT * FROM erc8004_validations WHERE agent_id = $1 ORDER BY requested_at DESC`;

    const params = chainId ? [agentId, chainId] : [agentId];
    const result = await this.query(query, params);

    return result.rows;
  }

  async getValidationByHash(
    requestHash: string,
  ): Promise<ERC8004ValidationRow | null> {
    const result = await this.query(
      `SELECT * FROM erc8004_validations WHERE request_hash = $1`,
      [requestHash],
    );

    return result.rows[0] || null;
  }

  async getValidationSummary(
    agentId: string,
    chainId?: number,
  ): Promise<{
    total_requests: number;
    responded_count: number;
    pending_count: number;
    average_score: number;
  } | null> {
    const query = chainId
      ? `SELECT * FROM erc8004_validation_summary WHERE agent_id = $1 AND chain_id = $2`
      : `SELECT
          SUM(total_requests)::int as total_requests,
          SUM(responded_count)::int as responded_count,
          SUM(pending_count)::int as pending_count,
          AVG(average_score) as average_score
        FROM erc8004_validation_summary WHERE agent_id = $1`;

    const params = chainId ? [agentId, chainId] : [agentId];
    const result = await this.query(query, params);

    return result.rows[0] || null;
  }
}
