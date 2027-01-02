/**
 * FieldTwin Mobile PWA API client (NO PRICING).
 * Talks to Spring Boot + PostgreSQL 16 via Vite /api proxy with graceful offline fallback.
 */

const API_BASE = '/api/v1';

function getMobileContextDefaults(): { tenantId: string; personaId: string } {
  if (typeof window === 'undefined') return { tenantId: 'blueforce', personaId: 'p6' };
  const params = new URLSearchParams(window.location.search);
  return {
    tenantId: params.get('tenant') || 'blueforce',
    personaId: params.get('persona') || 'p6',
  };
}

async function mobileFetch<T>(path: string, init?: RequestInit): Promise<T | null> {
  const defaults = getMobileContextDefaults();
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        'X-Tenant-Id': defaults.tenantId,
        'X-Persona-Id': defaults.personaId,
        ...(init?.headers ?? {}),
      },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export const mobileApi = {
  getHealth: () =>
    mobileFetch<{ status: string; service: string; dbEngine: string }>('/health'),

  listQueue: () =>
    mobileFetch<{
      pricingRedacted: boolean;
      pendingCount: number;
      items: Array<{
        queueId: string;
        serialNo?: string;
        partNo?: string;
        syncStatus: string;
        clientVersion?: number;
        serverVersion?: number;
      }>;
    }>('/mobile/queue'),

  listRmaInspections: () =>
    mobileFetch<{
      pricingRedacted: boolean;
      inspections: Array<{
        rmaNo: string;
        serialNo?: string;
        partNo?: string;
        dockStatus?: string;
        labVerdict?: string;
      }>;
    }>('/rma/inspections'),

  listTelemetryAssets: () =>
    mobileFetch<Array<{
      serialNo: string;
      modelCode?: string;
      currentHours?: number;
      status?: string;
    }>>('/telemetry/assets'),

  saveOfflineDraft: (payload: {
    queueId: string;
    serialNo: string;
    partNo: string;
    coldOverride: boolean;
  }) =>
    mobileFetch<Record<string, unknown>>('/mobile/queue/drafts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  syncAllQueue: (_payload?: { networkMode: string; wifiOnly: boolean; itemCount: number }) =>
    mobileFetch<{
      syncedCount?: number;
      createdClaimNos?: string[];
      failedItems?: Array<{ queueId: string; syncStatus?: string; reason?: string }>;
      items?: Array<{ queueId: string; syncStatus?: string }>;
      [key: string]: unknown;
    }>('/mobile/queue/sync-all', {
      method: 'POST',
    }),

  resolveQueue409: (
    queueItemId: string,
    resolution: 'ADOPT_NEW' | 'KEEP_HISTORY' = 'ADOPT_NEW',
    selectedMeterHours?: number,
  ) =>
    mobileFetch<Record<string, unknown>>(`/mobile/queue/${encodeURIComponent(queueItemId)}/resolve-409`, {
      method: 'POST',
      body: JSON.stringify(
        selectedMeterHours !== undefined ? { resolution, selectedMeterHours } : { resolution },
      ),
    }),

  rebaseQueue412: (queueItemId: string, expectedVersion: number) =>
    mobileFetch<Record<string, unknown>>(`/mobile/queue/${encodeURIComponent(queueItemId)}/rebase-412`, {
      method: 'POST',
      headers: { 'If-Match': `"${expectedVersion}"` },
    }),

  redactMediaExif: (mediaId: string, _enabled?: boolean) =>
    mobileFetch<Record<string, unknown>>(`/media/resources/${encodeURIComponent(mediaId)}/redact`, {
      method: 'POST',
      body: JSON.stringify({}),
    }),

  dispatchEndUserTicket: (payload: {
    assetSerial: string;
    scenario: string;
    businessMode?: string;
    offlineQueued?: boolean;
  }) => {
    const headers: Record<string, string> = { 'X-Persona-Id': 'eu' };
    if (payload.businessMode === 'DIRECT_OEM') {
      headers['X-Tenant-Id'] = 'oem_direct';
    }
    return mobileFetch<Record<string, unknown>>('/end-user/tickets/dispatch', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        scenarioType: payload.scenario,
        serialNo: payload.assetSerial,
      }),
    });
  },

  mergeGuestLogin: (loginId: string, targetLoginId: string) =>
    mobileFetch<Record<string, unknown>>(`/identity/logins/${encodeURIComponent(loginId)}/merge`, {
      method: 'POST',
      headers: { 'X-Persona-Id': 'eu' },
      body: JSON.stringify({ supersededByUserLoginId: targetLoginId }),
    }),

  recordRmaDockScan: (rmaId: string, dockStatus: string) =>
    mobileFetch<Record<string, unknown>>(`/rma/inspections/${encodeURIComponent(rmaId)}/dock`, {
      method: 'POST',
      headers: { 'X-Persona-Id': 'p11' },
      body: JSON.stringify({ dockStatus }),
    }),

  recordRmaLabVerdict: (rmaId: string, labVerdict: string) =>
    mobileFetch<Record<string, unknown>>(`/rma/inspections/${encodeURIComponent(rmaId)}/lab`, {
      method: 'POST',
      headers: { 'X-Persona-Id': 'p11' },
      body: JSON.stringify({ labVerdict }),
    }),

  listInventory: () =>
    mobileFetch<{
      pricingRedacted: boolean;
      items: Array<{
        invItemId: string;
        productCode: string;
        facilityCode: string;
        qoh: number;
        atp: number;
      }>;
    }>('/inventory/items'),

  requestVanTransfer: async (payload: {
    invItemId?: string;
    fromFacilityId: string;
    toFacilityId: string;
    productId: string;
    quantity: number;
  }) => {
    let resolvedInvItemId = payload.invItemId;
    if (!resolvedInvItemId) {
      const invRes = await mobileApi.listInventory();
      const candidates = invRes?.items ?? [];
      const exactMatch = candidates.find(
        (i) => i.productCode === payload.productId && i.facilityCode === payload.fromFacilityId && Number(i.atp) >= payload.quantity,
      );
      const productMatch = candidates.find(
        (i) => i.productCode === payload.productId && Number(i.atp) >= payload.quantity,
      );
      resolvedInvItemId = exactMatch?.invItemId ?? productMatch?.invItemId ?? 'INV-DLR001-ST44';
    }
    return mobileFetch<Record<string, unknown>>('/inventory/transfers', {
      method: 'POST',
      body: JSON.stringify({
        invItemId: resolvedInvItemId,
        toFacilityCode: payload.toFacilityId,
        quantity: payload.quantity,
      }),
    });
  },

  recordFieldEvent: (payload: {
    eventType: 'CLOCK_IN_OUT' | 'PM_500H' | 'METER_REPLACED' | 'SUBCONTRACTOR_STATUS' | 'EU_PDI_SIGNOFF' | 'GEOFENCE_OVERRIDE';
    assetSerial: string;
    actorRole: string;
    payloadJson: string;
    personaHeader?: string;
  }) => {
    const persona =
      payload.personaHeader ??
      (payload.eventType === 'EU_PDI_SIGNOFF' ? 'eu' : 'p6');
    return mobileFetch<Record<string, unknown>>('/mobile/field-events', {
      method: 'POST',
      headers: { 'X-Persona-Id': persona },
      body: JSON.stringify({
        eventType: payload.eventType,
        assetSerial: payload.assetSerial,
        payloadJson: payload.payloadJson,
      }),
    });
  },

  getWorkspaceState: () =>
    mobileFetch<{
      identity?: { guestLoginStatus?: string };
      rma?: { rmaNo?: string; dockStatus?: string; labVerdict?: string };
      mobile?: {
        pendingQueueCount?: number;
        queueItems?: Array<{
          queueId: string;
          status?: string;
          syncStatus?: string;
          localVersion?: number;
          serverVersion?: number;
        }>;
        fieldEventTypes?: string[];
        euPdiSigned?: boolean;
      };
    }>('/workspace/state'),
};
