import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Code2,
  FlaskConical,
  FolderKanban,
  Lock,
  Shield,
  Trophy,
  Users,
} from 'lucide-react';
import { useRouter } from '../router/RouterContext';
import { useAppStore } from '../store/AppStoreContext';
import { POSITION_LABELS } from '../store/initialData';
import { formatPercentVi, getRoleLabelVi, stripVietnameseAccents } from '../store/level';
import { AchievementRecord, PositionKey, UserAccount } from '../store/types';
import { Avatar, Badge, Button, Drawer, EmptyState, Tabs, cx } from '../components/Primitives';
import ui from '../styles/ui.module.css';

const DEV_POSITIONS: PositionKey[] = ['FRONTEND', 'BACKEND', 'FULLSTACK', 'MOBILE', 'DEVOPS'];

function achievementIcon(cat: AchievementRecord['category']) {
  if (cat === 'PROJECT') return <FolderKanban size={15} />;
  if (cat === 'TESTING') return <FlaskConical size={15} />;
  if (cat === 'LEADERSHIP') return <Shield size={15} />;
  return <Award size={15} />;
}

export const PeoplePage: React.FC = () => {
  const { navigate, searchParams, setQueryParam } = useRouter();
  const { currentUser, users, certificates, notify } = useAppStore();

  const canViewAllStats =
    currentUser.role === 'TEAM_LEAD' ||
    currentUser.role === 'LAB_MANAGER' ||
    currentUser.role === 'DEVELOPER';
  const isTrainee = currentUser.role === 'TRAINEE';
  const isMember = currentUser.role === 'MEMBER';

  const rawTab = searchParams.get('tab') || 'directory';
  const activeTab = rawTab === 'leaderboard' && canViewAllStats ? 'leaderboard' : 'directory';

  useEffect(() => {
    if (!canViewAllStats && rawTab === 'leaderboard') {
      setQueryParam('tab', 'directory');
    }
  }, [canViewAllStats, rawTab, setQueryParam]);

  // Role/Skill tag filter (Tester, All Dev, Frontend, Backend...) + Team + Availability
  const [roleTagFilter, setRoleTagFilter] = useState<'ALL' | 'QA_QC' | 'ALL_DEV' | PositionKey>('ALL');
  const [teamFilter, setTeamFilter] = useState<string>('ALL');
  const [searchDir, setSearchDir] = useState('');
  const [onlyAvailable, setOnlyAvailable] = useState(false);

  // Member Achievement Drawer
  const [inspectUser, setInspectUser] = useState<UserAccount | null>(null);

  // Contribution Comparison tab
  const [lbTrack, setLbTrack] = useState<'ATTENDANCE' | 'PROJECTS' | 'TESTING'>('ATTENDANCE');

  const activeUsers = useMemo(() => users.filter((u) => u.status !== 'LOCKED'), [users]);

  const teamsList = useMemo(() => {
    const map = new Map<string, number>();
    activeUsers
      .filter((u) => u.status === 'ACTIVE')
      .forEach((u) => map.set(u.teamName, (map.get(u.teamName) || 0) + 1));
    return Array.from(map.entries());
  }, [activeUsers]);

  const filteredDirectory = useMemo(() => {
    const q = stripVietnameseAccents(searchDir.trim());
    return activeUsers.filter((u) => {
      const mRoleTag =
        roleTagFilter === 'ALL'
          ? true
          : roleTagFilter === 'ALL_DEV'
          ? u.positions.some((p) => DEV_POSITIONS.includes(p))
          : u.positions.includes(roleTagFilter);
      const mTeam = teamFilter === 'ALL' || u.teamName === teamFilter;
      const mAvail = !onlyAvailable || u.isAvailable;
      const haystack = stripVietnameseAccents(
        `${u.fullName} ${u.email} ${u.teamName} ${u.positions.map((p) => POSITION_LABELS[p]).join(' ')} ${u.achievements
          .map((a) => `${a.title} ${a.projectCode || ''}`)
          .join(' ')}`
      );
      const mQ = !q || haystack.includes(q);
      return mRoleTag && mTeam && mAvail && mQ;
    });
  }, [activeUsers, roleTagFilter, teamFilter, onlyAvailable, searchDir]);

  const leaderboardList = useMemo(() => {
    const active = users.filter((u) => u.status === 'ACTIVE');
    return [...active].sort((a, b) => {
      if (lbTrack === 'ATTENDANCE') return b.attendanceRate - a.attendanceRate;
      if (lbTrack === 'PROJECTS') {
        const diff = (b.stats?.completedProjectsCount ?? 0) - (a.stats?.completedProjectsCount ?? 0);
        return diff !== 0 ? diff : (b.stats?.mergedPrCount ?? 0) - (a.stats?.mergedPrCount ?? 0);
      }
      return (b.stats?.bugsVerifiedCount ?? 0) - (a.stats?.bugsVerifiedCount ?? 0);
    });
  }, [users, lbTrack]);

  const testerCount = activeUsers.filter((u) => u.positions.includes('QA_QC')).length;
  const devCount = activeUsers.filter((u) => u.positions.some((p) => DEV_POSITIONS.includes(p))).length;

  return (
    <div className={ui.pageWide}>
      <div className={ui.pageHead}>
        <div>
          <h1 className={ui.pageTitle}>Nhân sự & Thành tựu đóng góp</h1>
          <p className={ui.pageSub}>
            Lọc nhanh thành viên theo thẻ chuyên môn (Tester, Dev, UI/UX…) và xem thẻ thành tựu đóng góp dự án trước
            khi mời vào nhóm.
          </p>
        </div>
      </div>

      {canViewAllStats ? (
        <Tabs
          ariaLabel="Phân mục nhân sự"
          activeId={activeTab}
          onChange={(id) => setQueryParam('tab', id)}
          tabs={[
            { id: 'directory', label: 'Danh bạ & Lọc thẻ chuyên môn', count: activeUsers.length },
            { id: 'leaderboard', label: 'Thống kê Chuyên cần & Đóng góp' },
          ]}
        />
      ) : (
        <div className={ui.rowBetween} style={{ borderBottom: '1px solid var(--pf-border)', gap: 12 }}>
          <div className={ui.tablist} role="tablist" aria-label="Phân mục nhân sự" style={{ borderBottom: 'none' }}>
            <button
              type="button"
              role="tab"
              aria-selected={true}
              className={ui.tab}
              onClick={() => setQueryParam('tab', 'directory')}
            >
              <span>Danh bạ &amp; Lọc thẻ chuyên môn</span>
              <span className={ui.tabCount}>{activeUsers.length}</span>
            </button>
            {isTrainee ? (
              <button
                type="button"
                role="tab"
                aria-selected={false}
                aria-disabled="true"
                disabled
                className={ui.tab}
                style={{ opacity: 0.55, cursor: 'not-allowed' }}
                title="Hoàn thành lộ trình Training và lên Thành viên chính thức để mở khóa Bảng xếp hạng"
                aria-label="Hoàn thành lộ trình Training và lên Thành viên chính thức để mở khóa Bảng xếp hạng"
              >
                <Lock size={13} aria-hidden="true" />
                <span>Thống kê &amp; Bảng xếp hạng 🔒</span>
              </button>
            ) : null}
          </div>

          {isMember ? (
            <button
              type="button"
              onClick={() => navigate('/today')}
              style={{
                fontSize: 12,
                fontWeight: 500,
                color: 'var(--pf-primary)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '6px 0',
              }}
            >
              <Trophy size={13} />
              <span>Xem Bảng vinh danh Top 5 tại Trang chủ</span>
              <ArrowRight size={12} />
            </button>
          ) : null}
        </div>
      )}

      {activeTab === 'directory' ? (
        <div role="tabpanel" className={ui.stack}>
          {/* Tier 1: Prominent Role / Skill Tag Chips (Tester, Dev, Fullstack...) */}
          <div className={ui.card} style={{ padding: '14px 16px' }}>
            <div className={ui.stackSm}>
              <div className={ui.row} style={{ gap: 6 }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--pf-text-secondary)', marginRight: 4 }}>
                  Thẻ chuyên môn:
                </span>
                <button
                  type="button"
                  className={cx(ui.chip, roleTagFilter === 'ALL' && ui.chipActive)}
                  onClick={() => setRoleTagFilter('ALL')}
                >
                  Tất cả ({activeUsers.length})
                </button>
                <button
                  type="button"
                  className={cx(ui.chip, roleTagFilter === 'QA_QC' && ui.chipActive)}
                  onClick={() => setRoleTagFilter('QA_QC')}
                >
                  <FlaskConical size={13} /> Tester (QA) ({testerCount})
                </button>
                <button
                  type="button"
                  className={cx(ui.chip, roleTagFilter === 'ALL_DEV' && ui.chipActive)}
                  onClick={() => setRoleTagFilter('ALL_DEV')}
                >
                  <Code2 size={13} /> Tất cả Dev ({devCount})
                </button>
                {(['FRONTEND', 'BACKEND', 'FULLSTACK', 'MOBILE', 'UI_UX', 'DEVOPS'] as PositionKey[]).map((pos) => (
                  <button
                    key={pos}
                    type="button"
                    className={cx(ui.chip, roleTagFilter === pos && ui.chipActive)}
                    onClick={() => setRoleTagFilter(pos)}
                  >
                    {POSITION_LABELS[pos]}
                  </button>
                ))}
              </div>

              <div className={ui.rowBetween} style={{ paddingTop: 10, borderTop: '1px solid var(--pf-border)' }}>
                <div className={ui.row} style={{ flex: 1 }}>
                  <input
                    type="search"
                    className={ui.input}
                    style={{ maxWidth: 320, minHeight: 34 }}
                    placeholder="Tìm tên, email, dự án hoặc thẻ thành tựu..."
                    value={searchDir}
                    onChange={(e) => setSearchDir(e.target.value)}
                  />
                  <select
                    className={ui.select}
                    style={{ width: 'auto', minHeight: 34 }}
                    value={teamFilter}
                    onChange={(e) => setTeamFilter(e.target.value)}
                    aria-label="Lọc theo ban chuyên môn"
                  >
                    <option value="ALL">Tất cả ban chuyên môn</option>
                    {teamsList.map(([tName, cnt]) => (
                      <option key={tName} value={tName}>
                        {tName} ({cnt})
                      </option>
                    ))}
                  </select>
                </div>

                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                  <input
                    type="checkbox"
                    checked={onlyAvailable}
                    onChange={(e) => setOnlyAvailable(e.target.checked)}
                  />
                  Chỉ hiện người đang sẵn sàng nhận dự án
                </label>
              </div>
            </div>
          </div>

          {/* Directory Table with Skill Tags & Achievements Preview */}
          <section className={ui.card} style={{ overflow: 'hidden' }}>
            {filteredDirectory.length === 0 ? (
              <EmptyState
                icon={<Users size={20} />}
                title="Không tìm thấy thành viên phù hợp"
                description="Thử chọn lại Tất cả thẻ chuyên môn hoặc xóa từ khóa tìm kiếm."
                action={
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setRoleTagFilter('ALL');
                      setTeamFilter('ALL');
                      setSearchDir('');
                      setOnlyAvailable(false);
                    }}
                  >
                    Đặt lại bộ lọc
                  </Button>
                }
              />
            ) : (
              <div className={ui.tableRegion} role="region" tabIndex={0} aria-label="Danh bạ nhân sự">
                <table className={ui.table}>
                  <thead>
                    <tr>
                      <th>Thành viên</th>
                      <th>Thẻ chuyên môn</th>
                      <th>{canViewAllStats ? 'Đóng góp & Thẻ thành tựu' : 'Thẻ thành tựu'}</th>
                      {canViewAllStats ? <th>Chuyên cần</th> : null}
                      <th>Trạng thái</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredDirectory.map((m) => {
                      const showMemberStats = canViewAllStats || m.id === currentUser.id;
                      return (
                      <tr key={m.id}>
                        <td data-label="Thành viên">
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <Avatar name={m.fullName} size="sm" />
                            <div>
                              <div style={{ fontWeight: 600 }}>{m.fullName}</div>
                              <div style={{ fontSize: 11, color: 'var(--pf-text-muted)' }}>
                                {m.email} · {getRoleLabelVi(m.role)}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td data-label="Thẻ chuyên môn">
                          <div className={ui.row} style={{ gap: 5 }}>
                            {m.positions.map((p) => (
                              <Badge key={p} tone={p === 'QA_QC' ? 'warning' : 'primary'}>
                                {POSITION_LABELS[p]}
                              </Badge>
                            ))}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--pf-text-muted)', marginTop: 4 }}>{m.teamName}</div>
                        </td>
                        <td data-label={canViewAllStats ? 'Thành tựu & Đóng góp' : 'Thẻ thành tựu'}>
                          {showMemberStats ? (
                            <div style={{ fontSize: 12, fontWeight: 500 }}>
                              <span className="pf-mono">{m.stats?.completedProjectsCount ?? 0}</span> dự án ·{' '}
                              <span className="pf-mono">{m.stats?.mergedPrCount ?? 0}</span> PR ·{' '}
                              <span className="pf-mono">{(m.stats?.bugsFixedCount ?? 0) + (m.stats?.bugsVerifiedCount ?? 0)}</span> lỗi QA
                            </div>
                          ) : null}
                          {m.achievements.length > 0 ? (
                            <div className={ui.row} style={{ gap: 4, marginTop: showMemberStats ? 5 : 0 }}>
                              {m.achievements.slice(0, 2).map((ach) => (
                                <Badge key={ach.id} tone="neutral">
                                  <Award size={11} /> {ach.projectCode || ach.title}
                                </Badge>
                              ))}
                              {m.achievements.length > 2 ? (
                                <span style={{ fontSize: 11, color: 'var(--pf-text-muted)' }}>
                                  +{m.achievements.length - 2}
                                </span>
                              ) : null}
                            </div>
                          ) : !showMemberStats ? (
                            <span style={{ fontSize: 12, color: 'var(--pf-text-faint)' }}>Chưa có thẻ thành tựu</span>
                          ) : null}
                        </td>
                        {canViewAllStats ? (
                          <td data-label="Chuyên cần" className="pf-mono">
                            {formatPercentVi(m.attendanceRate)}
                          </td>
                        ) : null}
                        <td data-label="Trạng thái">
                          {m.status === 'ALUMNI' ? (
                            <Badge tone="neutral">Cựu thành viên</Badge>
                          ) : (
                            <Badge tone={m.isAvailable ? 'success' : 'neutral'}>
                              {m.isAvailable ? 'Sẵn sàng' : 'Đang làm dự án'}
                            </Badge>
                          )}
                        </td>
                        <td data-label="Thao tác" style={{ textAlign: 'right' }}>
                          <div className={ui.row} style={{ justifyContent: 'flex-end', gap: 6 }}>
                            <Button variant="ghost" size="sm" onClick={() => setInspectUser(m)}>
                              Xem thành tựu
                            </Button>
                            {m.status === 'ACTIVE' && m.id !== currentUser.id ? (
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => notify(`Đã gửi lời mời tham gia dự án tới ${m.fullName} (${m.email}).`)}
                              >
                                Mời vào dự án
                              </Button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : null}

      {/* Tab 2: Clean Attendance & Real Contribution Comparison (TEAM_LEAD+ only) */}
      {canViewAllStats && activeTab === 'leaderboard' ? (
        <div role="tabpanel" className={ui.stack}>
          <div className={ui.segmented} role="group" aria-label="Chọn góc thống kê">
            <button
              type="button"
              className={cx(ui.segmentedBtn, lbTrack === 'ATTENDANCE' && ui.segmentedBtnActive)}
              onClick={() => setLbTrack('ATTENDANCE')}
            >
              Chuyên cần ca trực
            </button>
            <button
              type="button"
              className={cx(ui.segmentedBtn, lbTrack === 'PROJECTS' && ui.segmentedBtnActive)}
              onClick={() => setLbTrack('PROJECTS')}
            >
              Dự án & Pull Request
            </button>
            <button
              type="button"
              className={cx(ui.segmentedBtn, lbTrack === 'TESTING' && ui.segmentedBtnActive)}
              onClick={() => setLbTrack('TESTING')}
            >
              Đóng góp Kiểm thử (QA)
            </button>
          </div>

          <div className={ui.grid3}>
            {leaderboardList.slice(0, 3).map((m, idx) => (
              <div key={m.id} className={ui.card} style={{ padding: 18 }}>
                <div className={ui.rowBetween} style={{ marginBottom: 10 }}>
                  <Badge tone={idx === 0 ? 'warning' : 'neutral'}>
                    <Trophy size={12} /> Hạng #{idx + 1}
                  </Badge>
                  <span style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>
                    {m.positions.map((p) => POSITION_LABELS[p]).join(', ')}
                  </span>
                </div>
                <div style={{ fontSize: 15, fontWeight: 600 }}>{m.fullName}</div>
                <div style={{ fontSize: 12, color: 'var(--pf-text-muted)', marginTop: 2 }}>{m.teamName}</div>
                <div className="pf-mono" style={{ fontSize: 20, fontWeight: 700, marginTop: 12, color: 'var(--pf-primary)' }}>
                  {lbTrack === 'ATTENDANCE'
                    ? formatPercentVi(m.attendanceRate)
                    : lbTrack === 'PROJECTS'
                    ? `${m.stats?.completedProjectsCount ?? 0} dự án · ${m.stats?.mergedPrCount ?? 0} PR`
                    : `${m.stats?.bugsVerifiedCount ?? 0} lỗi đã xác minh`}
                </div>
              </div>
            ))}
          </div>

          <section className={ui.card} style={{ overflow: 'hidden' }}>
            <div className={ui.tableRegion} role="region" tabIndex={0} aria-label="Bảng thống kê đóng góp">
              <table className={ui.table}>
                <thead>
                  <tr>
                    <th>Hạng</th>
                    <th>Thành viên</th>
                    <th>Thẻ chuyên môn</th>
                    <th>Chuỗi tuần</th>
                    <th>Chỉ số đóng góp</th>
                  </tr>
                </thead>
                <tbody>
                  {leaderboardList.map((m, i) => (
                    <tr key={m.id} style={m.id === currentUser.id ? { background: 'var(--pf-primary-soft)' } : undefined}>
                      <td data-label="Hạng" className="pf-mono" style={{ fontWeight: 600 }}>
                        #{i + 1}
                      </td>
                      <td data-label="Thành viên" style={{ fontWeight: 500 }}>
                        {m.fullName} {m.id === currentUser.id ? <Badge tone="primary">Bạn</Badge> : null}
                      </td>
                      <td data-label="Chuyên môn">
                        <div className={ui.row} style={{ gap: 4 }}>
                          {m.positions.map((p) => (
                            <Badge key={p} tone="neutral">
                              {POSITION_LABELS[p]}
                            </Badge>
                          ))}
                        </div>
                      </td>
                      <td data-label="Chuỗi" className="pf-mono">
                        {m.streakWeeks} tuần
                      </td>
                      <td data-label="Chỉ số" className="pf-mono" style={{ fontWeight: 600 }}>
                        {lbTrack === 'ATTENDANCE'
                          ? formatPercentVi(m.attendanceRate)
                          : lbTrack === 'PROJECTS'
                          ? `${m.stats?.completedProjectsCount ?? 0} dự án · ${m.stats?.mergedPrCount ?? 0} PR`
                          : `${m.stats?.bugsVerifiedCount ?? 0} lỗi xác minh`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : null}

      {/* Member Achievements & Project Contributions Drawer */}
      <Drawer
        open={Boolean(inspectUser)}
        onClose={() => setInspectUser(null)}
        title={inspectUser ? `Hồ sơ thành tựu · ${inspectUser.fullName}` : 'Thành tựu thành viên'}
        footer={
          inspectUser && inspectUser.status === 'ACTIVE' && inspectUser.id !== currentUser.id ? (
            <Button
              variant="primary"
              onClick={() => {
                notify(`Đã gửi lời mời tham gia dự án tới ${inspectUser.fullName}.`);
                setInspectUser(null);
              }}
            >
              Mời vào dự án
            </Button>
          ) : null
        }
      >
        {inspectUser ? (
          <div className={ui.stack}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <Avatar name={inspectUser.fullName} size="lg" />
              <div>
                <div style={{ fontSize: 16, fontWeight: 600 }}>{inspectUser.fullName}</div>
                <div style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>
                  {getRoleLabelVi(inspectUser.role)} · {inspectUser.teamName}
                </div>
                <div className={ui.row} style={{ gap: 6, marginTop: 6 }}>
                  {inspectUser.positions.map((p) => (
                    <Badge key={p} tone={p === 'QA_QC' ? 'warning' : 'primary'}>
                      {POSITION_LABELS[p]}
                    </Badge>
                  ))}
                  {inspectUser.status === 'ALUMNI' ? (
                    <Badge tone="neutral">Cựu thành viên</Badge>
                  ) : (
                    <Badge tone={inspectUser.isAvailable ? 'success' : 'neutral'}>
                      {inspectUser.isAvailable ? 'Sẵn sàng' : 'Đang làm dự án'}
                    </Badge>
                  )}
                </div>
              </div>
            </div>

            {canViewAllStats || inspectUser.id === currentUser.id ? (
              <div className={ui.grid2} style={{ gap: 10 }}>
                <div style={{ padding: 12, borderRadius: 8, background: 'var(--pf-surface-subtle)' }}>
                  <div style={{ fontSize: 11, color: 'var(--pf-text-muted)' }}>Dự án &amp; Pull Request</div>
                  <div className="pf-mono" style={{ fontSize: 16, fontWeight: 600, marginTop: 2 }}>
                    {inspectUser.stats?.completedProjectsCount ?? 0} dự án · {inspectUser.stats?.mergedPrCount ?? 0} PR
                  </div>
                </div>
                <div style={{ padding: 12, borderRadius: 8, background: 'var(--pf-surface-subtle)' }}>
                  <div style={{ fontSize: 11, color: 'var(--pf-text-muted)' }}>Xử lý &amp; Kiểm thử lỗi</div>
                  <div className="pf-mono" style={{ fontSize: 16, fontWeight: 600, marginTop: 2 }}>
                    {inspectUser.stats?.bugsFixedCount ?? 0} sửa · {inspectUser.stats?.bugsVerifiedCount ?? 0} kiểm tra
                  </div>
                </div>
              </div>
            ) : null}

            <div className={ui.stackSm}>
              <span className={ui.label}>Thẻ thành tựu đóng góp ({inspectUser.achievements.length})</span>
              {inspectUser.achievements.length === 0 ? (
                <div style={{ fontSize: 13, color: 'var(--pf-text-muted)' }}>Chưa có thẻ thành tựu nào.</div>
              ) : (
                inspectUser.achievements.map((ach) => (
                  <div key={ach.id} className={ui.card} style={{ padding: 12 }}>
                    <div className={ui.rowBetween} style={{ marginBottom: 4 }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600 }}>
                        <span style={{ color: 'var(--pf-primary)' }}>{achievementIcon(ach.category)}</span>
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

            {certificates.some((c) => c.recipientEmail === inspectUser.email) ? (
              <div className={ui.stackSm}>
                <span className={ui.label}>Chứng chỉ dự án đã cấp</span>
                {certificates
                  .filter((c) => c.recipientEmail === inspectUser.email)
                  .map((c) => (
                    <div key={c.code} style={{ padding: 10, borderRadius: 8, background: 'var(--pf-success-soft)', fontSize: 12 }} className={ui.rowBetween}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600, color: 'var(--pf-success)' }}>
                        <CheckCircle2 size={14} /> {c.projectName} ({c.code})
                      </span>
                    </div>
                  ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </Drawer>
    </div>
  );
};
