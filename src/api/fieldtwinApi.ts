/**
 * Typed REST client for the FieldTwin Spring Boot / JPA / WebMVC backend (`/api/v1/...`).
 * Automatically attaches `X-Tenant-Id` and `X-Persona-Id` headers and fails gracefully
 * when the backend is offline so static/unit-test environments never crash.
 */

export interface BackendHealth {
  status: string;
  service: string;
  framework: string;
  dbEngine: string;
  tenantCount: number;
  activeTenantId: string;
  activePersonaId: string;
  serverTime: string;
}

export interface ApiErrorPayload {
  errorCode?: string;
  status?: number;
  message?: string;
  timestamp?: string;
}

export interface ApiResult<T> {
  ok: boolean;
  status: number;
  data?: T;
  error?: ApiErrorPayload;
  networkError?: boolean;
}

export interface ApiContextHeaders {
  tenantId?: string;
  personaId?: string;
}

const API_BASE = '/api/v1';
const JWT_STORAGE_KEY = 'fieldtwin_jwt_access_token';

let inMemoryJwtToken: string | null = null;

export function getStoredJwtToken(): string | null {
  if (inMemoryJwtToken) return inMemoryJwtToken;
  try {
    const saved = localStorage.getItem(JWT_STORAGE_KEY);
    if (saved) {
      inMemoryJwtToken = saved;
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function setStoredJwtToken(token: string | null): void {
  inMemoryJwtToken = token;
  try {
    if (token) {
      localStorage.setItem(JWT_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(JWT_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
  ctx: ApiContextHeaders = {},
): Promise<ApiResult<T>> {
  const token = getStoredJwtToken();
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(ctx.tenantId ? { 'X-Tenant-Id': ctx.tenantId } : {}),
    ...(ctx.personaId ? { 'X-Persona-Id': ctx.personaId } : {}),
    ...(options.headers as Record<string, string> | undefined),
  };

  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });
    const text = await res.text();
    const parsed = text ? (JSON.parse(text) as unknown) : undefined;
    if (res.ok) {
      return { ok: true, status: res.status, data: parsed as T };
    }
    return {
      ok: false,
      status: res.status,
      error: (parsed as ApiErrorPayload) ?? { message: res.statusText, status: res.status },
    };
  } catch {
    return { ok: false, status: 0, networkError: true };
  }
}

async function requestBinary(
  path: string,
  ctx: ApiContextHeaders = {},
): Promise<ApiResult<Blob>> {
  const token = getStoredJwtToken();
  const headers: Record<string, string> = {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(ctx.tenantId ? { 'X-Tenant-Id': ctx.tenantId } : {}),
    ...(ctx.personaId ? { 'X-Persona-Id': ctx.personaId } : {}),
  };

  try {
    const res = await fetch(`${API_BASE}${path}`, { method: 'GET', headers });
    if (res.ok) {
      const blob = await res.blob();
      return { ok: true, status: res.status, data: blob };
    }
    const text = await res.text();
    let parsed: ApiErrorPayload | undefined;
    try {
      parsed = text ? (JSON.parse(text) as ApiErrorPayload) : undefined;
    } catch {
      parsed = { message: text || res.statusText, status: res.status };
    }
    return {
      ok: false,
      status: res.status,
      error: parsed ?? { message: res.statusText, status: res.status },
    };
  } catch {
    return { ok: false, status: 0, networkError: true };
  }
}

export const fieldtwinApi = {
  getHealth(ctx?: ApiContextHeaders) {
    return requestJson<BackendHealth>('/health', { method: 'GET' }, ctx);
  },

  // --- Wave 1: Tenants, Telemetry, Warranty, OEM Factory, Rebates, Trade ---
  listTenants(ctx?: ApiContextHeaders) {
    return requestJson<Array<Record<string, unknown>>>('/tenants', { method: 'GET' }, ctx);
  },

  createTenant(
    payload: {
      tenantCode: string;
      brandNameZh: string;
      brandNameEn?: string;
      businessMode: string;
      preset: string;
    },
    ctx?: ApiContextHeaders,
  ) {
    return requestJson<Record<string, unknown>>(
      '/tenants',
      { method: 'POST', body: JSON.stringify(payload) },
      ctx,
    );
  },

  updateTenantModules(tenantId: string, modules: Record<string, boolean>, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/tenants/${encodeURIComponent(tenantId)}/modules`,
      { method: 'PATCH', body: JSON.stringify(modules) },
      ctx,
    );
  },

  updateTenantMasking(tenantId: string, masking: Record<string, boolean>, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/tenants/${encodeURIComponent(tenantId)}/masking`,
      { method: 'PATCH', body: JSON.stringify(masking) },
      ctx,
    );
  },

  updateTenantStatus(tenantId: string, status: 'ACTIVE' | 'SUSPENDED', ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/tenants/${encodeURIComponent(tenantId)}/status`,
      { method: 'PATCH', body: JSON.stringify({ status }) },
      ctx,
    );
  },

  getTelemetryAssets(ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>('/telemetry/assets', { method: 'GET' }, ctx);
  },

  dispatchTelemetryClaim(serialNo: string, sourceMode: 'GPS' | 'OCR', ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      '/telemetry/claims/dispatch',
      { method: 'POST', body: JSON.stringify({ serialNo, sourceMode }) },
      ctx,
    );
  },

  runIotRollbackProbe(serialNo = 'BF-G100-2024-88412', submittedReading = 1210.0, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      '/telemetry/anomalies/iot-rollback-probe',
      { method: 'POST', body: JSON.stringify({ serialNo, submittedReading }) },
      ctx,
    );
  },

  dispatchGeofenceRecovery(serialNo: string, reason?: string, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      '/telemetry/alarms/geofence-dispatch',
      { method: 'POST', body: JSON.stringify({ serialNo, reason }) },
      ctx,
    );
  },

  listWarrantyClaims(ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>('/warranty/claims', { method: 'GET' }, ctx);
  },

  settleWarrantyClaim(claimNo: string, approvedAmountCad?: number, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/warranty/claims/${encodeURIComponent(claimNo)}/settle`,
      { method: 'POST', body: JSON.stringify({ approvedAmountCad }) },
      ctx,
    );
  },

  overrideWarrantyClaim(claimNo: string, reason: string, approvedAmountCad?: number, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/warranty/claims/${encodeURIComponent(claimNo)}/override`,
      { method: 'POST', body: JSON.stringify({ reason, approvedAmountCad }) },
      ctx,
    );
  },

  appealWarrantyClaim(claimNo: string, note: string, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/warranty/claims/${encodeURIComponent(claimNo)}/appeal`,
      { method: 'POST', body: JSON.stringify({ note }) },
      ctx,
    );
  },

  batchAutoApproveClaims(ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      '/warranty/claims/batch-auto-approve',
      { method: 'POST' },
      ctx,
    );
  },

  submitUpstreamProxyClaim(claimNo: string, photoRedacted: boolean, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/warranty/claims/${encodeURIComponent(claimNo)}/proxy-submit`,
      { method: 'POST', body: JSON.stringify({ photoRedacted }) },
      ctx,
    );
  },

  getOemFactoryOverview(ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>('/oem-factory/overview', { method: 'GET' }, ctx);
  },

  decideOemProxyClaim(claimNo: string, decision: string, note?: string, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/oem-factory/claims/${encodeURIComponent(claimNo)}/decision`,
      { method: 'POST', body: JSON.stringify({ decision, note }) },
      ctx,
    );
  },

  advanceOemPoStage(poNo: string, stage: string, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/oem-factory/purchase-orders/${encodeURIComponent(poNo)}/stage`,
      { method: 'POST', body: JSON.stringify({ stage }) },
      ctx,
    );
  },

  probeOemRawExif(ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>('/oem-factory/probe/raw-exif', { method: 'GET' }, ctx);
  },

  probeOemDownstreamSo(ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>('/oem-factory/probe/downstream-so', { method: 'GET' }, ctx);
  },

  getRebatesSummary(ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>('/rebates/summary', { method: 'GET' }, ctx);
  },

  appendRebateLedgerEntry(
    payload: {
      invoiceNo: string;
      track: 'WHOLEGOODS_FY26' | 'PARTS_FY26';
      descriptionZh: string;
      descriptionEn?: string;
      amountCad: number;
      houseAccountCarveout?: boolean;
    },
    ctx?: ApiContextHeaders,
  ) {
    return requestJson<Record<string, unknown>>(
      '/rebates/ledger',
      { method: 'POST', body: JSON.stringify(payload) },
      ctx,
    );
  },

  getTradeCatalog(ctx?: ApiContextHeaders) {
    return requestJson<{
      tenantId: string;
      doubleBlindIsolated: boolean;
      pricingRedacted: boolean;
      source: string;
      items: Array<{
        sku: string;
        nameZh: string;
        nameEn: string;
        factoryZh?: string;
        factoryEn?: string;
        fobUsd?: string;
        dealerQuoteCad?: string;
        leadTime: string;
        category: string;
      }>;
    }>('/trade/catalog', { method: 'GET' }, ctx);
  },

  getTradeOverview(ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>('/trade/overview', { method: 'GET' }, ctx);
  },

  convertTradeRfq(
    payloadOrCtx?: { fxCadPerUsd?: number; fxShockActive?: boolean } | ApiContextHeaders,
    ctx?: ApiContextHeaders,
  ) {
    const isPayload =
      payloadOrCtx && ('fxCadPerUsd' in payloadOrCtx || 'fxShockActive' in payloadOrCtx);
    const body = isPayload ? payloadOrCtx : undefined;
    const effectiveCtx = isPayload ? ctx : (payloadOrCtx as ApiContextHeaders | undefined);
    return requestJson<Record<string, unknown>>(
      '/trade/rfq/convert',
      body ? { method: 'POST', body: JSON.stringify(body) } : { method: 'POST' },
      effectiveCtx,
    );
  },

  getTradeOrderLinks(ctx?: ApiContextHeaders) {
    return requestJson<{
      tenantId: string;
      doubleBlindIsolated: boolean;
      activeLinkType: 'BACK_TO_BACK' | 'SPLIT_ALLOCATION' | 'CONSOLIDATED_SOURCING' | 'DROPSHIP';
      links: Array<Record<string, unknown>>;
    }>('/trade/order-links', { method: 'GET' }, ctx);
  },

  setTradeOrderLinkMode(
    linkType: 'BACK_TO_BACK' | 'SPLIT_ALLOCATION' | 'CONSOLIDATED_SOURCING' | 'DROPSHIP',
    ctx?: ApiContextHeaders,
  ) {
    return requestJson<{
      tenantId: string;
      doubleBlindIsolated: boolean;
      activeLinkType: 'BACK_TO_BACK' | 'SPLIT_ALLOCATION' | 'CONSOLIDATED_SOURCING' | 'DROPSHIP';
      links: Array<Record<string, unknown>>;
    }>('/trade/order-links/mode', { method: 'POST', body: JSON.stringify({ linkType }) }, ctx);
  },

  advanceTradeMilestone(step: number, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      '/trade/orders/milestone',
      { method: 'POST', body: JSON.stringify({ step }) },
      ctx,
    );
  },

  clearTradeCustoms(ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>('/trade/shipments/clear-customs', { method: 'POST' }, ctx);
  },

  completeTradeIntake(customsCleared?: boolean, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      '/trade/shipments/intake',
      { method: 'POST', body: JSON.stringify({ customsCleared }) },
      ctx,
    );
  },

  dispatchWholeGoodsToDealer(
    payload: { dealerCode?: string; quantity?: number } = {},
    ctx?: ApiContextHeaders,
  ) {
    return requestJson<{
      dispatched?: boolean;
      shipmentId?: string;
      tenantId?: string;
      dealerCode?: string;
      downstreamSoNo?: string;
      containerNo?: string;
      quantity?: number;
      complianceHolds?: Record<string, unknown>;
      dispatchedAt?: string;
    }>('/trade/shipments/dispatch-dealer', { method: 'POST', body: JSON.stringify(payload) }, ctx);
  },

  // --- Wave 2: P2 Channel, P3 Finance, P5 PDI & Subcontractors, P8 Subrogation, P11 RMA, P12 Parts, EU, OPS, P6 Mobile ---
  listChannelAgreements(ctx?: ApiContextHeaders) {
    return requestJson<Array<Record<string, unknown>>>('/channel/agreements', { method: 'GET' }, ctx);
  },

  getComplianceHolds(dealerCode?: string, ctx?: ApiContextHeaders) {
    const query = dealerCode ? `?dealerCode=${encodeURIComponent(dealerCode)}` : '';
    return requestJson<{
      wcbHoldActive?: boolean;
      arCreditHoldActive?: boolean;
      activeForceMajeureCode?: string | null;
      claimPayoutBlocked?: boolean;
      wholeGoodsShipmentBlocked?: boolean;
      subcontractorDispatchBlocked?: boolean;
    }>(`/channel/compliance-holds${query}`, { method: 'GET' }, ctx);
  },

  verifyAgreementProvenance(agreementNo: string, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/channel/agreements/${encodeURIComponent(agreementNo)}/verify-provenance`,
      { method: 'POST' },
      ctx,
    );
  },

  activateChannelAgreement(agreementNo: string, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/channel/agreements/${encodeURIComponent(agreementNo)}/activate`,
      { method: 'POST' },
      ctx,
    );
  },

  toggleWcbHold(agreementNo: string, hold?: boolean, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/channel/agreements/${encodeURIComponent(agreementNo)}/wcb-hold`,
      { method: 'POST', body: JSON.stringify(hold === undefined ? {} : { hold }) },
      ctx,
    );
  },

  activateForceMajeure(agreementNo: string, code = 'FM-2026-AB-COLD', ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/channel/agreements/${encodeURIComponent(agreementNo)}/force-majeure`,
      { method: 'POST', body: JSON.stringify({ code }) },
      ctx,
    );
  },

  terminateDealerAgreement(agreementNo: string, successorDealerCode = 'DLR-NORTHERN-RIDGE', ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/channel/agreements/${encodeURIComponent(agreementNo)}/terminate-dealer`,
      { method: 'POST', body: JSON.stringify({ successorDealerCode }) },
      ctx,
    );
  },

  listFinanceOutbox(ctx?: ApiContextHeaders) {
    return requestJson<Array<Record<string, unknown>>>('/finance/outbox', { method: 'GET' }, ctx);
  },

  redriveFinanceOutbox(eventId: string, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/finance/outbox/${encodeURIComponent(eventId)}/redrive`,
      { method: 'POST' },
      ctx,
    );
  },

  offsetArWithRebate(offsetCad = 18500, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      '/finance/credit-hold/offset',
      { method: 'POST', body: JSON.stringify({ offsetCad }) },
      ctx,
    );
  },

  setFinanceCreditHold(hold: boolean, dealerCode = 'DLR-001', reason = '60d+ overdue AR', ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      '/finance/credit-hold',
      { method: 'POST', body: JSON.stringify({ hold, dealerCode, reason }) },
      ctx,
    );
  },

  submitPdiInspection(pdiNo: string, checklistCompleted: boolean, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/pdi/inspections/${encodeURIComponent(pdiNo)}/submit`,
      { method: 'POST', body: JSON.stringify({ checklistCompleted }) },
      ctx,
    );
  },

  dispatchSubcontractor(assignmentId: string, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/subcontractors/${encodeURIComponent(assignmentId)}/dispatch`,
      { method: 'POST' },
      ctx,
    );
  },

  revokeSubcontractor(assignmentId: string, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/subcontractors/${encodeURIComponent(assignmentId)}/revoke`,
      { method: 'POST' },
      ctx,
    );
  },

  submitSubrogationCounterOffer(caseNo: string, counterOfferCad = 710, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/subrogation/cases/${encodeURIComponent(caseNo)}/counter-offer`,
      { method: 'POST', body: JSON.stringify({ counterOfferCad }) },
      ctx,
    );
  },

  arbitrateSubrogation(caseNo: string, action: 'ESCALATE' | 'FINALIZE' | 'RESET', ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/subrogation/cases/${encodeURIComponent(caseNo)}/arbitrate`,
      { method: 'POST', body: JSON.stringify({ action }) },
      ctx,
    );
  },

  updateRmaDock(rmaNo: string, dockStatus: string, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/rma/inspections/${encodeURIComponent(rmaNo)}/dock`,
      { method: 'POST', body: JSON.stringify({ dockStatus }) },
      ctx,
    );
  },

  updateRmaLab(rmaNo: string, labVerdict: string, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/rma/inspections/${encodeURIComponent(rmaNo)}/lab`,
      { method: 'POST', body: JSON.stringify({ labVerdict }) },
      ctx,
    );
  },

  dispatchPartsAog(orderNo: string, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/parts/backorders/${encodeURIComponent(orderNo)}/aog`,
      { method: 'POST' },
      ctx,
    );
  },

  queuePartsCoreRefund(orderNo: string, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/parts/backorders/${encodeURIComponent(orderNo)}/core-refund`,
      { method: 'POST' },
      ctx,
    );
  },

  reviewWarrantyClaim(claimNo: string, decision: string, reason?: string, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/warranty/claims/${encodeURIComponent(claimNo)}/review-decision`,
      { method: 'POST', body: JSON.stringify({ decision, reason }) },
      ctx,
    );
  },

  verifyFourEyesCheck(
    submitterPersonaId: string,
    approverPersonaId: string,
    claimNo?: string,
    ctx?: ApiContextHeaders,
  ) {
    return requestJson<Record<string, unknown>>(
      '/guardrails/four-eyes-check',
      { method: 'POST', body: JSON.stringify({ submitterPersonaId, approverPersonaId, claimNo }) },
      ctx,
    );
  },

  exportSubrogationEvidence(caseNo: string, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/subrogation/cases/${encodeURIComponent(caseNo)}/export-evidence`,
      { method: 'POST' },
      ctx,
    );
  },

  updateStockCovenant(currentStockCad: number, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      '/parts/stock-covenant',
      { method: 'POST', body: JSON.stringify({ currentStockCad }) },
      ctx,
    );
  },

  reconcileSettlement(docNo: string, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/settlements/${encodeURIComponent(docNo)}/reconcile`,
      { method: 'POST' },
      ctx,
    );
  },

  createMobileFieldEvent(
    eventType: string,
    assetSerial: string,
    payloadJson?: Record<string, unknown>,
    ctx?: ApiContextHeaders,
  ) {
    return requestJson<Record<string, unknown>>(
      '/mobile/field-events',
      { method: 'POST', body: JSON.stringify({ eventType, assetSerial, actorRole: ctx?.personaId, payloadJson }) },
      ctx,
    );
  },

  submitDebitMemoDispute(orderNo: string, note: string, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/parts/backorders/${encodeURIComponent(orderNo)}/dispute`,
      { method: 'POST', body: JSON.stringify({ note }) },
      ctx,
    );
  },

  dispatchEndUserTicket(scenarioType: 'IN_WARRANTY' | 'OUT_OF_WARRANTY' | 'HOUSE_ACCOUNT', serialNo = 'BF-G100-2024-88412', ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      '/end-user/tickets/dispatch',
      { method: 'POST', body: JSON.stringify({ scenarioType, serialNo }) },
      ctx,
    );
  },

  updateEndUserCustody(ticketNo: string, custodyStatus: string, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/end-user/tickets/${encodeURIComponent(ticketNo)}/custody`,
      { method: 'POST', body: JSON.stringify({ custodyStatus }) },
      ctx,
    );
  },

  requestOpsElevation(ttlMinutes: number, mode = 'READ_ONLY', ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      '/ops/elevations/request',
      { method: 'POST', body: JSON.stringify({ ttlMinutes, mode }) },
      ctx,
    );
  },

  probeOpsWrite(sessionId: string, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/ops/elevations/${encodeURIComponent(sessionId)}/write-probe`,
      { method: 'POST' },
      ctx,
    );
  },

  expireOpsElevation(sessionId: string, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/ops/elevations/${encodeURIComponent(sessionId)}/expire`,
      { method: 'POST' },
      ctx,
    );
  },

  reactivateOpsElevation(sessionId: string, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/ops/elevations/${encodeURIComponent(sessionId)}/reactivate`,
      { method: 'POST' },
      ctx,
    );
  },

  revokeOpsElevation(sessionId: string, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/ops/elevations/${encodeURIComponent(sessionId)}/revoke`,
      { method: 'POST' },
      ctx,
    );
  },

  listMobileQueue(ctx?: ApiContextHeaders) {
    return requestJson<{ pricingRedacted?: boolean; pendingCount?: number; items?: Array<Record<string, unknown>> }>(
      '/mobile/queue',
      { method: 'GET' },
      ctx,
    );
  },

  saveMobileDraft(payload: { queueId?: string; serialNo?: string; partNo?: string }, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      '/mobile/queue/drafts',
      { method: 'POST', body: JSON.stringify(payload) },
      ctx,
    );
  },

  resolveMobileConflict409(queueId: string, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/mobile/queue/${encodeURIComponent(queueId)}/resolve-409`,
      { method: 'POST' },
      ctx,
    );
  },

  rebaseMobileStale412(queueId: string, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/mobile/queue/${encodeURIComponent(queueId)}/rebase-412`,
      { method: 'POST' },
      ctx,
    );
  },

  syncAllMobileQueue(ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>('/mobile/queue/sync-all', { method: 'POST' }, ctx);
  },

  // --- Wave 3: Authoritative Rule Engine & Append-Only Settlement Ledger ---
  listAgreementVersions(agreementNo: string, ctx?: ApiContextHeaders) {
    return requestJson<Array<Record<string, unknown>>>(
      `/rule-engine/agreements/${encodeURIComponent(agreementNo)}/versions`,
      { method: 'GET' },
      ctx,
    );
  },

  listClaimLineItems(claimNo: string, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/rule-engine/claims/${encodeURIComponent(claimNo)}/lines`,
      { method: 'GET' },
      ctx,
    );
  },

  adjudicateWarrantyRule(payload: Record<string, unknown>, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      '/rule-engine/warranty/adjudicate',
      { method: 'POST', body: JSON.stringify(payload) },
      ctx,
    );
  },

  evaluateRebateRule(payload: Record<string, unknown>, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      '/rule-engine/rebates/evaluate',
      { method: 'POST', body: JSON.stringify(payload) },
      ctx,
    );
  },

  listRuleEvaluationLogs(ctx?: ApiContextHeaders) {
    return requestJson<Array<Record<string, unknown>>>('/rule-engine/logs', { method: 'GET' }, ctx);
  },

  listSettlements(ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>('/settlements', { method: 'GET' }, ctx);
  },

  appendSettlement(payload: Record<string, unknown>, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      '/settlements',
      { method: 'POST', body: JSON.stringify(payload) },
      ctx,
    );
  },

  reverseSettlement(docNo: string, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/settlements/${encodeURIComponent(docNo)}/reverse`,
      { method: 'POST' },
      ctx,
    );
  },

  // --- Wave 4: Products / Temporal BOM / ECN / FSB Lots / Inventory / Zero-S3 PG BYTEA Media ---
  listProducts(ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>('/products', { method: 'GET' }, ctx);
  },

  getProductTwinManifest(productCode: string, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/products/${encodeURIComponent(productCode)}/twin-manifest`,
      { method: 'GET' },
      ctx,
    );
  },

  applyEcnCutover(productCode: string, payload: Record<string, unknown>, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/products/${encodeURIComponent(productCode)}/ecn-cutover`,
      { method: 'POST', body: JSON.stringify(payload) },
      ctx,
    );
  },

  listLots(ctx?: ApiContextHeaders) {
    return requestJson<Array<Record<string, unknown>>>('/lots', { method: 'GET' }, ctx);
  },

  acknowledgeFsbLot(lotCode: string, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/lots/${encodeURIComponent(lotCode)}/acknowledge`,
      { method: 'POST' },
      ctx,
    );
  },

  escalateFsbRecall(lotCode: string, reason?: string, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/lots/${encodeURIComponent(lotCode)}/escalate-recall`,
      { method: 'POST', body: JSON.stringify(reason ? { reason } : {}) },
      ctx,
    );
  },

  resetFsbAck(lotCode: string, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/lots/${encodeURIComponent(lotCode)}/ack-reset`,
      { method: 'POST' },
      ctx,
    );
  },

  setLotRecall(lotCode: string, published: boolean, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/lots/${encodeURIComponent(lotCode)}/recall`,
      { method: 'POST', body: JSON.stringify({ published }) },
      ctx,
    );
  },

  listInventoryItems(ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>('/inventory/items', { method: 'GET' }, ctx);
  },

  createInventoryTransfer(payload: Record<string, unknown>, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      '/inventory/transfers',
      { method: 'POST', body: JSON.stringify(payload) },
      ctx,
    );
  },

  uploadMediaResource(payload: Record<string, unknown>, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      '/media/resources',
      { method: 'POST', body: JSON.stringify(payload) },
      ctx,
    );
  },

  redactMediaResource(resourceId: string, blurRegionsJson?: string, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/media/resources/${encodeURIComponent(resourceId)}/redact`,
      { method: 'POST', body: JSON.stringify(blurRegionsJson ? { blurRegionsJson } : {}) },
      ctx,
    );
  },

  // --- Wave 5: Production Guardrails (Optimistic Lock 412, Idempotency 409, Four-Eyes, PG16 FORCE RLS Probe) ---
  getClaimVersion(claimNo: string, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/guardrails/claims/${encodeURIComponent(claimNo)}/version`,
      { method: 'GET' },
      ctx,
    );
  },

  updateClaimNoteOptimistic(
    claimNo: string,
    note: string,
    ifMatch: string,
    idempotencyKey?: string,
    ctx?: ApiContextHeaders,
  ) {
    return requestJson<Record<string, unknown>>(
      `/guardrails/claims/${encodeURIComponent(claimNo)}/note`,
      {
        method: 'PATCH',
        headers: {
          'If-Match': ifMatch,
          ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
        },
        body: JSON.stringify({ note }),
      },
      ctx,
    );
  },

  verifyFourEyes(submitterPersonaId: string, approverPersonaId: string, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      '/guardrails/four-eyes-check',
      { method: 'POST', body: JSON.stringify({ submitterPersonaId, approverPersonaId }) },
      ctx,
    );
  },

  runRlsIsolationProbe(scopedDealer = 'DLR-001', ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      '/guardrails/rls-probe',
      { method: 'POST', body: JSON.stringify({ scopedDealer }) },
      ctx,
    );
  },

  listRlsAuditLogs(ctx?: ApiContextHeaders) {
    return requestJson<Array<Record<string, unknown>>>('/guardrails/audit-logs', { method: 'GET' }, ctx);
  },

  // --- Wave 6: Decoupled RBAC Identity, Control-Plane SSO Bindings, Agent Sandbox & Outbox Worker ---
  listIdentityLogins(ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>('/identity/logins', { method: 'GET' }, ctx);
  },

  mergeGuestLogin(userLoginId: string, supersededByUserLoginId = 'UL-EU-CORP-01', ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/identity/logins/${encodeURIComponent(userLoginId)}/merge`,
      { method: 'POST', body: JSON.stringify({ supersededByUserLoginId }) },
      ctx,
    );
  },

  setUserLoginStatus(userLoginId: string, status: 'ACTIVE' | 'INVITED' | 'SUSPENDED' | 'REVOKED', ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/identity/logins/${encodeURIComponent(userLoginId)}/status`,
      { method: 'POST', body: JSON.stringify({ status }) },
      ctx,
    );
  },

  listPartyIdentifications(ctx?: ApiContextHeaders) {
    return requestJson<Array<Record<string, unknown>>>('/identity/party-identifications', { method: 'GET' }, ctx);
  },

  verifyPartyIdentification(identId: string, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/identity/party-identifications/${encodeURIComponent(identId)}/verify`,
      { method: 'POST' },
      ctx,
    );
  },

  expirePartyIdentification(identId: string, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/identity/party-identifications/${encodeURIComponent(identId)}/expire`,
      { method: 'POST' },
      ctx,
    );
  },

  pingIdentityConnectors(ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>('/identity/connectors/ping', { method: 'GET' }, ctx);
  },

  listControlPlaneBindings(platformRole?: string, ctx?: ApiContextHeaders) {
    const query = platformRole ? `?platformRole=${encodeURIComponent(platformRole)}` : '';
    return requestJson<Record<string, unknown>>(`/auth/bindings${query}`, { method: 'GET' }, ctx);
  },

  runAgentSandboxProbe(actionCode: string, targetResource = 'WC-2026-0891', ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      '/agent/sandbox-probe',
      { method: 'POST', body: JSON.stringify({ actionCode, targetResource }) },
      ctx,
    );
  },

  listAgentRuns(ctx?: ApiContextHeaders) {
    return requestJson<Array<Record<string, unknown>>>('/agent/runs', { method: 'GET' }, ctx);
  },

  reconcileAllErpOutbox(ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>('/finance/outbox/reconcile-all', { method: 'POST' }, ctx);
  },

  // --- Wave 7: Full User-Manual Parity (Remaining Edge Operations) ---
  checkChannelGeoConflict(ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>('/channel/agreements/check-geo-conflict', { method: 'POST' }, ctx);
  },

  runChannelAgreementCure(
    agreementNo: string,
    action: 'START_CURE' | 'BUY_UP' | 'REVOKE',
    ctx?: ApiContextHeaders,
  ) {
    return requestJson<Record<string, unknown>>(
      `/channel/agreements/${encodeURIComponent(agreementNo)}/cure`,
      { method: 'POST', body: JSON.stringify({ action }) },
      ctx,
    );
  },

  countersignChannelAgreement(
    agreementNo: string,
    decision: 'DEALER_COUNTERSIGNED' | 'AMENDMENT_REQUESTED',
    ctx?: ApiContextHeaders,
  ) {
    return requestJson<Record<string, unknown>>(
      `/channel/agreements/${encodeURIComponent(agreementNo)}/countersign`,
      { method: 'POST', body: JSON.stringify({ decision }) },
      ctx,
    );
  },

  attemptSettlementMutation(docNo: string, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/settlements/${encodeURIComponent(docNo)}`,
      { method: 'PUT', body: JSON.stringify({ amountCad: 0 }) },
      ctx,
    );
  },

  postBatchNettingSettlement(ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>('/settlements/batch-netting', { method: 'POST' }, ctx);
  },

  postFxSettlement(ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>('/settlements/fx-settlement', { method: 'POST' }, ctx);
  },

  decideBomInboxCandidate(candidateId: string, decision: 'APPROVED' | 'REJECTED', ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/products/bom-inbox/${encodeURIComponent(candidateId)}/decide`,
      { method: 'POST', body: JSON.stringify({ decision }) },
      ctx,
    );
  },

  probeDealerTamper(ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>('/guardrails/dealer-tamper-probe', { method: 'POST' }, ctx);
  },

  transferAssetResale(serialNo: string, buyerName = 'Northern Basin Rentals', ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/telemetry/assets/${encodeURIComponent(serialNo)}/resale-transfer`,
      { method: 'POST', body: JSON.stringify({ buyerName }) },
      ctx,
    );
  },

  submitClaimIdempotent(clientSubmissionId: string, serialNo = 'BF-G100-2024-88412', ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      '/warranty/claims/submit-idempotent',
      { method: 'POST', body: JSON.stringify({ clientSubmissionId, serialNo }) },
      ctx,
    );
  },

  toggleClaimComplianceHold(auditCaseNo: string, hold: boolean, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      '/warranty/claims/compliance-hold',
      { method: 'POST', body: JSON.stringify({ auditCaseNo, hold }) },
      ctx,
    );
  },

  recordInventoryVariance(payload: Record<string, unknown>, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      '/inventory/variances',
      { method: 'POST', body: JSON.stringify(payload) },
      ctx,
    );
  },

  createPartsReplenishment(ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>('/parts/replenishment', { method: 'POST' }, ctx);
  },

  // --- Wave 8: Unified Live PG16 Hydration Snapshot (Survives F5 Reload) ---
  getWorkspaceState(ctx?: ApiContextHeaders) {
    return requestJson<WorkspaceStateSnapshot>('/workspace/state', { method: 'GET' }, ctx);
  },

  // --- Wave 10/11: Canonical 100-Table V6 Domain API ---
  getCanonicalSchemaAudit(ctx?: ApiContextHeaders) {
    return requestJson<CanonicalSchemaAudit>('/canonical/schema-audit', { method: 'GET' }, ctx);
  },

  getCanonicalHomePulse(ctx?: ApiContextHeaders) {
    return requestJson<CanonicalHomePulse>('/canonical/home-pulse', { method: 'GET' }, ctx);
  },

  queryCanonicalTable(tableName: string, ctx?: ApiContextHeaders) {
    return requestJson<CanonicalTableRows>(
      `/canonical/tables/${encodeURIComponent(tableName)}`,
      { method: 'GET' },
      ctx,
    );
  },

  // --- Wave 13: Real Username/Password Login & HS256 JWT Bearer Auth ---
  login(payload: { username: string; password: string; tenantId?: string }) {
    return requestJson<AuthLoginResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getAuthMe(ctx?: ApiContextHeaders) {
    return requestJson<AuthMeResponse>('/auth/me', { method: 'GET' }, ctx);
  },

  logout() {
    return requestJson<{ loggedOut: boolean; tokenRevoked: boolean }>('/auth/logout', {
      method: 'POST',
    });
  },

  listDemoAccounts() {
    return requestJson<{ allowDemoHeaders: boolean; accounts: DemoAccountSummary[] }>(
      '/auth/demo-accounts',
      { method: 'GET' },
    );
  },

  // --- Wave 20: Remaining Live GET Hydration Endpoints (100% E2E Parity) ---
  listBomInbox(ctx?: ApiContextHeaders) {
    return requestJson<{ pricingRedacted?: boolean; candidates?: Array<Record<string, unknown>> }>(
      '/products/bom-inbox',
      { method: 'GET' },
      ctx,
    );
  },

  getMediaResource(resourceId: string, ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>(
      `/media/resources/${encodeURIComponent(resourceId)}`,
      { method: 'GET' },
      ctx,
    );
  },

  listOpsElevations(ctx?: ApiContextHeaders) {
    return requestJson<Array<Record<string, unknown>>>('/ops/elevations', { method: 'GET' }, ctx);
  },

  listPdiInspections(ctx?: ApiContextHeaders) {
    return requestJson<Array<Record<string, unknown>>>('/pdi/inspections', { method: 'GET' }, ctx);
  },

  listSubcontractors(ctx?: ApiContextHeaders) {
    return requestJson<Array<Record<string, unknown>>>('/subcontractors', { method: 'GET' }, ctx);
  },

  listSubrogationCases(ctx?: ApiContextHeaders) {
    return requestJson<Array<Record<string, unknown>>>('/subrogation/cases', { method: 'GET' }, ctx);
  },

  listRmaInspections(ctx?: ApiContextHeaders) {
    return requestJson<{ pricingRedacted?: boolean; inspections?: Array<Record<string, unknown>> }>(
      '/rma/inspections',
      { method: 'GET' },
      ctx,
    );
  },

  listPartsBackorders(ctx?: ApiContextHeaders) {
    return requestJson<Array<Record<string, unknown>>>('/parts/backorders', { method: 'GET' }, ctx);
  },

  listEndUserTickets(ctx?: ApiContextHeaders) {
    return requestJson<{ pricingRedacted?: boolean; tickets?: Array<Record<string, unknown>> }>(
      '/end-user/tickets',
      { method: 'GET' },
      ctx,
    );
  },

  // --- Wave 38: Real Binary Streaming Downloads (PG BYTEA Media, Subrogation ZIP, Finance Outbox CSV) ---
  downloadMediaResourceContent(resourceId: string, ctx?: ApiContextHeaders) {
    return requestBinary(`/media/resources/${encodeURIComponent(resourceId)}/content`, ctx);
  },

  downloadSubrogationEvidenceZip(caseNo: string, ctx?: ApiContextHeaders) {
    return requestBinary(`/subrogation/cases/${encodeURIComponent(caseNo)}/export-evidence/download`, ctx);
  },

  downloadFinanceOutboxCsv(ctx?: ApiContextHeaders) {
    return requestBinary('/finance/outbox/export.csv', ctx);
  },
};

