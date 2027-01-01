import * as React from 'react';
import { BrowserRouter, Routes, Route, Navigate, Link } from 'react-router-dom';
import { Lock, ArrowLeft } from 'lucide-react';
import { LocaleProvider, useLocale } from '@/i18n/LocaleContext';
import { PersonaProvider, usePersona } from '@/context/PersonaContext';
import { TenantModuleProvider } from '@/context/TenantModuleContext';
import { AuthProvider } from '@/context/AuthContext';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { HomePage } from '@/pages/HomePage';
import { WarrantyWorkbenchPage } from '@/pages/WarrantyWorkbenchPage';
import { RebatesQuotaPage } from '@/pages/RebatesQuotaPage';
import { TelemetryMonitorPage } from '@/pages/TelemetryMonitorPage';
import { TradeUpstreamPage } from '@/pages/TradeUpstreamPage';
import { OemFactoryPortalPage } from '@/pages/OemFactoryPortalPage';
import type { PersonaId } from '@/data/personas';
import {
  ChannelManagerView,
  FinanceLedgerView,
  EngineeringBomView,
  DealerServiceView,
  FieldTechMobileView,
  DealerExecView,
  EngineOemSubrogationView,
  ItAdminConsoleView,
  WarrantyDirectorView,
  RmaInspectorView,
  DealerFinancePartsView,
  EndUserQrView,
  SystemAgentPipelineView,
  PlatformOpsView,
} from '@/pages/RoleWorkspaces';

const ALLOWED_ROUTES: Record<string, readonly PersonaId[]> = {
  '/': ['p1', 'p2', 'p4'],
  '/telemetry': ['p1', 'p2', 'p4', 'p5', 'p7', 'p8', 'p9', 'p10', 'p12', 'oem_a'],
  '/trade': ['p1', 'p2', 'p3', 'p7', 'p9', 'p10', 'p12'],
  '/warranty': ['p1', 'p10', 'p5', 'p11'],
  '/rebates': ['p1', 'p2', 'p3', 'p7', 'p12'],
  '/role/channel': ['p2'],
  '/role/finance': ['p3'],
  '/role/engineering': ['p4'],
  '/role/dealer-service': ['p5'],
  '/role/field-mobile': ['p6'],
  '/role/dealer-exec': ['p7'],
  '/role/oem-factory': ['oem_a'],
  '/role/oem-subrogation': ['p8'],
  '/role/it-admin': ['p9'],
  '/role/director': ['p10'],
  '/role/rma-inspector': ['p11'],
  '/role/dealer-finance': ['p12'],
  '/role/end-user-qr': ['eu'],
  '/role/system-agent': ['agt'],
  '/role/platform-ops': ['ops'],
};

const RouteGuard: React.FC<{
  readonly routeKey: keyof typeof ALLOWED_ROUTES;
  readonly children: React.ReactNode;
}> = ({ routeKey, children }) => {
  const { persona } = usePersona();
  const { locale } = useLocale();
  const isZh = locale === 'zh';

  if ((ALLOWED_ROUTES[routeKey] ?? []).includes(persona.id)) {
    return <>{children}</>;
  }

  return (
    <Card className="mx-auto my-10 max-w-xl border-amber-signal/35 p-6">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="crimson">
          <Lock className="h-3 w-3" />
          {isZh ? 'RBAC / RLS 权限边界拦截' : 'RBAC / RLS Access Restricted'}
        </Badge>
        <Badge tone="neutral">
          {persona.code} · {persona.roleCode}
        </Badge>
      </div>
      <h1 className="mt-3 font-display text-xl font-semibold text-ink dark:text-zinc-100">
        {isZh
          ? `当前角色「${persona.roleZh}」无权访问 ${routeKey}`
          : `Role "${persona.roleEn}" cannot access ${routeKey}`}
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-slate-muted">
        {isZh ? persona.keyConstraintZh : persona.keyConstraintEn}
      </p>
      <div className="mt-5">
        <Link to={persona.defaultRoute}>
          <Button variant="primary" size="md">
            <ArrowLeft className="h-4 w-4" />
            {isZh ? `返回 ${persona.roleZh}工作台` : `Return to ${persona.roleEn}`}
          </Button>
        </Link>
      </div>
    </Card>
  );
};

