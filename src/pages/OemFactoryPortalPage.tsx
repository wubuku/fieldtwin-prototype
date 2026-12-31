import * as React from 'react';
import { Link } from 'react-router-dom';
import {
  Lock,
  ShieldCheck,
  EyeOff,
  CheckCircle2,
  FileWarning,
  Gauge,
  ArrowRight,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useLocale } from '@/i18n/LocaleContext';
import { useTenantModule } from '@/context/TenantModuleContext';

export const OemFactoryPortalPage: React.FC = () => {
  const { locale } = useLocale();
  const isZh = locale === 'zh';
  const { tenant, maskingPolicy } = useTenantModule();
  const [factoryDecision, setFactoryDecision] = React.useState<
    'PENDING_OEM_REVIEW' | 'OEM_ACK_ACCEPTED' | 'REQUEST_MORE_EVIDENCE'
  >('PENDING_OEM_REVIEW');
  const [unmaskedProbeBlocked, setUnmaskedProbeBlocked] = React.useState(false);

  const masked = maskingPolicy.maskDownstreamToUpstream;

  return (
    <div data-testid="oem-factory-portal-page">
      <PageHeader
        eyebrow={
          isZh
            ? `原厂A（整机制造工厂）· 只读协同视角 · 服务客户：${tenant.nameZh}`
            : `OEM Factory A (Equipment Mfg) · Read-Only Portal · Customer: ${tenant.nameEn}`
        }
        title={
          isZh
            ? `原厂A 质保受理台（${masked ? '总代双盲隔离生效' : '直营透明模式'}）`
            : `OEM Factory A Warranty Desk (${masked ? 'Double-Blind Active' : 'Direct Mode'})`
        }
        description={
          isZh
            ? `本视角用于向中国整机制造工厂直观演示：在总代双盲隔离策略下，原厂只看到「${tenant.nameZh}」是唯一客户，下游仅显示渠道编号、工地编号、序列号、质保必需的小时数与故障码，以及已打码去 EXIF 的现场照片。`
            : `Demonstrates to upstream factories that under Master Distributor Isolation, OEM Factory A sees only "${tenant.nameEn}" as customer, anonymized channel/site IDs, SN, hours/DTCs, and redacted photos.`
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={masked ? 'crimson' : 'moss'} data-testid="oem-a-isolation-badge">
              <Lock className="h-3 w-3" />
              {masked
                ? isZh
                  ? '双盲隔离 ON：位置 / 经销商真名 / 终端客户已屏蔽'
                  : 'Double-Blind ON: GPS / Dealer / End-User Masked'
                : isZh
                  ? '直营模式：未开启上游身份屏蔽'
                  : 'Direct Mode: Identity Masking Off'}
            </Badge>
            <Link to="/telemetry">
              <Button size="sm" variant="secondary">
                <Gauge className="h-3.5 w-3.5" />
                {isZh ? '查看原厂脱敏遥测视图' : 'Inspect Sanitized Telemetry'}
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        }
      />

      {/* Side-by-Side Proof of What OEM Factory A Can vs Cannot See */}
      <div className="mb-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="border-emerald-600/30 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            <ShieldCheck className="h-4 w-4" />
            {isZh ? '原厂A 允许查看的质保核验要素' : 'Allowed Warranty Evidence for OEM Factory A'}
          </div>
          <ul className="mt-2.5 space-y-1.5 text-xs text-ink dark:text-zinc-200">
            <li>
              • {isZh ? '唯一申报客户（Principal）：' : 'Submitting Customer: '}
              <strong>{isZh ? tenant.nameZh : tenant.nameEn}</strong>
            </li>
            <li>
              • {isZh ? '脱敏渠道与工地编号：' : 'Masked Channel & Site IDs: '}
              <code className="rounded bg-paper px-1.5 py-0.5 font-mono text-[11px] dark:bg-zinc-900">
                {masked ? 'DLR-001 · SITE-014B' : isZh ? '经销商A · 工地-14B（直营可见）' : 'Dealer A · Site-14B'}
              </code>
            </li>
            <li>
              • {isZh ? '设备序列号与小时数（GPS 直采）：' : 'Equipment SN & Telemetry Hours: '}
              <code className="rounded bg-paper px-1.5 py-0.5 font-mono text-[11px] dark:bg-zinc-900">
                BF-G100-2024-88412 · 1,842.4 HRS / 2,000 HRS
              </code>
            </li>
            <li>
              • {isZh ? '故障码（DTC）与打码现场照片：' : 'DTC Fault Code & Redacted Photos: '}
              <code className="rounded bg-paper px-1.5 py-0.5 font-mono text-[11px] dark:bg-zinc-900">
                DTC-P0615 · EXIF_STRIPPED · LOGOS_BLURRED
              </code>
            </li>
          </ul>
        </Card>

        <Card className="border-crimson-alert/35 bg-crimson-alert/5 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-crimson-alert">
            <EyeOff className="h-4 w-4" />
            {isZh ? '原厂A 硬屏蔽字段（数据库视图级隔离）' : 'Hard-Blocked Fields (DB Projection Layer)'}
          </div>
          <ul className="mt-2.5 space-y-1.5 text-xs text-slate-muted">
            <li>
              • {isZh ? '真实经销商名称、联系人与电话：' : 'Real Dealer Name & Contacts: '}
              <strong className="text-crimson-alert">REDACTED</strong>
            </li>
            <li>
              • {isZh ? '真实油田工地名称与终端大客户身份：' : 'Real Wellpad & End-User Identity: '}
              <strong className="text-crimson-alert">REDACTED</strong>
            </li>
            <li>
              • {isZh ? 'GPS 实时经纬度、地图位置与行驶轨迹：' : 'GPS Lat/Lng, Map & Movement Tracks: '}
              <strong className="text-crimson-alert">BLOCKED (v_oem_telemetry_sanitized)</strong>
            </li>
            <li>
              • {isZh ? '经销商拿货净价、零售价与原厂直采入口：' : 'Dealer Wholesale/Retail Pricing & Direct House Account: '}
              <strong className="text-crimson-alert">FORBIDDEN</strong>
            </li>
          </ul>
        </Card>
      </div>

      {/* Proxy Warranty Claim Card Submitted in BlueForce's Name */}
      <Card data-testid="oem-a-proxy-claim-card">
        <CardHeader className="flex flex-wrap flex-row items-center justify-between gap-2 pb-3">
          <div>
            <h2 className="font-display text-sm font-semibold text-ink dark:text-zinc-100">
              {isZh
                ? `代理转报理赔单 #UP-WC-2026-0891（申报主体：${tenant.nameZh}）`
                : `Proxy Warranty Claim #UP-WC-2026-0891 (Principal: ${tenant.nameEn})`}
            </h2>
            <p className="text-[11px] text-slate-muted">
              {isZh
                ? '由总代在脱敏审校后以自身名义统一转报，保留完整小时表与故障码证据链。'
                : 'Submitted by the Master Distributor in its own name after media redaction, retaining full hour-meter & DTC evidence.'}
            </p>
          </div>
          <Badge
            data-testid="oem-a-decision-status"
            tone={
              factoryDecision === 'OEM_ACK_ACCEPTED'
                ? 'moss'
                : factoryDecision === 'REQUEST_MORE_EVIDENCE'
                  ? 'amber'
                  : 'neutral'
            }
          >
            {factoryDecision}
          </Badge>
        </CardHeader>
        <CardContent>
          {/* Redacted Photo Preview Box */}
          <div className="mb-4 rounded-[8px] border border-hairline bg-paper p-3.5 dark:border-zinc-800 dark:bg-zinc-950">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-ink dark:text-zinc-100">
                {isZh ? '现场照片脱敏件（media_redaction_records）' : 'Redacted Field Photo (media_redaction_records)'}
              </span>
              <div className="flex gap-1.5 font-mono text-[10px]">
                <Badge tone="moss">EXIF GPS: STRIPPED</Badge>
                <Badge tone="amber">DEALER LOGO: BLURRED</Badge>
                <Badge tone="amber">SITE SIGN: BLURRED</Badge>
              </div>
            </div>
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3 rounded border border-dashed border-hairline bg-white p-3 font-mono text-[11px] dark:border-zinc-700 dark:bg-zinc-900">
              <span>
                {isZh
                  ? '📷 starter_motor_redacted_sha256_9a4c.jpg · 仅保留故障部件特写 + 铭牌 SN'
                  : '📷 starter_motor_redacted_sha256_9a4c.jpg · Fault part close-up + SN plate only'}
              </span>
              <span className="text-teal-deep dark:text-teal-300">
                PG BYTEA · 1.42 MiB
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="primary"
              data-testid="oem-a-accept-btn"
              onClick={() => setFactoryDecision('OEM_ACK_ACCEPTED')}
            >
              <CheckCircle2 className="h-4 w-4" />
              {isZh ? '确认原厂质保赔付（结算给总代）' : 'Approve Factory Credit (To Principal)'}
            </Button>
            <Button
              variant="secondary"
              data-testid="oem-a-request-info-btn"
              onClick={() => setFactoryDecision('REQUEST_MORE_EVIDENCE')}
            >
              <FileWarning className="h-4 w-4" />
              {isZh ? '要求补充打码照片 / 故障码日志' : 'Request Redacted Photo / DTC Log'}
            </Button>
            <Button
              variant="secondary"
              data-testid="oem-a-probe-unmasked-btn"
              onClick={() => setUnmaskedProbeBlocked(true)}
            >
              <Lock className="h-4 w-4" />
              {isZh ? '尝试查看原始 EXIF / 经销商联系方式' : 'Probe Raw EXIF / Dealer Contacts'}
            </Button>
          </div>
          {unmaskedProbeBlocked && (
            <div
              data-testid="oem-a-probe-blocked-alert"
              className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-crimson-alert/40 bg-crimson-alert/10 px-3 py-2 text-xs text-crimson-alert"
            >
              <span className="font-medium">
                {isZh
                  ? `HTTP 403 AGENCY_ISOLATION_DENIED：已拦截原厂A 对原始 EXIF 坐标与下游经销商真名的越权访问请求，并写入不可变安全审计日志（policy=${tenant.code}/UPSTREAM_OEM）。`
                  : `HTTP 403 AGENCY_ISOLATION_DENIED: Blocked OEM Factory A attempt to access raw EXIF GPS & real dealer contacts; immutable security audit logged (policy=${tenant.code}/UPSTREAM_OEM).`}
              </span>
              <Badge tone="crimson">403 · AUDIT LOGGED</Badge>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
