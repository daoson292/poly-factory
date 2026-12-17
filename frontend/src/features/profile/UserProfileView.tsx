import React, { useState } from 'react';
import { UserProfile, Position } from '../../types';
import { PositionSelectorModal } from './PositionSelectorModal';
import styles from './UserProfileView.module.css';
import {
  IdCard,
  Shield,
  AlertOctagon,
  Award,
  Medal,
  Pencil,
  Flame
} from 'lucide-react';

interface UserProfileViewProps {
  user: UserProfile;
  streakCount: number; // consecutive attended shifts (0 to 5)
  onUpdatePositions: (positions: Position[]) => Promise<void>;
}

export const UserProfileView: React.FC<UserProfileViewProps> = ({
  user,
  streakCount,
  onUpdatePositions
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Stepped level formula: deltaExp = 50 * (floor((L - 1) / 10) + 1)
  const bracket = Math.floor((user.currentLevel - 1) / 10) + 1;
  const expToNextLevel = 50 * bracket;
  const progressPercent = Math.min(100, Math.round((user.currentExp % expToNextLevel) / expToNextLevel * 100));

  const isMemberOrAbove = user.role !== 'TRAINEE';

  const getBadgeClassAndIcon = (badge: string) => {
    if (badge.includes('Vua') || badge.includes('Bóng') || badge.includes('Hứa') || badge.includes('Phạt')) {
      return { className: styles.badgeCurse, Icon: AlertOctagon };
    }
    if (badge.includes('QA') || badge.includes('Gác Cổng') || badge.includes('Tốt nghiệp')) {
      return { className: styles.badgeGold, Icon: Award };
    }
    if (badge.includes('Săn Bug') || badge.includes('Lv2')) {
      return { className: styles.badgeSilver, Icon: Medal };
    }
    return { className: styles.badgeBronze, Icon: Medal };
  };

  return (
    <div className={styles.container}>
      {/* Workshop ID Pass Card */}
      <div className={styles.workshopIdCard}>
        <div className={styles.passHeader}>
          <div className={styles.passType}>
            <IdCard size={15} strokeWidth={1.8} />
            <span>FPT POLYTECHNIC • WORKSHOP ID PASS</span>
          </div>
          <div className={styles.passIdNumber}>
            #{user.id.toUpperCase()}
          </div>
        </div>

        <div className={styles.profileContent}>
          <div className={styles.avatar}>
            {user.fullName.charAt(0)}
          </div>

          <div className={styles.userInfo}>
            <div className={styles.nameRow}>
              <h2 className={styles.fullName}>{user.fullName}</h2>
              <span className={styles.roleBadge}>{user.role}</span>
              <span className={user.status === 'ACTIVE' ? styles.statusBadgeActive : styles.statusBadgeInactive}>
                {user.status === 'ACTIVE' ? 'Đang hoạt động' : 'Tạm dừng'}
              </span>
            </div>
            <div className={styles.email}>{user.email}</div>

            {/* Positions */}
            <div className={styles.positionsSection}>
              <span className={styles.positionsLabel}>Vị trí chuyên môn:</span>
              {user.positions.length > 0 ? (
                user.positions.map((p) => (
                  <span key={p} className={styles.positionChip}>
                    {p}
                  </span>
                ))
              ) : (
                <span style={{ fontSize: 12, color: 'var(--pf-text-faint)' }}>Chưa chọn</span>
              )}

              {isMemberOrAbove && (
                <button
                  onClick={() => setIsModalOpen(true)}
                  className={styles.editPosBtn}
                >
                  <Pencil size={11} strokeWidth={1.8} />
                  <span>Thay đổi</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Level & Stepped EXP Progress Bar */}
        <div className={styles.levelExpSection}>
          <div className={styles.gaugeHead}>
            <span className={styles.levelText}>
              <Flame size={15} strokeWidth={1.8} color="var(--pf-primary)" />
              <span>Cấp Độ: Level {user.currentLevel} (Nhóm bậc thang {bracket})</span>
            </span>
            <span className={styles.expText}>
              {user.currentExp} / {expToNextLevel} EXP ({progressPercent}%)
            </span>
          </div>

          <div className={styles.progressTrack}>
            <div className={styles.progressFill} style={{ width: `${progressPercent}%` }} />
          </div>
        </div>
      </div>

      {/* Curse Debuff & 5-Shift Streak Card */}
      <div className={`${styles.streakCard} ${user.isCurseDebuffed ? styles.streakCardDebuffed : ''}`}>
        <div className={styles.streakHeader}>
          <div className={styles.streakTitleGroup}>
            {user.isCurseDebuffed ? (
              <AlertOctagon size={20} strokeWidth={1.8} color="var(--pf-danger)" />
            ) : (
              <Shield size={20} strokeWidth={1.8} color="var(--pf-success)" />
            )}
            <h3 className={styles.streakTitle}>
              {user.isCurseDebuffed ? 'ĐANG BỊ PHONG ẤN TAG XẤU' : 'Trạng Thái Tu Dưỡng Kỷ Luật'}
            </h3>
          </div>
          <span className={styles.streakCount}>
            Chuỗi trực: <strong>{streakCount} / 5 ca liên tiếp</strong>
          </span>
        </div>

        <p className={styles.streakDesc}>
          {user.isCurseDebuffed
            ? 'Tài khoản đang dính Tag xấu do vắng ca không phép. Điểm danh đủ 5 ca liên tiếp để gỡ bỏ phong ấn và đưa số lần vắng về 0.'
            : 'Duy trì kỷ luật trực ca đều đặn để không bị dính Tag xấu và bảo toàn EXP.'}
        </p>

        {/* 5-dot Streak indicator */}
        <div className={styles.streakDotsRow}>
          {[1, 2, 3, 4, 5].map((step) => (
            <div
              key={step}
              className={`${styles.streakDot} ${step <= streakCount ? styles.streakDotActive : ''}`}
            />
          ))}
        </div>
      </div>

      {/* Badges and Hall of Fame Collection */}
      <div className={styles.badgesCard}>
        <h3 className={styles.badgesTitle}>Bộ Sưu Tập Huy Hiệu Xưởng & Danh Hiệu</h3>
        <div className={styles.badgesGrid}>
          {user.activeBadges.map((badge, idx) => {
            const { className, Icon } = getBadgeClassAndIcon(badge);
            return (
              <span key={idx} className={`${styles.badgeItem} ${className}`}>
                <Icon size={14} strokeWidth={1.8} />
                <span>{badge}</span>
              </span>
            );
          })}
        </div>
      </div>

      <PositionSelectorModal
        isOpen={isModalOpen}
        selectedPositions={user.positions}
        onClose={() => setIsModalOpen(false)}
        onSavePositions={onUpdatePositions}
      />
    </div>
  );
};
