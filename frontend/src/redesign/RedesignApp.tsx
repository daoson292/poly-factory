import React, { useEffect } from 'react';
import { Compass, Lock } from 'lucide-react';
import { RouterProvider, useRouter } from './router/RouterContext';
import { AppStoreProvider, useAppStore } from './store/AppStoreContext';
import { AppShell } from './components/AppShell';
import { Button, EmptyState, ToastStack } from './components/Primitives';
import { LoginPage, OnboardingPage } from './pages/LoginPage';
import { VerifyCertificatePage } from './pages/VerifyCertificatePage';
import { TodayPage } from './pages/TodayPage';
import { AnnouncementsPage } from './pages/AnnouncementsPage';
import { ShiftsPage } from './pages/ShiftsPage';
import { AttendancePage } from './pages/AttendancePage';
import { ProjectsPage } from './pages/ProjectsPage';
import { TestingWorkspacePage, TestRunSplitViewPage } from './pages/TestingModule';
import { TrainingPage } from './pages/TrainingPage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { PeoplePage } from './pages/PeoplePage';
import { ProfilePage } from './pages/ProfilePage';
import { AdminPage } from './pages/AdminPage';
import ui from './styles/ui.module.css';

const RouteSwitch: React.FC = () => {
  const { pathname, navigate } = useRouter();
  const { isAuthenticated, isLoading, currentUser, hasPermission, toasts, dismissToast } = useAppStore();

  useEffect(() => {
    if (!isLoading && (pathname === '/' || pathname === '')) {
      navigate(isAuthenticated ? '/today' : '/login', { replace: true });
    }
  }, [pathname, isAuthenticated, isLoading, navigate]);

  // Public Certificate Verifier (/verify or /verify/:code)
  if (pathname === '/verify' || pathname.startsWith('/verify/')) {
    const code = pathname.startsWith('/verify/') ? decodeURIComponent(pathname.slice('/verify/'.length)) : undefined;
    return (
      <>
        <VerifyCertificatePage initialCode={code} />
        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // Loading check before Auth Gate
  if (isLoading && !pathname.startsWith('/verify')) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'var(--pf-bg)',
          color: 'var(--pf-text-muted)',
          fontSize: 13,
        }}
      >
        Đang kết nối PolyFactory P407...
      </div>
    );
  }

  // Auth Gate
  if (!isAuthenticated || pathname === '/login') {
    return (
      <>
        <LoginPage />
        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // First-time PENDING_ACTIVATION onboarding
  if (currentUser.status === 'PENDING_ACTIVATION' || pathname === '/onboarding') {
    return (
      <>
        <OnboardingPage />
        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // Authenticated Workspace inside unified AppShell
  let screen: React.ReactNode;

  const runMatch = pathname.match(/^\/projects\/([^/]+)\/runs\/([^/]+)$/);
  const projMatch = pathname.match(/^\/projects\/([^/]+)$/);

  const isHighRole =
    currentUser.role === 'TEAM_LEAD' ||
    currentUser.role === 'LAB_MANAGER' ||
    currentUser.role === 'DEVELOPER';
  const canViewProjects = hasPermission('project.view.private');
  const canViewTesting =
    hasPermission('testing.run.execute') ||
    hasPermission('testing.bug.report') ||
    hasPermission('testing.bug.verify');

  const renderMemberOnlyNotice = (featureLabel: string) => (
    <div className={ui.page}>
      <div className={ui.card}>
        <EmptyState
          icon={<Lock size={22} />}
          title={`Chức năng ${featureLabel} dành cho Thành viên chính thức`}
          description="Tài khoản Thực tập sinh (Training) chưa thể xem Dự án và Kiểm thử (Tester). Hãy hoàn thành lộ trình Training và được duyệt lên vai trò Thành viên để mở khóa."
          action={
            <div className={ui.row}>
              <Button variant="primary" onClick={() => navigate(`/training/lv${currentUser.trainingLevel}`)}>
                Vào trang Training của tôi
              </Button>
              <Button variant="secondary" onClick={() => navigate('/today')}>
                Về Trang chủ
              </Button>
            </div>
          }
        />
      </div>
    </div>
  );

  if (pathname === '/today' || pathname === '/') {
    screen = <TodayPage />;
  } else if (pathname === '/announcements') {
    screen = <AnnouncementsPage />;
  } else if (pathname === '/shifts') {
    screen = <ShiftsPage />;
  } else if (pathname === '/attendance') {
    screen = <AttendancePage />;
  } else if (runMatch) {
    screen = canViewTesting ? (
      <TestRunSplitViewPage projectId={runMatch[1]} runId={runMatch[2]} />
    ) : (
      renderMemberOnlyNotice('Kiểm thử (Tester)')
    );
  } else if (pathname === '/testing') {
    screen = canViewTesting ? <TestingWorkspacePage /> : renderMemberOnlyNotice('Kiểm thử (Tester)');
  } else if (projMatch) {
    screen = canViewProjects ? (
      <ProjectsPage routeProjectId={projMatch[1]} />
    ) : (
      renderMemberOnlyNotice('Dự án xưởng')
    );
  } else if (pathname === '/projects') {
    screen = canViewProjects ? <ProjectsPage /> : renderMemberOnlyNotice('Dự án xưởng');
  } else if (pathname === '/training/lv1') {
    screen = <TrainingPage routeStage={1} />;
  } else if (pathname === '/training/lv2') {
    screen = <TrainingPage routeStage={2} />;
  } else if (pathname === '/training/lv3') {
    screen = <TrainingPage routeStage={3} />;
  } else if (pathname === '/training') {
    screen = <TrainingPage />;
  } else if (pathname === '/leaderboard') {
    screen = <LeaderboardPage />;
  } else if (pathname === '/people') {
    screen = isHighRole ? (
      <PeoplePage />
    ) : (
      <div className={ui.page}>
        <div className={ui.card}>
          <EmptyState
            icon={<Lock size={22} />}
            title="Danh bạ nhân sự chỉ dành cho Quản lý"
            description="Danh bạ nhân sự toàn xưởng chỉ dành cho Trưởng nhóm / Chủ nhiệm xưởng. Xem chi tiết đồng đội trong từng Dự án hoặc xem Bảng xếp hạng."
            action={
              <div className={ui.row}>
                <Button variant="primary" onClick={() => navigate('/projects')}>
                  Mở Dự án xưởng
                </Button>
                <Button variant="secondary" onClick={() => navigate('/leaderboard')}>
                  Xem Bảng xếp hạng
                </Button>
              </div>
            }
          />
        </div>
      </div>
    );
  } else if (pathname === '/profile') {
    screen = <ProfilePage />;
  } else if (pathname === '/admin') {
    screen = <AdminPage />;
  } else {
    screen = (
      <div className={ui.page}>
        <div className={ui.card}>
          <EmptyState
            icon={<Compass size={22} />}
            title="Không tìm thấy trang bạn yêu cầu"
            description={`Đường dẫn "${pathname}" không tồn tại trong hệ thống PolyFactory.`}
            action={
              <Button variant="primary" onClick={() => navigate('/today')}>
                Quay về Trang chủ
              </Button>
            }
          />
        </div>
      </div>
    );
  }

  return <AppShell>{screen}</AppShell>;
};

export const RedesignApp: React.FC = () => (
  <RouterProvider>
    <AppStoreProvider>
      <RouteSwitch />
    </AppStoreProvider>
  </RouterProvider>
);

export default RedesignApp;