export interface AuthUserProfile {
  userLoginId: string;
  username: string;
  tenantId: string;
  personaId: string;
  partyId: string;
  status: string;
  securityGroups: string[];
  lastLoginAt?: string;
}

export interface AuthLoginResponse {
  accessToken: string;
  tokenType: string;
  expiresInSeconds: number;
  authMode: string;
  user: AuthUserProfile;
}

export interface AuthMeResponse {
  authenticated: boolean;
  authMode: string;
  allowDemoHeaders: boolean;
  tenantId: string;
  personaId: string;
  userLoginId?: string | null;
  username?: string | null;
  pricingRedacted: boolean;
}

export interface DemoAccountSummary {
  userLoginId: string;
  username: string;
  tenantId: string;
  personaId: string;
  status: string;
}

export interface CanonicalSchemaAudit {
  totalPlanned: number;
  existingCount: number;
  populatedCount: number;
  tenantScopedTableCount?: number;
  rlsEnabledCount?: number;
  tables: Array<{
    tableName: string;
    exists: boolean;
    rowCount: number;
    populated: boolean;
    tenantScoped?: boolean;
    rlsEnabled?: boolean;
  }>;
}

export interface CanonicalTableRows {
  tableName: string;
  tenantId: string;
  limit: number;
  rowCount: number;
  rows: Array<Record<string, unknown>>;
}

