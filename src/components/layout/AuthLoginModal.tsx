import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, LogOut, ShieldCheck, AlertTriangle, X, UserCheck } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { usePersona } from '@/context/PersonaContext';
import { useLocale } from '@/i18n/LocaleContext';
import { fieldtwinApi, type DemoAccountSummary } from '@/api/fieldtwinApi';
import { getPersonaById } from '@/data/personas';

const DEMO_DEFAULT_PW = 'FieldTwin#2026';

export const AuthLoginModal: React.FC = () => {
  const { user, isJwtAuthenticated, authModalOpen, setAuthModalOpen, login, logout } = useAuth();
  const { setPersonaId } = usePersona();
  const { locale } = useLocale();
  const navigate = useNavigate();
  const isZh = locale === 'zh';

  const [username, setUsername] = React.useState('warranty.ops@blueforce.example');
  const [password, setPassword] = React.useState(DEMO_DEFAULT_PW);
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [errorCode, setErrorCode] = React.useState<string | null>(null);
  const [demoAccounts, setDemoAccounts] = React.useState<DemoAccountSummary[]>([]);

  React.useEffect(() => {
    if (!authModalOpen) return;
    setErrorMsg(null);
    setErrorCode(null);
    let cancelled = false;
    void fieldtwinApi.listDemoAccounts().then((res) => {
      if (!cancelled && res.ok && res.data?.accounts) {
        setDemoAccounts(res.data.accounts);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [authModalOpen]);

  if (!authModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setErrorCode(null);
    const result = await login(username.trim(), password);
    setSubmitting(false);
    if (!result.ok) {
      setErrorCode(result.errorCode ?? 'LOGIN_FAILED');
      setErrorMsg(result.message ?? (isZh ? '登录失败，请检查账号状态与密码' : 'Login failed.'));
      return;
    }
    if (result.personaId) {
      setPersonaId(result.personaId);
      const target = getPersonaById(result.personaId);
      navigate(target.defaultRoute);
    }
    setAuthModalOpen(false);
  };

  const handleLogout = async () => {
    await logout();
    setAuthModalOpen(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={isZh ? 'FieldTwin 账密 JWT 登录' : 'FieldTwin JWT Sign In'}
      data-testid="auth-login-modal"
    >
      <div className="w-full max-w-md rounded-[12px] border border-hairline bg-paper p-5 shadow-[0_20px_50px_rgba(20,20,22,0.22)]">
        <div className="flex items-start justify-between gap-3 border-b border-hairline pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-rail text-white">
              <KeyRound className="h-4 w-4 text-amber-signal" />
            </div>
            <div>
              <h2 className="font-display text-sm font-semibold text-ink">
                {isZh ? '真实账密认证（HS256 JWT Bearer）' : 'Credential Sign-In (HS256 JWT Bearer)'}
              </h2>
              <p className="text-[11px] text-slate-muted">
                {isZh
                  ? '直连 PG16 user_logins 五态表与 PBKDF2 密码哈希校验'
                  : 'Verified against PG16 user_logins 5-state lifecycle & PBKDF2 hash'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAuthModalOpen(false)}
            className="rounded-[6px] p-1 text-slate-muted hover:bg-well hover:text-ink"
            aria-label={isZh ? '关闭登录窗口' : 'Close sign-in modal'}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {isJwtAuthenticated && user ? (
          <div className="mt-4 space-y-3" data-testid="auth-session-card">
            <div className="rounded-[8px] border border-emerald-600/30 bg-emerald-500/5 p-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700">
                <ShieldCheck className="h-4 w-4" />
                <span>{isZh ? '已通过 JWT Bearer 实时认证' : 'Authenticated via JWT Bearer'}</span>
              </div>
              <dl className="mt-2 grid grid-cols-2 gap-1.5 font-mono text-[11px] text-ink">
                <dt className="text-slate-muted">Username</dt>
                <dd className="truncate font-semibold">{user.username}</dd>
                <dt className="text-slate-muted">Login ID</dt>
                <dd>{user.userLoginId}</dd>
                <dt className="text-slate-muted">Tenant / Role</dt>
                <dd>
                  {user.tenantId} · {user.personaId.toUpperCase()}
                </dd>
              </dl>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              data-testid="auth-logout-btn"
              className="inline-flex w-full items-center justify-center gap-2 rounded-[6px] border border-rose-600/40 bg-rose-600/10 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-600/15"
            >
              <LogOut className="h-3.5 w-3.5" />
              {isZh ? '注销并吊销当前 JWT（POST /api/v1/auth/logout）' : 'Sign Out & Revoke JWT'}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-ink" htmlFor="ft-auth-username">
                {isZh ? '账号（user_logins.username）' : 'Username (user_logins.username)'}
              </label>
              <input
                id="ft-auth-username"
                data-testid="auth-username-input"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                className="w-full rounded-[6px] border border-hairline bg-canvas px-3 py-2 font-mono text-xs text-ink focus:border-amber-signal focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-ink" htmlFor="ft-auth-password">
                {isZh ? '密码（PBKDF2-HMAC-SHA256 校验）' : 'Password (PBKDF2-HMAC-SHA256)'}
              </label>
              <input
                id="ft-auth-password"
                data-testid="auth-password-input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full rounded-[6px] border border-hairline bg-canvas px-3 py-2 font-mono text-xs text-ink focus:border-amber-signal focus:outline-none"
              />
            </div>

            {errorMsg && (
              <div
                data-testid="auth-error-banner"
                className="flex items-start gap-2 rounded-[6px] border border-rose-600/35 bg-rose-500/10 p-2.5 text-[11px] text-rose-700"
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <div>
                  <div className="font-mono font-semibold">{errorCode}</div>
                  <div>{errorMsg}</div>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              data-testid="auth-submit-btn"
              className="inline-flex w-full items-center justify-center gap-2 rounded-[6px] bg-rail px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-ink disabled:opacity-60"
            >
              <UserCheck className="h-3.5 w-3.5 text-amber-signal" />
              {submitting
                ? isZh
                  ? '正在校验凭据…'
                  : 'Verifying credentials…'
                : isZh
                  ? '登录并签发 JWT（POST /api/v1/auth/login）'
                  : 'Sign In & Issue JWT'}
            </button>

            {demoAccounts.length > 0 && (
              <div className="border-t border-hairline pt-3">
                <div className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-muted">
                  {isZh
                    ? 'PG16 预置测试账号（点击填入，仍走真实密码校验）'
                    : 'Seeded PG16 Accounts (Click to Fill, Real Auth)'}
                </div>
                <div className="grid max-h-36 grid-cols-1 gap-1 overflow-y-auto">
                  {demoAccounts.map((acc) => (
                    <button
                      key={acc.userLoginId}
                      type="button"
                      data-testid={`auth-quickfill-${acc.userLoginId}`}
                      onClick={() => {
                        setUsername(acc.username);
                        setPassword(DEMO_DEFAULT_PW);
                        setErrorMsg(null);
                      }}
                      className="flex items-center justify-between rounded-[5px] border border-hairline bg-canvas px-2 py-1 text-left font-mono text-[10px] hover:border-amber-signal/60 hover:bg-well"
                    >
                      <span className="truncate text-ink">{acc.username}</span>
                      <span className="ml-2 shrink-0 text-slate-muted">
                        {acc.personaId.toUpperCase()} · {acc.status}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </form>
        )}
      </div>
    </div>
  );
};
