import * as React from 'react';
import { Link } from 'react-router-dom';
import {
  MapPin,
  Gauge,
  AlertTriangle,
  Radio,
  ShieldCheck,
  Lock,
  CheckCircle2,
  Cpu,
  ArrowRight,
  SlidersHorizontal,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useLocale } from '@/i18n/LocaleContext';
import { usePersona } from '@/context/PersonaContext';
import { useTenantModule } from '@/context/TenantModuleContext';
import { fieldtwinApi } from '@/api/fieldtwinApi';
import { cn } from '@/lib/utils';

interface TelematicsAsset {
  readonly sn: string;
  readonly modelZh: string;
  readonly modelEn: string;
  readonly category: string;
  readonly dealerCode: string;
  readonly siteCode: string;
  readonly lat: string;
  readonly lng: string;
  readonly mapX: number;
  readonly mapY: number;
  readonly engineHours: number | null;
  readonly warrantyHoursCap: number | null;
  readonly warrantyMonthsUsed: number;
  readonly warrantyMonthsCap: number;
  readonly batteryV: string;
  readonly onlineStatus: 'ONLINE' | 'ALARM' | 'OFFLINE';
  readonly dtcCode: string | null;
  readonly dtcLabelZh: string | null;
  readonly dtcLabelEn: string | null;
  readonly lastHeartbeat: string;
}

const TELEMATICS_ASSETS: readonly TelematicsAsset[] = [
  {
    sn: 'BF-G100-2024-88412',
    modelZh: 'G100-T4F 100kW 柴油发电机组',
    modelEn: 'G100-T4F 100kW Prime Generator',
    category: 'GENERATOR',
    dealerCode: 'DLR-001',
    siteCode: 'SITE-014B',
    lat: '52.2681°N',
    lng: '113.8112°W',
    mapX: 34,
    mapY: 42,
    engineHours: 1842.4,
    warrantyHoursCap: 2000,
    warrantyMonthsUsed: 18.3,
    warrantyMonthsCap: 24,
    batteryV: '12.6V',
    onlineStatus: 'ALARM',
    dtcCode: 'DTC-P0615',
    dtcLabelZh: '起动机继电器控制回路故障（在保 · 可一键转质保）',
    dtcLabelEn: 'Starter Relay Control Circuit Fault (In-Warranty · 1-Click Claim)',
    lastHeartbeat: '2026-12-30 19:42 UTC-7',
  },
  {
    sn: 'BF-LT20-2025-44109',
    modelZh: 'LT20-LED 20kW 移动照明灯塔',
    modelEn: 'LT20-LED 20kW Mobile Light Tower',
    category: 'LIGHT_TOWER',
    dealerCode: 'DLR-001',
    siteCode: 'SITE-014B',
    lat: '52.3105°N',
    lng: '113.7640°W',
    mapX: 58,
    mapY: 28,
    engineHours: 612.8,
    warrantyHoursCap: 2000,
    warrantyMonthsUsed: 6.4,
    warrantyMonthsCap: 24,
    batteryV: '13.1V',
    onlineStatus: 'ONLINE',
    dtcCode: null,
    dtcLabelZh: null,
    dtcLabelEn: null,
    lastHeartbeat: '2026-12-30 19:44 UTC-7',
  },
  {
    sn: 'BF-UTV4-2025-33018',
    modelZh: 'UTV-800 极寒四驱作业车',
    modelEn: 'UTV-800 Arctic 4x4 Utility Vehicle',
    category: 'UTV',
    dealerCode: 'DLR-002',
    siteCode: 'SITE-022N',
    lat: '55.1707°N',
    lng: '118.7947°W',
    mapX: 74,
    mapY: 66,
    engineHours: 1490.2,
    warrantyHoursCap: 2000,
    warrantyMonthsUsed: 14.0,
    warrantyMonthsCap: 24,
    batteryV: '12.2V',
    onlineStatus: 'ALARM',
    dtcCode: 'DTC-P0087',
    dtcLabelZh: '燃油共轨系统压力偏低（原厂B动力穿透候选）',
    dtcLabelEn: 'Fuel Rail System Pressure Too Low (OEM B Pass-Through Candidate)',
    lastHeartbeat: '2026-12-30 19:39 UTC-7',
  },
  {
    sn: 'BF-TR24-2026-77001',
    modelZh: 'OTR-24R 矿用全钢工程轮胎（无电品类）',
    modelEn: 'OTR-24R Heavy-Duty Mining Tire (Non-Powered)',
    category: 'TIRE',
    dealerCode: 'DLR-001',
    siteCode: 'SITE-022N',
    lat: '—',
    lng: '—',
    mapX: 22,
    mapY: 72,
    engineHours: null,
    warrantyHoursCap: null,
    warrantyMonthsUsed: 4.5,
    warrantyMonthsCap: 12,
    batteryV: 'N/A',
    onlineStatus: 'OFFLINE',
    dtcCode: null,
    dtcLabelZh: null,
    dtcLabelEn: null,
    lastHeartbeat: 'N/A (Serial Registry Only)',
  },
];

const EMPTY_TELEMETRY_ASSET: TelematicsAsset = {
  sn: '—',
  modelZh: '暂无可查看设备',
  modelEn: 'No authorized asset',
  category: 'UNKNOWN',
  dealerCode: '—',
  siteCode: '—',
  lat: '—',
  lng: '—',
  mapX: 50,
  mapY: 50,
  engineHours: null,
  warrantyHoursCap: null,
  warrantyMonthsUsed: 0,
  warrantyMonthsCap: 0,
  batteryV: '—',
  onlineStatus: 'OFFLINE',
  dtcCode: null,
  dtcLabelZh: null,
  dtcLabelEn: null,
  lastHeartbeat: '—',
};