export interface CanonicalHomePulse {
  dealerContext?: {
    tenantId?: string;
    dealerCode?: string;
    dealerName?: string;
    currency?: string;
    agreementCode?: string;
    agreementStatus?: string;
    periodLabel?: string;
    quotaUnits?: number;
    ytdUnits?: number;
    quotaStatus?: string;
    annualQuotaCad?: number;
    ytdQualifyingCad?: number;
    minimumPartsStockCad?: number;
    currentPartsStockCad?: number;
  };
  assets?: Array<{
    serialNo: string;
    modelName?: string;
    category?: string;
    dealerCode?: string;
    siteCode?: string;
    regionProvince?: string;
    engineHours?: number;
    meterSource?: string | null;
    batteryVoltage?: number;
    telemetryStatus?: string;
    geofenceBreach?: boolean;
    dispatchedClaimNo?: string | null;
    latitude?: number | null;
    longitude?: number | null;
  }>;
  actionQueue?: Array<{
    kind: string;
    ref: string;
    serialNo?: string;
    status?: string;
    severity?: string;
    summary?: string;
  }>;
  rebateSummary?: {
    pricingRedacted?: boolean;
    periodLabel?: string;
    statusId?: string;
    currentTierTermId?: string;
    quotaUnits?: number;
    ytdUnits?: number;
    annualQuotaCad?: number;
    ytdQualifyingCad?: number;
    salesTransactionCount?: number;
    salesNetTotalCad?: number;
  };
  twinHotspots?: Array<{
    productCode?: string;
    assocId?: string;
    childProductCode?: string;
    calloutCode?: string;
    meshNodeId?: string;
    ecnCode?: string;
    srtCode?: string | null;
    srtOperation?: string | null;
    srtHours?: number | null;
  }>;
  semanticLayers?: Array<{
    layer: string;
    table: string;
    rowCount: number;
  }>;
}

