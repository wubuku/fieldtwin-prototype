import * as React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { LocaleProvider } from '@/i18n/LocaleContext';
import { AppLayout } from '@/components/layout/AppLayout';
import { HomePage } from '@/pages/HomePage';
import { WarrantyWorkbenchPage } from '@/pages/WarrantyWorkbenchPage';
import { RebatesQuotaPage } from '@/pages/RebatesQuotaPage';

export interface AppProps {
  readonly basename?: string;
}

export const App: React.FC<AppProps> = ({ basename }) => {
  return (
    <LocaleProvider>
      <BrowserRouter basename={basename}>
        <AppLayout>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/warranty" element={<WarrantyWorkbenchPage />} />
            <Route path="/rebates" element={<RebatesQuotaPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppLayout>
      </BrowserRouter>
    </LocaleProvider>
  );
};

export default App;
