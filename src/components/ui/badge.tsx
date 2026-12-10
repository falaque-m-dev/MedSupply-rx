import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold', {
  variants: {
    tone: {
      neutral: 'bg-muted text-foreground',
      critical: 'bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-300',
      warning: 'bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-300',
      success: 'bg-green-100 text-green-800 dark:bg-green-500/20 dark:text-green-300',
      brand: 'bg-teal-100 text-teal-900 dark:bg-teal-500/20 dark:text-teal-200',
    },
  },
  defaultVariants: { tone: 'neutral' },
});

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