export const TelemetryMonitorPage: React.FC = () => {
  const { locale } = useLocale();
  const isZh = locale === 'zh';
  const { persona } = usePersona();
  const {
    tenant,
    modules,
    maskingPolicy,
    formatDealerForViewer,
    formatSiteForViewer,
    applyPreset,
  } = useTenantModule();

  const [selectedSn, setSelectedSn] = React.useState<string>(TELEMATICS_ASSETS[0].sn);
  const [dispatchedClaimSn, setDispatchedClaimSn] = React.useState<string | null>(null);
  const [liveAssets, setLiveAssets] = React.useState<TelematicsAsset[] | null>(null);
  const [liveAssetsBySn, setLiveAssetsBySn] = React.useState<Record<string, { engineHours?: number | null; geofenceBreach?: boolean; dispatchedClaimNo?: string | null; recoveryWorkOrderNo?: string | null }>>({});
  const [liveAlarmCount, setLiveAlarmCount] = React.useState<number | null>(null);
  const [rollbackInfo, setRollbackInfo] = React.useState<{ message?: string; alarmId?: string } | null>(null);
  const [claimInfo, setClaimInfo] = React.useState<{ claimNo: string; serialNo: string } | null>(null);
  const [geofenceWorkOrder, setGeofenceWorkOrder] = React.useState<string | null>(null);
  const [liveActionError, setLiveActionError] = React.useState<string | null>(null);
  const [anomalyMode, setAnomalyMode] = React.useState<
    'NORMAL' | 'STALE_OFFLINE' | 'ROLLBACK_TAMPER' | 'GEOFENCE_BREACH'
  >('NORMAL');
  const [geofenceDispatched, setGeofenceDispatched] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    void fieldtwinApi.getTelemetryAssets({ tenantId: tenant.id, personaId: persona.id }).then((res) => {
      if (!active || !res.ok || !res.data) return;
      const d = res.data as {
        assets?: Array<{
          serialNo?: string;
          modelName?: string | null;
          category?: string | null;
          dealerCode?: string | null;
          siteCode?: string | null;
          siteNameZh?: string | null;
          siteNameEn?: string | null;
          engineHours?: number | null;
          geofenceBreach?: boolean;
          dispatchedClaimNo?: string | null;
          recoveryWorkOrderNo?: string | null;
          batteryVoltage?: number | null;
          telemetryStatus?: string | null;
          activeDtcCode?: string | null;
          activeDtcDesc?: string | null;
          gpsLat?: number | null;
          gpsLng?: number | null;
          updatedAt?: string | null;
        }>;
        alarms?: Array<unknown>;
      };
      if (Array.isArray(d.assets)) {
        const map: Record<string, { engineHours?: number | null; geofenceBreach?: boolean; dispatchedClaimNo?: string | null; recoveryWorkOrderNo?: string | null }> = {};
        const metaBySn = new Map(TELEMATICS_ASSETS.map((a) => [a.sn, a]));
        const mapped: TelematicsAsset[] = [];
        for (const a of d.assets) {
          const sn = a.serialNo ?? '';
          if (!sn) continue;
          map[sn] = {
            engineHours: a.engineHours,
            geofenceBreach: a.geofenceBreach,
            dispatchedClaimNo: a.dispatchedClaimNo,
            recoveryWorkOrderNo: a.recoveryWorkOrderNo,
          };
          if (a.geofenceBreach || a.recoveryWorkOrderNo) {
            setGeofenceDispatched(true);
          }
          if (a.recoveryWorkOrderNo) {
            setGeofenceWorkOrder(a.recoveryWorkOrderNo);
          }
          if (a.dispatchedClaimNo) {
            setDispatchedClaimSn(sn);
            setClaimInfo({ claimNo: a.dispatchedClaimNo, serialNo: sn });
          }
          const base = metaBySn.get(sn);
          const statusRaw = String(a.telemetryStatus ?? '').toUpperCase();
          const onlineStatus: 'ONLINE' | 'ALARM' | 'OFFLINE' =
            statusRaw === 'ALARM' ? 'ALARM' : statusRaw === 'ONLINE' ? 'ONLINE' : 'OFFLINE';
          const lat = typeof a.gpsLat === 'number' ? a.gpsLat : null;
          const lng = typeof a.gpsLng === 'number' ? a.gpsLng : null;
          const latLabel = lat === null ? '—' : `${Math.abs(lat).toFixed(4)}°${lat >= 0 ? 'N' : 'S'}`;
          const lngLabel = lng === null ? '—' : `${Math.abs(lng).toFixed(4)}°${lng >= 0 ? 'E' : 'W'}`;
          if (base) {
            mapped.push({
              ...base,
              dealerCode: a.dealerCode || base.dealerCode,
              siteCode: a.siteCode || base.siteCode,
              engineHours: base.engineHours === null ? null : (typeof a.engineHours === 'number' ? a.engineHours : base.engineHours),
              batteryV: typeof a.batteryVoltage === 'number' ? `${a.batteryVoltage.toFixed(1)}V` : base.batteryV,
              onlineStatus,
              dtcCode: a.activeDtcCode ?? null,
              dtcLabelZh: a.activeDtcCode
                ? (base.dtcCode === a.activeDtcCode ? base.dtcLabelZh : (a.activeDtcDesc ?? base.dtcLabelZh))
                : null,
              dtcLabelEn: a.activeDtcCode
                ? (base.dtcCode === a.activeDtcCode ? base.dtcLabelEn : (a.activeDtcDesc ?? base.dtcLabelEn))
                : null,
              lat: latLabel,
              lng: lngLabel,
            });
          } else {
            const cat = String(a.category ?? 'LIGHT_TOWER').toUpperCase();
            const isTire = cat === 'TIRE';
            let hash = 0;
            for (let i = 0; i < sn.length; i += 1) {
              hash = (hash * 31 + sn.charCodeAt(i)) % 10000;
            }
            const mapX = 18 + (hash % 64);
            const mapY = 20 + ((Math.floor(hash / 64) * 17) % 60);
            mapped.push({
              sn,
              modelZh: a.modelName || sn,
              modelEn: a.modelName || sn,
              category: cat,
              dealerCode: a.dealerCode || 'DLR-001',
              siteCode: a.siteCode || 'SITE-014B',
              lat: latLabel,
              lng: lngLabel,
              mapX,
              mapY,
              engineHours: isTire ? null : (typeof a.engineHours === 'number' ? a.engineHours : 0),
              warrantyHoursCap: isTire ? null : 2000,
              warrantyMonthsUsed: 0,
              warrantyMonthsCap: isTire ? 12 : 24,
              batteryV: isTire
                ? 'N/A'
                : typeof a.batteryVoltage === 'number'
                  ? `${a.batteryVoltage.toFixed(1)}V`
                  : '12.8V',
              onlineStatus,
              dtcCode: a.activeDtcCode ?? null,
              dtcLabelZh: a.activeDtcDesc ?? null,
              dtcLabelEn: a.activeDtcDesc ?? null,
              lastHeartbeat: a.updatedAt ? String(a.updatedAt) : 'LIVE PG16',
            });
          }
        }
        setLiveAssetsBySn(map);
        setLiveAssets(mapped);
      }
      if (Array.isArray(d.alarms)) {
        setLiveAlarmCount(d.alarms.length);
      }
    });
    void fieldtwinApi.getWorkspaceState({ tenantId: tenant.id, personaId: persona.id }).then((res) => {
      if (!active || !res.ok || !res.data?.telemetry) return;
      if (res.data.telemetry.geofenceDispatched) {
        setGeofenceDispatched(true);
      }
      if (res.data.telemetry.latestClaimDispatchedSn) {
        setDispatchedClaimSn(res.data.telemetry.latestClaimDispatchedSn);
      }
    });
    return () => {
      active = false;
    };
  }, [tenant.id, persona.id]);

  const isUpstreamOemViewer = persona.id === 'p8' || persona.id === 'oem_a';
  const isDealerViewer = persona.id === 'p5' || persona.id === 'p7' || persona.id === 'p12';
  const locationMasked = isUpstreamOemViewer && maskingPolicy.maskGpsLocationToUpstream;

  const visibleAssets = React.useMemo(() => {
    const source = liveAssets ?? TELEMATICS_ASSETS;
    const merged = source.map((a) => {
      const live = liveAssetsBySn[a.sn];
      if (!live || typeof live.engineHours !== 'number') return a;
      return { ...a, engineHours: live.engineHours };
    });
    const dealerScoped = liveAssets !== null
      ? merged
      : isDealerViewer
        ? merged.filter((a) => a.dealerCode === 'DLR-001')
        : merged;
    if (!modules.gpsTelemetry) {
      return dealerScoped.filter((a) => a.category === 'TIRE' || a.category === 'LIGHT_TOWER');
    }
    return dealerScoped;
  }, [isDealerViewer, modules.gpsTelemetry, liveAssetsBySn, liveAssets]);

  const selected =
    visibleAssets.find((a) => a.sn === selectedSn) ?? visibleAssets[0] ?? EMPTY_TELEMETRY_ASSET;

  const alarmCount = liveAlarmCount !== null && modules.gpsTelemetry
    ? liveAlarmCount
    : visibleAssets.filter((a) => a.onlineStatus === 'ALARM').length;

  return (
    <div data-testid="telemetry-monitor-page">
      <PageHeader
        eyebrow={
          isZh
            ? `核心底座 · GPS 定位与远程监控 · 租户 ${tenant.nameZh}`
            : `Core Foundation · GPS & Telematics · Tenant ${tenant.nameEn}`
        }
        title={isZh ? '设备台账、GPS 定位与实时小时表监控' : 'Asset Registry, GPS Location & Hour-Meter Telemetry'}
        description={
          isZh
            ? 'GPS/IoT 硬件账号归属当前租户名下，实时采集位置、累计运行小时数与故障码（DTC），并将权威小时数直接传入质保规则引擎判定在保/超保。'
            : 'GPS/IoT hardware accounts belong to the active tenant. Live location, engine hours, and DTC alarms feed directly into deterministic warranty adjudication.'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="moss">
              <Radio className="h-3 w-3" />
              {isZh
                ? `GPS 账号归属：${tenant.nameZh}`
                : `GPS Owner: ${tenant.nameEn}`}
            </Badge>
            {locationMasked ? (
              <Badge tone="crimson" data-testid="telemetry-gps-masked-badge">
                <Lock className="h-3 w-3" />
                {isZh
                  ? '代理隔离生效：GPS 位置已屏蔽（仅见小时数与故障码）'
                  : 'Agency Isolation ON: GPS Location Masked (Hours & DTC Only)'}
              </Badge>
            ) : (
              <Badge tone="moss">
                <MapPin className="h-3 w-3" />
                {isZh ? '完整位置与小时表可见' : 'Full GPS & Hour-Meter Visible'}
              </Badge>
            )}
          </div>
        }
      />

      {isDealerViewer && (
        <div
          data-testid="telemetry-dealer-rls-badge"
          className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-moss/35 bg-moss-bg/60 px-3.5 py-2.5 text-xs"
        >
          <div className="flex items-center gap-2 font-medium text-ink">
            <ShieldCheck className="h-4 w-4 shrink-0 text-moss" />
            <span>
              {isZh
                ? `行级 RLS 隔离生效：仅展示本公司（DLR-001）名下在管设备，跨经销商资产与 GPS 坐标已硬隔离`
                : `Row-Level RLS Active: Scoped strictly to your dealership (DLR-001) — cross-dealer assets & GPS coordinates isolated`}
            </span>
          </div>
          <span className="font-mono text-[10px] text-slate-muted">
            FORCE RLS · dealer_scope=DLR-001 · visible={visibleAssets.length}
          </span>
        </div>
      )}

      {/* Non-powered product line banner (e.g. Tire Minimal preset) */}
      {!modules.gpsTelemetry && (
        <Card
          data-testid="telemetry-tire-mode-banner"
          className="mb-5 border-amber-signal/40 bg-amber-signal/5 p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
                <SlidersHorizontal className="h-4 w-4" />
                {isZh
                  ? '当前品类模板（如轮胎）已关闭 GPS 定位与小时表遥测（requires_gps_hours = false）'
                  : 'GPS & Hour-Meter Telemetry disabled for current product profile (e.g. Tires · requires_gps_hours = false)'}
              </div>
              <p className="mt-1 text-xs text-slate-muted">
                {isZh
                  ? '无电设备仅启用「设备与序列号台账 + 日历/里程质保理赔」，不强制绑定 GPS 硬件。切换至「照明灯塔 · 首发 MVP」或「全功能旗舰」可立即恢复实时地图与小时表联动。'
                  : 'Non-powered assets run on Serial Number Registry + Calendar/Mileage Warranty without GPS hardware. Switch to Light Tower MVP or Full Enterprise to re-enable live telemetry.'}
              </p>
            </div>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => applyPreset('light_tower_mvp')}
            >
              {isZh ? '切换至照明灯塔 MVP（开启 GPS）' : 'Switch to Light Tower MVP (Enable GPS)'}
            </Button>
          </div>
        </Card>
      )}

      {/* Exception Path Simulation Bar: Stale Heartbeat >72h, Meter Rollback Tamper & Geofence Breach */}
      {modules.gpsTelemetry && (
        <Card
          data-testid="telemetry-anomaly-bar"
          className="mb-5 border-hairline bg-paper p-3.5 dark:border-zinc-800 dark:bg-zinc-950"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold text-ink dark:text-zinc-100">
              {isZh
                ? '遥测异常与质保时钟风控演练（Happy Path / 异常路径切换）'
                : 'Telemetry Exception & Warranty Clock Risk Simulation'}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                size="sm"
                variant={anomalyMode === 'NORMAL' ? 'primary' : 'secondary'}
                data-testid="telemetry-sim-normal"
                onClick={() => {
                  setAnomalyMode('NORMAL');
                  setGeofenceDispatched(false);
                }}
              >
                {isZh ? '正常实时采集' : 'Normal Live Feed'}
              </Button>
              <Button
                size="sm"
                variant={anomalyMode === 'STALE_OFFLINE' ? 'primary' : 'secondary'}
                data-testid="telemetry-sim-stale"
                onClick={() => {
                  setAnomalyMode('STALE_OFFLINE');
                  setDispatchedClaimSn(null);
                  setGeofenceDispatched(false);
                }}
              >
                {isZh ? '模拟 GPS 离线 >72h（降级 OCR）' : 'Simulate GPS Offline >72h (OCR Fallback)'}
              </Button>
              <Button
                size="sm"
                variant={anomalyMode === 'ROLLBACK_TAMPER' ? 'primary' : 'secondary'}
                data-testid="telemetry-sim-rollback"
                onClick={() => {
                  setLiveActionError(null);
                  void fieldtwinApi
                    .runIotRollbackProbe(selected.sn, 1610.0, { tenantId: tenant.id, personaId: persona.id })
                    .then((res) => {
                      if (!res.ok || !res.data) {
                        setLiveActionError(res.error?.message ?? 'METER_ROLLBACK_PROBE_FAILED');
                        return;
                      }
                      const d = res.data as Record<string, unknown>;
                      setRollbackInfo({
                        message: d.message ? String(d.message) : undefined,
                        alarmId: d.alarmId ? String(d.alarmId) : undefined,
                      });
                      setAnomalyMode('ROLLBACK_TAMPER');
                      setDispatchedClaimSn(null);
                      setGeofenceDispatched(false);
                    });
                }}
              >
                {isZh ? '模拟小时表倒拨篡改（冻结理赔）' : 'Simulate Meter Rollback (Freeze Claim)'}
              </Button>
              <Button
                size="sm"
                variant={anomalyMode === 'GEOFENCE_BREACH' ? 'primary' : 'secondary'}
                data-testid="telemetry-sim-geofence"
                onClick={() => {
                  setAnomalyMode('GEOFENCE_BREACH');
                  setDispatchedClaimSn(null);
                }}
              >
                {isZh ? '模拟电子围栏越界（防私自拖离）' : 'Simulate Geofence Breach (Unauthorized Tow)'}
              </Button>
            </div>
          </div>

          {anomalyMode === 'STALE_OFFLINE' && (
            <div
              data-testid="telemetry-stale-fallback-alert"
              className="mt-3 flex items-start gap-2 rounded-[6px] border border-amber-signal/40 bg-amber-signal/10 px-3 py-2 text-xs text-amber-900 dark:text-amber-200"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-signal" />
              <div>
                <span className="font-mono font-semibold">STALE_HEARTBEAT (&gt;72h)</span> ·{' '}
                {isZh
                  ? '极寒矿区信号盲区导致心跳超时（telematics_devices.heartbeat_stale_after_hours = 72），系统已自动降级为 meter_source = OCR_PHOTO（需技师移动端拍摄实体小时表并通过 OCR 置信度校验后方可提交理赔）。'
                  : 'Arctic blind-zone heartbeat timeout (>72h). Auto-degraded to meter_source = OCR_PHOTO (requires field tech physical meter photo + OCR confidence gate).'}
              </div>
            </div>
          )}

          {anomalyMode === 'ROLLBACK_TAMPER' && (
            <div
              data-testid="telemetry-rollback-tamper-alert"
              className="mt-3 flex items-start gap-2 rounded-[6px] border border-crimson-alert/40 bg-crimson-alert/10 px-3 py-2 text-xs text-crimson-alert"
            >
              <Lock className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <span className="font-mono font-semibold">METER_ROLLBACK_SUSPECTED · CLAIM FROZEN</span> ·{' '}
                {rollbackInfo?.message
                  ? `${rollbackInfo.message}${rollbackInfo.alarmId ? ` · alarm_id=${rollbackInfo.alarmId}` : ''} · ${isZh ? '已写入 telematics_alarms 并硬锁一键质保发起。' : 'Persisted to telematics_alarms and froze 1-click claim dispatch.'}`
                  : isZh
                    ? '等待真实 IoT 倒拨探针返回权威读数与告警号；探针成功后写入 telematics_alarms 并硬锁一键质保发起。'
                    : 'Awaiting live IoT rollback probe response (authoritative reading + alarm ID); successful probe persists telematics_alarms and freezes 1-click claim dispatch.'}
              </div>
            </div>
          )}

          {anomalyMode === 'GEOFENCE_BREACH' && (
            <div
              data-testid="telemetry-geofence-breach-alert"
              className="mt-3 space-y-2 rounded-[6px] border border-crimson-alert/45 bg-crimson-alert/10 px-3 py-2.5 text-xs text-crimson-alert"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <span className="font-mono font-semibold">
                      GEOFENCE_BREACH · CRITICAL · telematics_alarms
                    </span>{' '}
                    ·{' '}
                    {locationMasked
                      ? isZh
                        ? '设备 BF-G100-2024-88412 触发授权作业区越界告警（alarm_category = GEOFENCE_BREACH）。依据代理隔离策略，精确经纬度与工地真名仍对上游原厂屏蔽（v_oem_telemetry_sanitized）。'
                        : 'Unit BF-G100-2024-88412 triggered a geofence breach alarm (alarm_category = GEOFENCE_BREACH). Exact lat/lng and site names remain masked from upstream OEMs via v_oem_telemetry_sanitized.'
                      : isZh
                        ? '设备 BF-G100-2024-88412 已驶离授权工地围栏（SITE-014B 半径 2.0 km）外 18.4 km，疑似未经许可拖离工地或跨区串货；已写入 telematics_alarms（severity = CRITICAL）并冻结跨区质保自动审批。'
                        : 'Unit BF-G100-2024-88412 moved 18.4 km outside authorized SITE-014B geofence (2.0 km radius), indicating unauthorized tow or cross-territory diversion; logged CRITICAL telematics_alarms and held auto-warranty.'}
                  </div>
                </div>
                {!isUpstreamOemViewer && (
                  <Button
                    size="sm"
                    variant="primary"
                    data-testid="telemetry-geofence-dispatch-btn"
                    onClick={() => {
                      void fieldtwinApi
                        .dispatchGeofenceRecovery(
                          selected.sn,
                          'GEOFENCE_BREACH_18_4KM',
                          { tenantId: tenant.id, personaId: persona.id },
                        )
                        .then((res) => {
                          if (!res.ok || !res.data) {
                            setLiveActionError(res.error?.message ?? 'GEOFENCE_DISPATCH_FAILED');
                            return;
                          }
                          const d = res.data as Record<string, unknown>;
                          if (d.workOrderNo) setGeofenceWorkOrder(String(d.workOrderNo));
                          setGeofenceDispatched(true);
                        });
                    }}
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    {isZh ? '派发风控核查 & 锁定跨区质保' : 'Dispatch Recovery & Hold Warranty'}
                  </Button>
                )}
              </div>
              {geofenceDispatched && (
                <div
                  data-testid="telemetry-geofence-dispatched-toast"
                  className="flex items-center gap-2 rounded-[5px] border border-emerald-600/35 bg-emerald-600/10 px-2.5 py-1.5 text-xs text-emerald-800 dark:text-emerald-300"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  {isZh
                    ? `已生成资产风控核查单 #${geofenceWorkOrder ?? 'RECOVERY'}: 已通知归属经销商与租户风控员，并在核验工地迁移授权前暂停该机跨区免费质保结算。`
                    : `Created Asset Recovery Audit #${geofenceWorkOrder ?? 'RECOVERY'}: notified dealer & tenant risk officer, and placed cross-territory warranty hold until relocation authorization is verified.`}
                </div>
              )}
            </div>
          )}
        </Card>
      )}

      {liveActionError && (
        <div
          className="mb-4 rounded-[6px] border border-crimson/40 bg-crimson-bg px-3 py-2 font-mono text-[11px] text-crimson"
          data-testid="telemetry-live-action-error"
        >
          {liveActionError}
        </div>
      )}
      {/* Top KPI Row */}
      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <div className="font-mono text-[11px] uppercase text-slate-muted">
            {isZh ? '在管设备池（SN 台账）' : 'In-Custody Equipment Pool'}
          </div>
          <div className="mt-1.5 font-display text-2xl font-bold text-ink dark:text-zinc-100">
            {visibleAssets.length} {isZh ? '台/件' : 'Units'}
          </div>
          <div className="mt-1 text-[11px] text-slate-muted">
            {isZh ? '核心模块 1 · 100% 序列号追踪' : 'Core Module 1 · 100% SN Tracked'}
          </div>
        </Card>

        <Card className="p-4">
          <div className="font-mono text-[11px] uppercase text-slate-muted">
            {isZh ? 'GPS 遥测在线 / 小时表直采' : 'GPS Online / Direct Hours'}
          </div>
          <div className="mt-1.5 font-display text-2xl font-bold text-teal-deep dark:text-teal-300">
            {modules.gpsTelemetry
              ? `${visibleAssets.filter((a) => a.engineHours !== null).length} / ${visibleAssets.length}`
              : isZh
                ? '已按品类关闭'
                : 'Off (Profile)'}
          </div>
          <div className="mt-1 text-[11px] text-slate-muted">
            {isZh ? '直连质保引擎 meter_source=GPS_TELEMETRY' : 'Direct warranty input: meter_source=GPS_TELEMETRY'}
          </div>
        </Card>

        <Card className="p-4">
          <div className="font-mono text-[11px] uppercase text-slate-muted">
            {isZh ? '活跃故障码报警（DTC）' : 'Active DTC Alarms'}
          </div>
          <div className="mt-1.5 font-display text-2xl font-bold text-crimson-alert">
            {modules.gpsTelemetry ? alarmCount : 0}
          </div>
          <div className="mt-1 text-[11px] text-slate-muted">
            {isZh ? '支持报警一键转入质保理赔' : '1-click alarm to warranty claim'}
          </div>
        </Card>

        <Card className="p-4">
          <div className="font-mono text-[11px] uppercase text-slate-muted">
            {isZh ? '数据投影安全级别' : 'Projection Privacy Mode'}
          </div>
          <div className="mt-1.5 font-display text-lg font-bold text-ink dark:text-zinc-100">
            {locationMasked
              ? isZh
                ? 'v_oem_telemetry_sanitized'
                : 'v_oem_telemetry_sanitized'
              : isZh
                ? '完整租户视图'
                : 'Full Tenant View'}
          </div>
          <div className="mt-1 text-[11px] text-slate-muted">
            {locationMasked
              ? isZh
                ? '列级剥离经纬度与工地真名'
                : 'Lat/Lng & Site Names Stripped'
              : isZh
                ? `租户 ${tenant.code} RLS 强隔离`
                : `Tenant ${tenant.code} FORCE RLS`}
          </div>
        </Card>
      </div>

      {/* Main Split: Left Map / Privacy Shield, Right Asset Telemetry List & Warranty Link */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left 5 cols: Interactive Wellpad Map OR Hard-Locked OEM Privacy Shield */}
        <Card className="lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <h2 className="font-display text-sm font-semibold text-ink dark:text-zinc-100">
                {isZh ? '在管设备实时位置分布' : 'Live Equipment GPS Map'}
              </h2>
              <p className="text-[11px] text-slate-muted">
                {locationMasked
                  ? isZh
                    ? '当前角色为上游原厂视角，位置与地图受代理隔离策略硬屏蔽'
                    : 'Upstream OEM viewer: map & coordinates hard-masked by Agency Isolation'
                  : isZh
                    ? '点击地图标点可切换检查实时小时数与故障码'
                    : 'Click any wellpad pin to inspect live hours and DTC alarms'}
              </p>
            </div>
            <Badge tone={locationMasked ? 'crimson' : 'moss'}>
              {locationMasked ? 'LOCATION MASKED' : 'LIVE GPS'}
            </Badge>
          </CardHeader>
          <CardContent>
            {!modules.gpsTelemetry ? (
              <div className="flex h-[260px] flex-col items-center justify-center rounded-[8px] border border-dashed border-hairline bg-paper p-6 text-center dark:border-zinc-700 dark:bg-zinc-950">
                <Gauge className="h-8 w-8 text-slate-muted" />
                <div className="mt-2 text-sm font-semibold text-ink dark:text-zinc-100">
                  {isZh ? '无电品类（轮胎）无需 GPS 地图' : 'GPS Map Not Required for Non-Powered Category'}
                </div>
                <p className="mt-1 max-w-xs text-xs text-slate-muted">
                  {isZh
                    ? '已自动降级为纯序列号台账 + 日历/里程质保模式。'
                    : 'Automatically running in Serial Registry + Calendar/Mileage Warranty mode.'}
                </p>
              </div>
            ) : locationMasked ? (
              <div
                data-testid="telemetry-location-masked-box"
                className="flex h-[260px] flex-col items-center justify-center rounded-[8px] border border-crimson-alert/35 bg-crimson-alert/5 p-6 text-center"
              >
                <Lock className="h-9 w-9 text-crimson-alert" />
                <div className="mt-3 font-display text-sm font-semibold text-crimson-alert">
                  {isZh
                    ? 'GPS 定位坐标、轨迹与真实工地名称已屏蔽'
                    : 'GPS Coordinates, Tracks & Site Names Blocked'}
                </div>
                <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-slate-muted">
                  {isZh
                    ? `依据租户「${tenant.nameZh}」的对方身份屏蔽策略（identity_masking_policies.mask_gps_location_to_upstream = true），上游原厂仅可读取质保判定必需的序列号、累计运行小时数与 DTC 故障码，彻底保护总代下游渠道与客户隐私。`
                    : `Per "${tenant.nameEn}" Agency Isolation policy (mask_gps_location_to_upstream = true), upstream factories receive only SN, engine hours, and DTC fault codes needed for warranty verification.`}
                </p>
                <div className="mt-3 flex flex-wrap justify-center gap-1.5 font-mono text-[10px]">
                  <Badge tone="neutral">lat: REDACTED</Badge>
                  <Badge tone="neutral">lng: REDACTED</Badge>
                  <Badge tone="moss">engine_hours: ALLOWED</Badge>
                  <Badge tone="moss">dtc_code: ALLOWED</Badge>
                </div>
              </div>
            ) : (
              <div
                data-testid="telemetry-live-map"
                className="relative h-[260px] overflow-hidden rounded-[8px] border border-hairline bg-slate-900 text-zinc-100"
              >
                {/* Stylized tactical grid map */}
                <svg className="h-full w-full opacity-25" viewBox="0 0 400 260">
                  <defs>
                    <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#94a3b8" strokeWidth="0.6" />
                    </pattern>
                  </defs>
                  <rect width="400" height="260" fill="url(#grid)" />
                  <path
                    d="M 20 210 Q 130 140, 220 120 T 380 45"
                    fill="none"
                    stroke="#0ea5e9"
                    strokeWidth="2"
                    strokeDasharray="4 4"
                  />
                </svg>

                <div className="absolute left-3 top-2.5 rounded bg-zinc-950/80 px-2 py-1 font-mono text-[10px] text-zinc-300">
                  {isZh ? `${tenant.nameZh} · 北美作业区实时 GPS` : `${tenant.nameEn} · Live GPS Telemetry`}
                </div>

                {anomalyMode === 'GEOFENCE_BREACH' && (
                  <div
                    data-testid="telemetry-geofence-map-ring"
                    className="pointer-events-none absolute left-[24%] top-[24%] flex h-24 w-24 items-end justify-center rounded-full border-2 border-dashed border-red-400/90 bg-red-500/15 pb-1"
                  >
                    <span className="rounded bg-red-700/90 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-white">
                      {isZh ? '围栏越界 +18.4km' : 'BREACH +18.4km'}
                    </span>
                  </div>
                )}

                {visibleAssets
                  .filter((a) => a.engineHours !== null)
                  .map((asset) => {
                    const isSelected = asset.sn === selected.sn;
                    const isAlarm = asset.onlineStatus === 'ALARM';
                    return (
                      <button
                        key={asset.sn}
                        type="button"
                        onClick={() => setSelectedSn(asset.sn)}
                        style={{ left: `${asset.mapX}%`, top: `${asset.mapY}%` }}
                        className={cn(
                          'absolute -translate-x-1/2 -translate-y-1/2 rounded-full border px-2 py-1 font-mono text-[10px] font-semibold shadow-md transition-transform',
                          isAlarm
                            ? 'border-red-300 bg-red-600 text-white'
                            : 'border-emerald-300 bg-emerald-600 text-white',
                          isSelected && 'scale-110 ring-2 ring-amber-400',
                        )}
                      >
                        {asset.sn.slice(-5)} · {asset.engineHours}h
                      </button>
                    );
                  })}

                <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between rounded bg-zinc-950/85 px-2.5 py-1.5 font-mono text-[10px] text-zinc-300">
                  <span>
                    {selected.sn} · {selected.lat}, {selected.lng}
                  </span>
                  <span className="text-amber-400">
                    {formatSiteForViewer(persona.id, isZh, selected.siteCode)}
                  </span>
                </div>
              </div>
            )}

            {/* Selected Asset Warranty Clock Linkage Box */}
            <div className="mt-4 rounded-[8px] border border-hairline bg-paper p-3.5 dark:border-zinc-800 dark:bg-zinc-950">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-ink dark:text-zinc-100">
                  {selected.sn} · {isZh ? selected.modelZh : selected.modelEn}
                </div>
                <Badge tone={selected.onlineStatus === 'ALARM' ? 'crimson' : 'moss'}>
                  {selected.onlineStatus}
                </Badge>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 font-mono text-[11px]">
                <div>
                  <span className="text-slate-muted">{isZh ? '归属客户/渠道：' : 'Channel: '}</span>
                  <span className="text-ink dark:text-zinc-200">
                    {isUpstreamOemViewer && maskingPolicy.maskDownstreamToUpstream
                      ? `${tenant.nameZh} (${selected.dealerCode})`
                      : formatDealerForViewer(persona.id, isZh, selected.dealerCode)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-muted">{isZh ? '工地标识：' : 'Site: '}</span>
                  <span className="text-ink dark:text-zinc-200">
                    {formatSiteForViewer(persona.id, isZh, selected.siteCode)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-muted">{isZh ? '累计小时数：' : 'Engine Hours: '}</span>
                  <span className="font-semibold text-teal-deep dark:text-teal-300">
                    {selected.engineHours !== null
                      ? `${selected.engineHours.toLocaleString()} / ${selected.warrantyHoursCap?.toLocaleString()} HRS`
                      : isZh
                        ? '无小时表（日历/里程质保）'
                        : 'No Hour-Meter (Calendar)'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-muted">{isZh ? '质保判定：' : 'Warranty: '}</span>
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                    {isZh ? '在保 · GPS 权威时钟有效' : 'IN-WARRANTY · GPS Clock Valid'}
                  </span>
                </div>
              </div>

              {selected.dtcCode && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-crimson-alert/30 bg-crimson-alert/5 px-3 py-2">
                  <div className="text-xs">
                    <span className="font-mono font-semibold text-crimson-alert">
                      {selected.dtcCode}
                    </span>{' '}
                    <span className="text-ink dark:text-zinc-200">
                      {isZh ? selected.dtcLabelZh : selected.dtcLabelEn}
                    </span>
                  </div>
                  {!isUpstreamOemViewer && (
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="primary"
                        data-testid="telemetry-create-claim-btn"
                        disabled={anomalyMode === 'ROLLBACK_TAMPER'}
                        onClick={() => {
                          setLiveActionError(null);
                          void fieldtwinApi
                            .dispatchTelemetryClaim(
                              selected.sn,
                              anomalyMode === 'STALE_OFFLINE' ? 'OCR' : 'GPS',
                              { tenantId: tenant.id, personaId: persona.id },
                            )
                            .then((res) => {
                              if (!res.ok || !res.data) {
                                setLiveActionError(res.error?.message ?? 'CLAIM_DISPATCH_FAILED');
                                return;
                              }
                              const d = res.data as Record<string, unknown>;
                              setClaimInfo({ claimNo: String(d.claimNo ?? ''), serialNo: selected.sn });
                              setDispatchedClaimSn(selected.sn);
                            });
                        }}
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        {anomalyMode === 'ROLLBACK_TAMPER'
                          ? isZh
                            ? '篡改冻结中（禁止发起）'
                            : 'Frozen (Tamper Audit)'
                          : anomalyMode === 'STALE_OFFLINE'
                            ? isZh
                              ? '降级 OCR 拍照发起理赔'
                              : 'Launch Claim (OCR Fallback)'
                            : isZh
                              ? '带入 GPS 小时数发起理赔'
                              : 'Launch Claim w/ GPS Hours'}
                      </Button>
                      <Link to="/warranty">
                        <Button size="sm" variant="secondary">
                          {isZh ? '前往质保台' : 'Open Warranty'}
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                      </Link>
                    </div>
                  )}
                </div>
              )}

              {dispatchedClaimSn === selected.sn && (
                <div
                  data-testid="telemetry-claim-dispatched-toast"
                  className="mt-2.5 flex items-center gap-2 rounded-[6px] border border-emerald-600/35 bg-emerald-600/10 px-3 py-2 text-xs text-emerald-800 dark:text-emerald-300"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  {anomalyMode === 'STALE_OFFLINE'
                    ? isZh
                      ? `已生成降级质保草稿 #${claimInfo?.claimNo || 'WC-OCR'}：因 GPS 心跳超时（>72h），已切换 meter_source = OCR_PHOTO 并附带故障码 ${selected.dtcCode}。`
                      : `Created Fallback Warranty Draft #${claimInfo?.claimNo || 'WC-OCR'} with meter_source = OCR_PHOTO (GPS >72h stale) + ${selected.dtcCode}.`
                    : isZh
                      ? `已生成质保预审草稿 #${claimInfo?.claimNo || 'WC-GPS'}：直连遥测读数 ${selected.engineHours} HRS（meter_source = GPS_TELEMETRY，免 OCR 低置信度阻断）+ 故障码 ${selected.dtcCode}。`
                      : `Created Warranty Draft #${claimInfo?.claimNo || 'WC-GPS'} with live ${selected.engineHours} HRS (meter_source = GPS_TELEMETRY) + ${selected.dtcCode}.`}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Right 7 cols: Equipment SN Registry + Live Telemetry Table */}
        <Card className="lg:col-span-7">
          <CardHeader className="pb-3">
            <h2 className="font-display text-sm font-semibold text-ink dark:text-zinc-100">
              {isZh ? '设备序列号台账 & 实时小时表 / 故障码明细' : 'Serial Number Registry & Live Telemetry Feed'}
            </h2>
            <p className="text-[11px] text-slate-muted">
              {isZh
                ? '涵盖照明灯塔、发电机、UTV 与无电轮胎；点击任意设备查看实时位置与质保小时数校验。'
                : 'Covers Light Towers, Generators, UTVs, and non-powered Tires; select any unit to inspect live telemetry & warranty status.'}
            </p>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full min-w-[620px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-hairline font-mono text-[10px] uppercase text-slate-muted dark:border-zinc-800">
                  <th className="py-2 pr-3">{isZh ? '序列号 (SN)' : 'Serial No.'}</th>
                  <th className="py-2 pr-3">{isZh ? '渠道 / 工地' : 'Channel / Site'}</th>
                  <th className="py-2 pr-3">{isZh ? 'GPS 位置' : 'GPS Location'}</th>
                  <th className="py-2 pr-3">{isZh ? '小时数（质保上限）' : 'Hours (Cap)'}</th>
                  <th className="py-2">{isZh ? '报警 / 故障码' : 'Alarm / DTC'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline dark:divide-zinc-800">
                {visibleAssets.map((asset) => {
                  const active = asset.sn === selected.sn;
                  return (
                    <tr
                      key={asset.sn}
                      onClick={() => setSelectedSn(asset.sn)}
                      className={cn(
                        'cursor-pointer transition-colors hover:bg-paper dark:hover:bg-zinc-900',
                        active && 'bg-amber-signal/5',
                      )}
                    >
                      <td className="py-2.5 pr-3">
                        <div className="font-mono font-semibold text-ink dark:text-zinc-100">
                          {asset.sn}
                        </div>
                        <div className="text-[11px] text-slate-muted">
                          {isZh ? asset.modelZh : asset.modelEn}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="font-medium text-ink dark:text-zinc-200">
                          {isUpstreamOemViewer && maskingPolicy.maskDownstreamToUpstream
                            ? `${tenant.nameZh} · ${asset.dealerCode}`
                            : formatDealerForViewer(persona.id, isZh, asset.dealerCode)}
                        </div>
                        <div className="font-mono text-[10px] text-slate-muted">
                          {formatSiteForViewer(persona.id, isZh, asset.siteCode)}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[11px]">
                        {!modules.gpsTelemetry || asset.engineHours === null ? (
                          <span className="text-slate-muted">—</span>
                        ) : locationMasked ? (
                          <span className="inline-flex items-center gap-1 text-crimson-alert">
                            <Lock className="h-3 w-3" />
                            MASKED
                          </span>
                        ) : (
                          <span className="text-ink dark:text-zinc-200">
                            {asset.lat}, {asset.lng}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 font-mono">
                        {asset.engineHours !== null && modules.gpsTelemetry ? (
                          <div>
                            <span className="font-semibold text-teal-deep dark:text-teal-300">
                              {asset.engineHours.toLocaleString()}h
                            </span>
                            <span className="text-slate-muted"> / {asset.warrantyHoursCap}h</span>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-muted">
                            {asset.warrantyMonthsUsed}m / {asset.warrantyMonthsCap}m
                          </span>
                        )}
                      </td>
                      <td className="py-2.5">
                        {asset.dtcCode && modules.gpsTelemetry ? (
                          <Badge tone="crimson">
                            <AlertTriangle className="h-3 w-3" />
                            {asset.dtcCode}
                          </Badge>
                        ) : (
                          <Badge tone="moss">
                            <Cpu className="h-3 w-3" />
                            {isZh ? '正常' : 'OK'}
                          </Badge>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
