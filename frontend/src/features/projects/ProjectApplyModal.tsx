import React, { useState } from 'react';
import { Position } from '../../types';
import styles from './ProjectApplyModal.module.css';
import { FileEdit, Lock } from 'lucide-react';

interface ProjectApplyModalProps {
  isOpen: boolean;
  userRole: string; // 'TRAINEE' | 'MEMBER' | ...
  userPositions: Position[];
  onClose: () => void;
  onApply: (position: Position, motivation: string) => Promise<boolean>;
}

export const ProjectApplyModal: React.FC<ProjectApplyModalProps> = ({
  isOpen,
  userRole,
  userPositions,
  onClose,
  onApply
}) => {
  const [selectedPos, setSelectedPos] = useState<Position>(userPositions[0] || 'FRONTEND');
  const [motivation, setMotivation] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const isTrainee = userRole === 'TRAINEE';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isTrainee) return;
    setIsSubmitting(true);
    const ok = await onApply(selectedPos, motivation);
    setIsSubmitting(false);
    if (ok) onClose();
  };

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className={styles.titleRow}>
          <FileEdit size={18} strokeWidth={1.8} color="var(--pf-primary)" />
          <h3 className={styles.title}>Đăng Ký Tham Gia Dự Án</h3>
        </div>

        {isTrainee ? (
          <div className={styles.traineeNotice}>
            <Lock size={18} strokeWidth={1.8} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <div style={{ fontWeight: 700, marginBottom: 4 }}>Chưa Đủ Điều Kiện Nhập Dự Án</div>
              <div>
                Thành viên cấp <strong>TRAINEE</strong> cần hoàn thành cả 3 Level trong Lộ trình Nhập Môn để đạt Tag <em>"Tốt nghiệp Training"</em> và thăng cấp lên <strong>MEMBER</strong> trước khi đăng ký tham gia dự án thực chiến (luật CD-13 SRS).
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ marginTop: 16 }}>
            <div style={{ marginBottom: 16 }}>
              <label className={styles.label}>
                Chọn Vị trí chuyên môn đảm nhận:
              </label>
              <select
                value={selectedPos}
                onChange={(e) => setSelectedPos(e.target.value as Position)}
                className={styles.selectInput}
              >
                <option value="FRONTEND">FRONTEND (Giao diện người dùng)</option>
                <option value="BACKEND">BACKEND (API & Cơ sở dữ liệu)</option>
                <option value="FULLSTACK">FULLSTACK (Toàn diện hệ thống)</option>
                <option value="TESTER">TESTER (Kiểm thử M17 & Báo lỗi)</option>
                <option value="UI_UX">UI_UX (Thiết kế mẫu & Trải nghiệm)</option>
                <option value="BA">BA (Đặc tả nghiệp vụ & Use Case)</option>
              </select>
            </div>

            <div style={{ marginBottom: 20 }}>
              <label className={styles.label}>
                Kinh nghiệm / Mục tiêu đóng góp:
              </label>
              <textarea
                rows={3}
                required
                placeholder="Em đã làm qua React/CSS Modules, mong muốn đóng góp hoàn thiện giao diện..."
                value={motivation}
                onChange={(e) => setMotivation(e.target.value)}
                className={styles.textareaInput}
              />
            </div>

            <div className={styles.footerActions}>
              <button type="button" onClick={onClose} className={styles.cancelBtn}>
                Đóng
              </button>
              <button type="submit" disabled={isSubmitting} className={styles.submitBtn}>
                {isSubmitting ? 'Đang gửi...' : 'Gửi Đơn Đăng Ký'}
              </button>
            </div>
          </form>
        )}

        {isTrainee && (
          <div className={styles.footerActions}>
            <button onClick={onClose} className={styles.cancelBtn}>
              Đã hiểu
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
