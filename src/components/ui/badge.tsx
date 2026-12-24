import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[4px] px-2 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wider',
  {
    variants: {
      tone: {
        neutral:
          'border border-hairline bg-well text-ink dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200',
        moss:
          'border border-moss/25 bg-moss-bg text-moss dark:border-moss/40 dark:bg-moss/20 dark:text-emerald-300',
        amber:
          'border border-amber-signal/30 bg-amber-tint text-amber-signal dark:border-amber-signal/40 dark:bg-amber-signal/20 dark:text-amber-300',
        crimson:
          'border border-crimson/25 bg-crimson-bg text-crimson dark:border-crimson/40 dark:bg-crimson/20 dark:text-red-300',
        rail:
          'bg-rail text-white dark:bg-zinc-100 dark:text-rail',
      },
    },
    defaultVariants: {
      tone: 'neutral',
    },
  },
);

export interface BadgeProps
  extends Readonly<React.HTMLAttributes<HTMLSpanElement>>,
    VariantProps<typeof badgeVariants> {}

export const Badge: React.FC<BadgeProps> = ({ className, tone, ...props }) => {
  return <span className={cn(badgeVariants({ tone, className }))} {...props} />;
};
