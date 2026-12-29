import rawSampleRule from '../../../docs/architecture/03-sample-agreement-rule.json' with { type: 'json' };
import type { AgreementRuleSpec } from './types.ts';

/**
 * Single Source of Truth (SSOT) compiled agreement rule loaded directly from
 * docs/architecture/03-sample-agreement-rule.json (PowerHaus FY26 AGR-CA-2026-PH01, Schema v1.1.0).
 */
export const SAMPLE_AGREEMENT_RULE: AgreementRuleSpec = rawSampleRule as unknown as AgreementRuleSpec;
