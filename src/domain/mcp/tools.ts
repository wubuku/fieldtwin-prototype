import {
  SAMPLE_AGREEMENT_RULE,
  evaluateAppealEligibility,
  evaluateRebatePrograms,
  evaluateWarrantyAdjudication,
  type AgreementRuleSpec,
  type AppealRequestInput,
  type RebateEvaluationResult,
  type RebateSimulationInput,
  type WarrantyAdjudicationResult,
  type WarrantyClaimInput,
} from '../rule-engine/index.ts';

/**
 * Final sign-off states that external Agents (via MCP) are STRICTLY FORBIDDEN
 * from transitioning into directly. Human sign-off is mandatory per FieldTwin Iron Law.
 */
export const FORBIDDEN_AGENT_FINAL_STATUSES = [
  'ACTIVE',
  'APPROVED',
  'PARTIALLY_APPROVED',
  'SETTLED',
  'PAID',
] as const;

export type ForbiddenAgentFinalStatus = (typeof FORBIDDEN_AGENT_FINAL_STATUSES)[number];

export interface McpToolDefinition {
  readonly name:
    | 'fieldtwin_evaluate_rebate_simulation'
    | 'fieldtwin_adjudicate_warranty_claim'
    | 'fieldtwin_prepare_agreement_draft_diff'
    | 'fieldtwin_prepare_claim_appeal_packet';
  readonly description: string;
  readonly read_only: boolean;
  readonly requires_human_signoff: boolean;
  readonly input_schema: Record<string, unknown>;
}

export const MCP_TOOL_MANIFEST: readonly McpToolDefinition[] = [
  {
    name: 'fieldtwin_evaluate_rebate_simulation',
    description:
      'Deterministically evaluate dual-track rebate programs (WHOLEGOODS_FY26 / PARTS_FY26) and seasonal quota pacing (quarterly_weight_pct) against the compiled agreement rule.',
    read_only: true,
    requires_human_signoff: false,
    input_schema: {
      type: 'object',
      required: ['programs'],
      properties: {
        programs: { type: 'array' },
        seasonal_quota: { type: 'object' },
      },
    },
  },
  {
    name: 'fieldtwin_adjudicate_warranty_claim',
    description:
      'Deterministically adjudicate a warranty claim (dual clock, comeback 60d/200h, SRT caps, exception_policies[] gates) without bypassing declared caps or finalizing payout.',
    read_only: true,
    requires_human_signoff: true,
    input_schema: {
      type: 'object',
      required: ['claim_number', 'months_elapsed', 'hours_logged', 'attached_evidence_types', 'lines'],
      properties: {
        claim_number: { type: 'string' },
        months_elapsed: { type: 'number' },
        hours_logged: { type: 'number' },
        stock_wait_months: { type: 'number' },
        days_since_repair_completion: { type: 'number' },
        has_maintenance_log: { type: 'boolean' },
        ocr_min_confidence: { type: 'number' },
        attached_evidence_types: { type: 'array', items: { type: 'string' } },
        lines: {
          type: 'array',
          items: {
            type: 'object',
            required: ['line_code', 'line_type', 'claimed_qty', 'claimed_unit_rate'],
            properties: {
              line_code: { type: 'string' },
              line_type: { type: 'string', enum: ['PART', 'LABOR', 'TRAVEL'] },
              part_category: { type: 'string' },
              component_group: { type: 'string' },
              pass_through_oem_name: { type: 'string' },
              catalog_match_status: {
                type: 'string',
                enum: ['BOM_MATCHED', 'CATALOG_MATCHED', 'WHOLE_UNIT', 'UNCATALOGED'],
              },
              claimed_qty: { type: 'number' },
              claimed_unit_rate: { type: 'number' },
              srt_standard_hours: { type: ['number', 'null'] },
              round_trip_km: { type: 'number' },
            },
          },
        },
        prior_same_part_claim: { type: ['object', 'null'] },
        exception_request: { type: ['object', 'null'] },
      },
    },
  },
  {
    name: 'fieldtwin_prepare_agreement_draft_diff',
    description:
      'Prepare a DRAFT agreement version diff with clause_provenance_json PDF anchors for P2/P10 human review. Strictly forbids direct ACTIVE activation.',
    read_only: false,
    requires_human_signoff: true,
    input_schema: {
      type: 'object',
      required: ['agreement_code', 'base_version', 'proposed_changes'],
      properties: {
        agreement_code: { type: 'string' },
        base_version: { type: 'integer' },
        proposed_changes: { type: 'array' },
        requested_status: { type: 'string' },
      },
    },
  },
  {
    name: 'fieldtwin_prepare_claim_appeal_packet',
    description:
      'Validate appeal_window_days, max_appeal_count, and supplemental evidence to prepare an APPEALED packet for P1 human review. Strictly forbids direct APPROVED/SETTLED/PAID transitions.',
    read_only: false,
    requires_human_signoff: true,
    input_schema: {
      type: 'object',
      required: ['claim_number', 'appeal_request'],
      properties: {
        claim_number: { type: 'string' },
        appeal_request: { type: 'object' },
        requested_status: { type: 'string' },
      },
    },
  },
];