export interface WorkspaceStateSnapshot {
  tenants?: Array<{
    tenantCode: string;
    brandNameZh?: string;
    brandNameEn?: string;
    status: string;
    businessMode?: string;
    preset?: string;
  }>;
  trade?: {
    rfqConverted?: boolean;
    customsCleared?: boolean;
    intakeCompleted?: boolean;
    milestoneStep?: number;
  };
  oemFactory?: {
    poStage?: string;
    proxyClaimDecision?: string;
  };
  channel?: {
    dlr001Status?: string;
    cureAction?: string;
    wcbHold?: boolean;
    forceMajeureActive?: boolean;
    fy27Status?: string;
  };
  finance?: {
    settlementCount?: number;
    hasBatchNetting?: boolean;
    hasFxSettlement?: boolean;
    hasReversal?: boolean;
    creditHoldOpen?: boolean;
    hasRebateOffset?: boolean;
    outboxPendingCount?: number;
    deadLetterRedriven?: boolean;
    stagingFixed?: boolean;
  };
  engineering?: {
    bomInboxStatus?: string;
  };
  warranty?: {
    batchApproved?: boolean;
    proxySubmitted?: boolean;
    wc0891Status?: string;
    complianceHoldStatus?: string;
  };
  telemetry?: {
    bfG100Status?: string;
    geofenceDispatched?: boolean;
    latestClaimDispatchedSn?: string | null;
  };
  subrogation?: {
    arbStatus?: string;
    evidenceExported?: boolean;
  };
  fieldService?: {
    pdiStatus?: string;
    subcontractorStatus?: string;
    fsbAckStatus?: string;
    rmaShipped?: boolean;
    rentalFleetTransferred?: boolean;
  };
  identity?: {
    guestLoginStatus?: string;
    subcontractorLoginStatus?: string;
  };
  rma?: {
    dockStatus?: string;
    labVerdict?: string;
  };
  parts?: {
    varianceCount?: number;
    hasReplenishmentPo?: boolean;
    aogDispatched?: boolean;
    coreRefundQueued?: boolean;
    disputeSubmitted?: boolean;
    reconciledMemos?: boolean;
    currentPartsStockCad?: number | null;
  };
  mobile?: {
    pendingQueueCount?: number;
    queueItems?: Array<{
      queueId: string;
      serialNo?: string;
      partNo?: string;
      syncStatus?: string;
      clientVersion?: number;
      serverVersion?: number;
    }>;
    fieldEventTypes?: string[];
    euPdiSigned?: boolean;
  };
}
