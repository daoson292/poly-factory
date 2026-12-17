import React, { useEffect, useRef } from 'react';
import { Bell, AlertTriangle, AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { cx } from '@/ui/cx';
import styles from './NotificationCenter.module.css';

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'urgent' | 'success';
  createdAt: string;
  isRead: boolean;
  actionUrl?: string;
}

export interface NotificationCenterProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: NotificationItem[];
  onMarkAsRead: (id: string) => void;
  onMarkAllAsRead: () => void;
  onViewAll?: () => void;
}

export const NotificationCenter: React.FC<NotificationCenterProps> = ({
  isOpen,
  onClose,
  notifications,
  onMarkAsRead,
  onMarkAllAsRead,
  onViewAll,
}) => {
  const popoverRef = useRef<HTMLDivElement>(null);

  // Close on Escape or click outside
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const getIcon = (type: NotificationItem['type']) => {
    switch (type) {
      case 'urgent':
      case 'warning':
        return <AlertTriangle size={15} strokeWidth={1.8} />;
      case 'success':
        return <CheckCircle2 size={15} strokeWidth={1.8} />;
      case 'info':
      default:
        return <Info size={15} strokeWidth={1.8} />;
    }
  };

  return (
    <div
      ref={popoverRef}
      className={styles.popover}
      role="region"
      aria-label="Trung tâm thông báo"
    >
      <div className={styles.header}>
        <h3 className={styles.title}>Thông báo</h3>
        {unreadCount > 0 && (
          <span className={styles.unreadBadge}>{unreadCount} mới</span>
        )}
        <div className={styles.headerActions}>
          {unreadCount > 0 && (
            <button
              type="button"
              className={styles.markAllBtn}
              onClick={onMarkAllAsRead}
            >
              Đã đọc tất cả
            </button>
          )}
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Đóng thông báo"
          >
            <X size={15} strokeWidth={1.8} />
          </button>
        </div>
      </div>

      <div className={styles.list}>
        {notifications.length === 0 ? (
          <div className={styles.emptyState}>
            Không có thông báo mới nào.
          </div>
        ) : (
          notifications.map((item) => (
            <button
              key={item.id}
              type="button"
              className={cx(styles.item, !item.isRead && styles.unread)}
              onClick={() => {
                if (!item.isRead) {
                  onMarkAsRead(item.id);
                }
              }}
            >
              <span
                className={cx(styles.itemIcon, styles[item.type])}
                aria-hidden="true"
              >
                {getIcon(item.type)}
              </span>
              <div className={styles.itemBody}>
                <div className={styles.itemTitle}>{item.title}</div>
                <div className={styles.itemMessage}>{item.message}</div>
                <div className={styles.itemMeta}>
                  <span>{item.createdAt}</span>
                  {!item.isRead && <span className={styles.unreadDot} />}
                </div>
              </div>
            </button>
          ))
        )}
      </div>

      <div className={styles.footer}>
        <button
          type="button"
          className={styles.footerBtn}
          onClick={() => {
            onViewAll?.();
            onClose();
          }}
        >
          Xem tất cả thông báo
        </button>
      </div>
    </div>
  );
};

export default NotificationCenter;
