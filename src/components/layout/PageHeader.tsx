import * as React from 'react';

export interface PageHeaderProps {
  readonly eyebrow?: string;
  readonly title: string;
  readonly description?: string;
  readonly desc?: string;
  readonly actions?: React.ReactNode;
  readonly action?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  eyebrow,
  title,
  description,
  desc,
  actions,
  action,
}) => {
  const subtitle = description ?? desc;
  const rightSlot = actions ?? action;
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b border-hairline pb-5 dark:border-zinc-800">
      <div className="max-w-3xl">
        {eyebrow && (
          <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-amber-signal">
            {eyebrow}
          </div>
        )}
        <h1 className="mt-1 font-display text-2xl font-semibold tracking-[-0.025em] text-ink dark:text-zinc-100">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1.5 text-sm leading-relaxed text-slate-muted dark:text-zinc-400">
            {subtitle}
          </p>
        )}
      </div>
      {rightSlot && <div className="flex flex-wrap items-center gap-2">{rightSlot}</div>}
    </div>
  );
};
