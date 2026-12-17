import React, { useState } from 'react';
import { AvatarWithFrame } from './AvatarWithFrame';
import { Position } from '../../types';
import styles from './HallOfFameLeaderboardPage.module.css';
import {
  Trophy,
  Calendar,
  GitBranch,
  Bug,
  Crown,
  Medal
} from 'lucide-react';

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  fullName: string;
  avatarUrl?: string;
  frameUrl?: string;
  nameColor?: string;
  position: Position;
  level: number;
  metricValue: number; // e.g. 42 shifts or 85 commits or 24 bugs
  metricLabel: string; // e.g. "ca trực" or "commits" or "bugs"
}

interface HallOfFameLeaderboardPageProps {
  attendanceTop: LeaderboardEntry[];
  githubTop: LeaderboardEntry[];
  qaTop: LeaderboardEntry[];
}

export const HallOfFameLeaderboardPage: React.FC<HallOfFameLeaderboardPageProps> = ({
  attendanceTop,
  githubTop,
  qaTop
}) => {
  const [activeTrack, setActiveTrack] = useState<'ATTENDANCE' | 'GITHUB' | 'QA'>('ATTENDANCE');

  const currentList = activeTrack === 'ATTENDANCE'
    ? attendanceTop
    : activeTrack === 'GITHUB'
    ? githubTop
    : qaTop;

  const top1 = currentList.find(e => e.rank === 1);
  const top2 = currentList.find(e => e.rank === 2);
  const top3 = currentList.find(e => e.rank === 3);
  const restList = currentList.filter(e => e.rank > 3);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h2 className={styles.headerTitle}>
          <Trophy size={24} strokeWidth={1.8} color="var(--pf-medal-gold)" />
          <span>Bục Vinh Danh Bảng Xếp Hạng Tháng (Hall of Fame)</span>
        </h2>
        <p className={styles.headerDesc}>
          Vinh danh các cá nhân xuất sắc nhất trên 3 chiến tuyến: Chuyên Cần, GitHub và Săn Bug QA.
        </p>
      </div>

      {/* Track Selector */}
      <div className={styles.trackSelector}>
        <button
          onClick={() => setActiveTrack('ATTENDANCE')}
          className={`${styles.trackBtn} ${activeTrack === 'ATTENDANCE' ? styles.trackBtnActive : ''}`}
        >
          <Calendar size={15} strokeWidth={1.8} />
          <span>Top Chuyên Cần</span>
        </button>
        <button
          onClick={() => setActiveTrack('GITHUB')}
          className={`${styles.trackBtn} ${activeTrack === 'GITHUB' ? styles.trackBtnActive : ''}`}
        >
          <GitBranch size={15} strokeWidth={1.8} />
          <span>Top Commit & PR</span>
        </button>
        <button
          onClick={() => setActiveTrack('QA')}
          className={`${styles.trackBtn} ${activeTrack === 'QA' ? styles.trackBtnActive : ''}`}
        >
          <Bug size={15} strokeWidth={1.8} />
          <span>Top Săn Bug & QA</span>
        </button>
      </div>

      {/* Podium for Top 1, 2, 3 */}
      <div className={styles.podiumContainer}>
        {/* Rank 2 (Silver) */}
        {top2 && (
          <div className={styles.podiumCol}>
            <Medal size={20} strokeWidth={1.8} color="var(--pf-medal-silver)" style={{ marginBottom: 6 }} />
            <AvatarWithFrame name={top2.fullName} frameUrl={top2.frameUrl} size={64} />
            <div className={styles.podiumName} style={{ color: top2.nameColor }}>
              {top2.fullName}
            </div>
            <div className={styles.podiumMetric}>{top2.metricValue} {top2.metricLabel}</div>
            <div className={`${styles.podiumPillar} ${styles.pillarSilver}`}>
              2
            </div>
          </div>
        )}

        {/* Rank 1 (Gold) */}
        {top1 && (
          <div className={styles.podiumCol} style={{ width: 150 }}>
            <Crown size={26} strokeWidth={1.8} color="var(--pf-medal-gold)" style={{ marginBottom: 6 }} />
            <AvatarWithFrame name={top1.fullName} frameUrl={top1.frameUrl} size={84} />
            <div className={styles.podiumName} style={{ color: top1.nameColor, fontSize: 15 }}>
              {top1.fullName}
            </div>
            <div className={styles.podiumMetric} style={{ color: 'var(--pf-success)', fontWeight: 700 }}>
              {top1.metricValue} {top1.metricLabel}
            </div>
            <div className={`${styles.podiumPillar} ${styles.pillarGold}`}>
              1
            </div>
          </div>
        )}

        {/* Rank 3 (Bronze) */}
        {top3 && (
          <div className={styles.podiumCol}>
            <Medal size={20} strokeWidth={1.8} color="var(--pf-medal-bronze)" style={{ marginBottom: 6 }} />
            <AvatarWithFrame name={top3.fullName} frameUrl={top3.frameUrl} size={64} />
            <div className={styles.podiumName} style={{ color: top3.nameColor }}>
              {top3.fullName}
            </div>
            <div className={styles.podiumMetric}>{top3.metricValue} {top3.metricLabel}</div>
            <div className={`${styles.podiumPillar} ${styles.pillarBronze}`}>
              3
            </div>
          </div>
        )}
      </div>

      {/* Rest of Leaderboard Table (Ranks 4+) */}
      {restList.length > 0 && (
        <div className={styles.tableCard}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th style={{ width: 60 }}>Hạng</th>
                <th>Thành Viên</th>
                <th>Vị trí chuyên môn</th>
                <th>Thành Tích</th>
              </tr>
            </thead>
            <tbody>
              {restList.map((entry) => (
                <tr key={entry.userId}>
                  <td className={styles.rankNumber}>#{entry.rank}</td>
                  <td style={{ fontWeight: 600, color: entry.nameColor || 'var(--pf-text)' }}>
                    {entry.fullName}
                  </td>
                  <td>
                    <span className={styles.posPill}>
                      {entry.position}
                    </span>
                  </td>
                  <td className={styles.metricVal}>
                    {entry.metricValue} {entry.metricLabel}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
