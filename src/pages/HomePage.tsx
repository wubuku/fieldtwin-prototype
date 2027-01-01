import * as React from 'react';
import { Link } from 'react-router-dom';
import { Layers, RotateCcw, ShieldAlert, Wrench } from 'lucide-react';
import { HeroDigitalTwin } from '@/components/home/HeroDigitalTwin';
import { AlbertaFieldPulse } from '@/components/home/AlbertaFieldPulse';
import { SemanticBindingRail } from '@/components/home/SemanticBindingRail';
import { useTwinHotspot } from '@/hooks/useTwinHotspot';
import { useTenantModule } from '@/context/TenantModuleContext';
import { usePersona } from '@/context/PersonaContext';
import { useLocale } from '@/i18n/LocaleContext';
import {
  fieldtwinApi,
  type CanonicalHomePulse,
  type CanonicalSchemaAudit,
} from '@/api/fieldtwinApi';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export interface HomePageProps {
  readonly className?: string;
}

const FALLBACK_2D_PARTS = [
  { sn: 'BF-LT7P-2026-00412', model: 'BF-4LTHB7P · 移动照明灯塔', partCode: 'LED-FLOOD-4X320W', category: 'LIGHTING_MAST', warranty: 'IN_WARRANTY (24m / 2000h)' },
  { sn: 'BF-UTV-2026-00188', model: 'BF-UTV800-4X4 · 农用 UTV', partCode: 'CVT-BELT-HD800', category: 'POWERTRAIN', warranty: 'PDI_PENDING' },
  { sn: 'BF-TIRE-2026-08821', model: 'OTR-20.5R25 · 工程特种胎', partCode: 'DOT-BF26-3826', category: 'NON_POWERED_TIRE', warranty: 'IN_WARRANTY (DOT 36m)' },
] as const;

