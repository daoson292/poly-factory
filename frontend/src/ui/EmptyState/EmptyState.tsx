import React from 'react';
import { PackageOpen } from 'lucide-react';
import { cx } from '@/ui/cx';
import styles from './EmptyState.module.css';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  icon = <PackageOpen size={24} />,
  title,
  description,
  actions,
  className,
}: EmptyStateProps) {
  return (
    <div className={cx(styles.emptyState, className)}>
      <div className={styles.iconWrapper} aria-hidden="true">
        {icon}
      </div>
      <h3 className={styles.title}>{title}</h3>
      {description && <p className={styles.description}>{description}</p>}
      {actions && <div className={styles.actions}>{actions}</div>}
    </div>
  );
}

export default EmptyState;
