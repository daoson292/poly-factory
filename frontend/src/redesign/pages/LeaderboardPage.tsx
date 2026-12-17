import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  Award,
  GitCommitHorizontal,
  GitPullRequest,
  Lock,
  Trophy,
  Users,
} from 'lucide-react';
import { useRouter } from '../router/RouterContext';
import { useAppStore } from '../store/AppStoreContext';
import { getRoleLabelVi, stripVietnameseAccents } from '../store/level';
import { ContributionRange, MemberContributionRow, TopLeaderboardEntry } from '../store/types';
import { Avatar, Badge, Button, EmptyState, Tabs, cx } from '../components/Primitives';
import todayStyles from './TodayPage.module.css';
import ui from '../styles/ui.module.css';

type SortKey =
  | 'commitCount'
  | 'mergedPrCount'
  | 'openPrCount'
  | 'bugsTotal'
  | 'achievementsCount'
  | 'totalContributions';

const RANGE_OPTIONS: { id: ContributionRange; label: string }[] = [
  { id: 'week', label: 'Tuần này' },
  { id: 'month', label: 'Tháng này' },
  { id: 'all', label: 'Tất cả' },
];

function getMetricValue(row: MemberContributionRow, key: SortKey): number {
  if (key === 'bugsTotal') return row.bugsFixedCount + row.bugsVerifiedCount;
  return row[key];
}

