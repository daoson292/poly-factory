import React from 'react';
import { cx } from '@/ui/cx';
import styles from './Button.module.css';

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'ghost' | 'secondary';
  children: React.ReactNode;
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, size = 'md', variant = 'ghost', className, children, type = 'button', ...rest },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={cx(
        styles.iconButton,
        variant === 'secondary' && styles.iconButtonSecondary,
        size === 'sm' && styles.iconButtonSm,
        size === 'lg' && styles.iconButtonLg,
        className
      )}
      {...rest}
    >
      {children}
    </button>
  );
});
