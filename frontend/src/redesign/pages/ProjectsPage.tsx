import React, { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Copy,
  ExternalLink,
  FlaskConical,
  FolderKanban,
  GitBranch,
  GitCommit,
  GitPullRequest,
  Plus,
  RefreshCw,
  Shield,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useRouter } from '../router/RouterContext';
import { useAppStore } from '../store/AppStoreContext';
import { POSITION_LABELS } from '../store/initialData';
import { getRoleLabelVi } from '../store/level';
import { AchievementRecord, PositionKey, ProjectItem } from '../store/types';
import { Avatar, Badge, Button, Dialog, Drawer, EmptyState, Tabs, cx } from '../components/Primitives';
import styles from './ProjectsPage.module.css';
import ui from '../styles/ui.module.css';

const PROJ_STATUS_LABEL: Record<ProjectItem['status'], string> = {
  DRAFT: 'Lên kế hoạch',
  IN_PROGRESS: 'Đang triển khai',
  REVIEWING: 'Đang thẩm định',
  RELEASED: 'Đã xuất xưởng',
  ARCHIVED: 'Lưu trữ',
};

function projStatusTone(st: ProjectItem['status']) {
  if (st === 'RELEASED') return 'success' as const;
  if (st === 'IN_PROGRESS') return 'primary' as const;
  if (st === 'REVIEWING') return 'warning' as const;
  return 'neutral' as const;
}

function memberAchievementIcon(cat: AchievementRecord['category']) {
  if (cat === 'PROJECT') return <FolderKanban size={15} />;
  if (cat === 'TESTING') return <FlaskConical size={15} />;
  if (cat === 'LEADERSHIP') return <Shield size={15} />;
  return <Award size={15} />;
}

