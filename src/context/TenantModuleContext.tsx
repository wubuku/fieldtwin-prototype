import * as React from 'react';
import {
  TENANT_PROFILES,
  getTenantById,
  type TenantId,
  type TenantProfile,
} from '@/data/entityRegistry';
import { fieldtwinApi, type BackendHealth } from '@/api/fieldtwinApi';

export type ProductPresetId =
  | 'light_tower_mvp'
  | 'tire_minimal'
  | 'utv_dealer'
  | 'full_enterprise';

export interface ModuleFlags {
  /** Core 2: GPS location, remote hour-meter & DTC alarm monitoring (can be turned off for non-powered lines like Tires) */
  readonly gpsTelemetry: boolean;
  /** Product-line flag: whether warranty rules consume GPS engine hours */
  readonly requiresGpsHours: boolean;
  /** Ext 1: PDI commissioning & QR handover */
  readonly pdiCommissioning: boolean;
  /** Ext 2: Offline field technician mobile app */
  readonly mobileOffline: boolean;
  /** Ext 3: Interactive 3D exploded parts twin */
  readonly parts3dTwin: boolean;
  /** Ext 4: RMA core return & dock inspection */
  readonly rmaInspection: boolean;
  /** Ext 5: Tiered rebate & annual quota */
  readonly rebateQuota: boolean;
  /** Ext 6: Upstream / component OEM subrogation */
  readonly oemSubrogation: boolean;
  /** Ext 7: ERP finance outbox integration */
  readonly erpIntegration: boolean;
  /** Phase D: Principal-led two-way trade upstream (Catalog, RFQ/Quote, PO/SO Milestones, Ocean & Customs) */
  readonly tradeUpstream: boolean;
}

export interface IdentityMaskingPolicy {
  /** Mask downstream dealer & site real names to upstream factories (show DLR-001 / SITE-014B + SN only) */
  readonly maskDownstreamToUpstream: boolean;
  /** Mask upstream factory & component OEM identities to downstream dealers (show current tenant only) */
  readonly maskUpstreamToDownstream: boolean;
  /** Strip GPS lat/lng & map location from upstream OEM views; pass hours + DTC codes only */
  readonly maskGpsLocationToUpstream: boolean;
  /** Require photo redaction (blur logos/plates + strip GPS EXIF) before proxy submission to OEM */
  readonly requirePhotoRedactionForUpstream: boolean;
  /** Hide and disable OEM direct House Account Carve-out toggle to protect master distributor channel */
  readonly disableHouseAccountCarveout: boolean;
}

export interface ProductPresetDefinition {
  readonly id: ProductPresetId;
  readonly labelZh: string;
  readonly labelEn: string;
  readonly badgeZh: string;
  readonly badgeEn: string;
  readonly summaryZh: string;
  readonly summaryEn: string;
  readonly flags: ModuleFlags;
}

