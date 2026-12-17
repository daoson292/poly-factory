import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  FlaskConical,
  FolderKanban,
  GraduationCap,
  Home,
  Lock,
  LogOut,
  MapPin,
  Megaphone,
  Menu,
  QrCode,
  Search,
  Shield,
  Trophy,
  User,
  Users,
  X,
} from 'lucide-react';
import { useRouter } from '../router/RouterContext';
import { useAppStore } from '../store/AppStoreContext';
import { IS_DEV_MODE } from '../services/api';
import { getRoleLabelVi, stripVietnameseAccents } from '../store/level';
import { isBroadcastRelevantToUser } from '../store/training-and-notifications';
import { BroadcastKind, UserRole } from '../store/types';
import { Avatar, Badge, Button, Dialog, Drawer, EmptyState, Tabs, ToastStack, cx } from './Primitives';
import { MandatoryBroadcastModal } from './MandatoryBroadcastModal';
import styles from './AppShell.module.css';
import ui from '../styles/ui.module.css';

const BROADCAST_KIND_BADGE: Record<BroadcastKind, { label: string; tone: 'danger' | 'primary' | 'warning' | 'neutral' }> = {
  ROOM_CHANGE: { label: 'Đổi phòng', tone: 'danger' },
  EVENT: { label: 'Sự kiện', tone: 'primary' },
  TASK: { label: 'Nhiệm vụ', tone: 'warning' },
  REMINDER: { label: 'Nhắc nhở', tone: 'neutral' },
};

