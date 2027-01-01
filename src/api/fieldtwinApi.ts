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

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
  ctx: ApiContextHeaders = {},
): Promise<ApiResult<T>> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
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

export const fieldtwinApi = {
  getHealth(ctx?: ApiContextHeaders) {
    return requestJson<BackendHealth>('/health', { method: 'GET' }, ctx);
  },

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

  getTradeOverview(ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>('/trade/overview', { method: 'GET' }, ctx);
  },

  convertTradeRfq(ctx?: ApiContextHeaders) {
    return requestJson<Record<string, unknown>>('/trade/rfq/convert', { method: 'POST' }, ctx);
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
};
