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
import { ContributionRange, MemberContributionRow, TopLeaderboardEntry } from '../store/types';
import { Avatar, Badge, cx } from './Primitives';
import styles from '../pages/TodayPage.module.css';
import ui from '../styles/ui.module.css';

type LeaderboardTab = 'topCommits' | 'topPrs' | 'topAchievements' | 'all';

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

export const ContributionPanel: React.FC = () => {
  const { navigate } = useRouter();
  const { currentUser, contributionStats, contributionRange, setContributionRange } = useAppStore();

  const [activeTab, setActiveTab] = useState<LeaderboardTab>('topCommits');
  const [sortKey, setSortKey] = useState<SortKey>('totalContributions');
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');
  const [switchingRange, setSwitchingRange] = useState(false);

  const canViewAll = Boolean(contributionStats?.canViewAll);
  const effectiveTab: LeaderboardTab = activeTab === 'all' && !canViewAll ? 'topCommits' : activeTab;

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
    const list = contributionStats?.allMembers ?? [];
    return [...list].sort((a, b) => {
      const diff = getMetricValue(a, sortKey) - getMetricValue(b, sortKey);
      if (diff !== 0) return sortDir === 'desc' ? -diff : diff;
      return a.fullName.localeCompare(b.fullName, 'vi');
    });
  }, [contributionStats?.allMembers, sortKey, sortDir]);

  const currentLeaderboard: { entries: TopLeaderboardEntry[]; unit: string } = useMemo(() => {
    const lbs = contributionStats?.leaderboards;
    if (!lbs) return { entries: [], unit: '' };
    if (effectiveTab === 'topCommits') return { entries: lbs.topCommits, unit: 'commit' };
    if (effectiveTab === 'topPrs') return { entries: lbs.topPrs, unit: 'PR' };
    return { entries: lbs.topAchievements, unit: 'thành tựu' };
  }, [contributionStats?.leaderboards, effectiveTab]);

  const me = contributionStats?.me;
  const myBugTotal = (me?.bugsFixedCount ?? 0) + (me?.bugsVerifiedCount ?? 0);

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return <ArrowUpDown size={11} style={{ opacity: 0.5 }} />;
    return sortDir === 'desc' ? <ArrowDown size={11} /> : <ArrowUp size={11} />;
  };

  return (
    <section className={styles.panelCard} aria-label="Đóng góp và Bảng vinh danh">
      <div className={ui.cardHeader}>
        <div className={ui.cardTitle}>
          <Trophy size={16} style={{ color: 'var(--pf-primary)' }} />
          <span>Đóng góp &amp; Bảng vinh danh</span>
        </div>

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
      </div>

      <div className={styles.panelBody}>
        <div className={styles.contribBody}>
          {!contributionStats ? (
            <div className={ui.emptyState} style={{ padding: '28px 16px' }}>
              <div className={ui.emptyIcon}>
                <Trophy size={18} />
              </div>
              <div style={{ fontSize: 13, fontWeight: 600 }}>Đang tải dữ liệu đóng góp…</div>
              <p style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>
                Hệ thống đang tổng hợp commit, pull request, lỗi QA và thành tựu của xưởng.
              </p>
            </div>
          ) : contributionStats.locked ? (
            <div className={ui.emptyState} style={{ padding: '28px 16px' }}>
              <div className={ui.emptyIcon}>
                <Lock size={18} />
              </div>
              <div style={{ fontSize: 14, fontWeight: 600 }}>Bảng xếp hạng đang khóa</div>
              <p style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>
                {contributionStats.lockReason ||
                  'Hoàn thành lộ trình Training và lên Thành viên chính thức để mở khóa Bảng xếp hạng.'}
              </p>
            </div>
          ) : (
            <>
              {/* Personal 4-stat summary row */}
              {me ? (
                <div className={styles.personalStatsRow} aria-label="Thống kê đóng góp cá nhân của bạn">
                  <div className={styles.personalStatTile}>
                    <span className={styles.personalStatLabel}>Commits</span>
                    <span className={styles.personalStatVal}>{me.commitCount}</span>
                    <span className={styles.personalStatSub}>Của bạn</span>
                  </div>

                  <div className={styles.personalStatTile}>
                    <span className={styles.personalStatLabel}>PR đã merge</span>
                    <span className={styles.personalStatVal}>{me.mergedPrCount}</span>
                    <span className={styles.personalStatSub}>{me.openPrCount} PR mở</span>
                  </div>

                  <div className={styles.personalStatTile}>
                    <span className={styles.personalStatLabel}>Bug xử lý/kiểm tra</span>
                    <span className={styles.personalStatVal}>{myBugTotal}</span>
                    <span className={styles.personalStatSub}>
                      {me.bugsFixedCount} sửa · {me.bugsVerifiedCount} QA
                    </span>
                  </div>

                  <div className={styles.personalStatTile}>
                    <span className={styles.personalStatLabel}>Thành tựu</span>
                    <span className={styles.personalStatVal}>{me.achievementsCount}</span>
                    <span className={styles.personalStatSub}>Tổng {me.totalContributions} đóng góp</span>
                  </div>
                </div>
              ) : null}

              {/* Leaderboard Tabs */}
              <div className={ui.tablist} role="tablist" aria-label="Hạng mục bảng vinh danh">
                <button
                  type="button"
                  role="tab"
                  aria-selected={effectiveTab === 'topCommits'}
                  className={ui.tab}
                  style={{ padding: '8px 11px', fontSize: 12 }}
                  onClick={() => setActiveTab('topCommits')}
                >
                  <GitCommitHorizontal size={13} />
                  <span>Top Commit</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={effectiveTab === 'topPrs'}
                  className={ui.tab}
                  style={{ padding: '8px 11px', fontSize: 12 }}
                  onClick={() => setActiveTab('topPrs')}
                >
                  <GitPullRequest size={13} />
                  <span>Top PR</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={effectiveTab === 'topAchievements'}
                  className={ui.tab}
                  style={{ padding: '8px 11px', fontSize: 12 }}
                  onClick={() => setActiveTab('topAchievements')}
                >
                  <Award size={13} />
                  <span>Top Thành tựu</span>
                </button>
                {canViewAll ? (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={effectiveTab === 'all'}
                    className={ui.tab}
                    style={{ padding: '8px 11px', fontSize: 12 }}
                    onClick={() => setActiveTab('all')}
                  >
                    <Users size={13} />
                    <span>Toàn xưởng</span>
                    <span className={ui.tabCount}>{sortedAllMembers.length}</span>
                  </button>
                ) : null}
              </div>

              {/* Tab Content */}
              {effectiveTab === 'all' && canViewAll ? (
                <div className={styles.allMembersTableWrap} role="region" tabIndex={0} aria-label="Bảng đóng góp toàn xưởng">
                  <table className={styles.compactTable}>
                    <thead>
                      <tr>
                        <th>Thành viên</th>
                        <th>
                          <button
                            type="button"
                            className={cx(styles.sortThBtn, sortKey === 'commitCount' && styles.sortThBtnActive)}
                            onClick={() => handleSort('commitCount')}
                          >
                            Commits {renderSortIcon('commitCount')}
                          </button>
                        </th>
                        <th>
                          <button
                            type="button"
                            className={cx(styles.sortThBtn, sortKey === 'mergedPrCount' && styles.sortThBtnActive)}
                            onClick={() => handleSort('mergedPrCount')}
                          >
                            PR merge {renderSortIcon('mergedPrCount')}
                          </button>
                        </th>
                        <th>
                          <button
                            type="button"
                            className={cx(styles.sortThBtn, sortKey === 'openPrCount' && styles.sortThBtnActive)}
                            onClick={() => handleSort('openPrCount')}
                          >
                            PR mở {renderSortIcon('openPrCount')}
                          </button>
                        </th>
                        <th>
                          <button
                            type="button"
                            className={cx(styles.sortThBtn, sortKey === 'bugsTotal' && styles.sortThBtnActive)}
                            onClick={() => handleSort('bugsTotal')}
                          >
                            Bug {renderSortIcon('bugsTotal')}
                          </button>
                        </th>
                        <th>
                          <button
                            type="button"
                            className={cx(styles.sortThBtn, sortKey === 'achievementsCount' && styles.sortThBtnActive)}
                            onClick={() => handleSort('achievementsCount')}
                          >
                            Thành tựu {renderSortIcon('achievementsCount')}
                          </button>
                        </th>
                        <th>
                          <button
                            type="button"
                            className={cx(styles.sortThBtn, sortKey === 'totalContributions' && styles.sortThBtnActive)}
                            onClick={() => handleSort('totalContributions')}
                          >
                            Tổng đóng góp {renderSortIcon('totalContributions')}
                          </button>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedAllMembers.length === 0 ? (
                        <tr>
                          <td colSpan={7} style={{ textAlign: 'center', color: 'var(--pf-text-muted)', padding: 18 }}>
                            Chưa có dữ liệu đóng góp nào.
                          </td>
                        </tr>
                      ) : (
                        sortedAllMembers.map((m) => {
                          const isMe = m.userId === currentUser.id;
                          const bugsTotal = m.bugsFixedCount + m.bugsVerifiedCount;
                          return (
                            <tr
                              key={m.userId}
                              style={isMe ? { background: 'var(--pf-primary-soft)' } : undefined}
                            >
                              <td>
                                <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 5 }}>
                                  <span>{m.fullName}</span>
                                  {isMe ? <Badge tone="primary">Bạn</Badge> : null}
                                </div>
                                <div style={{ fontSize: 11, color: 'var(--pf-text-muted)' }}>{m.teamName}</div>
                              </td>
                              <td className="pf-mono">{m.commitCount}</td>
                              <td className="pf-mono">{m.mergedPrCount}</td>
                              <td className="pf-mono">{m.openPrCount}</td>
                              <td
                                className="pf-mono"
                                title={`${m.bugsFixedCount} sửa · ${m.bugsVerifiedCount} kiểm tra`}
                              >
                                {bugsTotal}
                              </td>
                              <td className="pf-mono">{m.achievementsCount}</td>
                              <td className="pf-mono" style={{ fontWeight: 700, color: 'var(--pf-primary)' }}>
                                {m.totalContributions}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              ) : currentLeaderboard.entries.length === 0 ? (
                <div className={ui.emptyState} style={{ padding: '24px 16px' }}>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>Chưa có dữ liệu vinh danh</div>
                  <p style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>
                    Thử chuyển sang khung thời gian Tháng này hoặc Tất cả để xem thêm.
                  </p>
                </div>
              ) : (
                <div className={styles.leaderboardList} role="tabpanel">
                  {currentLeaderboard.entries.slice(0, 5).map((entry) => {
                    const isMe = entry.userId === currentUser.id;
                    const medalCls =
                      entry.rank === 1
                        ? styles.medal1
                        : entry.rank === 2
                        ? styles.medal2
                        : entry.rank === 3
                        ? styles.medal3
                        : styles.medalOther;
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
                        className={cx(styles.leaderboardRow, isMe && styles.leaderboardRowMe)}
                      >
                        <div className={ui.row} style={{ gap: 10, minWidth: 0, flex: 1 }}>
                          <span className={cx(styles.medalBadge, medalCls)} aria-label={`Hạng ${entry.rank}`}>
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
                          <span style={{ fontSize: 11, color: 'var(--pf-text-muted)' }}>
                            {currentLeaderboard.unit}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <div className={ui.cardFooter}>
        <span style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>
          {canViewAll
            ? 'Quyền quản lý: xem đầy đủ đóng góp toàn xưởng'
            : 'Vinh danh Top 5 thành viên nổi bật của xưởng'}
        </span>
        <button
          type="button"
          onClick={() => navigate(canViewAll ? '/people?tab=leaderboard' : '/profile?tab=achievements')}
          style={{
            fontSize: 12,
            fontWeight: 500,
            color: 'var(--pf-primary)',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
          }}
        >
          {canViewAll ? 'Mở thống kê nhân sự' : 'Xem hồ sơ đóng góp'} <ArrowRight size={13} />
        </button>
      </div>
    </section>
  );
};
