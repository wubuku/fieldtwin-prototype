import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, ChevronDown, ShieldAlert, Smartphone, Monitor, Lock, Users, Bot, QrCode, Server, KeyRound, ShieldCheck } from 'lucide-react';
import { cn } from '@/lib/utils';
import { TIER_GROUPS, PERSONAS, type PersonaId } from '@/data/personas';
import { usePersona } from '@/context/PersonaContext';
import { useLocale } from '@/i18n/LocaleContext';
import { useAuth } from '@/context/AuthContext';
import { AuthLoginModal } from '@/components/layout/AuthLoginModal';

export const PersonaSwitcher: React.FC = () => {
  const { persona, personaId, setPersonaId } = usePersona();
  const { locale } = useLocale();
  const { user, isJwtAuthenticated, strictAuthMode, setAuthModalOpen } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = React.useState(false);

  const isZh = locale === 'zh';

  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const handleSelect = (id: PersonaId, route: string) => {
    setPersonaId(id);
    setOpen(false);
    navigate(route);
  };

  const renderPortalIcon = (id: PersonaId, isReadOnly?: boolean) => {
    if (id === 'p6') return <Smartphone className="h-3 w-3 text-amber-signal" />;
    if (id === 'agt') return <Bot className="h-3 w-3 text-amber-signal" />;
    if (id === 'eu') return <QrCode className="h-3 w-3 text-amber-signal" />;
    if (id === 'ops') return <Server className="h-3 w-3 text-amber-signal" />;
    if (isReadOnly) return <Lock className="h-3 w-3 text-amber-signal" />;
    return <Monitor className="h-3 w-3 text-slate-muted" />;
  };

  return (
    <div className="relative mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-hairline bg-paper px-4 py-3 shadow-[0_1px_2px_rgba(20,20,22,0.03)]">
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-rail font-mono text-[10px] font-semibold text-white">
          {persona.code}
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate font-display text-sm font-semibold text-ink">
              {isZh ? persona.roleZh : persona.roleEn}
            </span>
            <span className="inline-flex items-center gap-1 rounded-[4px] border border-hairline bg-well px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-muted">
              <span className={cn('h-1.5 w-1.5 rounded-full', persona.dotClass)} />
              {isZh ? persona.orgLabelZh : persona.orgLabelEn}
            </span>
            <span className="inline-flex items-center gap-1 rounded-[4px] bg-rail/5 px-1.5 py-0.5 font-mono text-[10px] font-medium text-ink">
              {renderPortalIcon(persona.id, persona.isReadOnly)}
              {isZh ? persona.portalZh : persona.portalEn}
            </span>
            <span className="hidden rounded-[4px] border border-hairline bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-slate-muted sm:inline-block">
              {persona.roleCode}
            </span>
          </div>
          <p className="mt-0.5 flex items-center gap-1.5 truncate text-[12px] text-slate-muted">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-signal" />
            <span className="truncate">
              {isZh ? persona.keyConstraintZh : persona.keyConstraintEn}
            </span>
          </p>
        </div>
      </div>

      <div className="relative flex shrink-0 flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setAuthModalOpen(true)}
          data-testid="auth-open-modal-btn"
          className={cn(
            'inline-flex items-center gap-1.5 rounded-[6px] border px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-signal',
            isJwtAuthenticated
              ? 'border-emerald-600/40 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/15'
              : 'border-hairline bg-canvas text-ink hover:border-ink/40 hover:bg-well',
          )}
        >
          {isJwtAuthenticated ? (
            <>
              <ShieldCheck className="h-3.5 w-3.5" />
              <span className="max-w-[140px] truncate font-mono text-[11px]">
                JWT · {user?.username}
              </span>
            </>
          ) : (
            <>
              <KeyRound className="h-3.5 w-3.5 text-amber-signal" />
              <span>{isZh ? '账密登录 (JWT)' : 'Sign In (JWT)'}</span>
            </>
          )}
        </button>
        {!strictAuthMode && (<>
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-haspopup="menu"
          className="inline-flex items-center gap-2 rounded-[6px] border border-hairline bg-canvas px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-ink/40 hover:bg-well focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-signal"
        >
          <Users className="h-3.5 w-3.5 text-amber-signal" />
          <span>
            {isZh
              ? `切换主体视角（三层 / ${PERSONAS.length}）`
              : `Switch Principal (3-Tier / ${PERSONAS.length})`}
          </span>
          <ChevronDown
            className={cn(
              'h-3.5 w-3.5 text-slate-muted transition-transform duration-150',
              open && 'rotate-180',
            )}
          />
        </button>

        {open && (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={() => setOpen(false)}
              aria-hidden="true"
            />
            <div
              role="menu"
              aria-label={isZh ? '切换三层主体与角色视角' : 'Switch 3-tier principal and role'}
              className="absolute right-0 top-full z-50 mt-2 w-[340px] max-w-[92vw] rounded-[10px] border border-hairline bg-paper p-2 shadow-[0_12px_32px_rgba(20,20,22,0.14)] sm:w-[540px]"
            >
              <div className="mb-1.5 flex items-center justify-between border-b border-hairline px-2.5 pb-2 pt-1">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-muted">
                  {isZh
                    ? '三层主体与角色视角 · 11 登录 + 3 外部/系统 + 1 平台运维'
                    : '3-Tier Principals · 11 Login + 3 External/Agent + 1 Platform'}
                </span>
              </div>
              <div className="max-h-[65vh] space-y-3 overflow-y-auto px-1 py-1">
                {TIER_GROUPS.map((tier) => {
                  const members = PERSONAS.filter((p) => p.tier === tier.id);
                  return (
                    <div key={tier.id}>
                      <div className="mb-1.5 px-2">
                        <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ink">
                          {isZh ? tier.labelZh : tier.labelEn}
                        </div>
                        <div className="text-[11px] text-slate-muted">
                          {isZh ? tier.descZh : tier.descEn}
                        </div>
                      </div>
                      <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                        {members.map((p) => {
                          const active = p.id === personaId;
                          return (
                            <button
                              key={p.id}
                              type="button"
                              role="menuitem"
                              onClick={() => handleSelect(p.id, p.defaultRoute)}
                              className={cn(
                                'flex items-start justify-between gap-2 rounded-[6px] border px-2.5 py-2 text-left transition-colors',
                                active
                                  ? 'border-amber-signal/60 bg-amber-signal/5'
                                  : 'border-transparent hover:border-hairline hover:bg-well/70',
                              )}
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', p.dotClass)} />
                                  <span className="font-mono text-[10px] font-semibold text-slate-muted">
                                    {p.code}
                                  </span>
                                  <span className="truncate text-xs font-semibold text-ink">
                                    {isZh ? p.roleZh : p.roleEn}
                                  </span>
                                </div>
                                <div className="mt-0.5 truncate text-[11px] text-slate-muted">
                                  {p.name} · {isZh ? p.portalZh : p.portalEn}
                                </div>
                              </div>
                              {active && (
                                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-signal" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
        </>)}
      </div>
      <AuthLoginModal />
    </div>
  );
};
