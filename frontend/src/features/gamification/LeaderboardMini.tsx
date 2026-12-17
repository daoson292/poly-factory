import React, { useState } from 'react';
import { Trophy } from 'lucide-react';
import { cx } from '@/ui/cx';
import { useToast } from '@/ui/Toast';
import styles from './LeaderboardMini.module.css';

export type LeaderboardTab = 'attendance' | 'github' | 'qa';

export interface LeaderboardUserEntry {
  rank: number;
  name: string;
  role: string;
  value: string | number;
  label: string;
  avatarLetter: string;
  avatarColor?: 'ring' | 'blue' | 'green' | 'violet' | 'amber';
  isMe?: boolean;
}

export interface LeaderboardMiniProps {
  initialTab?: LeaderboardTab;
  onViewAll?: () => void;
  className?: string;
}

const LEADER_DATA: Record<LeaderboardTab, { sub: string; entries: LeaderboardUserEntry[] }> = {
  attendance: {
    sub: 'Theo chuyên cần · tuần 45',
    entries: [
      {
        rank: 1,
        name: 'Đào Duy Sơn',
        role: 'Fullstack · Lv.12',
        value: 24,
        label: 'ca trực',
        avatarLetter: 'S',
        avatarColor: 'ring',
        isMe: true,
      },
      {
        rank: 2,
        name: 'Nguyễn Văn Hoàng',
        role: 'Backend · Lv.9',
        value: 21,
        label: 'ca trực',
        avatarLetter: 'H',
        avatarColor: 'blue',
      },
      {
        rank: 3,
        name: 'Trần Minh Tâm',
        role: 'Frontend · Lv.8',
        value: 18,
        label: 'ca trực',
        avatarLetter: 'T',
        avatarColor: 'green',
      },
    ],
  },
  github: {
    sub: 'Theo commits · tuần 45',
    entries: [
      {
        rank: 1,
        name: 'Đào Duy Sơn',
        role: 'Fullstack · Lv.12',
        value: 56,
        label: 'commits',
        avatarLetter: 'S',
        avatarColor: 'ring',
        isMe: true,
      },
      {
        rank: 2,
        name: 'Lê Bảo Anh',
        role: 'Frontend · Lv.10',
        value: 42,
        label: 'commits',
        avatarLetter: 'A',
        avatarColor: 'violet',
      },
      {
        rank: 3,
        name: 'Vũ Quốc Huy',
        role: 'Backend · Lv.7',
        value: 31,
        label: 'commits',
        avatarLetter: 'Q',
        avatarColor: 'blue',
      },
    ],
  },
  qa: {
    sub: 'Theo bug bắt được · tuần 45',
    entries: [
      {
        rank: 1,
        name: 'Phạm Thu Trang',
        role: 'Tester · Lv.11',
        value: 19,
        label: 'bug',
        avatarLetter: 'P',
        avatarColor: 'amber',
      },
      {
        rank: 2,
        name: 'Hoàng Gia Bảo',
        role: 'Tester · Lv.8',
        value: 14,
        label: 'bug',
        avatarLetter: 'B',
        avatarColor: 'green',
      },
      {
        rank: 3,
        name: 'Đỗ Hải Đăng',
        role: 'Tester · Lv.6',
        value: 9,
        label: 'bug',
        avatarLetter: 'D',
        avatarColor: 'blue',
      },
    ],
  },
};

export const LeaderboardMini: React.FC<LeaderboardMiniProps> = ({
  initialTab = 'attendance',
  onViewAll,
  className,
}) => {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<LeaderboardTab>(initialTab);

  const currentCategory = LEADER_DATA[activeTab];

  const getRankClass = (rank: number) => {
    switch (rank) {
      case 1:
        return styles.gold;
      case 2:
        return styles.silver;
      case 3:
        return styles.bronze;
      default:
        return '';
    }
  };

  return (
    <section className={cx(styles.card, className)} aria-labelledby="leaderTitle">
      <div className={styles.cardHead}>
        <div>
          <h2 className={styles.cardTitle} id="leaderTitle">
            <span className={styles.cardTitleIcon}>
              <Trophy size={16} strokeWidth={1.8} aria-hidden="true" />
            </span>
            Bảng xếp hạng tuần
          </h2>
          <p className={styles.cardSub}>{currentCategory.sub}</p>
        </div>
        <button
          type="button"
          className={styles.textLink}
          onClick={() => {
            if (onViewAll) {
              onViewAll();
            } else {
              toast.info('Đã mở Bảng vinh danh đầy đủ');
            }
          }}
        >
          Xem tất cả
        </button>
      </div>

      <div className={styles.leaderTabs} role="tablist" aria-label="Loại bảng xếp hạng">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'attendance'}
          className={cx(styles.leaderTab, activeTab === 'attendance' && styles.isActive)}
          onClick={() => setActiveTab('attendance')}
        >
          Chuyên cần
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'github'}
          className={cx(styles.leaderTab, activeTab === 'github' && styles.isActive)}
          onClick={() => setActiveTab('github')}
        >
          GitHub
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'qa'}
          className={cx(styles.leaderTab, activeTab === 'qa' && styles.isActive)}
          onClick={() => setActiveTab('qa')}
        >
          QA
        </button>
      </div>

      <div className={styles.leaderList}>
        {currentCategory.entries.map((item) => (
          <div
            key={item.rank}
            className={cx(styles.leaderRow, item.isMe && styles.isMe)}
          >
            <span className={cx(styles.rank, getRankClass(item.rank))}>
              {String(item.rank).padStart(2, '0')}
            </span>

            <span
              className={cx(
                styles.avatar,
                item.avatarColor && styles[item.avatarColor]
              )}
            >
              {item.avatarLetter}
            </span>

            <div className={styles.leaderCopy}>
              <span className={styles.leaderName}>{item.name}</span>
              <span className={styles.leaderRole}>{item.role}</span>
            </div>

            <div className={styles.leaderXp}>
              <strong>{item.value}</strong>
              <span>{item.label}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

export default LeaderboardMini;
