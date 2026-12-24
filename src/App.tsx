import * as React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { LocaleProvider } from '@/i18n/LocaleContext';
import { PersonaProvider } from '@/context/PersonaContext';
import { AppLayout } from '@/components/layout/AppLayout';
import { HomePage } from '@/pages/HomePage';
import { WarrantyWorkbenchPage } from '@/pages/WarrantyWorkbenchPage';
import { RebatesQuotaPage } from '@/pages/RebatesQuotaPage';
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
              <Route path="/" element={<HomePage />} />
              <Route path="/warranty" element={<WarrantyWorkbenchPage />} />
              <Route path="/rebates" element={<RebatesQuotaPage />} />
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
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </AppLayout>
        </BrowserRouter>
      </PersonaProvider>
    </LocaleProvider>
  );
};

export default App;