export const LeaderboardPage: React.FC = () => {
  const { navigate, searchParams, setQueryParam } = useRouter();
  const { currentUser, contributionStats, contributionRange, setContributionRange } = useAppStore();

  const [switchingRange, setSwitchingRange] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>('totalContributions');
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');
  const [memberSearch, setMemberSearch] = useState('');

  const canViewAll = Boolean(contributionStats?.canViewAll);
  const rawTab = searchParams.get('tab') || 'top5';
  const activeTab: 'top5' | 'all' = canViewAll && rawTab === 'all' ? 'all' : 'top5';

  const handleRangeChange = async (next: ContributionRange) => {
    if (next === contributionRange) return;
    setSwitchingRange(true);
    try {
      await setContributionRange(next);
    } finally {
      setSwitchingRange(false);
    }
  };

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const sortedAllMembers = useMemo(() => {
    if (!canViewAll) return [];
    const q = stripVietnameseAccents(memberSearch.trim());
    const list = (contributionStats?.allMembers ?? []).filter((row) => {
      if (!q) return true;
      return stripVietnameseAccents(`${row.fullName} ${row.teamName} ${getRoleLabelVi(row.role)}`).includes(q);
    });
    return [...list].sort((a, b) => {
      const diff = getMetricValue(a, sortKey) - getMetricValue(b, sortKey);
      if (diff !== 0) return sortDir === 'desc' ? -diff : diff;
      return a.fullName.localeCompare(b.fullName, 'vi');
    });
  }, [canViewAll, contributionStats?.allMembers, memberSearch, sortKey, sortDir]);

  // Locked experience for TRAINEE
  if (currentUser.role === 'TRAINEE') {
    return (
      <div className={ui.page}>
        <div className={ui.card}>
          <EmptyState
            icon={<Lock size={22} />}
            title="Bảng xếp hạng mở khóa sau khi lên Thành viên chính thức"
            description="Bạn đang trong lộ trình Thực tập sinh (Training). Hãy tập trung hoàn thành các bài tập nhập môn và đạt đánh giá lên Thành viên chính thức để mở khóa Bảng xếp hạng và thống kê đóng góp toàn xưởng."
            action={
              <div className={ui.row}>
                <Button variant="primary" onClick={() => navigate(`/training/lv${currentUser.trainingLevel}`)}>
                  Vào trang Training Bậc {currentUser.trainingLevel}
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
  }

  const me = contributionStats?.me;
  const myBugTotal = (me?.bugsFixedCount ?? 0) + (me?.bugsVerifiedCount ?? 0);

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return <ArrowUpDown size={12} style={{ opacity: 0.45 }} />;
    return sortDir === 'desc' ? <ArrowDown size={12} /> : <ArrowUp size={12} />;
  };

  const renderTop5Card = (
    title: string,
    icon: React.ReactNode,
    entries: TopLeaderboardEntry[],
    unit: string,
  ) => {
    const topFive = entries.slice(0, 5);
    return (
      <section className={ui.card} style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <div className={ui.cardHeader}>
          <div className={ui.cardTitle}>
            <span style={{ color: 'var(--pf-primary)', display: 'inline-flex' }}>{icon}</span>
            <span>{title}</span>
          </div>
          <Badge tone="neutral">Top 5</Badge>
        </div>

        <div className={ui.cardBody} style={{ flex: 1 }}>
          {topFive.length === 0 ? (
            <div style={{ padding: '24px 8px', textAlign: 'center', fontSize: 13, color: 'var(--pf-text-muted)' }}>
              Chưa có dữ liệu trong khung thời gian này.
            </div>
          ) : (
            <div className={todayStyles.leaderboardList}>
              {topFive.map((entry) => {
                const isMe = entry.userId === currentUser.id;
                const medalCls =
                  entry.rank === 1
                    ? todayStyles.medal1
                    : entry.rank === 2
                    ? todayStyles.medal2
                    : entry.rank === 3
                    ? todayStyles.medal3
                    : todayStyles.medalOther;
                const medalLabel =
                  entry.rank === 1
                    ? '🥇'
                    : entry.rank === 2
                    ? '🥈'
                    : entry.rank === 3
                    ? '🥉'
                    : `#${entry.rank}`;

                return (
                  <div
                    key={entry.userId}
                    className={cx(todayStyles.leaderboardRow, isMe && todayStyles.leaderboardRowMe)}
                  >
                    <div className={ui.row} style={{ gap: 10, minWidth: 0, flex: 1 }}>
                      <span
                        className={cx(todayStyles.medalBadge, medalCls)}
                        aria-label={`Hạng ${entry.rank}`}
                      >
                        {medalLabel}
                      </span>
                      <Avatar name={entry.fullName} size="sm" />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span
                            className="pf-truncate"
                            style={{ fontSize: 13, fontWeight: 600, color: 'var(--pf-text)' }}
                          >
                            {entry.fullName}
                          </span>
                          {isMe ? <Badge tone="primary">Bạn</Badge> : null}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--pf-text-muted)' }}>{entry.teamName}</div>
                      </div>
                    </div>

                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <span
                        className="pf-mono"
                        style={{ fontSize: 14, fontWeight: 700, color: 'var(--pf-primary)' }}
                      >
                        {entry.value}
                      </span>{' '}
                      <span style={{ fontSize: 11, color: 'var(--pf-text-muted)' }}>{unit}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    );
  };

  return (
    <div className={ui.pageWide}>
      <div className={ui.pageHead}>
        <div>
          <h1 className={ui.pageTitle}>Bảng xếp hạng &amp; Đóng góp xưởng</h1>
          <p className={ui.pageSub}>
            Theo dõi đóng góp cá nhân và vinh danh Top 5 thành viên nổi bật về Commit, Pull Request và Thành tựu.
          </p>
        </div>

        <div className={ui.row}>
          <div className={ui.segmented} role="group" aria-label="Khoảng thời gian thống kê đóng góp">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={switchingRange}
                className={cx(ui.segmentedBtn, contributionRange === opt.id && ui.segmentedBtnActive)}
                onClick={() => handleRangeChange(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {canViewAll ? (
            <Button variant="secondary" size="sm" onClick={() => navigate('/people')}>
              <Users size={14} /> Mở Danh bạ Nhân sự <ArrowRight size={13} />
            </Button>
          ) : null}
        </div>
      </div>

      {!contributionStats ? (
        <section className={ui.card}>
          <EmptyState
            icon={<Trophy size={20} />}
            title="Đang tải dữ liệu bảng xếp hạng..."
            description="Hệ thống đang tổng hợp commit, pull request, lỗi QA và thành tựu của xưởng."
          />
        </section>
      ) : contributionStats.locked ? (
        <section className={ui.card}>
          <EmptyState
            icon={<Lock size={22} />}
            title="Bảng xếp hạng mở khóa sau khi lên Thành viên chính thức"
            description={
              contributionStats.lockReason ||
              'Hoàn thành lộ trình Training và lên Thành viên chính thức để mở khóa Bảng xếp hạng.'
            }
            action={
              <div className={ui.row}>
                <Button variant="primary" onClick={() => navigate(`/training/lv${currentUser.trainingLevel}`)}>
                  Vào trang Training
                </Button>
                <Button variant="secondary" onClick={() => navigate('/today')}>
                  Về Trang chủ
                </Button>
              </div>
            }
          />
        </section>
      ) : (
        <>
          {/* Personal 4-stat summary strip */}
          {me ? (
            <section className={ui.card} style={{ padding: 16 }} aria-label="Thống kê đóng góp cá nhân">
              <div className={ui.rowBetween} style={{ marginBottom: 12 }}>
                <div className={ui.row} style={{ gap: 8 }}>
                  <Avatar name={currentUser.fullName} size="sm" />
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>Đóng góp của bạn · {currentUser.fullName}</div>
                    <div style={{ fontSize: 11, color: 'var(--pf-text-muted)' }}>
                      {getRoleLabelVi(currentUser.role)} · {currentUser.teamName}
                    </div>
                  </div>
                </div>
                <Badge tone="primary">
                  Tổng <span className="pf-mono">{me.totalContributions}</span> đóng góp
                </Badge>
              </div>

              <div className={todayStyles.personalStatsRow}>
                <div className={todayStyles.personalStatTile}>
                  <span className={todayStyles.personalStatLabel}>Commits</span>
                  <span className={todayStyles.personalStatVal}>{me.commitCount}</span>
                  <span className={todayStyles.personalStatSub}>Của bạn</span>
                </div>

                <div className={todayStyles.personalStatTile}>
                  <span className={todayStyles.personalStatLabel}>PR đã merge</span>
                  <span className={todayStyles.personalStatVal}>{me.mergedPrCount}</span>
                  <span className={todayStyles.personalStatSub}>{me.openPrCount} PR mở</span>
                </div>

                <div className={todayStyles.personalStatTile}>
                  <span className={todayStyles.personalStatLabel}>Bug xử lý/kiểm tra</span>
                  <span className={todayStyles.personalStatVal}>{myBugTotal}</span>
                  <span className={todayStyles.personalStatSub}>
                    {me.bugsFixedCount} sửa · {me.bugsVerifiedCount} kiểm tra
                  </span>
                </div>

                <div className={todayStyles.personalStatTile}>
                  <span className={todayStyles.personalStatLabel}>Thành tựu</span>
                  <span className={todayStyles.personalStatVal}>{me.achievementsCount}</span>
                  <span className={todayStyles.personalStatSub}>Tổng {me.totalContributions} đóng góp</span>
                </div>
              </div>
            </section>
          ) : null}

          {/* Tabs for Managers / Leads only; Members see strictly Top 5 Vinh danh */}
          {canViewAll ? (
            <Tabs
              ariaLabel="Chế độ xem bảng xếp hạng"
              activeId={activeTab}
              onChange={(id) => setQueryParam('tab', id)}
              tabs={[
                { id: 'top5', label: 'Top 5 Vinh danh' },
                {
                  id: 'all',
                  label: 'Thống kê toàn xưởng (Quản lý)',
                  count: (contributionStats.allMembers ?? []).length,
                },
              ]}
            />
          ) : null}

          {/* Top 5 Vinh danh (3 cards: Top Commit, Top PR, Top Thành tựu) */}
          {activeTab === 'top5' ? (
            <div role="tabpanel" className={ui.stack}>
              <div className={ui.grid3}>
                {renderTop5Card(
                  'Top Commit',
                  <GitCommitHorizontal size={16} />,
                  contributionStats.leaderboards?.topCommits ?? [],
                  'commit',
                )}
                {renderTop5Card(
                  'Top PR',
                  <GitPullRequest size={16} />,
                  contributionStats.leaderboards?.topPrs ?? [],
                  'PR',
                )}
                {renderTop5Card(
                  'Top Thành tựu',
                  <Award size={16} />,
                  contributionStats.leaderboards?.topAchievements ?? [],
                  'thành tựu',
                )}
              </div>
            </div>
          ) : null}

          {/* Full sortable table for TEAM_LEAD / LAB_MANAGER / DEVELOPER only */}
          {canViewAll && activeTab === 'all' ? (
            <section role="tabpanel" className={ui.card} style={{ overflow: 'hidden' }}>
              <div className={ui.cardHeader}>
                <div className={ui.cardTitle}>
                  <Trophy size={16} style={{ color: 'var(--pf-primary)' }} />
                  <span>Thống kê toàn xưởng (Quản lý)</span>
                </div>

                <div className={ui.row}>
                  <input
                    type="search"
                    className={ui.input}
                    style={{ maxWidth: 240, minHeight: 32, fontSize: 12 }}
                    placeholder="Lọc tên hoặc ban..."
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                  />
                  <Button variant="secondary" size="sm" onClick={() => navigate('/people')}>
                    Mở Danh bạ Nhân sự →
                  </Button>
                </div>
              </div>

              {sortedAllMembers.length === 0 ? (
                <EmptyState
                  icon={<Users size={20} />}
                  title="Không tìm thấy dữ liệu đóng góp"
                  description="Thử xóa từ khóa tìm kiếm hoặc chọn khung thời gian Tất cả."
                />
              ) : (
                <div className={ui.tableRegion} role="region" tabIndex={0} aria-label="Bảng đóng góp toàn xưởng">
                  <table className={ui.table}>
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Thành viên</th>
                        <th>
                          <button
                            type="button"
                            className={cx(todayStyles.sortThBtn, sortKey === 'commitCount' && todayStyles.sortThBtnActive)}
                            onClick={() => handleSort('commitCount')}
                          >
                            Commits {renderSortIcon('commitCount')}
                          </button>
                        </th>
                        <th>
                          <button
                            type="button"
                            className={cx(todayStyles.sortThBtn, sortKey === 'mergedPrCount' && todayStyles.sortThBtnActive)}
                            onClick={() => handleSort('mergedPrCount')}
                          >
                            PR merge {renderSortIcon('mergedPrCount')}
                          </button>
                        </th>
                        <th>
                          <button
                            type="button"
                            className={cx(todayStyles.sortThBtn, sortKey === 'openPrCount' && todayStyles.sortThBtnActive)}
                            onClick={() => handleSort('openPrCount')}
                          >
                            PR mở {renderSortIcon('openPrCount')}
                          </button>
                        </th>
                        <th>
                          <button
                            type="button"
                            className={cx(todayStyles.sortThBtn, sortKey === 'bugsTotal' && todayStyles.sortThBtnActive)}
                            onClick={() => handleSort('bugsTotal')}
                          >
                            Bug {renderSortIcon('bugsTotal')}
                          </button>
                        </th>
                        <th>
                          <button
                            type="button"
                            className={cx(
                              todayStyles.sortThBtn,
                              sortKey === 'achievementsCount' && todayStyles.sortThBtnActive,
                            )}
                            onClick={() => handleSort('achievementsCount')}
                          >
                            Thành tựu {renderSortIcon('achievementsCount')}
                          </button>
                        </th>
                        <th>
                          <button
                            type="button"
                            className={cx(
                              todayStyles.sortThBtn,
                              sortKey === 'totalContributions' && todayStyles.sortThBtnActive,
                            )}
                            onClick={() => handleSort('totalContributions')}
                          >
                            Tổng đóng góp {renderSortIcon('totalContributions')}
                          </button>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedAllMembers.map((m, idx) => {
                        const isMe = m.userId === currentUser.id;
                        const bugsTotal = m.bugsFixedCount + m.bugsVerifiedCount;
                        return (
                          <tr
                            key={m.userId}
                            style={isMe ? { background: 'var(--pf-primary-soft)' } : undefined}
                          >
                            <td data-label="Hạng" className="pf-mono" style={{ fontWeight: 600 }}>
                              #{idx + 1}
                            </td>
                            <td data-label="Thành viên">
                              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                <Avatar name={m.fullName} size="sm" />
                                <div>
                                  <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
                                    <span>{m.fullName}</span>
                                    {isMe ? <Badge tone="primary">Bạn</Badge> : null}
                                  </div>
                                  <div style={{ fontSize: 11, color: 'var(--pf-text-muted)' }}>
                                    {m.teamName} · {getRoleLabelVi(m.role)}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td data-label="Commits" className="pf-mono">
                              {m.commitCount}
                            </td>
                            <td data-label="PR merge" className="pf-mono">
                              {m.mergedPrCount}
                            </td>
                            <td data-label="PR mở" className="pf-mono">
                              {m.openPrCount}
                            </td>
                            <td
                              data-label="Bug"
                              className="pf-mono"
                              title={`${m.bugsFixedCount} sửa · ${m.bugsVerifiedCount} kiểm tra`}
                            >
                              {bugsTotal}
                              <span style={{ fontSize: 11, color: 'var(--pf-text-muted)', marginLeft: 5 }}>
                                ({m.bugsFixedCount}/{m.bugsVerifiedCount})
                              </span>
                            </td>
                            <td data-label="Thành tựu" className="pf-mono">
                              {m.achievementsCount}
                            </td>
                            <td
                              data-label="Tổng đóng góp"
                              className="pf-mono"
                              style={{ fontWeight: 700, color: 'var(--pf-primary)' }}
                            >
                              {m.totalContributions}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ) : null}
        </>
      )}
    </div>
  );
};