export const PRODUCT_PRESETS: readonly ProductPresetDefinition[] = [
  {
    id: 'light_tower_mvp',
    labelZh: '照明灯塔 · 首发 MVP',
    labelEn: 'Light Tower · Core MVP',
    badgeZh: '核心 4 件套 + 技师端',
    badgeEn: 'Core 4 + Field App',
    summaryZh: '先跑通台账 + GPS 定位/小时表 + 质保理赔 + 经销商门户 + 技师离线端，拿灯塔与 1 家租赁经销商落地。',
    summaryEn: 'Core launch pack: SN Registry + GPS/Hours + Warranty + Dealer Portal + Field Tech App for Light Tower pilot.',
    flags: {
      gpsTelemetry: true,
      requiresGpsHours: true,
      pdiCommissioning: true,
      mobileOffline: true,
      parts3dTwin: false,
      rmaInspection: false,
      rebateQuota: false,
      oemSubrogation: true,
      erpIntegration: false,
      tradeUpstream: false,
    },
  },
  {
    id: 'tire_minimal',
    labelZh: '轮胎 · 极简质保',
    labelEn: 'Tires · Minimal',
    badgeZh: '仅台账 + 质保',
    badgeEn: 'Registry + Warranty Only',
    summaryZh: '无电品类极简装配：关闭 GPS 地图/小时表、3D、RMA、返利与技师端，仅保留序列号台账 + 日历/里程质保。',
    summaryEn: 'Non-powered category profile: hides GPS/hour-meter, 3D, RMA & rebates; keeps SN Registry + Warranty + Dealer Portal.',
    flags: {
      gpsTelemetry: false,
      requiresGpsHours: false,
      pdiCommissioning: false,
      mobileOffline: false,
      parts3dTwin: false,
      rmaInspection: false,
      rebateQuota: false,
      oemSubrogation: false,
      erpIntegration: false,
      tradeUpstream: false,
    },
  },
  {
    id: 'utv_dealer',
    labelZh: 'UTV / 叉车 · 经销网络',
    labelEn: 'UTV / Forklift · Dealer Net',
    badgeZh: '核心 + PDI + 返利 + RMA',
    badgeEn: 'Core + PDI + Rebate + RMA',
    summaryZh: '面向多经销商整机网络：核心 4 件套 + 交车验收 PDI + 返利配额 + RMA 旧件验真 + 技师端。',
    summaryEn: 'Multi-dealer equipment rollout: Core 4 + PDI Handover + Rebates + RMA Inspection + Field App.',
    flags: {
      gpsTelemetry: true,
      requiresGpsHours: true,
      pdiCommissioning: true,
      mobileOffline: true,
      parts3dTwin: false,
      rmaInspection: true,
      rebateQuota: true,
      oemSubrogation: true,
      erpIntegration: false,
      tradeUpstream: true,
    },
  },
  {
    id: 'full_enterprise',
    labelZh: '全功能旗舰（含双向贸易）',
    labelEn: 'Full Enterprise (+ Trade)',
    badgeZh: '全模块开启',
    badgeEn: 'All Modules On',
    summaryZh: '完整展示核心底座、全部 7 个扩展模块及 Phase D 自营双向贸易前半段（目录/询报价/背靠背订单/海运清关）。',
    summaryEn: 'All Core, Extended, and Phase D Principal-Led Two-Way Trade modules enabled for full walkthrough.',
    flags: {
      gpsTelemetry: true,
      requiresGpsHours: true,
      pdiCommissioning: true,
      mobileOffline: true,
      parts3dTwin: true,
      rmaInspection: true,
      rebateQuota: true,
      oemSubrogation: true,
      erpIntegration: true,
      tradeUpstream: true,
    },
  },
];

function defaultMaskingForTenant(tenant: TenantProfile): IdentityMaskingPolicy {
  if (tenant.businessMode === 'MASTER_DISTRIBUTOR') {
    return {
      maskDownstreamToUpstream: true,
      maskUpstreamToDownstream: true,
      maskGpsLocationToUpstream: true,
      requirePhotoRedactionForUpstream: true,
      disableHouseAccountCarveout: true,
    };
  }
  return {
    maskDownstreamToUpstream: false,
    maskUpstreamToDownstream: false,
    maskGpsLocationToUpstream: false,
    requirePhotoRedactionForUpstream: false,
    disableHouseAccountCarveout: false,
  };
}

export interface TenantModuleContextValue {
  readonly tenant: TenantProfile;
  readonly tenants: readonly TenantProfile[];
  readonly setTenantId: (id: TenantId) => void;
  readonly presetId: ProductPresetId;
  readonly applyPreset: (id: ProductPresetId) => void;
  readonly modules: ModuleFlags;
  readonly toggleModule: (key: keyof ModuleFlags) => void;
  readonly maskingPolicy: IdentityMaskingPolicy;
  readonly toggleMasking: (key: keyof IdentityMaskingPolicy) => void;
  /** Live Spring Boot backend health status (`null` when running in offline/static fallback) */
  readonly backendHealth: BackendHealth | null;
  readonly backendOnline: boolean;
  /** Helper: returns masked or real dealer label depending on viewer role & policy */
  readonly formatDealerForViewer: (
    viewerId: string,
    isZh: boolean,
    dealerCode?: string,
  ) => string;
  /** Helper: returns masked or real site label depending on viewer role & policy */
  readonly formatSiteForViewer: (
    viewerId: string,
    isZh: boolean,
    siteCode?: string,
  ) => string;
  /** Helper: returns masked or real upstream OEM label depending on viewer role & policy */
  readonly formatUpstreamOemForViewer: (
    viewerId: string,
    isZh: boolean,
    oemCode?: 'OEM-A' | 'OEM-B',
  ) => string;
}

const TenantModuleContext = React.createContext<TenantModuleContextValue | null>(null);

