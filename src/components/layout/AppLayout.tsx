import * as React from 'react';
import { SidebarRail } from './SidebarRail';
import { TenantModuleBar } from './TenantModuleBar';
import { PersonaSwitcher } from './PersonaSwitcher';
import { AgentAssistDrawer } from './AgentAssistDrawer';

export interface AppLayoutProps {
  readonly children: React.ReactNode;
}

export const AppLayout: React.FC<AppLayoutProps> = ({ children }) => {
  return (
    <div className="flex min-h-[100dvh] flex-col bg-canvas text-ink lg:flex-row dark:bg-zinc-950 dark:text-zinc-100">
      <SidebarRail />
      <main className="min-w-0 flex-1 overflow-x-hidden">
        <div className="mx-auto max-w-[1380px] px-5 pb-24 pt-5 sm:px-8 sm:pb-24 sm:pt-6">
          <TenantModuleBar />
          <PersonaSwitcher />
          {children}
        </div>
      </main>
      <AgentAssistDrawer />
    </div>
  );
};
