import React from 'react';
import styles from './AchievementsGalleryView.module.css';
import { Award, Lock, Trophy } from 'lucide-react';

export interface AchievementItem {
  id: string;
  code: string;
  title: string;
  description: string;
  icon: string;
  expReward: number;
  isUnlocked: boolean;
  unlockedAt?: string;
}

interface AchievementsGalleryViewProps {
  achievements: AchievementItem[];
}

export const AchievementsGalleryView: React.FC<AchievementsGalleryViewProps> = ({
  achievements
}) => {
  const unlockedCount = achievements.filter(a => a.isUnlocked).length;

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleArea}>
          <h3>Phòng Truyền Thống Thành Tựu (Achievements Gallery)</h3>
          <p>
            Huy hiệu danh giá tự động mở khóa qua Event Bus khi đạt các cột mốc thực chiến.
          </p>
        </div>
        <div className={styles.unlockedBadge}>
          Đã đạt: {unlockedCount} / {achievements.length} Thành tựu
        </div>
      </div>

      <div className={styles.grid}>
        {achievements.map((ach) => (
          <div
            key={ach.id}
            className={`${styles.card} ${ach.isUnlocked ? styles.cardUnlocked : styles.cardLocked}`}
          >
            <div
              className={`${styles.iconCircle} ${
                ach.isUnlocked ? styles.iconUnlocked : styles.iconLocked
              }`}
            >
              {ach.isUnlocked ? (
                <Trophy size={22} strokeWidth={1.8} />
              ) : (
                <Lock size={20} strokeWidth={1.8} />
              )}
            </div>

            <div className={styles.cardContent}>
              <div className={styles.title}>
                {ach.title}
              </div>
              <div className={styles.desc}>
                {ach.description}
              </div>
              <div className={styles.cardFoot}>
                <span className={styles.expReward}>+{ach.expReward} EXP</span>
                {ach.isUnlocked && ach.unlockedAt && (
                  <span className={styles.unlockedAt}>{ach.unlockedAt}</span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
