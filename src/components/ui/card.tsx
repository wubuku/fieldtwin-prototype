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
