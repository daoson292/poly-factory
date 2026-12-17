import React, { useState } from 'react';
import { BugItem } from '../../types';
import styles from './BugDetailDrawer.module.css';
import {
  X,
  AlertTriangle,
  Shield,
  Check,
  Lock,
  RotateCcw
} from 'lucide-react';

interface BugDetailDrawerProps {
  bug: BugItem | null;
  currentUserId: string;
  isProjectLead: boolean;
  onClose: () => void;
  onResolveBug: (bugId: string, fixReference: string) => Promise<boolean>;
  onVerifyAndCloseBug: (bugId: string) => Promise<boolean>;
  onReopenBug: (bugId: string, reopenReason: string) => Promise<boolean>;
}

export const BugDetailDrawer: React.FC<BugDetailDrawerProps> = ({
  bug,
  currentUserId,
  isProjectLead: _isProjectLead,
  onClose,
  onResolveBug,
  onVerifyAndCloseBug,
  onReopenBug
}) => {
  const [fixRefInput, setFixRefInput] = useState('');
  const [reopenReasonInput, setReopenReasonInput] = useState('');
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  if (!bug) return null;

  // 4-eyes check: if current user is the fixer, they cannot close
  const isFixer = bug.fixerName === currentUserId || bug.fixerName === 'Current User';

  const handleResolve = async () => {
    if (!fixRefInput.trim()) {
      setErrorBanner('Bắt buộc phải điền commit SHA hoặc link PR khi báo sửa xong (E-polyfactory-303).');
      return;
    }
    setErrorBanner(null);
    const ok = await onResolveBug(bug.id, fixRefInput);
    if (ok) onClose();
  };

  const handleClose = async () => {
    if (isFixer) {
      setErrorBanner('Quy tắc 4 mắt (E-polyfactory-302): Người sửa bug không được tự nghiệm thu và đóng bug.');
      return;
    }
    setErrorBanner(null);
    const ok = await onVerifyAndCloseBug(bug.id);
    if (ok) onClose();
  };

  const handleReopen = async () => {
    if (!reopenReasonInput.trim()) {
      setErrorBanner('Vui lòng nêu rõ lý do mở lại lỗi.');
      return;
    }
    setErrorBanner(null);
    const ok = await onReopenBug(bug.id, reopenReasonInput);
    if (ok) onClose();
  };

  return (
    <>
      <div className={styles.backdrop} onClick={onClose} />
      <div className={styles.drawer} role="dialog" aria-modal="true">
        <div className={styles.topBar}>
          <span className={styles.bugCode}>{bug.code}</span>
          <button onClick={onClose} className={styles.closeBtn} aria-label="Close drawer">
            <X size={18} strokeWidth={1.8} />
          </button>
        </div>

        <h3 className={styles.title}>{bug.title}</h3>

        {errorBanner && (
          <div className={styles.errorBanner}>
            <AlertTriangle size={15} strokeWidth={1.8} />
            <span>{errorBanner}</span>
          </div>
        )}

        {/* Meta details */}
        <div className={styles.metaCard}>
          <div className={styles.metaRow}>
            <span className={styles.metaLabel}>Mức độ:</span>
            <span className={styles.metaVal} style={{ color: 'var(--pf-danger)', fontWeight: 700 }}>
              {bug.severity}
            </span>
          </div>
          <div className={styles.metaRow}>
            <span className={styles.metaLabel}>Trạng thái:</span>
            <span className={styles.metaVal} style={{ color: 'var(--pf-info)', fontWeight: 700 }}>
              {bug.status}
            </span>
          </div>
          <div className={styles.metaRow}>
            <span className={styles.metaLabel}>Tester báo lỗi:</span>
            <span className={styles.metaVal}>{bug.reporterName} (+10 EXP)</span>
          </div>
          <div className={styles.metaRow}>
            <span className={styles.metaLabel}>Dev nhận sửa:</span>
            <span className={styles.metaVal}>{bug.fixerName || 'Chưa gán'}</span>
          </div>
          {bug.fixReference && (
            <div className={styles.metaRow}>
              <span className={styles.metaLabel}>Mã sửa (PR/SHA):</span>
              <span className={styles.metaVal} style={{ color: 'var(--pf-success)', fontFamily: 'var(--pf-font-mono)' }}>
                {bug.fixReference}
              </span>
            </div>
          )}
        </div>

        {/* 4-Eyes Rule Banner */}
        <div className={styles.ruleCard}>
          <Shield size={16} strokeWidth={1.8} style={{ flexShrink: 0, marginTop: 2 }} />
          <div className={styles.ruleText}>
            <strong>Quy tắc 4 mắt (4-Eyes Rule):</strong> Dev báo <em>RESOLVED</em> kèm link PR; Tester độc lập kiểm tra thực tế rồi mới được bấm <em>CLOSED</em> (+5 EXP cho Dev).
          </div>
        </div>

        {/* Action controls according to status */}
        <div className={styles.actionsContainer}>
          {(bug.status === 'OPEN' || bug.status === 'IN_PROGRESS') && (
            <div>
              <label className={styles.label}>
                Commit SHA / Link PR đã sửa (Bắt buộc theo BR-303):
              </label>
              <input
                type="text"
                placeholder="https://github.com/.../pull/12 hoặc sha 7a9f1b2"
                value={fixRefInput}
                onChange={(e) => setFixRefInput(e.target.value)}
                className={styles.inputField}
              />
              <button onClick={handleResolve} className={styles.btnPrimary}>
                <Check size={15} strokeWidth={1.8} />
                <span>Đã Sửa Xong (Chuyển sang RESOLVED)</span>
              </button>
            </div>
          )}

          {bug.status === 'RESOLVED' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <button
                onClick={handleClose}
                disabled={isFixer}
                className={`${styles.btnPrimary} ${isFixer ? styles.btnDisabled : ''}`}
              >
                <Lock size={15} strokeWidth={1.8} />
                <span>
                  {isFixer ? 'Khóa nghiệm thu (Bạn là Dev sửa)' : 'Nghiệm Thu & Đóng Bug (CLOSED +5 EXP Dev)'}
                </span>
              </button>

              <div>
                <input
                  type="text"
                  placeholder="Lý do mở lại (vẫn lỗi ở bước 2)..."
                  value={reopenReasonInput}
                  onChange={(e) => setReopenReasonInput(e.target.value)}
                  className={styles.inputField}
                />
                <button onClick={handleReopen} className={styles.btnDangerSoft}>
                  <RotateCcw size={14} strokeWidth={1.8} />
                  <span>Mở Lại Bug (REOPENED - Thu hồi 5 EXP)</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
};
