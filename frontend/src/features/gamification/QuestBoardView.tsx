import React from 'react';
import styles from './QuestBoardView.module.css';
import {
  Zap,
  Trophy,
  CheckCheck,
  Gift
} from 'lucide-react';

export interface QuestItem {
  id: string;
  title: string;
  type: 'DAILY' | 'WEEKLY';
  targetCount: number;
  currentCount: number;
  expReward: number;
  isCompleted: boolean;
  isClaimed: boolean;
}

interface QuestBoardViewProps {
  quests: QuestItem[];
  onClaimReward: (questId: string) => Promise<void>;
}

export const QuestBoardView: React.FC<QuestBoardViewProps> = ({
  quests,
  onClaimReward
}) => {
  const dailyQuests = quests.filter(q => q.type === 'DAILY');
  const weeklyQuests = quests.filter(q => q.type === 'WEEKLY');

  const renderQuestSection = (
    title: string,
    Icon: React.ComponentType<{ size?: number; strokeWidth?: number }>,
    list: QuestItem[]
  ) => (
    <div className={styles.section}>
      <h4 className={styles.sectionTitle}>
        <Icon size={16} strokeWidth={1.8} />
        <span>{title}</span>
      </h4>
      <div className={styles.questsList}>
        {list.map((q) => {
          const progressPercent = Math.min(100, Math.round((q.currentCount / q.targetCount) * 100));

          return (
            <div
              key={q.id}
              className={`${styles.questCard} ${q.isCompleted ? styles.questCardCompleted : ''}`}
            >
              <div className={styles.questInfo}>
                <div className={styles.questTitle}>{q.title}</div>
                <div className={styles.progressRow}>
                  <div className={styles.progressTrack}>
                    <div
                      className={`${styles.progressFill} ${q.isCompleted ? styles.progressFillCompleted : ''}`}
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                  <span className={styles.progressText}>
                    {q.currentCount} / {q.targetCount} ({progressPercent}%)
                  </span>
                </div>
              </div>

              <div className={styles.actionArea}>
                {q.isClaimed ? (
                  <span className={styles.claimedBadge}>
                    <CheckCheck size={14} strokeWidth={1.8} />
                    <span>Đã Nhận</span>
                  </span>
                ) : q.isCompleted ? (
                  <button
                    onClick={() => onClaimReward(q.id)}
                    className={styles.claimBtn}
                  >
                    <Gift size={14} strokeWidth={1.8} />
                    <span>Nhận +{q.expReward} EXP</span>
                  </button>
                ) : (
                  <span className={styles.rewardPending}>
                    +{q.expReward} EXP
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h3>Trung Tâm Nhiệm Vụ (Quest Board)</h3>
        <p>
          Hoàn thành các mốc mục tiêu hằng ngày và hằng tuần để nhận thưởng EXP liên tục.
        </p>
      </div>

      {renderQuestSection('Nhiệm Vụ Hằng Ngày (Xoay vòng 00:00)', Zap, dailyQuests)}
      {renderQuestSection('Nhiệm Vụ Hằng Tuần (Chốt Chủ Nhật 23:59)', Trophy, weeklyQuests)}
    </div>
  );
};