export const HomePage: React.FC<HomePageProps> = ({ className }) => {
  const { activeHotspot, setActiveHotspotId, activeLayer, setActiveLayerId } =
    useTwinHotspot();
  const { tenant, presetId, modules, toggleModule } = useTenantModule();
  const { persona } = usePersona();
  const { locale } = useLocale();
  const isZh = locale === 'zh';

  const [homePulse, setHomePulse] = React.useState<CanonicalHomePulse | null>(null);
  const [schemaAudit, setSchemaAudit] = React.useState<CanonicalSchemaAudit | null>(null);

  React.useEffect(() => {
    let active = true;
    const ctx = { tenantId: tenant.id, personaId: persona.id };
    void Promise.all([
      fieldtwinApi.getCanonicalHomePulse(ctx),
      fieldtwinApi.getCanonicalSchemaAudit(ctx),
    ]).then(([pulseRes, auditRes]) => {
      if (!active) return;
      if (pulseRes.ok && pulseRes.data) {
        setHomePulse(pulseRes.data);
      }
      if (auditRes.ok && auditRes.data) {
        setSchemaAudit(auditRes.data);
      }
    });
    return () => {
      active = false;
    };
  }, [tenant.id, persona.id]);

  const fallbackRows = React.useMemo(() => {
    if (homePulse?.assets && homePulse.assets.length > 0) {
      return homePulse.assets.slice(0, 6).map((asset) => ({
        sn: asset.serialNo,
        model: `${asset.modelName ?? 'FieldTwin Asset'} · ${asset.category ?? 'EQUIPMENT'}`,
        partCode: asset.siteCode ?? asset.dealerCode ?? 'CORE-SERIAL',
        category: asset.category ?? 'EQUIPMENT',
        warranty: asset.telemetryStatus ?? 'IN_WARRANTY',
      }));
    }
    return FALLBACK_2D_PARTS;
  }, [homePulse]);

  return (
    <div className={className ?? 'space-y-8'}>
      {modules.parts3dTwin ? (
        <HeroDigitalTwin
          activeHotspot={activeHotspot}
          onSelectHotspot={setActiveHotspotId}
          homePulse={homePulse}
          schemaAudit={schemaAudit}
        />
      ) : (
        <Card className="overflow-hidden border-amber-signal/40" data-testid="home-3d-disabled-guard">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-hairline bg-amber-tint/35 px-6 py-4">
            <div className="max-w-3xl">
              <div className="flex flex-wrap items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-amber-signal" />
                <span className="font-mono text-xs font-semibold uppercase tracking-wider text-ink">
                  MODULE_NOT_ENTITLED · parts3dTwin = false
                </span>
                <Badge tone="amber">
                  {isZh ? `当前租户：${tenant.nameZh}` : `Tenant: ${tenant.nameEn}`}
                </Badge>
                <Badge tone="neutral">{presetId}</Badge>
              </div>
              <h1 className="mt-2 font-display text-lg font-semibold text-ink">
                {isZh
                  ? '3D 备件数字孪生模块未开通 — 已自动切换至 2D 序列号与核心台账回退视图'
                  : '3D Parts Digital Twin Module Disabled — Running in 2D Serial & Parts Registry Fallback'}
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-slate-muted">
                {isZh
                  ? '按租户模块化订阅策略，轻量/无电品类或 MVP 阶段无需部署 3D GLB 模型即可完整运行设备序列号台账、GPS 监控（有电品类）与质保理赔核心闭环。'
                  : 'Per tenant modular subscription policy, lightweight/non-powered categories and MVP deployments operate serial registry, GPS monitoring (powered units), and warranty claims without 3D GLB rendering.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="primary"
                onClick={() => toggleModule('parts3dTwin')}
                data-testid="home-enable-3d-btn"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {isZh ? '一键启用 3D 备件孪生' : 'Enable 3D Parts Twin'}
              </Button>
              <Link
                to="/warranty"
                className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-hairline bg-paper px-3 text-xs font-medium text-ink transition-colors hover:bg-well"
              >
                <Wrench className="h-3.5 w-3.5" />
                {isZh ? '进入质保工作台' : 'Open Warranty Workbench'}
              </Link>
            </div>
          </div>
          <div className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-muted">
                <Layers className="h-3.5 w-3.5 text-ink" />
                {isZh ? '2D 设备序列号与核心备件台账（免 3D 引擎）' : '2D Serial & Core Parts Registry (Zero-WebGL Fallback)'}
              </span>
              <Badge tone="moss">CORE_ACTIVE</Badge>
            </div>
            <div className="overflow-x-auto rounded-[8px] border border-hairline">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-hairline bg-well/60 font-mono text-[10px] uppercase tracking-wider text-slate-muted">
                  <tr>
                    <th className="px-4 py-2">{isZh ? '设备序列号' : 'Serial No.'}</th>
                    <th className="px-4 py-2">{isZh ? '品类与型号' : 'Model & Category'}</th>
                    <th className="px-4 py-2">{isZh ? '核心备件 / DOT 编码' : 'Part / DOT Code'}</th>
                    <th className="px-4 py-2">{isZh ? '质保状态' : 'Warranty State'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline bg-paper">
                  {fallbackRows.map((row) => (
                    <tr key={row.sn} className="hover:bg-well/40">
                      <td className="px-4 py-2.5 font-mono font-semibold text-ink">{row.sn}</td>
                      <td className="px-4 py-2.5 text-ink">{row.model}</td>
                      <td className="px-4 py-2.5 font-mono text-slate-muted">{row.partCode}</td>
                      <td className="px-4 py-2.5">
                        <Badge tone={row.warranty === 'PDI_PENDING' ? 'amber' : 'moss'}>{row.warranty}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Card>
      )}
      <AlbertaFieldPulse homePulse={homePulse} />
      {modules.parts3dTwin && (
        <SemanticBindingRail
          activeLayer={activeLayer}
          onSelectLayer={setActiveLayerId}
          homePulse={homePulse}
          schemaAudit={schemaAudit}
        />
      )}
    </div>
  );
};
