import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  LayoutGrid,
  Calendar,
  ScanLine,
  Folder,
  CheckSquare,
  Users,
  BarChart3,
  User,
  Plus,
  Bug,
  UserPlus,
} from 'lucide-react';
import { cx } from '@/ui/cx';
import { CommandMenu, CommandItem } from '@/ui/CommandMenu';
import { NotificationItem } from '@/ui/NotificationCenter';
import { useToast } from '@/ui/Toast';
import { Sidebar, SidebarProps } from './Sidebar';
import { Topbar } from './Topbar';
import { MobileNav } from './MobileNav';
import styles from './AppShell.module.css';

export interface AppShellProps {
  currentUser?: SidebarProps['currentUser'];
  activeKey: string;
  onNavigate: (key: string) => void;
  onOpenAdmin?: () => void;
  roomName?: string;
  roomStatus?: string;
  unreadCount?: number;
  onNotificationsClick?: () => void;
  onSearchClick?: () => void;
  onScanClick?: () => void;
  children: React.ReactNode;
}

const DEFAULT_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'notif-1',
    title: 'Cập nhật hệ thống v2.2.0',
    message: 'Phân hệ kiểm thử M17 và chế độ tự hành overnight đã được bật.',
    type: 'warning',
    createdAt: '10 phút trước',
    isRead: false,
  },
  {
    id: 'notif-2',
    title: 'BUG-02 đang chờ bạn xác minh',
    message: 'Dự án PolyFactory · Kiểm thử M17.',
    type: 'urgent',
    createdAt: '1 giờ trước',
    isRead: false,
  },
  {
    id: 'notif-3',
    title: 'Nhiệm vụ “Đăng ký ca trực” hoàn thành',
    message: 'Bạn nhận được +10 EXP từ Ban chủ nhiệm xưởng.',
    type: 'success',
    createdAt: '2 giờ trước',
    isRead: false,
  },
];

