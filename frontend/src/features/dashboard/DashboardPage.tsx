import React, { useState } from 'react';
import { Flame, Calendar, QrCode } from 'lucide-react';
import { cx } from '@/ui/cx';
import { Button } from '@/ui/Button';
import { Notice } from '@/ui/Notice';
import { useToast } from '@/ui/Toast';
import { UserProfile, RoomConfigState, ShiftSchedule } from '../../types';
import { KpiGrid } from './KpiCard';
import { WeeklyShiftGrid } from '../schedule/WeeklyShiftGrid';
import { ActionQueue } from './ActionQueue';
import { RoomStatusBanner } from '../room/RoomStatusBanner';
import { ProjectHighlight } from './ProjectHighlight';
import { ActivityList } from './ActivityList';
import { LeaderboardMini } from '../gamification/LeaderboardMini';
import styles from './DashboardPage.module.css';

export interface DashboardPageProps {
  currentUser?: UserProfile;
  roomState: RoomConfigState;
  onUpdateRoomStatus?: (newStatus: 'OPEN' | 'MOVED' | 'CLOSED', note?: string) => void;
  shifts?: ShiftSchedule[];
  onRegisterShift?: (shiftId: string) => void | Promise<boolean>;
  onCancelShift?: (shiftId: string) => void | Promise<boolean>;
  onCopyLastWeek?: () => void;
  onNavigateToSchedule?: () => void;
  onNavigateToProjects?: () => void;
  onNavigateToAttendance?: () => void;
  onOpenWorkCenter?: () => void;
  onViewAllLeaderboard?: () => void;
  onViewAllActivity?: () => void;
  className?: string;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  currentUser,
  roomState,
  onUpdateRoomStatus,
  shifts,
  onRegisterShift,
  onCancelShift,
  onCopyLastWeek,
  onNavigateToSchedule,
  onNavigateToProjects,
  onNavigateToAttendance,
  onOpenWorkCenter,
  onViewAllLeaderboard,
  onViewAllActivity,
  className,
}) => {
  const toast = useToast();
  const [isNoticeVisible, setIsNoticeVisible] = useState(() => {
    return localStorage.getItem('pf-notice-v2.2.0-dismissed') !== 'true';
  });

  const handleDismissNotice = () => {
    setIsNoticeVisible(false);
    localStorage.setItem('pf-notice-v2.2.0-dismissed', 'true');
    toast.info('Đã ghi nhận thông báo bản nâng cấp v2.2.0.');
  };

  const streakDays = 5;
  const firstName = currentUser?.fullName?.split(' ').pop() || 'Sơn';

  return (
    <div className={cx(styles.dashboardContainer, className)}>
      {/* 1. Page Header */}
      <section className={styles.pageHead} aria-labelledby="pageTitle">
        <div>
          <div className={styles.eyebrow}>
            <span className={styles.eyebrowDot} aria-hidden="true" />
            Thứ Bảy, 07/11/2026 · Ca sáng
          </div>

          <h1 className={styles.pageTitle} id="pageTitle">
            Chào buổi sáng, {firstName}.
            <span
              className={styles.streak}
              title={`Chuỗi ${streakDays} ngày hoạt động liên tiếp`}
            >
              <Flame size={13} strokeWidth={2} aria-hidden="true" />
              {streakDays} ngày
            </span>
          </h1>

          <p className={styles.pageSub}>
            Hôm nay bạn có <strong>2 ca trực</strong>. Ca 1 bắt đầu sau{' '}
            <strong>42 phút</strong> — đừng quên điểm danh.
          </p>
        </div>

        <div className={styles.headActions}>
          <Button
            variant="secondary"
            leadingIcon={<Calendar size={15} strokeWidth={1.8} />}
            onClick={() => {
              if (onNavigateToSchedule) {
                onNavigateToSchedule();
              } else {
                toast.info('Mở lịch đăng ký ca trực tuần này');
              }
            }}
          >
            Đăng ký ca
          </Button>

          <Button
            variant="primary"
            leadingIcon={<QrCode size={15} strokeWidth={1.8} />}
            onClick={() => {
              if (onNavigateToAttendance) {
                onNavigateToAttendance();
              } else {
                toast.success('Đã mở cổng điểm danh ca 1');
              }
            }}
          >
            Điểm danh ca 1
          </Button>
        </div>
      </section>

      {/* 2. Non-blocking System Notice Banner */}
      {isNoticeVisible && (
        <Notice
          id="system-notice-v220"
          variant="accent"
          lead="PolyFactory v2.2.0 đã sẵn sàng."
          action={{
            label: 'Xem chi tiết',
            onClick: () => toast.info('Bản cập nhật v2.2.0: Phân hệ M17 và tự hành overnight đã kích hoạt.'),
          }}
          acknowledgeLabel="Đã đọc"
          onAcknowledge={handleDismissNotice}
          onDismiss={handleDismissNotice}
        >
          Phân hệ kiểm thử M17 và chế độ tự hành overnight đã được bật.
        </Notice>
      )}

      {/* 3. KPI Metrics Strip */}
      <KpiGrid
        metrics={{
          attendanceRate: 87.5,
          attendanceDelta: '+4.2%',
          weeklyShiftsCount: 7,
          assignedShiftsCount: 2,
          expPoints: currentUser?.totalExp ?? 1850,
          level: currentUser?.currentLevel ?? 12,
          currentExp: currentUser?.currentExp ?? 140,
          nextLevelExp: 200,
          openBugsCount: 1,
          criticalBugsCount: 0,
        }}
      />

      {/* 4. Asymmetric 2-Column Dashboard Grid */}
      <div className={styles.dashboardGrid}>
        {/* Left Column (Main Schedule & Timeline) */}
        <div className={styles.dashCol}>
          <WeeklyShiftGrid
            shifts={shifts as any}
            onRegisterShift={onRegisterShift}
            onCancelShift={onCancelShift}
            onCopyLastWeek={onCopyLastWeek}
          />

          <ActivityList onViewAll={onViewAllActivity} />
        </div>

        {/* Right Column (Rail) */}
        <div className={cx(styles.dashCol, styles.rail)}>
          <ActionQueue onOpenWorkCenter={onOpenWorkCenter} />

          <RoomStatusBanner
            roomState={roomState}
            canManageRoom={true}
            onUpdateStatus={onUpdateRoomStatus}
          />

          <ProjectHighlight onOpenProject={onNavigateToProjects} />

          <LeaderboardMini onViewAll={onViewAllLeaderboard} />
        </div>
      </div>

      {/* 5. Page Footer */}
      <footer className={styles.pageFoot}>
        <span>PolyFactory · Workshop OS concept · Dữ liệu minh họa</span>
        <div className={styles.footLinks}>
          <button
            type="button"
            className={styles.footLink}
            onClick={() => toast.info('Phím tắt: Ctrl+K / Cmd+K để mở bảng lệnh')}
          >
            Phím tắt
          </button>
          <button
            type="button"
            className={styles.footLink}
            onClick={() => toast.info('Trợ giúp xưởng thực chiến P407')}
          >
            Trợ giúp
          </button>
          <button
            type="button"
            className={styles.footLink}
            onClick={() => toast.info('Góp ý trải nghiệm đã được ghi nhận')}
          >
            Góp ý
          </button>
        </div>
      </footer>
    </div>
  );
};

export default DashboardPage;