interface CommandEntry {
  id: string;
  label: string;
  sub: string;
  route: string;
}

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { pathname, navigate } = useRouter();
  const {
    currentUser,
    room,
    tickets,
    projects,
    bugs,
    notifications,
    broadcasts,
    unifiedUnreadCount,
    surface,
    accent,
    setSurface,
    setAccent,
    switchDemoRole,
    hasPermission,
    markNotificationRead,
    markAllNotificationsRead,
    toggleBroadcastAck,
    logout,
    notify,
    toasts,
    dismissToast,
  } = useAppStore();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'personal' | 'broadcasts'>('personal');
  const [expandedNotifId, setExpandedNotifId] = useState<string | null>(null);
  const [expandedBroadcastId, setExpandedBroadcastId] = useState<string | null>(null);
  const [bellHintDismissed, setBellHintDismissed] = useState(false);
  const prevBellCountRef = useRef<number>(0);

  const isHighRole =
    currentUser.role === 'TEAM_LEAD' ||
    currentUser.role === 'LAB_MANAGER' ||
    currentUser.role === 'DEVELOPER';
  const isTrainee = currentUser.role === 'TRAINEE';

  const canViewProjects = hasPermission('project.view.private');
  const canViewTesting =
    hasPermission('testing.run.execute') ||
    hasPermission('testing.bug.report') ||
    hasPermission('testing.bug.verify');

  const visibleNotifications = useMemo(
    () =>
      notifications.filter((n) => {
        if (n.route?.startsWith('/projects') && !canViewProjects) return false;
        if (n.route?.startsWith('/testing') && !canViewTesting) return false;
        return true;
      }),
    [notifications, canViewProjects, canViewTesting],
  );

  const personalNotifications = useMemo(
    () => visibleNotifications.filter((n) => !n.broadcastId),
    [visibleNotifications],
  );
  const personalUnreadCount = useMemo(
    () => personalNotifications.filter((n) => !n.isRead).length,
    [personalNotifications],
  );
  const relevantBroadcasts = useMemo(
    () => broadcasts.filter((b) => isBroadcastRelevantToUser(b, currentUser)),
    [broadcasts, currentUser],
  );
  const unackedBroadcastsCount = useMemo(
    () => relevantBroadcasts.filter((b) => !b.acknowledgedByIds.includes(currentUser.id)).length,
    [relevantBroadcasts, currentUser.id],
  );
  const bellUnreadCount = unifiedUnreadCount;
  const pendingTicketsCount = tickets.filter((t) => t.status === 'PENDING').length;

  const openNotifDrawer = () => {
    setBellHintDismissed(true);
    if (unackedBroadcastsCount > 0 && personalUnreadCount === 0) {
      setDrawerTab('broadcasts');
    } else {
      setDrawerTab('personal');
    }
    setNotifOpen(true);
  };

  useEffect(() => {
    setBellHintDismissed(false);
  }, [currentUser.id]);

  useEffect(() => {
    if (bellUnreadCount > prevBellCountRef.current) {
      setBellHintDismissed(false);
    }
    prevBellCountRef.current = bellUnreadCount;
  }, [bellUnreadCount]);
  const openBugsCount = bugs.filter((b) => b.status !== 'CLOSED').length;
  const todayTodoCount =
    (hasPermission('ticket.review') ? pendingTicketsCount : 0) +
    (canViewTesting && bugs.some((b) => b.status === 'RESOLVED' && b.fixerEmail !== currentUser.email) ? 1 : 0);

  const canAccessAdmin =
    hasPermission('member.create') ||
    hasPermission('member.status.manage') ||
    hasPermission('system.config.manage');

  // Global Ctrl+K shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const commands = useMemo<CommandEntry[]>(() => {
    const base: CommandEntry[] = [
      { id: 'c-today', label: 'Trang chủ', sub: 'Ca trực hôm nay, phòng P407, đóng góp & tiến độ Training', route: '/today' },
      { id: 'c-announcements', label: 'Bảng tin xưởng & Thông báo', sub: 'Xem bảng tin xưởng, giao việc đích danh và đăng thông báo', route: '/announcements' },
      { id: 'c-shifts', label: 'Lịch trực tuần (7 ngày × 6 ca)', sub: 'Xem ma trận lịch trực, đăng ký hoặc hủy ca', route: '/shifts' },
      { id: 'c-attendance', label: 'Điểm danh QR & Đơn xin phép', sub: 'Quét mã QR, trạm điểm danh 15s và duyệt đơn nghỉ', route: '/attendance' },
      ...(canViewProjects
        ? [{ id: 'c-projects', label: 'Dự án xưởng', sub: 'Chọn từng dự án xem thông tin, pull code GitHub và nghiệm thu', route: '/projects' }]
        : []),
      ...(canViewTesting
        ? [{ id: 'c-testing', label: 'Kiểm thử & Quản lý lỗi (Tester)', sub: 'Chạy Test Run Split-View và xử lý Bug theo luật 4 mắt', route: '/testing' }]
        : []),
      { id: 'c-training', label: 'Training nhập môn (Bậc 1 – 3)', sub: 'Trang bài tập theo từng bậc, duyệt mở khóa từng cấp', route: '/training' },
      ...(!isTrainee
        ? [{ id: 'c-leaderboard', label: 'Bảng xếp hạng & Đóng góp', sub: 'Top 5 vinh danh Commit, PR, Thành tựu và đóng góp cá nhân', route: '/leaderboard' }]
        : []),
      ...(isHighRole
        ? [{ id: 'c-people', label: 'Nhân sự & Danh bạ', sub: 'Lọc thành viên theo thẻ Tester/Dev và xem thẻ thành tựu', route: '/people' }]
        : []),
      { id: 'c-profile', label: 'Hồ sơ cá nhân & Thành tựu', sub: 'Thẻ chuyên môn, đóng góp dự án, chứng chỉ và kết nối Zalo', route: '/profile' },
      { id: 'c-verify', label: 'Trang tra cứu Chứng chỉ công khai', sub: 'Xem mẫu xác minh chứng chỉ PF-CERT-2026-0001', route: '/verify/PF-CERT-2026-0001' },
    ];
    if (canAccessAdmin) {
      base.push({
        id: 'c-admin',
        label: 'Quản trị, Phân quyền & Báo cáo',
        sub: 'Whitelist Excel, PolyPerms 7 bước, Xuất báo cáo, Server Console',
        route: '/admin',
      });
    }
    return base;
  }, [canAccessAdmin, canViewProjects, canViewTesting, isHighRole, isTrainee]);

  const filteredCommands = useMemo(() => {
    const q = stripVietnameseAccents(cmdQuery.trim());
    if (!q) return commands;
    return commands.filter((c) => stripVietnameseAccents(`${c.label} ${c.sub}`).includes(q));
  }, [cmdQuery, commands]);

  const activeNav = useMemo(() => {
    if (pathname.startsWith('/announcements')) return 'announcements';
    if (pathname.startsWith('/shifts')) return 'shifts';
    if (pathname.startsWith('/attendance')) return 'attendance';
    if (pathname.includes('/runs/')) return 'testing';
    if (pathname.startsWith('/testing')) return 'testing';
    if (pathname.startsWith('/projects')) return 'projects';
    if (pathname.startsWith('/training')) return 'training';
    if (pathname.startsWith('/leaderboard')) return 'leaderboard';
    if (pathname.startsWith('/people')) return 'people';
    if (pathname.startsWith('/profile')) return 'profile';
    if (pathname.startsWith('/admin')) return 'admin';
    return 'today';
  }, [pathname]);

  const breadcrumbLabel = useMemo(() => {
    if (pathname.startsWith('/announcements')) return 'Bảng tin xưởng';
    if (pathname.startsWith('/shifts')) return 'Lịch trực xưởng';
    if (pathname.startsWith('/attendance')) return 'Điểm danh & Đơn xin phép';
    if (pathname.includes('/runs/')) return 'Kiểm thử / Chạy Test Run Split-View';
    if (pathname.startsWith('/testing')) return 'Kiểm thử & Quản lý lỗi';
    if (pathname.startsWith('/projects/')) {
      const id = pathname.split('/')[2];
      const found = projects.find((p) => p.id === id);
      return found ? `Dự án / ${found.code}` : 'Dự án xưởng';
    }
    if (pathname.startsWith('/projects')) return 'Dự án xưởng';
    if (pathname === '/training/lv1') return 'Training / Bậc 1';
    if (pathname === '/training/lv2') return 'Training / Bậc 2';
    if (pathname === '/training/lv3') return 'Training / Bậc 3';
    if (pathname.startsWith('/training')) return 'Training nhập môn';
    if (pathname.startsWith('/leaderboard')) return 'Bảng xếp hạng';
    if (pathname.startsWith('/people')) return 'Nhân sự & Danh bạ';
    if (pathname.startsWith('/profile')) return 'Hồ sơ cá nhân';
    if (pathname.startsWith('/admin')) return 'Quản trị & Báo cáo';
    return 'Trang chủ';
  }, [pathname, projects]);

  const roomTone =
    room.status === 'OPEN'
      ? 'var(--pf-success)'
      : room.status === 'EMERGENCY'
      ? 'var(--pf-danger)'
      : room.status === 'MAINTENANCE'
      ? 'var(--pf-warning)'
      : 'var(--pf-text-faint)';

  const roomStatusText =
    room.status === 'OPEN'
      ? room.temporaryRoom
        ? `Đổi sang ${room.temporaryRoom}`
        : 'Đang mở'
      : room.status === 'MAINTENANCE'
      ? room.temporaryRoom
        ? `Bảo trì · ${room.temporaryRoom}`
        : 'Bảo trì'
      : room.status === 'EMERGENCY'
      ? 'Sự cố khẩn'
      : 'Đóng cửa';

  const hasGlobalRoomAlert = room.status !== 'OPEN' || Boolean(room.temporaryRoom);

  const handleCopyRoomZalo = () => {
    const title =
      room.status === 'CLOSED'
        ? `[THÔNG BÁO ĐÓNG CỬA XƯỞNG ${room.roomCode}]`
        : room.status === 'EMERGENCY'
        ? `[KHẨN CẤP XƯỞNG ${room.roomCode}]`
        : room.temporaryRoom
        ? `[THÔNG BÁO ĐỔI PHÒNG: ${room.roomCode} -> ${room.temporaryRoom}]`
        : `[THÔNG BÁO BẢO TRÌ PHÒNG ${room.roomCode}]`;
    const msg = `${title}\n- Chi tiết: ${room.note}${room.revertAt ? `\n- Dự kiến quay lại: ${room.revertAt}` : ''}\n- Xem lịch & thông báo tập trung tại Web / Zalo Mini App PolyFactory.`;
    navigator.clipboard?.writeText(msg).catch(() => {});
    notify('Đã sao chép mẫu thông báo phòng để dán vào nhóm Zalo!');
  };

  const go = (route: string) => {
    navigate(route);
    setMobileMenuOpen(false);
  };

  return (
    <div className={styles.shell}>
      <div
        className={cx(styles.scrim, mobileMenuOpen && styles.scrimOpen)}
        onClick={() => setMobileMenuOpen(false)}
        aria-hidden="true"
      />

      {/* Sidebar */}
      <aside className={cx(styles.sidebar, mobileMenuOpen && styles.sidebarOpen)} aria-label="Điều hướng chính">
        <div className={styles.sidebarTop}>
          <div className={styles.brandRow}>
            <button type="button" className={styles.brand} onClick={() => go('/today')}>
              <span className={styles.brandMark}>PF</span>
              <div style={{ textAlign: 'left' }}>
                <div className={styles.brandName}>PolyFactory</div>
                <div className={styles.brandSub}>Xưởng Phần mềm P407</div>
              </div>
            </button>
            <Button
              variant="ghost"
              size="sm"
              className={styles.closeMobileBtn}
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Đóng menu"
            >
              <X size={18} />
            </Button>
          </div>

          <button type="button" className={styles.roomPill} onClick={() => go('/today')}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
              <span
                className={ui.dot}
                style={{
                  background: room.temporaryRoom && room.status === 'OPEN' ? 'var(--pf-warning)' : roomTone,
                }}
                aria-hidden="true"
              />
              <span className="pf-truncate" style={{ fontWeight: 500 }}>
                {room.temporaryRoom ? `Đổi ${room.roomCode} → ${room.temporaryRoom}` : `Phòng ${room.roomCode} · ${roomStatusText}`}
              </span>
            </span>
            <span className="pf-mono" style={{ fontSize: 11, color: 'var(--pf-text-muted)', whiteSpace: 'nowrap' }}>
              Ca 1
            </span>
          </button>

          <nav className={styles.navSection} aria-label="Không gian làm việc">
            <div className={styles.navLabel}>Làm việc</div>

            <button
              type="button"
              className={cx(styles.navItem, activeNav === 'today' && styles.navItemActive)}
              aria-current={activeNav === 'today' ? 'page' : undefined}
              onClick={() => go('/today')}
            >
              <span className={styles.navItemLeft}>
                <Home size={16} strokeWidth={1.8} />
                <span>Trang chủ</span>
              </span>
              {todayTodoCount > 0 ? <span className={styles.navBadge}>{todayTodoCount}</span> : null}
            </button>

            <button
              type="button"
              className={cx(styles.navItem, activeNav === 'shifts' && styles.navItemActive)}
              aria-current={activeNav === 'shifts' ? 'page' : undefined}
              onClick={() => go('/shifts')}
            >
              <span className={styles.navItemLeft}>
                <Calendar size={16} strokeWidth={1.8} />
                <span>Lịch trực</span>
              </span>
            </button>

            <button
              type="button"
              className={cx(styles.navItem, activeNav === 'attendance' && styles.navItemActive)}
              aria-current={activeNav === 'attendance' ? 'page' : undefined}
              onClick={() => go('/attendance')}
            >
              <span className={styles.navItemLeft}>
                <QrCode size={16} strokeWidth={1.8} />
                <span>Điểm danh</span>
              </span>
              {hasPermission('ticket.review') && pendingTicketsCount > 0 ? (
                <span className={styles.navBadge}>{pendingTicketsCount}</span>
              ) : null}
            </button>

            {canViewProjects ? (
              <button
                type="button"
                className={cx(styles.navItem, activeNav === 'projects' && styles.navItemActive)}
                aria-current={activeNav === 'projects' ? 'page' : undefined}
                onClick={() => go('/projects')}
              >
                <span className={styles.navItemLeft}>
                  <FolderKanban size={16} strokeWidth={1.8} />
                  <span>Dự án</span>
                </span>
                <span className={styles.navCount}>{projects.length}</span>
              </button>
            ) : null}

            {canViewTesting ? (
              <button
                type="button"
                className={cx(styles.navItem, activeNav === 'testing' && styles.navItemActive)}
                aria-current={activeNav === 'testing' ? 'page' : undefined}
                onClick={() => go('/testing')}
              >
                <span className={styles.navItemLeft}>
                  <FlaskConical size={16} strokeWidth={1.8} />
                  <span>Kiểm thử</span>
                </span>
                {openBugsCount > 0 ? <span className={styles.navCount}>{openBugsCount}</span> : null}
              </button>
            ) : null}

            <button
              type="button"
              className={cx(styles.navItem, activeNav === 'training' && styles.navItemActive)}
              aria-current={activeNav === 'training' ? 'page' : undefined}
              onClick={() => go(`/training/lv${currentUser.trainingLevel}`)}
            >
              <span className={styles.navItemLeft}>
                <GraduationCap size={16} strokeWidth={1.8} />
                <span>Training</span>
              </span>
              <span className={styles.navCount}>Bậc {currentUser.trainingLevel}</span>
            </button>

            {isTrainee ? (
              <button
                type="button"
                className={styles.navItem}
                disabled
                aria-disabled="true"
                title="Hoàn thành Training & lên Thành viên chính thức để mở khóa Bảng xếp hạng"
                aria-label="Bảng xếp hạng (khóa — hoàn thành Training & lên Thành viên chính thức để mở khóa)"
                style={{ opacity: 0.55, cursor: 'not-allowed' }}
              >
                <span className={styles.navItemLeft}>
                  <Trophy size={16} strokeWidth={1.8} />
                  <span>Bảng xếp hạng</span>
                </span>
                <Lock size={13} aria-hidden="true" style={{ color: 'var(--pf-text-faint)' }} />
              </button>
            ) : (
              <button
                type="button"
                className={cx(styles.navItem, activeNav === 'leaderboard' && styles.navItemActive)}
                aria-current={activeNav === 'leaderboard' ? 'page' : undefined}
                onClick={() => go('/leaderboard')}
              >
                <span className={styles.navItemLeft}>
                  <Trophy size={16} strokeWidth={1.8} />
                  <span>Bảng xếp hạng</span>
                </span>
              </button>
            )}

            {isHighRole ? (
              <button
                type="button"
                className={cx(styles.navItem, activeNav === 'people' && styles.navItemActive)}
                aria-current={activeNav === 'people' ? 'page' : undefined}
                onClick={() => go('/people')}
              >
                <span className={styles.navItemLeft}>
                  <Users size={16} strokeWidth={1.8} />
                  <span>Nhân sự</span>
                </span>
              </button>
            ) : null}

            <button
              type="button"
              className={cx(styles.navItem, activeNav === 'profile' && styles.navItemActive)}
              aria-current={activeNav === 'profile' ? 'page' : undefined}
              onClick={() => go('/profile')}
            >
              <span className={styles.navItemLeft}>
                <User size={16} strokeWidth={1.8} />
                <span>Hồ sơ cá nhân</span>
              </span>
            </button>
          </nav>

          {canAccessAdmin ? (
            <nav
              className={styles.navSection}
              style={{ paddingTop: 10, borderTop: '1px solid var(--pf-border)' }}
              aria-label="Quản lý xưởng"
            >
              <div className={styles.navLabel}>Quản lý xưởng</div>
              <button
                type="button"
                className={cx(styles.navItem, activeNav === 'admin' && styles.navItemActive)}
                aria-current={activeNav === 'admin' ? 'page' : undefined}
                onClick={() => go('/admin')}
              >
                <span className={styles.navItemLeft}>
                  <Shield size={16} strokeWidth={1.8} />
                  <span>Quản trị & Báo cáo</span>
                </span>
              </button>
            </nav>
          ) : null}
        </div>

        <div className={styles.sidebarFooter}>
          <div className={styles.userRow}>
            <button type="button" className={styles.userBtn} onClick={() => go('/profile')}>
              <Avatar name={currentUser.fullName} size="md" />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className={styles.userName}>{currentUser.fullName}</div>
                <div className={styles.userMeta}>
                  {getRoleLabelVi(currentUser.role)} · {currentUser.teamName}
                </div>
              </div>
            </button>
            <button
              type="button"
              className={styles.iconBtn}
              title="Đăng xuất"
              aria-label="Đăng xuất"
              onClick={() => {
                logout();
                navigate('/login');
              }}
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className={styles.mainCol}>
        {/* Clean Interactive Demo Switcher Strip (lets user test roles & style variants live) */}
        <div className={styles.demoBar} data-no-print="true">
          <div className={ui.row} style={{ gap: 8 }}>
            <Badge tone="primary">Demo trực tiếp</Badge>
            <span>Thử đổi vai trò và sắc thái giao diện để trải nghiệm đủ phân quyền:</span>
          </div>
          <div className={ui.row} style={{ gap: 8 }}>
            {IS_DEV_MODE ? (
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span>Vai trò:</span>
                <select
                  className={styles.demoSelect}
                  value={currentUser.role}
                  onChange={(e) => switchDemoRole(e.target.value as UserRole)}
                  aria-label="Chọn vai trò trải nghiệm"
                >
                  <option value="TRAINEE">Thực tập sinh (Trainee)</option>
                  <option value="MEMBER">Thành viên (Member)</option>
                  <option value="TEAM_LEAD">Trưởng ca / Lead</option>
                  <option value="LAB_MANAGER">Chủ nhiệm xưởng (Giảng viên)</option>
                  <option value="DEVELOPER">Kỹ sư vận hành (Developer)</option>
                </select>
              </label>
            ) : null}

            <select
              className={styles.demoSelect}
              value={surface}
              onChange={(e) => setSurface(e.target.value as 'lark' | 'notion')}
              aria-label="Chọn kiểu nền"
            >
              <option value="lark">Nền: Lark Cổng vận hành</option>
              <option value="notion">Nền: Notion Sáng ấm</option>
            </select>

            <select
              className={styles.demoSelect}
              value={accent}
              onChange={(e) => setAccent(e.target.value as 'blue' | 'orange')}
              aria-label="Chọn màu nhấn"
            >
              <option value="blue">Màu: Xanh Lark</option>
              <option value="orange">Màu: Cam FPT trầm</option>
            </select>
          </div>
        </div>

        {/* Minimal Topbar */}
        <header className={styles.topbar}>
          <div className={styles.topbarLeft}>
            <button
              type="button"
              className={styles.menuBtn}
              aria-label="Mở menu điều hướng"
              onClick={() => setMobileMenuOpen(true)}
            >
              <Menu size={20} />
            </button>
            <nav className={styles.breadcrumb} aria-label="Đường dẫn">
              <span>PolyFactory</span>
              <span aria-hidden="true">/</span>
              <span className={styles.breadcrumbCurrent}>{breadcrumbLabel}</span>
            </nav>
          </div>

          <div className={styles.topbarRight}>
            <button
              type="button"
              className={styles.searchTrigger}
              onClick={() => {
                setCmdQuery('');
                setCmdOpen(true);
              }}
              aria-label="Mở tìm kiếm nhanh"
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Search size={14} />
                <span className={styles.searchText}>Tìm nhanh màn hình...</span>
              </span>
              <kbd className={styles.kbd}>Ctrl K</kbd>
            </button>

            <div className={styles.bellWrap}>
              <button
                type="button"
                className={styles.iconBtn}
                aria-label={`Thông báo (${bellUnreadCount} chưa đọc)`}
                onClick={openNotifDrawer}
              >
                <Bell size={18} />
                {bellUnreadCount > 0 ? (
                  <span className={styles.bellCountBadge} aria-hidden="true">
                    {bellUnreadCount > 99 ? '99+' : bellUnreadCount}
                  </span>
                ) : null}
              </button>

              {bellUnreadCount > 0 && !bellHintDismissed && !notifOpen ? (
                <div className={styles.bellHintPopup} role="status" aria-live="polite">
                  <button
                    type="button"
                    className={styles.bellHintBtn}
                    onClick={openNotifDrawer}
                  >
                    <span className={styles.bellHintDot} aria-hidden="true" />
                    <span>
                      Có <strong>{bellUnreadCount > 99 ? '99+' : bellUnreadCount}</strong> thông báo chưa đọc
                    </span>
                  </button>
                  <button
                    type="button"
                    className={styles.bellHintClose}
                    aria-label="Ẩn nhắc thông báo"
                    onClick={() => setBellHintDismissed(true)}
                  >
                    <X size={12} />
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        {/* Global Workshop Room Switch / Closed / Emergency Alert Banner on ALL pages */}
        {hasGlobalRoomAlert ? (
          <div style={{ padding: '12px 28px 0' }}>
            <div
              className={cx(
                ui.notice,
                room.status === 'CLOSED' || room.status === 'EMERGENCY' ? ui.noticeDanger : ui.noticeWarning
              )}
              role="status"
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, flex: 1, minWidth: 0 }}>
                <AlertTriangle
                  size={17}
                  style={{
                    flexShrink: 0,
                    marginTop: 2,
                    color:
                      room.status === 'CLOSED' || room.status === 'EMERGENCY'
                        ? 'var(--pf-danger)'
                        : 'var(--pf-warning)',
                  }}
                />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600 }}>
                    {room.status === 'CLOSED'
                      ? `Xưởng ${room.roomCode} hiện ĐANG ĐÓNG CỬA`
                      : room.status === 'EMERGENCY'
                      ? `Cảnh báo khẩn tại phòng ${room.roomCode}`
                      : room.temporaryRoom
                      ? `ĐỔI PHÒNG: ${room.roomCode} → Tạm chuyển sang phòng ${room.temporaryRoom}`
                      : `Phòng ${room.roomCode} đang bảo trì`}
                  </div>
                  <div style={{ fontSize: 12, marginTop: 2 }}>
                    {room.note}
                    {room.revertAt ? ` · Dự kiến quay lại: ${room.revertAt}` : ''}
                    {` · Cập nhật realtime bởi ${room.updatedBy}`}
                  </div>
                </div>
              </div>
              <div className={ui.row} style={{ flexShrink: 0 }}>
                <Button variant="secondary" size="sm" onClick={handleCopyRoomZalo}>
                  <Copy size={13} /> Copy
                </Button>
                {hasPermission('room.status.update') ? (
                  <Button variant="primary" size="sm" onClick={() => navigate('/today?editRoom=1')}>
                    Cập nhật phòng
                  </Button>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}

        {/* Alumni Read-only notice */}
        {currentUser.status === 'ALUMNI' ? (
          <div style={{ padding: '12px 28px 0' }}>
            <div className={cx(ui.notice, ui.noticeWarning)}>
              <span>
                Bạn đang truy cập bằng chế độ <strong>Cựu thành viên</strong> (chỉ xem dữ liệu và chứng chỉ đã lưu).
              </span>
            </div>
          </div>
        ) : null}

        <main className={styles.content}>{children}</main>
      </div>

      {/* Mobile 5-item Bottom Navigation */}
      <nav className={styles.bottomNav} aria-label="Điều hướng nhanh di động">
        <button
          type="button"
          className={cx(styles.bottomItem, activeNav === 'today' && styles.bottomItemActive)}
          onClick={() => go('/today')}
        >
          <Home size={18} />
          <span>Trang chủ</span>
        </button>
        <button
          type="button"
          className={cx(styles.bottomItem, activeNav === 'shifts' && styles.bottomItemActive)}
          onClick={() => go('/shifts')}
        >
          <Calendar size={18} />
          <span>Lịch trực</span>
        </button>
        <button
          type="button"
          className={styles.bottomItem}
          aria-label="Quét QR điểm danh"
          onClick={() => go('/attendance')}
        >
          <span className={styles.bottomQrCircle}>
            <QrCode size={18} />
          </span>
        </button>
        {canViewProjects ? (
          <button
            type="button"
            className={cx(styles.bottomItem, activeNav === 'projects' && styles.bottomItemActive)}
            onClick={() => go('/projects')}
          >
            <FolderKanban size={18} />
            <span>Dự án</span>
          </button>
        ) : (
          <button
            type="button"
            className={cx(styles.bottomItem, activeNav === 'training' && styles.bottomItemActive)}
            onClick={() => go(`/training/lv${currentUser.trainingLevel}`)}
          >
            <GraduationCap size={18} />
            <span>Training</span>
          </button>
        )}
        <button
          type="button"
          className={cx(styles.bottomItem, activeNav === 'profile' && styles.bottomItemActive)}
          onClick={() => go('/profile')}
        >
          <User size={18} />
          <span>Hồ sơ</span>
        </button>
      </nav>

      {/* Command Palette Dialog (Ctrl+K) */}
      <Dialog open={cmdOpen} onClose={() => setCmdOpen(false)} title="Tìm nhanh (Ctrl+K)">
        <input
          type="search"
          autoFocus
          className={ui.input}
          placeholder="Gõ không dấu cũng tìm được: diem danh, kiem thu, bao cao..."
          value={cmdQuery}
          onChange={(e) => setCmdQuery(e.target.value)}
        />
        <div className={styles.cmdList}>
          {filteredCommands.length === 0 ? (
            <div style={{ padding: 20, textAlign: 'center', fontSize: 13, color: 'var(--pf-text-muted)' }}>
              Không tìm thấy mục phù hợp với “{cmdQuery}”.
            </div>
          ) : (
            filteredCommands.map((cmd, i) => (
              <button
                key={cmd.id}
                type="button"
                className={cx(styles.cmdItem, i === 0 && styles.cmdItemActive)}
                onClick={() => {
                  setCmdOpen(false);
                  go(cmd.route);
                }}
              >
                <div>
                  <div style={{ fontWeight: 500 }}>{cmd.label}</div>
                  <div style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>{cmd.sub}</div>
                </div>
                <span style={{ fontSize: 11, color: 'var(--pf-text-faint)' }}>Mở →</span>
              </button>
            ))
          )}
        </div>
      </Dialog>

      {/* Unified 2-Tab Expandable Notification Drawer */}
      <Drawer
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        title={`Thông báo (${bellUnreadCount} chưa đọc)`}
        footer={
          <div className={styles.drawerFooterBar}>
            <Button
              variant="secondary"
              size="sm"
              disabled={personalUnreadCount === 0}
              onClick={markAllNotificationsRead}
            >
              Đánh dấu cá nhân đã đọc
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setNotifOpen(false);
                go('/announcements');
              }}
            >
              Mở Bảng tin & Đăng tin →
            </Button>
          </div>
        }
      >
        <div className={ui.stack} style={{ gap: 12 }}>
          <Tabs
            tabs={[
              { id: 'personal', label: 'Của tôi', count: personalUnreadCount },
              { id: 'broadcasts', label: 'Bảng tin xưởng', count: unackedBroadcastsCount },
            ]}
            activeId={drawerTab}
            onChange={(id) => setDrawerTab(id as 'personal' | 'broadcasts')}
            ariaLabel="Phân loại thông báo"
          />

          {drawerTab === 'personal' ? (
            personalNotifications.length === 0 ? (
              <EmptyState
                icon={<Bell size={20} />}
                title="Chưa có thông báo cá nhân"
                description="Các cập nhật về đơn xin phép, bài Training hoặc dự án sẽ xuất hiện tại đây."
              />
            ) : (
              <div className={ui.stackSm}>
                {personalNotifications.map((n) => {
                  const isExpanded = expandedNotifId === n.id;
                  const linkedBc = n.broadcastId ? broadcasts.find((b) => b.id === n.broadcastId) : undefined;
                  const isLinkedAcked = linkedBc ? linkedBc.acknowledgedByIds.includes(currentUser.id) : false;

                  return (
                    <div
                      key={n.id}
                      className={cx(styles.drawerItemCard, !n.isRead && styles.drawerItemUnread)}
                    >
                      <button
                        type="button"
                        className={styles.drawerItemHeaderBtn}
                        aria-expanded={isExpanded}
                        onClick={() => {
                          setExpandedNotifId((prev) => (prev === n.id ? null : n.id));
                          if (!n.isRead && !n.broadcastId) {
                            markNotificationRead(n.id);
                          }
                        }}
                      >
                        <div className={ui.rowBetween} style={{ gap: 8 }}>
                          <span style={{ fontSize: 13, fontWeight: n.isRead ? 500 : 600, color: 'var(--pf-text)' }}>
                            {n.title}
                          </span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                            <span style={{ fontSize: 11, color: 'var(--pf-text-muted)' }}>{n.createdAt}</span>
                            {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          </span>
                        </div>
                        {!isExpanded ? <p className={styles.drawerItemPreview}>{n.message}</p> : null}
                      </button>

                      {isExpanded ? (
                        <div className={styles.drawerItemBody}>
                          <div>{n.message}</div>
                          <div className={ui.rowBetween} style={{ gap: 8 }}>
                            {n.broadcastId ? (
                              isLinkedAcked ? (
                                <Badge tone="success">
                                  <CheckCircle2 size={12} /> Đã nắm
                                </Badge>
                              ) : (
                                <Button
                                  variant="primary"
                                  size="sm"
                                  onClick={() => toggleBroadcastAck(n.broadcastId!)}
                                >
                                  <CheckCircle2 size={13} /> Xác nhận đã nắm
                                </Button>
                              )
                            ) : (
                              <span style={{ fontSize: 11, color: 'var(--pf-text-muted)' }}>
                                {n.isRead ? 'Đã đọc' : 'Mới'}
                              </span>
                            )}
                            {n.route ? (
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => {
                                  setNotifOpen(false);
                                  go(n.route!);
                                }}
                              >
                                <ExternalLink size={12} /> Xem chi tiết
                              </Button>
                            ) : null}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )
          ) : relevantBroadcasts.length === 0 ? (
            <EmptyState
              icon={<Megaphone size={20} />}
              title="Chưa có tin từ Bảng tin xưởng"
              description="Các thông báo đổi phòng, sự kiện hoặc nhiệm vụ mới sẽ hiện ngay tại đây."
            />
          ) : (
            <div className={ui.stackSm}>
              {relevantBroadcasts.map((bc) => {
                const isAcked = bc.acknowledgedByIds.includes(currentUser.id);
                const isExpanded = expandedBroadcastId === bc.id;
                const kindMeta = BROADCAST_KIND_BADGE[bc.kind];

                return (
                  <div
                    key={bc.id}
                    className={cx(styles.drawerItemCard, !isAcked && styles.drawerItemUnread)}
                  >
                    <button
                      type="button"
                      className={styles.drawerItemHeaderBtn}
                      aria-expanded={isExpanded}
                      onClick={() => setExpandedBroadcastId((prev) => (prev === bc.id ? null : bc.id))}
                    >
                      <div className={ui.rowBetween} style={{ gap: 8 }}>
                        <div className={ui.row} style={{ gap: 6, minWidth: 0 }}>
                          <Badge tone={kindMeta.tone}>{kindMeta.label}</Badge>
                          {bc.requireAckModal ? <Badge tone="danger">Bắt buộc</Badge> : null}
                        </div>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                          <span style={{ fontSize: 11, color: 'var(--pf-text-muted)' }}>{bc.createdAt}</span>
                          {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        </span>
                      </div>

                      <div style={{ fontSize: 13, fontWeight: isAcked ? 500 : 600, color: 'var(--pf-text)', marginTop: 2 }}>
                        {bc.title}
                      </div>

                      {!isExpanded ? <p className={styles.drawerItemPreview}>{bc.content}</p> : null}
                    </button>

                    {!isExpanded ? (
                      <div
                        className={ui.rowBetween}
                        style={{ padding: '0 14px 10px', gap: 8 }}
                      >
                        <span style={{ fontSize: 11, color: 'var(--pf-text-muted)' }}>
                          {bc.createdBy}
                          {bc.location ? ` · ${bc.location}` : ''}
                        </span>
                        {isAcked ? (
                          <Badge tone="success">
                            <CheckCircle2 size={11} /> Đã nắm
                          </Badge>
                        ) : (
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => toggleBroadcastAck(bc.id)}
                          >
                            <CheckCircle2 size={12} /> Đã nắm
                          </Button>
                        )}
                      </div>
                    ) : null}

                    {isExpanded ? (
                      <div className={styles.drawerItemBody}>
                        <div className={styles.drawerItemMeta}>
                          <span>Người đăng: <strong>{bc.createdBy}</strong></span>
                          {bc.eventTimeOrDue ? (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              <Calendar size={12} /> {bc.eventTimeOrDue}
                            </span>
                          ) : null}
                          {bc.location ? (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              <MapPin size={12} /> {bc.location}
                            </span>
                          ) : null}
                        </div>
                        <div>{bc.content}</div>
                        <div className={ui.rowBetween} style={{ gap: 8 }}>
                          {isAcked ? (
                            <Badge tone="success">
                              <CheckCircle2 size={12} /> Đã nắm thông tin
                            </Badge>
                          ) : (
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => toggleBroadcastAck(bc.id)}
                            >
                              <CheckCircle2 size={13} /> Đã nắm
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setNotifOpen(false);
                              go('/announcements');
                            }}
                          >
                            Xem tại Bảng tin →
                          </Button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Drawer>

      <MandatoryBroadcastModal />
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};