export const AppShell: React.FC<AppShellProps> = ({
  currentUser,
  activeKey,
  onNavigate,
  onOpenAdmin,
  roomName,
  roomStatus,
  unreadCount: customUnreadCount,
  onNotificationsClick,
  onSearchClick,
  onScanClick,
  children,
}) => {
  const toast = useToast();
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isCommandMenuOpen, setIsCommandMenuOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>(DEFAULT_NOTIFICATIONS);

  const unreadCount = customUnreadCount !== undefined
    ? customUnreadCount
    : notifications.filter((n) => !n.isRead).length;

  const handleMarkAsRead = useCallback((id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
  }, []);

  const handleMarkAllAsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    toast.info('Đã đánh dấu tất cả thông báo là đã đọc.');
  }, [toast]);

  // Global Keyboard Shortcuts (Ctrl+K / Cmd+K, /, Escape)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Toggle Command Palette with Ctrl+K or Cmd+K
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandMenuOpen((prev) => !prev);
        setIsNotificationsOpen(false);
      } else if (
        e.key === '/' &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)
      ) {
        e.preventDefault();
        setIsCommandMenuOpen(true);
        setIsNotificationsOpen(false);
      } else if (e.key === 'Escape') {
        if (isMobileOpen) setIsMobileOpen(false);
        if (isNotificationsOpen) setIsNotificationsOpen(false);
        if (isCommandMenuOpen) setIsCommandMenuOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileOpen, isNotificationsOpen, isCommandMenuOpen]);

  // Command items
  const commandItems: CommandItem[] = useMemo(() => [
    {
      id: 'cmd-nav-dashboard',
      label: 'Tổng quan',
      category: 'Navigation',
      shortcut: 'G D',
      subtitle: 'Bảng điều khiển hôm nay',
      icon: <LayoutGrid size={15} strokeWidth={1.8} />,
      onSelect: () => onNavigate('dashboard'),
    },
    {
      id: 'cmd-nav-schedule',
      label: 'Ca trực',
      category: 'Navigation',
      shortcut: 'G C',
      subtitle: 'Lịch 6 ca trực tuần 45',
      icon: <Calendar size={15} strokeWidth={1.8} />,
      onSelect: () => onNavigate('dashboard'),
    },
    {
      id: 'cmd-nav-attendance',
      label: 'Điểm danh',
      category: 'Navigation',
      shortcut: 'G A',
      subtitle: 'Quét QR và kiểm tra GPS ca trực',
      icon: <ScanLine size={15} strokeWidth={1.8} />,
      onSelect: () => onNavigate('attendance'),
    },
    {
      id: 'cmd-nav-projects',
      label: 'Dự án',
      category: 'Navigation',
      shortcut: 'G P',
      subtitle: 'Danh sách đồ án thực chiến',
      icon: <Folder size={15} strokeWidth={1.8} />,
      onSelect: () => onNavigate('projects'),
    },
    {
      id: 'cmd-nav-testing',
      label: 'Kiểm thử',
      category: 'Navigation',
      shortcut: 'G T',
      subtitle: 'Phân hệ M17 và báo cáo Bug',
      icon: <CheckSquare size={15} strokeWidth={1.8} />,
      onSelect: () => onNavigate('training'),
    },
    {
      id: 'cmd-nav-profile',
      label: 'Hồ sơ cá nhân',
      category: 'Navigation',
      subtitle: 'Workshop ID Pass và thành tích',
      icon: <User size={15} strokeWidth={1.8} />,
      onSelect: () => onNavigate('profile'),
    },
    {
      id: 'cmd-nav-directory',
      label: 'Danh bạ xưởng',
      category: 'Navigation',
      subtitle: 'Thành viên và mentor xưởng P407',
      icon: <Users size={15} strokeWidth={1.8} />,
      onSelect: () => onNavigate('directory'),
    },
    {
      id: 'cmd-nav-reports',
      label: 'Báo cáo',
      category: 'Navigation',
      subtitle: 'Báo cáo chuyên cần và chất lượng',
      icon: <BarChart3 size={15} strokeWidth={1.8} />,
      onSelect: () => onNavigate('reports'),
    },
    {
      id: 'cmd-act-register-shift',
      label: 'Đăng ký ca trực',
      category: 'Action',
      shortcut: 'C',
      subtitle: 'Chọn ca còn trống trong tuần',
      icon: <Plus size={15} strokeWidth={1.8} />,
      onSelect: () => {
        onNavigate('dashboard');
        toast.info('Chọn ca còn trống để đăng ký');
      },
    },
    {
      id: 'cmd-act-report-bug',
      label: 'Báo cáo bug',
      category: 'Action',
      shortcut: 'B',
      subtitle: 'Gửi kèm minh chứng và bước tái hiện',
      icon: <Bug size={15} strokeWidth={1.8} />,
      onSelect: () => {
        onNavigate('projects');
        toast.info('Mở biểu mẫu báo cáo bug');
      },
    },
    {
      id: 'cmd-act-create-testcase',
      label: 'Tạo test case',
      category: 'Action',
      shortcut: 'T',
      subtitle: 'Soạn kịch bản kiểm thử mới',
      icon: <CheckSquare size={15} strokeWidth={1.8} />,
      onSelect: () => {
        onNavigate('training');
        toast.info('Mở kịch bản kiểm thử M17');
      },
    },
    {
      id: 'cmd-act-invite',
      label: 'Mời thành viên',
      category: 'Action',
      subtitle: 'Gửi lời mời tham gia xưởng P407',
      icon: <UserPlus size={15} strokeWidth={1.8} />,
      onSelect: () => {
        onNavigate('directory');
        toast.info('Mở danh bạ để thêm thành viên');
      },
    },
  ], [onNavigate, toast]);

  return (
    <div className={styles.shell}>
      {/* Mobile Drawer Backdrop */}
      <div
        className={cx(styles.sidebarScrim, isMobileOpen && styles.scrimOpen)}
        onClick={() => setIsMobileOpen(false)}
        aria-hidden="true"
      />

      {/* Main Sidebar */}
      <Sidebar
        currentUser={currentUser}
        activeKey={activeKey}
        onNavigate={(key) => {
          onNavigate(key);
          setIsMobileOpen(false);
        }}
        onOpenAdmin={onOpenAdmin}
        isOpenOnMobile={isMobileOpen}
        onCloseMobile={() => setIsMobileOpen(false)}
        roomName={roomName}
        roomStatus={roomStatus}
      />

      {/* Main Area */}
      <div className={styles.mainArea}>
        <Topbar
          activeKey={activeKey}
          currentUser={currentUser}
          unreadCount={unreadCount}
          onOpenMobileMenu={() => setIsMobileOpen(true)}
          onSearchClick={() => {
            setIsCommandMenuOpen(true);
            onSearchClick?.();
          }}
          onNotificationsClick={() => {
            setIsNotificationsOpen((prev) => !prev);
            onNotificationsClick?.();
          }}
          isNotificationsOpen={isNotificationsOpen}
          onCloseNotifications={() => setIsNotificationsOpen(false)}
          notifications={notifications}
          onMarkAsRead={handleMarkAsRead}
          onMarkAllAsRead={handleMarkAllAsRead}
          onViewAllNotifications={() => {
            setIsNotificationsOpen(false);
            toast.info('Đã mở toàn bộ thông báo hệ thống');
          }}
        />

        <main id="main-content" className={styles.content}>
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <MobileNav
        activeKey={activeKey}
        onNavigate={onNavigate}
        onScanClick={onScanClick}
      />

      {/* Global Command Palette */}
      <CommandMenu
        isOpen={isCommandMenuOpen}
        onClose={() => setIsCommandMenuOpen(false)}
        items={commandItems}
      />
    </div>
  );
};
