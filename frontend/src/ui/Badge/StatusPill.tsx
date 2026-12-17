import React from 'react';
import { cx } from '@/ui/cx';
import styles from './Badge.module.css';

export type StatusTone = 'neutral' | 'success' | 'warning' | 'danger' | 'primary' | 'violet';

export interface StatusPillProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: StatusTone;
  pulse?: boolean;
}

const dotToneClass: Record<StatusTone, string> = {
  neutral: '',
  success: styles.dotSuccess,
  warning: styles.dotWarning,
  danger: styles.dotDanger,
  primary: styles.dotPrimary,
  violet: styles.dotViolet,
};

export function StatusPill({
  tone = 'neutral',
  pulse = false,
  className,
  children,
  ...rest
}: StatusPillProps) {
  return (
    <span className={cx(styles.statusPill, className)} {...rest}>
      <span
        className={cx(styles.dot, dotToneClass[tone], pulse && styles.pulse)}
        aria-hidden="true"
      />
      <span>{children}</span>
    </span>
  );
}

export default StatusPill;
