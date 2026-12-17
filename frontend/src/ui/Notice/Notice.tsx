import React from 'react';
import { Bell, AlertTriangle, AlertCircle, Info, X } from 'lucide-react';
import { cx } from '@/ui/cx';
import styles from './Notice.module.css';

export type NoticeVariant = 'accent' | 'warning' | 'danger' | 'info';

export interface NoticeAction {
  label: string;
  onClick?: () => void;
  href?: string;
}

export interface NoticeProps {
  id?: string;
  variant?: NoticeVariant;
  icon?: React.ReactNode;
  lead?: string;
  children?: React.ReactNode;
  action?: NoticeAction;
  acknowledgeLabel?: string;
  onAcknowledge?: () => void;
  onDismiss?: () => void;
  className?: string;
}

export const Notice: React.FC<NoticeProps> = ({
  id,
  variant = 'accent',
  icon,
  lead,
  children,
  action,
  acknowledgeLabel = 'Đã đọc',
  onAcknowledge,
  onDismiss,
  className,
}) => {
  const getDefaultIcon = () => {
    switch (variant) {
      case 'warning':
        return <AlertTriangle size={14} strokeWidth={1.8} />;
      case 'danger':
        return <AlertCircle size={14} strokeWidth={1.8} />;
      case 'info':
        return <Info size={14} strokeWidth={1.8} />;
      case 'accent':
      default:
        return <Bell size={14} strokeWidth={1.8} />;
    }
  };

  const handleActionClick = (e: React.MouseEvent) => {
    if (action?.onClick) {
      e.preventDefault();
      action.onClick();
    }
  };

  return (
    <div
      id={id}
      role="region"
      aria-label="Thông báo hệ thống"
      className={cx(styles.notice, styles[variant], className)}
    >
      <span className={styles.iconWrapper} aria-hidden="true">
        {icon || getDefaultIcon()}
      </span>

      <div className={styles.content}>
        {lead && <strong>{lead} </strong>}
        {children}
        {action && (
          <button
            type="button"
            className={styles.actionLink}
            onClick={handleActionClick}
          >
            {action.label} <span aria-hidden="true">→</span>
          </button>
        )}
      </div>

      {onAcknowledge && (
        <button
          type="button"
          className={styles.acknowledgeBtn}
          onClick={onAcknowledge}
        >
          {acknowledgeLabel}
        </button>
      )}

      {onDismiss && (
        <button
          type="button"
          className={styles.dismissBtn}
          onClick={onDismiss}
          aria-label="Đóng thông báo"
        >
          <X size={15} strokeWidth={1.8} />
        </button>
      )}
    </div>
  );
};

export default Notice;