export interface AgreementDraftChange {
  readonly json_pointer: string;
  readonly old_value: unknown;
  readonly new_value: unknown;
  readonly pdf_page: number;
  readonly pdf_section: string;
  readonly verbatim_quote: string;
  readonly ocr_confidence: number;
}

export interface PrepareAgreementDraftDiffInput {
  readonly agreement_code: string;
  readonly base_version: number;
  readonly proposed_changes: readonly AgreementDraftChange[];
  readonly requested_status?: string;
}

export interface ClauseProvenanceEntry {
  readonly page: number;
  readonly section: string;
  readonly quote: string;
  readonly confidence: number;
  readonly review_status: 'PENDING_HUMAN_SIGNOFF';
}

export interface PrepareAgreementDraftDiffOutput {
  readonly ok: boolean;
  readonly error_code?: 'FORBIDDEN_DIRECT_ACTIVATION' | 'MISSING_PROVENANCE_ANCHORS';
  readonly agreement_code: string;
  readonly draft_version_no: number;
  readonly target_status: 'DRAFT';
  readonly requires_human_signoff: true;
  readonly clause_provenance_json: Record<string, ClauseProvenanceEntry>;
  readonly diff_summary: readonly {
    readonly json_pointer: string;
    readonly old_value: unknown;
    readonly new_value: unknown;
  }[];
  readonly reasons: readonly string[];
}

export interface PrepareClaimAppealPacketInput {
  readonly claim_number: string;
  readonly appeal_request: AppealRequestInput;
  readonly requested_status?: string;
}

export interface PrepareClaimAppealPacketOutput {
  readonly ok: boolean;
  readonly error_code?: 'FORBIDDEN_FINAL_SIGNOFF' | 'APPEAL_POLICY_REJECTED';
  readonly claim_number: string;
  readonly target_status: 'APPEALED' | null;
  readonly requires_human_signoff: true;
  readonly next_appeal_count: number | null;
  readonly supplemental_evidence_types: readonly string[];
  readonly reasons: readonly string[];
}

export interface McpWarrantyAdjudicationOutput {
  readonly ok: boolean;
  readonly error_code?: 'EXCEPTION_POLICY_DENIED';
  readonly requires_human_signoff: boolean;
  readonly allowed_next_status:
    | 'RULE_EVALUATED'
    | 'PENDING_HUMAN_REVIEW'
    | 'PENDING_SECOND_APPROVAL'
    | 'AUTO_REJECTED';
  readonly adjudication: WarrantyAdjudicationResult;
}

function isForbiddenFinalStatus(status: string | undefined): boolean {
  if (!status) return false;
  return (FORBIDDEN_AGENT_FINAL_STATUSES as readonly string[]).includes(status.toUpperCase());
}

export function fieldtwin_evaluate_rebate_simulation(
  input: RebateSimulationInput,
  rule: AgreementRuleSpec = SAMPLE_AGREEMENT_RULE,
): RebateEvaluationResult {
  return evaluateRebatePrograms(rule, input);
}

export function fieldtwin_adjudicate_warranty_claim(
  input: WarrantyClaimInput,
  rule: AgreementRuleSpec = SAMPLE_AGREEMENT_RULE,
): McpWarrantyAdjudicationOutput {
  const adjudication = evaluateWarrantyAdjudication(rule, input);

  // Enforce Iron Law: Agent may NEVER bypass a failed exception policy or directly finalize APPROVED/SETTLED/PAID
  const exceptionDenied =
    adjudication.exception_evaluation !== null && !adjudication.exception_evaluation.eligible;

  let allowedNextStatus: McpWarrantyAdjudicationOutput['allowed_next_status'];
  if (adjudication.verdict === 'AUTO_REJECTED') {
    allowedNextStatus = 'AUTO_REJECTED';
  } else if (adjudication.verdict === 'PENDING_SECOND_APPROVAL') {
    allowedNextStatus = 'PENDING_SECOND_APPROVAL';
  } else if (adjudication.verdict === 'PENDING_HUMAN_REVIEW' || exceptionDenied) {
    allowedNextStatus = 'PENDING_HUMAN_REVIEW';
  } else {
    allowedNextStatus = 'RULE_EVALUATED';
  }

  return {
    ok: !exceptionDenied,
    ...(exceptionDenied ? { error_code: 'EXCEPTION_POLICY_DENIED' as const } : {}),
    requires_human_signoff: true,
    allowed_next_status: allowedNextStatus,
    adjudication,
  };
}

