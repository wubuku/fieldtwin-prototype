import * as React from 'react';
import { BrowserRouter, Routes, Route, Navigate, Link } from 'react-router-dom';
import { Lock, ArrowLeft } from 'lucide-react';
import { LocaleProvider, useLocale } from '@/i18n/LocaleContext';
import { PersonaProvider, usePersona } from '@/context/PersonaContext';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { HomePage } from '@/pages/HomePage';
import { WarrantyWorkbenchPage } from '@/pages/WarrantyWorkbenchPage';
import { RebatesQuotaPage } from '@/pages/RebatesQuotaPage';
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

const ALLOWED_SHARED_ROUTES: Record<'/' | '/warranty' | '/rebates', readonly PersonaId[]> = {
  '/': ['p1', 'p2', 'p4'],
  '/warranty': ['p1', 'p10', 'p5', 'p11'],
  '/rebates': ['p1', 'p2', 'p3', 'p7', 'p12'],
};

const RouteGuard: React.FC<{
  readonly routeKey: '/' | '/warranty' | '/rebates';
  readonly children: React.ReactNode;
}> = ({ routeKey, children }) => {
  const { persona } = usePersona();
  const { locale } = useLocale();
  const isZh = locale === 'zh';

  if (ALLOWED_SHARED_ROUTES[routeKey].includes(persona.id)) {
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
              <Route path="/role/channel" element={<ChannelManagerView />} />
              <Route path="/role/finance" element={<FinanceLedgerView />} />
              <Route path="/role/engineering" element={<EngineeringBomView />} />
              <Route path="/role/dealer-service" element={<DealerServiceView />} />
              <Route path="/role/field-mobile" element={<FieldTechMobileView />} />
              <Route path="/role/dealer-exec" element={<DealerExecView />} />
              <Route path="/role/oem-subrogation" element={<EngineOemSubrogationView />} />
              <Route path="/role/it-admin" element={<ItAdminConsoleView />} />
              <Route path="/role/director" element={<WarrantyDirectorView />} />
              <Route path="/role/rma-inspector" element={<RmaInspectorView />} />
              <Route path="/role/dealer-finance" element={<DealerFinancePartsView />} />
              <Route path="/role/end-user-qr" element={<EndUserQrView />} />
              <Route path="/role/system-agent" element={<SystemAgentPipelineView />} />
              <Route path="/role/platform-ops" element={<PlatformOpsView />} />
              <Route path="*" element={<FallbackRedirect />} />
            </Routes>
          </AppLayout>
        </BrowserRouter>
      </PersonaProvider>
    </LocaleProvider>
  );
};

export default App;
