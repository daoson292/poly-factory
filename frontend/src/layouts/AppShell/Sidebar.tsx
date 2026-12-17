import React from 'react';
import { X, ShieldCheck, Wrench } from 'lucide-react';
import { cx } from '@/ui/cx';
import { Avatar } from '@/ui/Avatar';
import { WORKSPACE_NAV_GROUPS } from './nav';
import styles from './AppShell.module.css';

export interface SidebarProps {
  currentUser?: {
    fullName: string;
    role: string;
    currentLevel?: number;
    status?: string;
    avatarUrl?: string;
  };
  activeKey: string;
  onNavigate: (key: string) => void;
  onOpenAdmin?: () => void;
  isOpenOnMobile?: boolean;
  onCloseMobile?: () => void;
  roomName?: string;
  roomStatus?: string;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentUser,
  activeKey,
  onNavigate,
  onOpenAdmin,
  isOpenOnMobile = false,
  onCloseMobile,
  roomName = 'Xưởng P407',
  roomStatus = 'OPEN',
}) => {
  const isAlumni = currentUser?.status === 'ALUMNI';
  const isRoomOpen = roomStatus === 'OPEN';

  return (
    <aside
      className={cx(styles.sidebar, isOpenOnMobile && styles.sidebarOpen)}
      aria-label="Thanh điều hướng chính"
    >
      {/* Brand */}
      <div className={styles.brand}>
        <div className={styles.brandMark} aria-hidden="true">
          PF
        </div>
        <div>
          <div className={styles.brandName}>PolyFactory</div>
          <div className={styles.brandSub}>Xưởng Thực Chiến</div>
        </div>
        <button
          type="button"
          className={styles.sidebarClose}
          onClick={onCloseMobile}
          aria-label="Đóng menu điều hướng"
        >
          <X size={18} strokeWidth={2} />
        </button>
      </div>

      {/* Workspace Room Card */}
      <div className={styles.workspace} role="region" aria-label="Thông tin phòng xưởng">
        <div className={styles.workspaceIcon} aria-hidden="true">
          <Wrench size={16} strokeWidth={2} />
        </div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div className={styles.workspaceName}>{roomName}</div>
          <div className={styles.workspaceMeta}>
            <span
              className={styles.statusDot}
              style={{
                background: isRoomOpen ? 'var(--pf-success)' : 'var(--pf-text-faint)',
                boxShadow: isRoomOpen ? '0 0 0 3px var(--pf-success-soft)' : 'none',
              }}
              aria-hidden="true"
            />
            <span>{isRoomOpen ? 'Đang mở cửa' : 'Đang đóng cửa'}</span>
          </div>
        </div>
      </div>

      {/* Alumni Banner if applicable */}
      {isAlumni && (
        <div
          style={{
            padding: '8px 10px',
            marginBottom: '12px',
            borderRadius: 'var(--pf-radius-control)',
            background: 'var(--pf-warning-soft)',
            border: '1px solid var(--pf-warning)',
            fontSize: '11px',
            color: 'var(--pf-text)',
            lineHeight: 1.35,
          }}
        >
          <strong>Cựu thành viên</strong>: Chế độ chỉ đọc dữ liệu lưu trữ.
        </div>
      )}

      {/* Nav List */}
      <nav className={styles.navScroll}>
        {WORKSPACE_NAV_GROUPS.map((group) => (
          <div key={group.label} className={styles.navGroup}>
            <div className={styles.navGroupLabel}>{group.label}</div>
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = activeKey === item.key;

              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    onNavigate(item.key);
                    if (onCloseMobile) onCloseMobile();
                  }}
                  className={cx(styles.navItem, isActive && styles.navItemActive)}
                  aria-current={isActive ? 'page' : undefined}
                >
                  <span className={styles.navItemIcon}>
                    <Icon size={16} />
                  </span>
                  <span>{item.label}</span>

                  {item.badge !== undefined && (
                    <span className={styles.navBadge}>{item.badge}</span>
                  )}
                  {item.count !== undefined && (
                    <span className={styles.navCount}>{item.count}</span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Sidebar Footer */}
      <div className={styles.sidebarBottom}>
        {onOpenAdmin && (
          <button
            type="button"
            className={styles.adminBtn}
            onClick={() => {
              onOpenAdmin();
              if (onCloseMobile) onCloseMobile();
            }}
          >
            <ShieldCheck size={16} className={styles.adminIcon} strokeWidth={2} />
            <span>Admin Portal</span>
          </button>
        )}

        {currentUser && (
          <button
            type="button"
            className={styles.userCard}
            onClick={() => {
              onNavigate('profile');
              if (onCloseMobile) onCloseMobile();
            }}
            title="Xem hồ sơ & thành tích"
          >
            <Avatar
              name={currentUser.fullName}
              src={currentUser.avatarUrl}
              size="md"
            />
            <div className={styles.userInfo}>
              <div className={styles.userName}>{currentUser.fullName}</div>
              <div className={styles.userRole}>
                Lv.{currentUser.currentLevel || 1} • {currentUser.role}
              </div>
            </div>
          </button>
        )}
      </div>
    </aside>
  );
};