export function fieldtwin_prepare_agreement_draft_diff(
  input: PrepareAgreementDraftDiffInput,
): PrepareAgreementDraftDiffOutput {
  if (isForbiddenFinalStatus(input.requested_status)) {
    return {
      ok: false,
      error_code: 'FORBIDDEN_DIRECT_ACTIVATION',
      agreement_code: input.agreement_code,
      draft_version_no: input.base_version + 1,
      target_status: 'DRAFT',
      requires_human_signoff: true,
      clause_provenance_json: {},
      diff_summary: [],
      reasons: [
        `FORBIDDEN_DIRECT_ACTIVATION: External Agent cannot transition agreement ${input.agreement_code} to ${input.requested_status}. Only DRAFT preparation is permitted; human sign-off is required for ACTIVE.`,
      ],
    };
  }

  if (input.proposed_changes.length === 0) {
    return {
      ok: false,
      error_code: 'MISSING_PROVENANCE_ANCHORS',
      agreement_code: input.agreement_code,
      draft_version_no: input.base_version + 1,
      target_status: 'DRAFT',
      requires_human_signoff: true,
      clause_provenance_json: {},
      diff_summary: [],
      reasons: ['MISSING_PROVENANCE_ANCHORS: At least one anchored clause change is required to build a DRAFT diff.'],
    };
  }

  const provenance: Record<string, ClauseProvenanceEntry> = {};
  for (const ch of input.proposed_changes) {
    if (!ch.json_pointer.startsWith('/') || !ch.verbatim_quote.trim()) {
      return {
        ok: false,
        error_code: 'MISSING_PROVENANCE_ANCHORS',
        agreement_code: input.agreement_code,
        draft_version_no: input.base_version + 1,
        target_status: 'DRAFT',
        requires_human_signoff: true,
        clause_provenance_json: {},
        diff_summary: [],
        reasons: [
          `MISSING_PROVENANCE_ANCHORS: Change at '${ch.json_pointer}' must have a valid JSON Pointer and verbatim PDF quote.`,
        ],
      };
    }
    provenance[ch.json_pointer] = {
      page: ch.pdf_page,
      section: ch.pdf_section,
      quote: ch.verbatim_quote,
      confidence: ch.ocr_confidence,
      review_status: 'PENDING_HUMAN_SIGNOFF',
    };
  }

  return {
    ok: true,
    agreement_code: input.agreement_code,
    draft_version_no: input.base_version + 1,
    target_status: 'DRAFT',
    requires_human_signoff: true,
    clause_provenance_json: provenance,
    diff_summary: input.proposed_changes.map((c) => ({
      json_pointer: c.json_pointer,
      old_value: c.old_value,
      new_value: c.new_value,
    })),
    reasons: [
      `DRAFT v${input.base_version + 1} prepared with ${input.proposed_changes.length} clause_provenance_json anchor(s); awaiting P2/P10 human activation.`,
    ],
  };
}

export function fieldtwin_prepare_claim_appeal_packet(
  input: PrepareClaimAppealPacketInput,
  rule: AgreementRuleSpec = SAMPLE_AGREEMENT_RULE,
): PrepareClaimAppealPacketOutput {
  if (isForbiddenFinalStatus(input.requested_status)) {
    return {
      ok: false,
      error_code: 'FORBIDDEN_FINAL_SIGNOFF',
      claim_number: input.claim_number,
      target_status: null,
      requires_human_signoff: true,
      next_appeal_count: null,
      supplemental_evidence_types: [],
      reasons: [
        `FORBIDDEN_FINAL_SIGNOFF: External Agent cannot transition claim ${input.claim_number} to ${input.requested_status}. Appeals may only enter APPEALED for P1 human review.`,
      ],
    };
  }

  const eligibility = evaluateAppealEligibility(rule, input.appeal_request);
  if (!eligibility.eligible) {
    return {
      ok: false,
      error_code: 'APPEAL_POLICY_REJECTED',
      claim_number: input.claim_number,
      target_status: null,
      requires_human_signoff: true,
      next_appeal_count: null,
      supplemental_evidence_types: [],
      reasons: eligibility.reasons,
    };
  }

  return {
    ok: true,
    claim_number: input.claim_number,
    target_status: 'APPEALED',
    requires_human_signoff: true,
    next_appeal_count: input.appeal_request.current_appeal_count + 1,
    supplemental_evidence_types: [...input.appeal_request.supplemental_evidence_types],
    reasons: eligibility.reasons,
  };
}

export const MCP_TOOL_HANDLERS = {
  fieldtwin_evaluate_rebate_simulation,
  fieldtwin_adjudicate_warranty_claim,
  fieldtwin_prepare_agreement_draft_diff,
  fieldtwin_prepare_claim_appeal_packet,
} as const;