export const TenantModuleProvider: React.FC<{ readonly children: React.ReactNode }> = ({
  children,
}) => {
  const [tenantId, setTenantIdState] = React.useState<TenantId>('blueforce');
  const [presetId, setPresetId] = React.useState<ProductPresetId>('full_enterprise');
  const [modules, setModules] = React.useState<ModuleFlags>(
    () => PRODUCT_PRESETS.find((p) => p.id === 'full_enterprise')!.flags,
  );
  const [maskingPolicy, setMaskingPolicy] = React.useState<IdentityMaskingPolicy>(() =>
    defaultMaskingForTenant(getTenantById('blueforce')),
  );
  const [backendHealth, setBackendHealth] = React.useState<BackendHealth | null>(null);

  // Probe live Spring Boot backend & hydrate persisted modules/masking on mount & tenant switch
  React.useEffect(() => {
    let active = true;
    void fieldtwinApi.getHealth({ tenantId }).then((res) => {
      if (!active) return;
      if (res.ok && res.data && res.data.status === 'UP') {
        setBackendHealth(res.data);
      } else {
        setBackendHealth(null);
      }
    });
    void fieldtwinApi.listTenants({ tenantId }).then((res) => {
      if (!active || !res.ok || !Array.isArray(res.data)) return;
      const tenantLower = tenantId.toLowerCase();
      const match = res.data.find((t) => {
        const idVal = typeof t.id === 'string' ? t.id.toLowerCase() : '';
        const codeVal = typeof t.code === 'string' ? t.code.toLowerCase() : '';
        return (idVal !== '' && idVal === tenantLower) || (codeVal !== '' && codeVal === tenantLower);
      }) as (typeof res.data)[number] & {
        preset?: string;
        modules?: Partial<ModuleFlags>;
        masking?: Partial<IdentityMaskingPolicy>;
      } | undefined;
      if (!match) return;
      if (match.modules && typeof match.modules === 'object') {
        setModules((prev) => ({ ...prev, ...match.modules }));
      }
      if (match.masking && typeof match.masking === 'object') {
        setMaskingPolicy((prev) => ({ ...prev, ...match.masking }));
      }
      if (
        match.preset === 'light_tower_mvp' ||
        match.preset === 'tire_minimal' ||
        match.preset === 'utv_dealer' ||
        match.preset === 'full_enterprise'
      ) {
        setPresetId(match.preset);
      }
    });
    return () => {
      active = false;
    };
  }, [tenantId]);

  const tenant = React.useMemo(() => getTenantById(tenantId), [tenantId]);

  const setTenantId = React.useCallback((nextId: TenantId) => {
    setTenantIdState(nextId);
    const nextTenant = getTenantById(nextId);
    setMaskingPolicy(defaultMaskingForTenant(nextTenant));
    if (nextTenant.businessMode === 'DEALER_OPERATOR') {
      const mvp = PRODUCT_PRESETS.find((p) => p.id === 'light_tower_mvp')!;
      setPresetId('light_tower_mvp');
      setModules({
        ...mvp.flags,
        rebateQuota: false,
        tradeUpstream: false,
        oemSubrogation: false,
      });
    }
  }, []);

  const applyPreset = React.useCallback(
    (nextPreset: ProductPresetId) => {
      const found = PRODUCT_PRESETS.find((p) => p.id === nextPreset);
      if (!found) return;
      const prevPreset = presetId;
      const prevModules = modules;
      setPresetId(nextPreset);
      setModules(found.flags);
      void fieldtwinApi.updateTenantModules(tenantId, { ...found.flags }, { tenantId }).then((res) => {
        if (!res.ok) {
          setPresetId(prevPreset);
          setModules(prevModules);
        }
      });
    },
    [tenantId, presetId, modules],
  );

  const toggleModule = React.useCallback(
    (key: keyof ModuleFlags) => {
      const prevModules = modules;
      const nextVal = !prevModules[key];
      const updated =
        key === 'gpsTelemetry'
          ? { ...prevModules, gpsTelemetry: nextVal, requiresGpsHours: nextVal }
          : { ...prevModules, [key]: nextVal };
      setModules(updated);
      void fieldtwinApi.updateTenantModules(tenantId, { ...updated }, { tenantId }).then((res) => {
        if (!res.ok) {
          setModules(prevModules);
        }
      });
    },
    [tenantId, modules],
  );

  const toggleMasking = React.useCallback(
    (key: keyof IdentityMaskingPolicy) => {
      const prevPolicy = maskingPolicy;
      const updated = { ...prevPolicy, [key]: !prevPolicy[key] };
      setMaskingPolicy(updated);
      void fieldtwinApi
        .updateTenantMasking(tenantId, { ...updated }, { tenantId, personaId: 'p9' })
        .then((res) => {
          if (!res.ok) {
            setMaskingPolicy(prevPolicy);
          }
        });
    },
    [tenantId, maskingPolicy],
  );

  const formatDealerForViewer = React.useCallback(
    (viewerId: string, isZh: boolean, dealerCode: string = 'DLR-001') => {
      const isUpstreamViewer = viewerId === 'p8' || viewerId === 'oem_a';
      if (isUpstreamViewer && maskingPolicy.maskDownstreamToUpstream) {
        return isZh ? `渠道编号 ${dealerCode}（已屏蔽真名）` : `${dealerCode} (Masked)`;
      }
      if (dealerCode === 'DLR-001') return isZh ? '经销商A（设备租赁）' : 'Dealer A (Equipment Rentals)';
      if (dealerCode === 'DLR-002') return isZh ? '经销商B（油服租赁）' : 'Dealer B (Field Rentals)';
      if (dealerCode === 'DLR-003') return isZh ? '经销商C（维保服务）' : 'Dealer C (Fleet Services)';
      return isZh ? `渠道 ${dealerCode}` : `Channel ${dealerCode}`;
    },
    [maskingPolicy.maskDownstreamToUpstream],
  );

  const formatSiteForViewer = React.useCallback(
    (viewerId: string, isZh: boolean, siteCode: string = 'SITE-014B') => {
      const isUpstreamViewer = viewerId === 'p8' || viewerId === 'oem_a';
      if (isUpstreamViewer && maskingPolicy.maskDownstreamToUpstream) {
        return isZh ? `工地编号 ${siteCode}（已脱敏）` : `${siteCode} (Redacted)`;
      }
      if (siteCode === 'SITE-014B') return isZh ? '工地-14B（红鹿北区）' : 'Site-14B (North Red Deer)';
      if (siteCode === 'SITE-022N') return isZh ? '工地-22N（北岭作业区）' : 'Site-22N (Dealer C)';
      return siteCode;
    },
    [maskingPolicy.maskDownstreamToUpstream],
  );

  const formatUpstreamOemForViewer = React.useCallback(
    (viewerId: string, isZh: boolean, oemCode: 'OEM-A' | 'OEM-B' = 'OEM-A') => {
      const isDownstreamViewer =
        viewerId === 'p5' || viewerId === 'p6' || viewerId === 'p7' || viewerId === 'p12' || viewerId === 'eu';
      if (isDownstreamViewer && maskingPolicy.maskUpstreamToDownstream) {
        return isZh ? `${tenant.nameZh}（总代供货方 · 工厂已屏蔽）` : `${tenant.nameEn} (Supplying Principal · Factory Masked)`;
      }
      if (oemCode === 'OEM-B') return isZh ? '原厂B（动力发动机配套）' : 'OEM B (Powertrain Engine)';
      return isZh ? '原厂A（整机制造工厂）' : 'OEM Factory A (Equipment Mfg)';
    },
    [maskingPolicy.maskUpstreamToDownstream, tenant.nameEn, tenant.nameZh],
  );

  const value = React.useMemo<TenantModuleContextValue>(
    () => ({
      tenant,
      tenants: TENANT_PROFILES,
      setTenantId,
      presetId,
      applyPreset,
      modules,
      toggleModule,
      maskingPolicy,
      toggleMasking,
      backendHealth,
      backendOnline: Boolean(backendHealth),
      formatDealerForViewer,
      formatSiteForViewer,
      formatUpstreamOemForViewer,
    }),
    [
      tenant,
      setTenantId,
      presetId,
      applyPreset,
      modules,
      toggleModule,
      maskingPolicy,
      toggleMasking,
      backendHealth,
      formatDealerForViewer,
      formatSiteForViewer,
      formatUpstreamOemForViewer,
    ],
  );

  return <TenantModuleContext.Provider value={value}>{children}</TenantModuleContext.Provider>;
};

export function useTenantModule(): TenantModuleContextValue {
  const ctx = React.useContext(TenantModuleContext);
  if (!ctx) {
    throw new Error('useTenantModule must be used inside TenantModuleProvider');
  }
  return ctx;
}
