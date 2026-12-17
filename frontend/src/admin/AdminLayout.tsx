import React from 'react';
import styles from './AdminLayout.module.css';
import {
  Server,
  Terminal,
  Users,
  Network,
  Palette,
  FileText,
  ShieldCheck
} from 'lucide-react';

interface AdminLayoutProps {
  adminRole: 'SUPER_ADMIN' | 'ADMIN' | 'VIEWER';
  activeSection: string;
  onNavigate: (section: string) => void;
  children: React.ReactNode;
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({
  adminRole,
  activeSection,
  onNavigate,
  children
}) => {
  const sections = [
    { key: 'dashboard', label: 'Giám Sát Phần Cứng', Icon: Server },
    { key: 'console', label: 'PolyFactory Console', Icon: Terminal },
    { key: 'users', label: 'Quản Lý Whitelist & EXP', Icon: Users },
    { key: 'polyperms', label: 'Cây Quyền PolyPerms', Icon: Network },
    { key: 'cosmetics', label: 'Kho Vật Phẩm Trang Trí', Icon: Palette },
    { key: 'audit', label: 'Nhật Ký Kiểm Toán (Audit)', Icon: FileText }
  ];

  return (
    <div className={styles.adminContainer} data-mode="admin" data-density="compact">
      {/* Admin Sidebar */}
      <aside className={styles.sidebar}>
        <div className={styles.sidebarHeader}>
          <div className={styles.brandRow}>
            <div className={styles.brandIcon}>
              <ShieldCheck size={20} strokeWidth={1.8} />
            </div>
            <h2 className={styles.brandTitle}>PolyFactory Admin</h2>
          </div>
          <div className={styles.roleBadgeRow}>
            <span className={styles.roleBadge}>
              Vai trò: {adminRole}
            </span>
          </div>
        </div>

        <nav className={styles.nav}>
          {sections.map((sec) => {
            const Icon = sec.Icon;
            const isActive = activeSection === sec.key;
            return (
              <button
                key={sec.key}
                onClick={() => onNavigate(sec.key)}
                className={`${styles.navItem} ${isActive ? styles.navItemActive : ''}`}
              >
                <Icon size={16} strokeWidth={1.8} />
                <span>{sec.label}</span>
              </button>
            );
          })}
        </nav>

        <div className={styles.sidebarFooter}>
          Hệ thống bảo mật 3 cấp độ • v2.2.0
        </div>
      </aside>

      {/* Admin Content Area */}
      <main className={styles.mainContent}>
        {children}
      </main>
    </div>
  );
};
