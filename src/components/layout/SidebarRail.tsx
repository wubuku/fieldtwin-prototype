import * as React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Compass,
  ShieldCheck,
  BarChart3,
  Radio,
  MapPin,
  Languages,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { DEALER_CONTEXT, OPERATOR_PROFILE } from '@/data/mockData';
import { useLocale } from '@/i18n/LocaleContext';

export interface SidebarRailProps {
  readonly className?: string;
}

export const SidebarRail: React.FC<SidebarRailProps> = ({ className }) => {
  const location = useLocation();
  const { locale, setLocale, t } = useLocale();

  const navItems = [
    {
      to: '/',
      label: t.nav.commandOverview,
      sublabel: t.nav.commandSub,
      icon: Compass,
    },
    {
      to: '/warranty',
      label: t.nav.warrantyWorkbench,
      sublabel: t.nav.warrantySub,
      icon: ShieldCheck,
      badge: '1',
    },
    {
      to: '/rebates',
      label: t.nav.rebatesQuota,
      sublabel: t.nav.rebatesSub,
      icon: BarChart3,
    },
  ] as const;

  return (
    <aside
      className={cn(
        'flex w-full flex-col justify-between border-b border-zinc-800 bg-rail text-zinc-100 lg:min-h-[100dvh] lg:w-[236px] lg:shrink-0 lg:border-b-0 lg:border-r',
        className,
      )}
    >
      <div>
        <div className="flex items-center justify-between border-b border-zinc-800/90 px-5 py-5">
          <Link
            to="/"
            className="group flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-signal"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-[6px] bg-amber-signal font-display text-sm font-bold text-white transition-transform duration-150 group-hover:scale-[1.03]">
              FT
            </span>
            <div className="leading-tight">
              <span className="block font-display text-[17px] font-semibold tracking-tight text-white">
                FieldTwin
              </span>
              <span className="block font-mono text-[10px] uppercase tracking-widest text-zinc-400">
                {t.nav.subtitle}
              </span>
            </div>
          </Link>
        </div>

        {/* Language Switcher EN / 中文 */}
        <div className="border-b border-zinc-800/70 px-5 py-3">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-zinc-400">
              <Languages className="h-3.5 w-3.5 text-amber-signal" />
              i18n
            </span>
            <div
              role="group"
              aria-label="Language switcher"
              className="inline-flex rounded-[5px] border border-zinc-800 bg-zinc-900 p-0.5 font-mono text-[10px]"
            >
              <button
                type="button"
                onClick={() => setLocale('en')}
                className={cn(
                  'rounded-[4px] px-2 py-0.5 font-medium transition-colors',
                  locale === 'en'
                    ? 'bg-amber-signal text-white'
                    : 'text-zinc-400 hover:text-zinc-200',
                )}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLocale('zh')}
                className={cn(
                  'rounded-[4px] px-2 py-0.5 font-medium transition-colors',
                  locale === 'zh'
                    ? 'bg-amber-signal text-white'
                    : 'text-zinc-400 hover:text-zinc-200',
                )}
              >
                中文
              </button>
            </div>
          </div>
        </div>

        <div className="border-b border-zinc-800/70 px-5 py-3.5">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-zinc-400">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-telemetry" />
            <span>{t.nav.activeAgreement}</span>
          </div>
          <p className="mt-1 truncate text-xs font-medium text-zinc-100">
            {DEALER_CONTEXT.dealerName}
          </p>
          <p className="mt-0.5 flex items-center gap-1 font-mono text-[11px] text-zinc-400">
            <MapPin className="h-3 w-3 shrink-0 text-amber-signal" />
            <span className="truncate">{t.nav.territory}</span>
          </p>
        </div>

        <nav
          aria-label="Primary Navigation"
          className="flex gap-1 overflow-x-auto px-3 py-3 lg:flex-col lg:space-y-1 lg:overflow-visible"
        >
          {navItems.map((item) => {
            const isActive =
              item.to === '/'
                ? location.pathname === '/'
                : location.pathname.startsWith(item.to);
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  'group relative flex shrink-0 items-center justify-between rounded-[6px] px-3 py-2.5 transition-colors duration-150',
                  isActive
                    ? 'bg-zinc-800/90 text-white'
                    : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100',
                )}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-amber-signal"
                  />
                )}
                <div className="flex items-center gap-3">
                  <Icon
                    className={cn(
                      'h-4 w-4 shrink-0',
                      isActive
                        ? 'text-amber-signal'
                        : 'text-zinc-500 group-hover:text-zinc-300',
                    )}
                  />
                  <div>
                    <div className="text-[13px] font-medium leading-none">
                      {item.label}
                    </div>
                    <div className="mt-1 hidden font-mono text-[10px] text-zinc-500 lg:block">
                      {item.sublabel}
                    </div>
                  </div>
                </div>
                {'badge' in item && item.badge && (
                  <span className="ml-2 rounded-[4px] bg-amber-signal/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-400">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="hidden border-t border-zinc-800/90 p-4 lg:block">
        <div className="mb-3 flex items-center justify-between rounded-[6px] bg-zinc-900/90 px-3 py-2 font-mono text-[11px]">
          <span className="flex items-center gap-1.5 text-zinc-400">
            <Radio className="h-3.5 w-3.5 text-emerald-400" />
            {t.nav.ruleEngine}
          </span>
          <span className="text-emerald-400">{t.nav.ruleEngineStatus}</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-zinc-700 bg-zinc-800 font-display text-xs font-semibold text-zinc-100">
            {OPERATOR_PROFILE.initials}
          </div>
          <div className="min-w-0">
            <div className="truncate text-xs font-medium text-zinc-100">
              {OPERATOR_PROFILE.name}
            </div>
            <div className="truncate text-[11px] text-zinc-400">
              {t.nav.operatorRole}
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
};
