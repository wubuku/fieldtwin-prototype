import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[6px] text-sm font-medium transition-all duration-150 ease-spring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-signal focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-45 active:translate-y-[1px]',
  {
    variants: {
      variant: {
        primary:
          'bg-rail text-white hover:bg-ink dark:bg-paper dark:text-rail dark:hover:bg-well',
        amber:
          'bg-amber-signal text-white hover:bg-[#a64f00] dark:bg-amber-signal dark:text-white',
        secondary:
          'border border-hairline bg-paper text-ink hover:bg-well/70 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100',
        ghost:
          'text-slate-muted hover:bg-well/70 hover:text-ink dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100',
        danger:
          'bg-crimson text-white hover:bg-[#991b1b] dark:bg-crimson dark:text-white',
      },
      size: {
        sm: 'h-8 px-3 text-xs',
        md: 'h-9 px-4 text-sm',
        lg: 'h-11 px-5 text-sm',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
);

export interface ButtonProps
  extends Readonly<React.ButtonHTMLAttributes<HTMLButtonElement>>,
    VariantProps<typeof buttonVariants> {}

export const Button: React.FC<ButtonProps> = ({
  className,
  variant,
  size,
  type = 'button',
  ...props
}) => {
  return (
    <button
      type={type}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
};
