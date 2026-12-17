import React, { useState } from 'react';
import { Position } from '../../types';
import styles from './PositionSelectorModal.module.css';
import {
  Paintbrush,
  Server,
  Zap,
  Search,
  Sparkles,
  FileText,
  Briefcase
} from 'lucide-react';

interface PositionSelectorModalProps {
  isOpen: boolean;
  selectedPositions: Position[];
  onClose: () => void;
  onSavePositions: (positions: Position[]) => Promise<void>;
}

export const PositionSelectorModal: React.FC<PositionSelectorModalProps> = ({
  isOpen,
  selectedPositions,
  onClose,
  onSavePositions
}) => {
  const [currentSelected, setCurrentSelected] = useState<Position[]>(selectedPositions);
  const [isSaving, setIsSaving] = useState(false);

  if (!isOpen) return null;

  const positionsList: { key: Position; label: string; Icon: React.ComponentType<{ size?: number; strokeWidth?: number }>; desc: string }[] = [
    { key: 'FRONTEND', label: 'Frontend', Icon: Paintbrush, desc: 'Xây dựng giao diện Web/Mobile, tối ưu hiệu năng và trải nghiệm người dùng.' },
    { key: 'BACKEND', label: 'Backend', Icon: Server, desc: 'Thiết kế REST/GraphQL API, kiến trúc dữ liệu và logic nghiệp vụ hệ thống.' },
    { key: 'FULLSTACK', label: 'Fullstack', Icon: Zap, desc: 'Làm chủ toàn diện từ cơ sở dữ liệu tới giao diện người dùng đầu cuối.' },
    { key: 'TESTER', label: 'Tester (QA/QC)', Icon: Search, desc: 'Xây dựng kịch bản kiểm thử, săn tìm lỗi và đảm bảo chất lượng phần mềm.' },
    { key: 'UI_UX', label: 'UI/UX Designer', Icon: Sparkles, desc: 'Thiết kế Design System, Wireframe và Prototype sản phẩm tương tác.' },
    { key: 'BA', label: 'Business Analyst', Icon: FileText, desc: 'Đặc tả yêu cầu phần mềm (SRS, URD, BRD) và quản lý quy trình nghiệp vụ.' }
  ];

  const togglePosition = (pos: Position) => {
    if (currentSelected.includes(pos)) {
      setCurrentSelected(currentSelected.filter(p => p !== pos));
    } else {
      setCurrentSelected([...currentSelected, pos]);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    await onSavePositions(currentSelected);
    setIsSaving(false);
    onClose();
  };

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className={styles.titleRow}>
          <Briefcase size={18} strokeWidth={1.8} color="var(--pf-primary)" />
          <h3 className={styles.title}>Chọn Vị Trí Chuyên Môn</h3>
        </div>
        <p className={styles.subtitle}>
          Bạn có thể chọn một hoặc nhiều hướng chuyên môn phù hợp để tham gia các dự án thực chiến tại xưởng.
        </p>

        <div className={styles.grid}>
          {positionsList.map((item) => {
            const isChecked = currentSelected.includes(item.key);
            const Icon = item.Icon;
            return (
              <div
                key={item.key}
                onClick={() => togglePosition(item.key)}
                className={`${styles.itemCard} ${isChecked ? styles.itemCardChecked : ''}`}
              >
                <div className={styles.itemTop}>
                  <div className={styles.itemLabelGroup}>
                    <Icon size={16} strokeWidth={1.8} />
                    <span className={styles.itemLabel}>{item.label}</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => {}}
                    style={{ cursor: 'pointer', accentColor: 'var(--pf-primary)' }}
                  />
                </div>
                <div className={styles.itemDesc}>{item.desc}</div>
              </div>
            );
          })}
        </div>

        <div className={styles.footerActions}>
          <button onClick={onClose} className={styles.cancelBtn}>
            Hủy
          </button>
          <button
            onClick={handleSave}
            disabled={isSaving || currentSelected.length === 0}
            className={styles.saveBtn}
          >
            {isSaving ? 'Đang lưu...' : 'Lưu Vị Trí Chuyên Môn'}
          </button>
        </div>
      </div>
    </div>
  );
};