export const ProjectsPage: React.FC<{ routeProjectId?: string }> = ({ routeProjectId }) => {
  const { navigate, searchParams, setQueryParam } = useRouter();
  const {
    currentUser,
    projects,
    bugs,
    testRuns,
    certificates,
    hasPermission,
    createProject,
    applyToProject,
    reviewProjectApplication,
    toggleProjectMemberFlag,
    completeProjectRelease,
    issueCertificate,
    syncProjectGithub,
    notify,
  } = useAppStore();

  const [railSearch, setRailSearch] = useState('');
  const [gitFilter, setGitFilter] = useState<'ALL' | 'PR' | 'COMMIT'>('ALL');

  const [createOpen, setCreateOpen] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [repo, setRepo] = useState('');
  const [formErr, setFormErr] = useState<string | null>(null);

  const [applyOpen, setApplyOpen] = useState(false);
  const [applyPos, setApplyPos] = useState<PositionKey>('FRONTEND');
  const [applyNote, setApplyNote] = useState('');
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);

  const canCreate = hasPermission('project.create');

  const filteredRailProjects = useMemo(() => {
    const q = railSearch.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((p) => `${p.code} ${p.name}`.toLowerCase().includes(q));
  }, [projects, railSearch]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === routeProjectId) || projects[0],
    [projects, routeProjectId]
  );

  const rawTab = searchParams.get('tab') || 'info';
  const activeTab = ['info', 'github', 'members', 'release'].includes(rawTab) ? rawTab : 'info';

  const selectProject = (id: string) => {
    navigate(`/projects/${id}?tab=${activeTab}`);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (code.trim().length < 2 || name.trim().length < 4) {
      setFormErr('Vui lòng nhập mã dự án và tên dự án đầy đủ.');
      return;
    }
    createProject({ code, name, description: desc || 'Dự án thực chiến xưởng P407.', repoUrl: repo });
    setCreateOpen(false);
    setCode('');
    setName('');
    setDesc('');
    setRepo('');
    setFormErr(null);
  };

  if (!activeProject) {
    return (
      <div className={ui.page}>
        <div className={ui.card}>
          <EmptyState
            icon={<FolderKanban size={20} />}
            title="Chưa có dự án nào"
            description="Khởi tạo dự án đầu tiên để bắt đầu quản lý thành viên, pull code và nghiệm thu."
            action={
              canCreate ? (
                <Button variant="primary" onClick={() => setCreateOpen(true)}>
                  + Tạo dự án mới
                </Button>
              ) : undefined
            }
          />
        </div>
      </div>
    );
  }

  const projectBugs = bugs.filter((b) => b.projectId === activeProject.id);
  const projectRuns = testRuns.filter((r) => r.projectId === activeProject.id);
  const isMember = activeProject.members.some((m) => m.email === currentUser.email);
  const isLeadOrManager = hasPermission('project.create') || hasPermission('project.complete');
  const canComplete = hasPermission('project.complete');
  const canApply = hasPermission('project.apply') && !isMember;

  const filteredGit = activeProject.githubActivities.filter((act) => {
    if (gitFilter === 'PR') return act.type === 'PR_OPEN' || act.type === 'PR_MERGED';
    if (gitFilter === 'COMMIT') return act.type === 'COMMIT';
    return true;
  });

  const selectedMember = activeProject.members.find((m) => m.id === selectedMemberId) || null;
  const selectedMemberGitStats = (() => {
    if (!selectedMember) return { commits: 0, mergedPrs: 0, openPrs: 0 };
    const ghLower = selectedMember.githubUsername?.trim().toLowerCase();
    const nameLower = selectedMember.fullName.trim().toLowerCase();
    let commits = 0;
    let mergedPrs = 0;
    let openPrs = 0;
    for (const act of activeProject.githubActivities) {
      const matched =
        (ghLower && act.githubUsername.trim().toLowerCase() === ghLower) ||
        act.authorName.trim().toLowerCase() === nameLower;
      if (!matched) continue;
      if (act.type === 'COMMIT') commits += 1;
      else if (act.type === 'PR_MERGED') mergedPrs += 1;
      else if (act.type === 'PR_OPEN') openPrs += 1;
    }
    return { commits, mergedPrs, openPrs };
  })();

  // Release Gate conditions
  const criticalOpen = projectBugs.filter((b) => b.status !== 'CLOSED' && b.severity === 'CRITICAL').length;
  const highOpen = projectBugs.filter((b) => b.status !== 'CLOSED' && b.severity === 'HIGH').length;
  const openRunsCount = projectRuns.filter((r) => r.status !== 'CLOSED').length;
  const unverifiedDeliverables = activeProject.members.filter((m) => !m.isDeliverableVerified).length;
  const gatePassed = criticalOpen === 0 && highOpen === 0 && openRunsCount === 0 && unverifiedDeliverables === 0;

  return (
    <div className={ui.pageWide}>
      <div className={ui.pageHead}>
        <div style={{ maxWidth: 560 }}>
          <h1 className={ui.pageTitle}>Dự án xưởng</h1>
          <p className={ui.pageSub}>
            Chọn dự án bên trái để xem thông tin, pull code GitHub, thành viên và nghiệm thu riêng biệt.
          </p>
        </div>

        <div className={ui.row}>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate(`/testing?project=${activeProject.id}`)}
          >
            <FlaskConical size={14} /> Mở Kiểm thử dự án này
          </Button>
          {canCreate ? (
            <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
              <Plus size={14} /> Tạo dự án mới
            </Button>
          ) : null}
        </div>
      </div>

      {/* Mobile Project Switcher */}
      <div className={styles.mobileProjectPicker}>
        <label htmlFor="mob-proj" className={ui.label} style={{ display: 'block', marginBottom: 6 }}>
          Đang xem dự án
        </label>
        <select
          id="mob-proj"
          className={ui.select}
          value={activeProject.id}
          onChange={(e) => selectProject(e.target.value)}
        >
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              [{p.code}] {p.name} ({PROJ_STATUS_LABEL[p.status]})
            </option>
          ))}
        </select>
      </div>

      {/* Master-Detail 2-Column Workspace */}
      <div className={styles.workspace}>
        {/* Left Project Selector Rail */}
        <aside className={styles.projectListRail} aria-label="Danh sách dự án">
          <div className={styles.railHeader}>
            <div className={ui.rowBetween}>
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--pf-text-secondary)' }}>
                Danh sách dự án ({projects.length})
              </span>
            </div>
            <input
              type="search"
              className={ui.input}
              style={{ minHeight: 32, fontSize: 12 }}
              placeholder="Lọc mã hoặc tên dự án..."
              value={railSearch}
              onChange={(e) => setRailSearch(e.target.value)}
            />
          </div>

          <div className={styles.railItems}>
            {filteredRailProjects.map((p) => {
              const selected = p.id === activeProject.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => selectProject(p.id)}
                  className={cx(styles.railItem, selected && styles.railItemActive)}
                  aria-current={selected ? 'true' : undefined}
                >
                  <div className={styles.railCodeRow}>
                    <span className={styles.railCode}>{p.code}</span>
                    <Badge tone={projStatusTone(p.status)}>{PROJ_STATUS_LABEL[p.status]}</Badge>
                  </div>
                  <div className={styles.railTitle}>{p.name}</div>
                  <div className={styles.railMeta}>
                    <span>{p.members.length} thành viên</span>
                    <span className="pf-mono">{p.progress}%</span>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right Selected Project Workspace */}
        <div className={styles.detailCol}>
          {/* Selected Project Header Card */}
          <section className={ui.card} style={{ padding: '18px 20px' }}>
            <div className={ui.rowBetween}>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className={ui.row} style={{ gap: 8, marginBottom: 6 }}>
                  <span
                    className="pf-mono"
                    style={{
                      fontSize: 12,
                      fontWeight: 600,
                      padding: '2px 8px',
                      borderRadius: 6,
                      background: 'var(--pf-surface-3)',
                      color: 'var(--pf-text-secondary)',
                    }}
                  >
                    {activeProject.code}
                  </span>
                  <Badge tone={projStatusTone(activeProject.status)}>{PROJ_STATUS_LABEL[activeProject.status]}</Badge>
                  <span style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>
                    Trưởng nhóm: <strong>{activeProject.leadName}</strong>
                  </span>
                </div>
                <h2 style={{ fontSize: 18, fontWeight: 600 }}>{activeProject.name}</h2>
              </div>

              <div className={ui.row}>
                {canApply ? (
                  <Button variant="primary" size="sm" onClick={() => setApplyOpen(true)}>
                    Ứng tuyển tham gia
                  </Button>
                ) : currentUser.role === 'TRAINEE' ? (
                  <Badge tone="neutral">Hoàn thành Training để ứng tuyển</Badge>
                ) : null}
              </div>
            </div>
          </section>

          {/* 4 Separate Project Tabs (Testing moved to dedicated /testing tab for Tester) */}
          <Tabs
            ariaLabel="Thông tin dự án đang chọn"
            activeId={activeTab}
            onChange={(id) => setQueryParam('tab', id)}
            tabs={[
              { id: 'info', label: 'Thông tin chung' },
              { id: 'github', label: 'Pull code & GitHub', count: activeProject.githubActivities.length },
              { id: 'members', label: 'Thành viên', count: activeProject.members.length },
              { id: 'release', label: 'Nghiệm thu & Chứng chỉ' },
            ]}
          />

          {/* TAB 1: Info */}
          {activeTab === 'info' ? (
            <section role="tabpanel" className={ui.card}>
              <div className={ui.cardBody} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                <div>
                  <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 6 }}>Mục tiêu & Phạm vi</h3>
                  <p style={{ fontSize: 14, color: 'var(--pf-text-secondary)', lineHeight: 1.6 }}>
                    {activeProject.description}
                  </p>
                </div>

                <div className={ui.grid3}>
                  <div style={{ padding: 14, borderRadius: 9, background: 'var(--pf-surface-subtle)' }}>
                    <div style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>Tiến độ tổng thể</div>
                    <div className="pf-mono" style={{ fontSize: 20, fontWeight: 600, marginTop: 4 }}>
                      {activeProject.progress}%
                    </div>
                    <div className={ui.progressTrack} style={{ marginTop: 8 }}>
                      <div className={ui.progressFill} style={{ width: `${activeProject.progress}%` }} />
                    </div>
                  </div>

                  <div style={{ padding: 14, borderRadius: 9, background: 'var(--pf-surface-subtle)' }}>
                    <div style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>Tình hình lỗi mở</div>
                    <div className="pf-mono" style={{ fontSize: 20, fontWeight: 600, marginTop: 4 }}>
                      {projectBugs.filter((b) => b.status !== 'CLOSED').length} lỗi
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate(`/testing?project=${activeProject.id}`)}
                      style={{ fontSize: 12, color: 'var(--pf-primary)', fontWeight: 500, marginTop: 6 }}
                    >
                      Sang khu Kiểm thử →
                    </button>
                  </div>

                  <div style={{ padding: 14, borderRadius: 9, background: 'var(--pf-surface-subtle)' }}>
                    <div style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>Kho mã nguồn GitHub</div>
                    {activeProject.repoUrl ? (
                      <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <a
                          href={activeProject.repoUrl}
                          target="_blank"
                          rel="noreferrer"
                          style={{ fontSize: 13, fontWeight: 500, color: 'var(--pf-primary)', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                        >
                          Mở kho mã nguồn <ExternalLink size={13} />
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(`git clone ${activeProject.repoUrl}.git`).catch(() => {});
                            notify('Đã sao chép lệnh git clone vào clipboard.');
                          }}
                          style={{ fontSize: 11, color: 'var(--pf-text-secondary)', display: 'inline-flex', alignItems: 'center', gap: 4, width: 'fit-content' }}
                        >
                          <Copy size={12} /> Sao chép lệnh git clone
                        </button>
                      </div>
                    ) : (
                      <div style={{ fontSize: 13, color: 'var(--pf-text-muted)', marginTop: 6 }}>Chưa gắn repo</div>
                    )}
                  </div>
                </div>
              </div>
            </section>
          ) : null}

          {/* TAB 2: Pull Code & GitHub (Dedicated PRs, branches, commits) */}
          {activeTab === 'github' ? (
            <section role="tabpanel" className={ui.card} style={{ overflow: 'hidden' }}>
              <div className={ui.cardHeader}>
                <div className={ui.row} style={{ gap: 6 }}>
                  {[
                    { id: 'ALL', label: `Tất cả (${activeProject.githubActivities.length})` },
                    { id: 'PR', label: 'Pull Requests' },
                    { id: 'COMMIT', label: 'Commits trực tiếp' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className={cx(ui.chip, gitFilter === f.id && ui.chipActive)}
                      style={{ minHeight: 28 }}
                      onClick={() => setGitFilter(f.id as typeof gitFilter)}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className={ui.row}>
                  <Button variant="secondary" size="sm" onClick={() => syncProjectGithub(activeProject.id)}>
                    <RefreshCw size={13} /> Đồng bộ GitHub
                  </Button>
                  {activeProject.repoUrl ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        navigator.clipboard?.writeText(`git clone ${activeProject.repoUrl}.git`).catch(() => {});
                        notify('Đã sao chép lệnh git clone.');
                      }}
                    >
                      <Copy size={13} /> Copy git clone
                    </Button>
                  ) : null}
                </div>
              </div>

              <div
                style={{
                  padding: '8px 16px',
                  borderBottom: '1px solid var(--pf-border)',
                  background: 'var(--pf-surface-subtle)',
                  fontSize: 12,
                  color: 'var(--pf-text-secondary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  flexWrap: 'wrap',
                }}
              >
                <span>
                  {currentUser.githubUsername ? (
                    <>
                      Đang tự động khớp Pull Request & Commit theo tài khoản GitHub{' '}
                      <strong className="pf-mono">@{currentUser.githubUsername}</strong>
                    </>
                  ) : (
                    'Chưa gắn GitHub Username trong Hồ sơ cá nhân để tự động khớp đóng góp PR.'
                  )}
                </span>
                {!currentUser.githubUsername ? (
                  <button
                    type="button"
                    onClick={() => navigate('/profile')}
                    style={{ fontSize: 12, fontWeight: 500, color: 'var(--pf-primary)' }}
                  >
                    Gắn GitHub ngay →
                  </button>
                ) : null}
              </div>

              {filteredGit.length === 0 ? (
                <EmptyState
                  icon={<GitPullRequest size={20} />}
                  title="Chưa có Pull Request hoặc Commit nào"
                  description="Khi thành viên đẩy code lên GitHub repo của dự án này, hệ thống sẽ tự động đồng bộ tại đây."
                />
              ) : (
                <div className={ui.dividerList}>
                  {filteredGit.map((act) => (
                    <div key={act.id} className={ui.cardBodyCompact}>
                      <div className={ui.rowBetween}>
                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, minWidth: 0, flex: 1 }}>
                          <span
                            style={{
                              width: 32,
                              height: 32,
                              borderRadius: 8,
                              background:
                                act.type === 'PR_OPEN'
                                  ? 'var(--pf-primary-soft)'
                                  : act.type === 'PR_MERGED'
                                  ? 'var(--pf-success-soft)'
                                  : 'var(--pf-surface-subtle)',
                              color:
                                act.type === 'PR_OPEN'
                                  ? 'var(--pf-primary)'
                                  : act.type === 'PR_MERGED'
                                  ? 'var(--pf-success)'
                                  : 'var(--pf-text-secondary)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                            }}
                          >
                            {act.type === 'COMMIT' ? <GitCommit size={16} /> : <GitPullRequest size={16} />}
                          </span>

                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div className={ui.row} style={{ gap: 8 }}>
                              <strong style={{ fontSize: 13 }}>{act.message}</strong>
                              <Badge
                                tone={
                                  act.type === 'PR_MERGED' ? 'success' : act.type === 'PR_OPEN' ? 'primary' : 'neutral'
                                }
                              >
                                {act.type === 'PR_MERGED'
                                  ? 'PR Đã gộp'
                                  : act.type === 'PR_OPEN'
                                  ? 'PR Đang mở'
                                  : 'Commit'}
                              </Badge>
                            </div>
                            <div
                              className={ui.row}
                              style={{ fontSize: 12, color: 'var(--pf-text-muted)', marginTop: 4, gap: 10 }}
                            >
                              <span>
                                {act.authorName} (@{act.githubUsername})
                              </span>
                              {currentUser.githubUsername &&
                              act.githubUsername.toLowerCase() === currentUser.githubUsername.toLowerCase() ? (
                                <Badge tone="primary">Của bạn</Badge>
                              ) : null}
                              <span>·</span>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }} className="pf-mono">
                                <GitBranch size={12} /> {act.branch}
                              </span>
                              <span>·</span>
                              <span className="pf-mono">{act.ref}</span>
                              {act.filesChanged ? <span>· {act.filesChanged} tệp</span> : null}
                              <span>· {act.timestamp}</span>
                            </div>
                          </div>
                        </div>

                        <Badge tone="neutral">{act.filesChanged ? `${act.filesChanged} tệp` : act.ref}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ) : null}

          {/* TAB 3: Members */}
          {activeTab === 'members' ? (
            <div role="tabpanel" className={ui.stack}>
              {isLeadOrManager && activeProject.applications.some((a) => a.status === 'PENDING') ? (
                <section className={ui.card}>
                  <div className={ui.cardHeader}>
                    <div className={ui.cardTitle}>Đơn ứng tuyển chờ duyệt</div>
                  </div>
                  <div className={ui.dividerList}>
                    {activeProject.applications
                      .filter((a) => a.status === 'PENDING')
                      .map((app) => (
                        <div key={app.id} className={ui.cardBodyCompact}>
                          <div className={ui.rowBetween}>
                            <div>
                              <div className={ui.row} style={{ gap: 8 }}>
                                <strong style={{ fontSize: 13 }}>{app.fullName}</strong>
                                <Badge tone="primary">{POSITION_LABELS[app.position]}</Badge>
                              </div>
                              <p style={{ fontSize: 12, color: 'var(--pf-text-secondary)', marginTop: 4 }}>{app.note}</p>
                            </div>
                            <div className={ui.row}>
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => reviewProjectApplication(activeProject.id, app.id, 'REJECTED')}
                              >
                                Từ chối
                              </Button>
                              <Button
                                variant="primary"
                                size="sm"
                                onClick={() => reviewProjectApplication(activeProject.id, app.id, 'APPROVED')}
                              >
                                Chấp nhận
                              </Button>
                            </div>
                          </div>
                        </div>
                      ))}
                  </div>
                </section>
              ) : null}

              <section className={ui.card} style={{ overflow: 'hidden' }}>
                <div className={ui.tableRegion} role="region" tabIndex={0} aria-label="Thành viên dự án">
                  <table className={ui.table}>
                    <thead>
                      <tr>
                        <th>Thành viên</th>
                        <th>Vị trí chuyên môn</th>
                        <th>Quyền Tester</th>
                        <th>Xác nhận bàn giao</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeProject.members.map((m) => (
                        <tr key={m.id}>
                          <td data-label="Thành viên">
                            <div style={{ fontWeight: 500 }}>
                              {m.fullName} {m.isLead ? <Badge tone="primary">Trưởng nhóm</Badge> : null}
                            </div>
                            <div style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>{m.email}</div>
                          </td>
                          <td data-label="Vị trí">{POSITION_LABELS[m.position]}</td>
                          <td data-label="Quyền Tester">
                            {isLeadOrManager ? (
                              <Button
                                size="sm"
                                variant={m.canTest ? 'primary' : 'secondary'}
                                onClick={() => toggleProjectMemberFlag(activeProject.id, m.id, 'canTest')}
                              >
                                {m.canTest ? 'Có quyền Test' : 'Chưa cấp'}
                              </Button>
                            ) : (
                              <Badge tone={m.canTest ? 'success' : 'neutral'}>{m.canTest ? 'Tester' : 'Dev'}</Badge>
                            )}
                          </td>
                          <td data-label="Bàn giao">
                            {isLeadOrManager ? (
                              <Button
                                size="sm"
                                variant={m.isDeliverableVerified ? 'primary' : 'secondary'}
                                onClick={() => toggleProjectMemberFlag(activeProject.id, m.id, 'isDeliverableVerified')}
                              >
                                {m.isDeliverableVerified ? 'Đã xác nhận' : 'Chờ xác nhận'}
                              </Button>
                            ) : (
                              <Badge tone={m.isDeliverableVerified ? 'success' : 'warning'}>
                                {m.isDeliverableVerified ? 'Đạt' : 'Chưa xác nhận'}
                              </Badge>
                            )}
                          </td>
                          <td data-label="Chi tiết" style={{ textAlign: 'right' }}>
                            <Button variant="ghost" size="sm" onClick={() => setSelectedMemberId(m.id)}>
                              Xem chi tiết
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          ) : null}

          {/* TAB 4: Release Gate & Certificates */}
          {activeTab === 'release' ? (
            <div role="tabpanel" className={ui.stack}>
              <section className={ui.card}>
                <div className={ui.cardHeader}>
                  <div className={ui.cardTitle}>
                    <ShieldCheck size={16} style={{ color: 'var(--pf-primary)' }} /> Cổng nghiệm thu xuất xưởng (Release
                    Gate)
                  </div>
                  <Badge tone={gatePassed ? 'success' : 'warning'}>
                    {gatePassed ? 'Đủ 100% điều kiện' : 'Chưa đủ điều kiện'}
                  </Badge>
                </div>
                <div className={ui.dividerList}>
                  {[
                    {
                      ok: criticalOpen === 0,
                      label: 'Không còn lỗi mức Nghiêm trọng (Critical) đang mở',
                      detail: criticalOpen === 0 ? '0 lỗi tồn đọng' : `Còn ${criticalOpen} lỗi cần xử lý`,
                      action: () => navigate(`/testing?project=${activeProject.id}`),
                    },
                    {
                      ok: highOpen === 0,
                      label: 'Không còn lỗi mức Cao (High) đang mở',
                      detail: highOpen === 0 ? '0 lỗi tồn đọng' : `Còn ${highOpen} lỗi chưa đóng`,
                      action: () => navigate(`/testing?project=${activeProject.id}`),
                    },
                    {
                      ok: openRunsCount === 0,
                      label: '100% đợt kiểm thử (Test Run) đã hoàn thành và khóa sổ',
                      detail: openRunsCount === 0 ? 'Đã khóa toàn bộ' : `Còn ${openRunsCount} đợt kiểm thử đang mở`,
                      action: () => navigate(`/testing?project=${activeProject.id}`),
                    },
                    {
                      ok: unverifiedDeliverables === 0,
                      label: 'Toàn bộ thành viên dự án đã được xác nhận bàn giao',
                      detail:
                        unverifiedDeliverables === 0
                          ? 'Đầy đủ 100%'
                          : `Còn ${unverifiedDeliverables} thành viên chưa xác nhận`,
                      action: () => setQueryParam('tab', 'members'),
                    },
                  ].map((item, idx) => (
                    <div key={idx} className={ui.cardBodyCompact}>
                      <div className={ui.rowBetween}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          {item.ok ? (
                            <CheckCircle2 size={17} style={{ color: 'var(--pf-success)' }} />
                          ) : (
                            <XCircle size={17} style={{ color: 'var(--pf-danger)' }} />
                          )}
                          <div>
                            <div style={{ fontSize: 13, fontWeight: 500 }}>{item.label}</div>
                            <div style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>{item.detail}</div>
                          </div>
                        </div>
                        {!item.ok ? (
                          <Button variant="secondary" size="sm" onClick={item.action}>
                            Xử lý ngay
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
                <div className={ui.cardFooter}>
                  <span style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>
                    {activeProject.status === 'RELEASED'
                      ? 'Dự án đã hoàn tất nghiệm thu và mở khóa cấp Chứng chỉ số.'
                      : 'Chỉ Chủ nhiệm xưởng (Lab Manager) mới có quyền chốt nghiệm thu cuối cùng.'}
                  </span>
                  {activeProject.status !== 'RELEASED' ? (
                    <Button
                      variant="primary"
                      disabled={!gatePassed || !canComplete}
                      onClick={() => completeProjectRelease(activeProject.id)}
                    >
                      Chốt nghiệm thu & Xuất xưởng
                    </Button>
                  ) : null}
                </div>
              </section>

              <section className={ui.card}>
                <div className={ui.cardHeader}>
                  <div className={ui.cardTitle}>
                    <Award size={16} style={{ color: 'var(--pf-primary)' }} /> Chứng chỉ số thành viên dự án
                  </div>
                </div>
                <div className={ui.dividerList}>
                  {activeProject.members.map((m) => {
                    const cert = certificates.find(
                      (c) => c.projectCode === activeProject.code && c.recipientEmail === m.email
                    );
                    return (
                      <div key={m.id} className={ui.cardBodyCompact}>
                        <div className={ui.rowBetween}>
                          <div>
                            <div style={{ fontSize: 13, fontWeight: 600 }}>{m.fullName}</div>
                            <div style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>
                              {POSITION_LABELS[m.position]} {cert ? `· Mã ${cert.code}` : ''}
                            </div>
                          </div>
                          {cert ? (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => navigate(`/verify/${cert.code}`)}
                            >
                              Xem trang xác minh
                            </Button>
                          ) : activeProject.status === 'RELEASED' && canComplete ? (
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => issueCertificate(activeProject.id, m.email)}
                            >
                              Cấp chứng chỉ số
                            </Button>
                          ) : (
                            <Badge tone="neutral">Chờ dự án xuất xưởng</Badge>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          ) : null}
        </div>
      </div>

      {/* Create Project Dialog */}
      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Tạo dự án thực chiến mới"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Hủy
            </Button>
            <Button variant="primary" onClick={handleCreate}>
              Tạo dự án
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreate} className={ui.stack}>
          <div className={ui.grid2}>
            <div className={ui.field}>
              <label htmlFor="p-code" className={ui.label}>
                Mã dự án
              </label>
              <input
                id="p-code"
                className={ui.input}
                placeholder="VD: POLY-ERP"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </div>
            <div className={ui.field}>
              <label htmlFor="p-repo" className={ui.label}>
                Đường dẫn GitHub (tùy chọn)
              </label>
              <input
                id="p-repo"
                className={ui.input}
                placeholder="https://github.com/..."
                value={repo}
                onChange={(e) => setRepo(e.target.value)}
              />
            </div>
          </div>
          <div className={ui.field}>
            <label htmlFor="p-name" className={ui.label}>
              Tên dự án
            </label>
            <input
              id="p-name"
              className={ui.input}
              placeholder="Ví dụ: Cổng quản lý thiết bị phòng Lab"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className={ui.field}>
            <label htmlFor="p-desc" className={ui.label}>
              Mô tả phạm vi
            </label>
            <textarea
              id="p-desc"
              className={ui.textarea}
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
            />
          </div>
          {formErr ? <div className={ui.fieldError}>{formErr}</div> : null}
        </form>
      </Dialog>

      {/* Apply to Project Dialog */}
      <Dialog
        open={applyOpen}
        onClose={() => setApplyOpen(false)}
        title={`Ứng tuyển vào dự án ${activeProject.code}`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setApplyOpen(false)}>
              Hủy
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                applyToProject(activeProject.id, applyPos, applyNote || 'Em muốn đăng ký tham gia dự án.');
                setApplyOpen(false);
                setApplyNote('');
              }}
            >
              Gửi đơn ứng tuyển
            </Button>
          </>
        }
      >
        <div className={ui.stack}>
          <div className={ui.field}>
            <label htmlFor="app-pos" className={ui.label}>
              Vị trí mong muốn
            </label>
            <select
              id="app-pos"
              className={ui.select}
              value={applyPos}
              onChange={(e) => setApplyPos(e.target.value as PositionKey)}
            >
              {(Object.keys(POSITION_LABELS) as PositionKey[]).map((k) => (
                <option key={k} value={k}>
                  {POSITION_LABELS[k]}
                </option>
              ))}
            </select>
          </div>
          <div className={ui.field}>
            <label htmlFor="app-note" className={ui.label}>
              Giới thiệu ngắn kỹ năng của bạn
            </label>
            <textarea
              id="app-note"
              className={ui.textarea}
              placeholder="Ví dụ: Em có kinh nghiệm React + TypeScript và có thể trực 3 ca/tuần..."
              value={applyNote}
              onChange={(e) => setApplyNote(e.target.value)}
            />
          </div>
        </div>
      </Dialog>

      {/* Project Member Detail Drawer */}
      <Drawer
        open={Boolean(selectedMember)}
        onClose={() => setSelectedMemberId(null)}
        title={selectedMember ? `Chi tiết thành viên dự án · ${selectedMember.fullName}` : 'Chi tiết thành viên dự án'}
        footer={
          <Button variant="secondary" onClick={() => setSelectedMemberId(null)}>
            Đóng
          </Button>
        }
      >
        {selectedMember ? (
          <div className={ui.stack}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <Avatar name={selectedMember.fullName} size="lg" />
              <div style={{ minWidth: 0 }}>
                <div className={ui.row} style={{ gap: 8 }}>
                  <span style={{ fontSize: 16, fontWeight: 600 }}>{selectedMember.fullName}</span>
                  {selectedMember.isLead ? <Badge tone="primary">Trưởng nhóm</Badge> : null}
                </div>
                <div style={{ fontSize: 12, color: 'var(--pf-text-muted)', marginTop: 2 }}>
                  {selectedMember.email}
                </div>
                <div style={{ fontSize: 12, color: 'var(--pf-text-secondary)', marginTop: 3 }}>
                  {selectedMember.role ? getRoleLabelVi(selectedMember.role) : 'Thành viên dự án'}
                  {selectedMember.teamName ? ` · ${selectedMember.teamName}` : ''}
                </div>
              </div>
            </div>

            {/* Role, GitHub & Positions */}
            <div className={ui.grid2} style={{ gap: 10 }}>
              <div style={{ padding: 12, borderRadius: 8, background: 'var(--pf-surface-subtle)' }}>
                <div style={{ fontSize: 11, color: 'var(--pf-text-muted)' }}>Vị trí trong dự án</div>
                <div style={{ fontSize: 13, fontWeight: 600, marginTop: 3 }}>
                  {POSITION_LABELS[selectedMember.position]}
                </div>
              </div>
              <div style={{ padding: 12, borderRadius: 8, background: 'var(--pf-surface-subtle)' }}>
                <div style={{ fontSize: 11, color: 'var(--pf-text-muted)' }}>GitHub</div>
                <div className="pf-mono" style={{ fontSize: 13, fontWeight: 600, marginTop: 3 }}>
                  {selectedMember.githubUsername ? `@${selectedMember.githubUsername}` : 'Chưa liên kết'}
                </div>
              </div>
            </div>

            <div className={ui.stackSm}>
              <span className={ui.label}>Thẻ chuyên môn &amp; Trạng thái dự án</span>
              <div className={ui.row} style={{ gap: 6 }}>
                {(selectedMember.positions && selectedMember.positions.length > 0
                  ? selectedMember.positions
                  : [selectedMember.position]
                ).map((pos) => (
                  <Badge key={pos} tone={pos === 'QA_QC' ? 'warning' : 'primary'}>
                    {POSITION_LABELS[pos]}
                  </Badge>
                ))}
              </div>
              <div className={ui.row} style={{ gap: 6 }}>
                <Badge tone={selectedMember.canTest ? 'success' : 'neutral'}>
                  {selectedMember.canTest ? 'Có quyền Tester' : 'Chưa cấp quyền Test'}
                </Badge>
                <Badge tone={selectedMember.isDeliverableVerified ? 'success' : 'warning'}>
                  {selectedMember.isDeliverableVerified ? 'Đã xác nhận bàn giao' : 'Chờ xác nhận bàn giao'}
                </Badge>
              </div>
            </div>

            {/* Contributions inside THIS project */}
            <div className={ui.stackSm}>
              <span className={ui.label}>Đóng góp trong dự án {activeProject.code}</span>
              <div className={ui.grid3} style={{ gap: 10 }}>
                <div style={{ padding: 12, borderRadius: 8, background: 'var(--pf-surface-subtle)' }}>
                  <div style={{ fontSize: 11, color: 'var(--pf-text-muted)' }}>Commits</div>
                  <div className="pf-mono" style={{ fontSize: 18, fontWeight: 700, marginTop: 2 }}>
                    {selectedMemberGitStats.commits}
                  </div>
                </div>
                <div style={{ padding: 12, borderRadius: 8, background: 'var(--pf-surface-subtle)' }}>
                  <div style={{ fontSize: 11, color: 'var(--pf-text-muted)' }}>PR đã gộp</div>
                  <div className="pf-mono" style={{ fontSize: 18, fontWeight: 700, marginTop: 2, color: 'var(--pf-success)' }}>
                    {selectedMemberGitStats.mergedPrs}
                  </div>
                </div>
                <div style={{ padding: 12, borderRadius: 8, background: 'var(--pf-surface-subtle)' }}>
                  <div style={{ fontSize: 11, color: 'var(--pf-text-muted)' }}>PR đang mở</div>
                  <div className="pf-mono" style={{ fontSize: 18, fontWeight: 700, marginTop: 2, color: 'var(--pf-primary)' }}>
                    {selectedMemberGitStats.openPrs}
                  </div>
                </div>
              </div>
            </div>

            {/* Achievements Badges */}
            <div className={ui.stackSm}>
              <span className={ui.label}>
                Thẻ thành tựu ({selectedMember.achievements?.length ?? 0})
              </span>
              {!selectedMember.achievements || selectedMember.achievements.length === 0 ? (
                <div style={{ fontSize: 13, color: 'var(--pf-text-muted)' }}>
                  Chưa có thẻ thành tựu nào được ghi nhận.
                </div>
              ) : (
                selectedMember.achievements.map((ach) => (
                  <div key={ach.id} className={ui.card} style={{ padding: 12 }}>
                    <div className={ui.rowBetween} style={{ marginBottom: 4 }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600 }}>
                        <span style={{ color: 'var(--pf-primary)' }}>{memberAchievementIcon(ach.category)}</span>
                        {ach.title}
                      </span>
                      {ach.projectCode ? <Badge tone="primary">{ach.projectCode}</Badge> : null}
                    </div>
                    <p style={{ fontSize: 12, color: 'var(--pf-text-secondary)' }}>{ach.detail}</p>
                    <div style={{ fontSize: 11, color: 'var(--pf-text-faint)', marginTop: 4 }}>
                      Ghi nhận ngày {ach.issuedDate}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : null}
      </Drawer>
    </div>
  );
};
