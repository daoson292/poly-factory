import React from 'react';
import { Menu, Search, Bell, Sun, Moon } from 'lucide-react';
import { useTheme } from '@/providers/ThemeProvider';
import { Avatar } from '@/ui/Avatar';
import { IconButton } from '@/ui/Button';
import { NotificationCenter, NotificationItem } from '@/ui/NotificationCenter';
import { WORKSPACE_NAV_GROUPS } from './nav';
import styles from './AppShell.module.css';

export interface TopbarProps {
  onOpenMobileMenu?: () => void;
  activeKey: string;
  onSearchClick?: () => void;
  unreadCount?: number;
  onNotificationsClick?: () => void;
  isNotificationsOpen?: boolean;
  onCloseNotifications?: () => void;
  notifications?: NotificationItem[];
  onMarkAsRead?: (id: string) => void;
  onMarkAllAsRead?: () => void;
  onViewAllNotifications?: () => void;
  currentUser?: {
    fullName: string;
    avatarUrl?: string;
  };
}

export const Topbar: React.FC<TopbarProps> = ({
  onOpenMobileMenu,
  activeKey,
  onSearchClick,
  unreadCount = 2,
  onNotificationsClick,
  isNotificationsOpen = false,
  onCloseNotifications,
  notifications,
  onMarkAsRead,
  onMarkAllAsRead,
  onViewAllNotifications,
  currentUser,
}) => {
  const { theme, toggleTheme } = useTheme();

  // Find active label for breadcrumb
  let activeLabel = 'Tổng quan';
  for (const group of WORKSPACE_NAV_GROUPS) {
    const found = group.items.find((i) => i.key === activeKey);
    if (found) {
      activeLabel = found.label;
      break;
    }
  }

  return (
    <header className={styles.topbar} role="banner">
      {/* Mobile Menu Trigger */}
      <IconButton
        label="Mở danh mục điều hướng"
        variant="ghost"
        size="sm"
        className={styles.mobileMenuBtn}
        onClick={onOpenMobileMenu}
      >
        <Menu size={20} />
      </IconButton>

      {/* Breadcrumb */}
      <nav className={styles.breadcrumb} aria-label="Đường dẫn trang">
        <span>PolyFactory</span>
        <span aria-hidden="true" style={{ color: 'var(--pf-text-faint)' }}>
          /
        </span>
        <span className={styles.breadcrumbCurrent}>{activeLabel}</span>
      </nav>

      {/* Global Search Shortcut */}
      <div className={styles.topbarSearch}>
        <button
          type="button"
          className={styles.searchTrigger}
          onClick={onSearchClick}
          aria-label="Tìm kiếm hoặc mở bảng lệnh"
        >
          <Search size={15} aria-hidden="true" />
          <span className={styles.searchPlaceholder}>
            Tìm kiếm dự án, ca trực, bug...
          </span>
          <kbd className={styles.searchShortcut}>⌘K</kbd>
        </button>
      </div>

      {/* Actions */}
      <div className={styles.topbarActions}>
        <IconButton
          label={theme === 'dark' ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối'}
          variant="ghost"
          size="sm"
          onClick={toggleTheme}
        >
          {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
        </IconButton>

        <div style={{ position: 'relative' }}>
          <IconButton
            label={`Thông báo (${unreadCount} mới)`}
            variant="ghost"
            size="sm"
            onClick={onNotificationsClick}
          >
            <Bell size={17} />
          </IconButton>
          {unreadCount > 0 && (
            <span
              style={{
                position: 'absolute',
                top: 6,
                right: 6,
                width: 7,
                height: 7,
                borderRadius: '50%',
                background: 'var(--pf-primary)',
                boxShadow: '0 0 0 2px var(--pf-surface)',
                pointerEvents: 'none',
              }}
              aria-hidden="true"
            />
          )}

          {isNotificationsOpen && notifications && (
            <NotificationCenter
              isOpen={isNotificationsOpen}
              onClose={onCloseNotifications || (() => {})}
              notifications={notifications}
              onMarkAsRead={onMarkAsRead || (() => {})}
              onMarkAllAsRead={onMarkAllAsRead || (() => {})}
              onViewAll={onViewAllNotifications}
            />
          )}
        </div>

        {currentUser && (
          <Avatar
            name={currentUser.fullName}
            src={currentUser.avatarUrl}
            size="sm"
          />
        )}
      </div>
    </header>
  );
};