const FallbackRedirect: React.FC = () => {
  const { persona } = usePersona();
  return <Navigate to={persona.defaultRoute} replace />;
};

export interface AppProps {
  readonly basename?: string;
}

export const App: React.FC<AppProps> = ({ basename }) => {
  return (
    <LocaleProvider>
      <AuthProvider>
        <TenantModuleProvider>
          <PersonaProvider>
            <BrowserRouter basename={basename}>
            <AppLayout>
              <Routes>
                <Route
                  path="/"
                  element={
                    <RouteGuard routeKey="/">
                      <HomePage />
                    </RouteGuard>
                  }
                />
                <Route
                  path="/telemetry"
                  element={
                    <RouteGuard routeKey="/telemetry">
                      <TelemetryMonitorPage />
                    </RouteGuard>
                  }
                />
                <Route
                  path="/trade"
                  element={
                    <RouteGuard routeKey="/trade">
                      <TradeUpstreamPage />
                    </RouteGuard>
                  }
                />
                <Route
                  path="/warranty"
                  element={
                    <RouteGuard routeKey="/warranty">
                      <WarrantyWorkbenchPage />
                    </RouteGuard>
                  }
                />
                <Route
                  path="/rebates"
                  element={
                    <RouteGuard routeKey="/rebates">
                      <RebatesQuotaPage />
                    </RouteGuard>
                  }
                />
                <Route path="/role/channel" element={<RouteGuard routeKey="/role/channel"><ChannelManagerView /></RouteGuard>} />
                <Route path="/role/finance" element={<RouteGuard routeKey="/role/finance"><FinanceLedgerView /></RouteGuard>} />
                <Route path="/role/engineering" element={<RouteGuard routeKey="/role/engineering"><EngineeringBomView /></RouteGuard>} />
                <Route path="/role/dealer-service" element={<RouteGuard routeKey="/role/dealer-service"><DealerServiceView /></RouteGuard>} />
                <Route path="/role/field-mobile" element={<RouteGuard routeKey="/role/field-mobile"><FieldTechMobileView /></RouteGuard>} />
                <Route path="/role/dealer-exec" element={<RouteGuard routeKey="/role/dealer-exec"><DealerExecView /></RouteGuard>} />
                <Route path="/role/oem-factory" element={<RouteGuard routeKey="/role/oem-factory"><OemFactoryPortalPage /></RouteGuard>} />
                <Route path="/role/oem-subrogation" element={<RouteGuard routeKey="/role/oem-subrogation"><EngineOemSubrogationView /></RouteGuard>} />
                <Route path="/role/it-admin" element={<RouteGuard routeKey="/role/it-admin"><ItAdminConsoleView /></RouteGuard>} />
                <Route path="/role/director" element={<RouteGuard routeKey="/role/director"><WarrantyDirectorView /></RouteGuard>} />
                <Route path="/role/rma-inspector" element={<RouteGuard routeKey="/role/rma-inspector"><RmaInspectorView /></RouteGuard>} />
                <Route path="/role/dealer-finance" element={<RouteGuard routeKey="/role/dealer-finance"><DealerFinancePartsView /></RouteGuard>} />
                <Route path="/role/end-user-qr" element={<RouteGuard routeKey="/role/end-user-qr"><EndUserQrView /></RouteGuard>} />
                <Route path="/role/system-agent" element={<RouteGuard routeKey="/role/system-agent"><SystemAgentPipelineView /></RouteGuard>} />
                <Route path="/role/platform-ops" element={<RouteGuard routeKey="/role/platform-ops"><PlatformOpsView /></RouteGuard>} />
                <Route path="*" element={<FallbackRedirect />} />
              </Routes>
            </AppLayout>
            </BrowserRouter>
          </PersonaProvider>
        </TenantModuleProvider>
      </AuthProvider>
    </LocaleProvider>
  );
};

export default App;
