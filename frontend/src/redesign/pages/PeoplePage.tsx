import React, { useMemo, useState } from 'react';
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
import { Avatar, Badge, Button, Drawer, EmptyState, cx } from '../components/Primitives';
import ui from '../styles/ui.module.css';

const DEV_POSITIONS: PositionKey[] = ['FRONTEND', 'BACKEND', 'FULLSTACK', 'MOBILE', 'DEVOPS'];

function achievementIcon(cat: AchievementRecord['category']) {
  if (cat === 'PROJECT') return <FolderKanban size={15} />;
  if (cat === 'TESTING') return <FlaskConical size={15} />;
  if (cat === 'LEADERSHIP') return <Shield size={15} />;
  return <Award size={15} />;
}

export const PeoplePage: React.FC = () => {
  const { navigate } = useRouter();
  const { currentUser, users, certificates, notify } = useAppStore();

  const isHighRole =
    currentUser.role === 'TEAM_LEAD' ||
    currentUser.role === 'LAB_MANAGER' ||
    currentUser.role === 'DEVELOPER';

  // Role/Skill tag filter (Tester, All Dev, Frontend, Backend...) + Team + Availability
  const [roleTagFilter, setRoleTagFilter] = useState<'ALL' | 'QA_QC' | 'ALL_DEV' | PositionKey>('ALL');
  const [teamFilter, setTeamFilter] = useState<string>('ALL');
  const [searchDir, setSearchDir] = useState('');
  const [onlyAvailable, setOnlyAvailable] = useState(false);

  // Member Achievement Drawer
  const [inspectUser, setInspectUser] = useState<UserAccount | null>(null);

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
          .join(' ')}`,
      );
      const mQ = !q || haystack.includes(q);
      return mRoleTag && mTeam && mAvail && mQ;
    });
  }, [activeUsers, roleTagFilter, teamFilter, onlyAvailable, searchDir]);

  // Defensive guard for MEMBER / TRAINEE
  if (!isHighRole) {
    return (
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
  }

  const testerCount = activeUsers.filter((u) => u.positions.includes('QA_QC')).length;
  const devCount = activeUsers.filter((u) => u.positions.some((p) => DEV_POSITIONS.includes(p))).length;

  return (
    <div className={ui.pageWide}>
      <div className={ui.pageHead}>
        <div>
          <h1 className={ui.pageTitle}>Danh bạ Nhân sự &amp; Lọc thẻ chuyên môn</h1>
          <p className={ui.pageSub}>
            Lọc nhanh thành viên theo thẻ chuyên môn (Tester, Dev, UI/UX…) và xem thẻ thành tựu đóng góp dự án trước
            khi mời vào nhóm.
          </p>
        </div>

        <div className={ui.row}>
          <Button variant="secondary" size="sm" onClick={() => navigate('/leaderboard')}>
            <Trophy size={14} /> Xem Bảng xếp hạng <ArrowRight size={13} />
          </Button>
        </div>
      </div>

      <div className={ui.stack}>
        {/* Role / Skill Tag Chips (Tester, Dev, Fullstack...) */}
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
                    <th>Đóng góp &amp; Thẻ thành tựu</th>
                    <th>Chuyên cần</th>
                    <th>Trạng thái</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDirectory.map((m) => (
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
                      <td data-label="Thành tựu & Đóng góp">
                        <div style={{ fontSize: 12, fontWeight: 500 }}>
                          <span className="pf-mono">{m.stats?.completedProjectsCount ?? 0}</span> dự án ·{' '}
                          <span className="pf-mono">{m.stats?.mergedPrCount ?? 0}</span> PR ·{' '}
                          <span className="pf-mono">
                            {(m.stats?.bugsFixedCount ?? 0) + (m.stats?.bugsVerifiedCount ?? 0)}
                          </span>{' '}
                          lỗi QA
                        </div>
                        {m.achievements.length > 0 ? (
                          <div className={ui.row} style={{ gap: 4, marginTop: 5 }}>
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
                        ) : null}
                      </td>
                      <td data-label="Chuyên cần" className="pf-mono">
                        {formatPercentVi(m.attendanceRate)}
                      </td>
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
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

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
                    <div
                      key={c.code}
                      style={{ padding: 10, borderRadius: 8, background: 'var(--pf-success-soft)', fontSize: 12 }}
                      className={ui.rowBetween}
                    >
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          fontWeight: 600,
                          color: 'var(--pf-success)',
                        }}
                      >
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
