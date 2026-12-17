import React, { useState } from 'react';
import styles from './BugReportModal.module.css';
import { Bug, Image, Paperclip } from 'lucide-react';

interface BugReportModalProps {
  isOpen: boolean;
  prefilledTitle?: string;
  onClose: () => void;
  onSubmitBug: (bugData: { title: string; severity: string; description: string; evidenceImages: string[] }) => Promise<void>;
}

export const BugReportModal: React.FC<BugReportModalProps> = ({
  isOpen,
  prefilledTitle = '',
  onClose,
  onSubmitBug
}) => {
  const [title, setTitle] = useState(prefilledTitle);
  const [severity, setSeverity] = useState('HIGH');
  const [description, setDescription] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleAddSimulatedImage = () => {
    if (images.length >= 3) {
      setErrorMsg('Tối đa 3 ảnh bằng chứng lỗi (luật E-polyfactory-306).');
      return;
    }
    setErrorMsg(null);
    setImages([...images, `/storage/bugs/evidence_${Date.now()}_${images.length + 1}.png`]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    await onSubmitBug({ title, severity, description, evidenceImages: images });
    setIsSubmitting(false);
    onClose();
  };

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className={styles.titleRow}>
          <Bug size={18} strokeWidth={1.8} color="var(--pf-danger)" />
          <h3 className={styles.title}>Báo Cáo Lỗi Mới (Bug Report)</h3>
        </div>

        <form onSubmit={handleSubmit}>
          <div className={styles.fieldGroup}>
            <label className={styles.label}>Tiêu đề lỗi</label>
            <input
              type="text"
              required
              placeholder="Lỗi màn hình trắng khi tải báo cáo Excel..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={styles.input}
            />
          </div>

          <div className={styles.fieldGroup}>
            <label className={styles.label}>Mức độ nghiêm trọng (Severity)</label>
            <select
              value={severity}
              onChange={(e) => setSeverity(e.target.value)}
              className={styles.input}
            >
              <option value="CRITICAL">CRITICAL (Chặn dòng / Sập hệ thống / Crash)</option>
              <option value="HIGH">HIGH (Mất chức năng chính / Sai dữ liệu)</option>
              <option value="MEDIUM">MEDIUM (Lỗi logic thứ cấp)</option>
              <option value="LOW">LOW (Lỗi chính tả / Lệch giao diện nhỏ)</option>
            </select>
          </div>

          <div className={styles.fieldGroup}>
            <label className={styles.label}>Các bước tái hiện & Chi tiết</label>
            <textarea
              rows={4}
              required
              placeholder="1. Vào mục Lịch 6 ca...&#10;2. Bấm nút đăng ký ca 2...&#10;3. Quan sát thông báo lỗi..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={styles.input}
            />
          </div>

          {/* Image Attachments */}
          <div className={styles.fieldGroup}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <label className={styles.label} style={{ marginBottom: 0 }}>
                Ảnh bằng chứng (tối đa 3 ảnh, ≤ 2MB/ảnh):
              </label>
              <button
                type="button"
                onClick={handleAddSimulatedImage}
                className={styles.attachBtn}
              >
                <Paperclip size={12} strokeWidth={1.8} />
                <span>Đính Kèm Ảnh</span>
              </button>
            </div>

            {errorMsg && (
              <div style={{ color: 'var(--pf-danger)', fontSize: 11, marginBottom: 6 }}>
                {errorMsg}
              </div>
            )}

            <div style={{ display: 'flex', gap: 8 }}>
              {images.map((_img, idx) => (
                <div key={idx} className={styles.imageChip}>
                  <Image size={12} strokeWidth={1.8} />
                  <span>Ảnh {idx + 1}</span>
                </div>
              ))}
            </div>
          </div>

          <div className={styles.footerActions}>
            <button type="button" onClick={onClose} className={styles.cancelBtn}>
              Hủy
            </button>
            <button type="submit" disabled={isSubmitting} className={styles.submitBtn}>
              <Bug size={14} strokeWidth={1.8} />
              <span>{isSubmitting ? 'Đang tạo...' : 'Gửi Báo Cáo Bug (+10 EXP)'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
