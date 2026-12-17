import React from 'react';
import { cx } from '@/ui/cx';
import styles from './Avatar.module.css';

export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
export type AvatarTone = 'primary' | 'blue' | 'green' | 'violet' | 'amber';

export interface AvatarProps extends React.HTMLAttributes<HTMLDivElement> {
  src?: string;
  alt?: string;
  name?: string;
  initials?: string;
  size?: AvatarSize;
  tone?: AvatarTone;
  ring?: boolean;
}

const sizeClass: Record<AvatarSize, string> = {
  xs: styles.xs,
  sm: styles.sm,
  md: styles.md,
  lg: styles.lg,
  xl: styles.xl,
  '2xl': styles.xxl,
};

function resolveInitials(name?: string, initials?: string): string {
  if (initials) return initials;
  if (!name) return 'PF';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function Avatar({
  src,
  alt = '',
  name,
  initials,
  size = 'md',
  tone = 'primary',
  ring = false,
  className,
  ...rest
}: AvatarProps) {
  const displayInitials = resolveInitials(name, initials);
  const displayAlt = alt || name || initials || 'Avatar';

  return (
    <div
      className={cx(
        styles.avatar,
        sizeClass[size],
        tone !== 'primary' && styles[tone],
        ring && styles.ring,
        className
      )}
      aria-label={displayAlt}
      {...rest}
    >
      {src ? (
        <img src={src} alt={displayAlt} className={styles.image} />
      ) : (
        <span className={styles.initials}>{displayInitials}</span>
      )}
    </div>
  );
}
