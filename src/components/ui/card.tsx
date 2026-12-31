import * as React from 'react';
import { cn } from '@/lib/utils';

export interface CardProps extends Readonly<React.HTMLAttributes<HTMLDivElement>> {
  readonly recessed?: boolean;
}

export const Card: React.FC<CardProps> = ({
  className,
  recessed = false,
  ...props
}) => {
  return (
    <div
      className={cn(
        'rounded-[10px] border border-hairline shadow-panel transition-colors dark:border-zinc-800',
        recessed
          ? 'bg-well/75 dark:bg-zinc-900/60'
          : 'bg-paper dark:bg-zinc-950',
        className,
      )}
      {...props}
    />
  );
};

export const CardHeader: React.FC<Readonly<React.HTMLAttributes<HTMLDivElement>>> = ({
  className,
  ...props
}) => <div className={cn('px-5 pt-4 pb-2', className)} {...props} />;

export const CardContent: React.FC<Readonly<React.HTMLAttributes<HTMLDivElement>>> = ({
  className,
  ...props
}) => <div className={cn('px-5 pb-4', className)} {...props} />;
