import React, { useState } from 'react';
import styles from './ProjectReleaseGatePanel.module.css';
import {
  ShieldCheck,
  AlertOctagon,
  CheckCircle2,
  Award,
  AlertTriangle
} from 'lucide-react';

interface ReleaseGateSummary {
  canComplete: boolean;
  criticalBugsCount: number;
  highBugsCount: number;
  openBugsCount: number;
  untestedCasesCount: number;
  deliverablesAllVerified: boolean;
}

interface ProjectReleaseGatePanelProps {
  summary: ReleaseGateSummary;
  isMentorOrDeveloper: boolean;
  onCompleteProject: (overrideReason?: string) => Promise<boolean>;
}

export const ProjectReleaseGatePanel: React.FC<ProjectReleaseGatePanelProps> = ({
  summary,
  isMentorOrDeveloper,
  onCompleteProject
}) => {
  const [overrideReason, setOverrideReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resultMsg, setResultMsg] = useState<string | null>(null);

  const hasBlockingBugs = summary.criticalBugsCount > 0 || summary.highBugsCount > 0;
  const isGatePassed = summary.canComplete && !hasBlockingBugs && summary.deliverablesAllVerified;

  const handleComplete = async () => {
    setIsSubmitting(true);
    setResultMsg(null);
    const ok = await onCompleteProject(overrideReason);
    setIsSubmitting(false);
    if (ok) {
      setResultMsg('Dự án đã chính thức Nghiệm Thu và Hoàn Thành (COMPLETED)!');
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.topHeader}>
        {isGatePassed ? (
          <ShieldCheck size={28} strokeWidth={1.8} color="var(--pf-success)" />
        ) : (
          <AlertOctagon size={28} strokeWidth={1.8} color="var(--pf-danger)" />
        )}
        <div className={styles.titleArea}>
          <h3>Cổng Kiểm Soát Chất Lượng (Release Gate M17)</h3>
          <p>
            Điều kiện tiên quyết để nghiệm thu dự án và cấp Chứng chỉ theo vị trí chuyên môn.
          </p>
        </div>
      </div>

      {resultMsg && (
        <div className={styles.resultMsg}>
          <CheckCircle2 size={18} strokeWidth={1.8} />
          <span>{resultMsg}</span>
        </div>
      )}

      {/* Conditions Grid */}
      <div className={styles.grid}>
        <div
          className={styles.metricCard}
          style={{ borderLeft: `4px solid ${summary.criticalBugsCount === 0 ? 'var(--pf-success)' : 'var(--pf-danger)'}` }}
        >
          <div className={styles.metricLabel}>Bug CRITICAL tồn đọng:</div>
          <div
            className={styles.metricValue}
            style={{ color: summary.criticalBugsCount === 0 ? 'var(--pf-success)' : 'var(--pf-danger)' }}
          >
            {summary.criticalBugsCount} bugs
          </div>
        </div>

        <div
          className={styles.metricCard}
          style={{ borderLeft: `4px solid ${summary.highBugsCount === 0 ? 'var(--pf-success)' : 'var(--pf-danger)'}` }}
        >
          <div className={styles.metricLabel}>Bug HIGH tồn đọng:</div>
          <div
            className={styles.metricValue}
            style={{ color: summary.highBugsCount === 0 ? 'var(--pf-success)' : 'var(--pf-danger)' }}
          >
            {summary.highBugsCount} bugs
          </div>
        </div>

        <div
          className={styles.metricCard}
          style={{ borderLeft: `4px solid ${summary.untestedCasesCount === 0 ? 'var(--pf-success)' : 'var(--pf-warning)'}` }}
        >
          <div className={styles.metricLabel}>Kịch bản chưa test:</div>
          <div
            className={styles.metricValue}
            style={{ color: summary.untestedCasesCount === 0 ? 'var(--pf-success)' : 'var(--pf-warning)' }}
          >
            {summary.untestedCasesCount} cases
          </div>
        </div>

        <div
          className={styles.metricCard}
          style={{ borderLeft: `4px solid ${summary.deliverablesAllVerified ? 'var(--pf-success)' : 'var(--pf-danger)'}` }}
        >
          <div className={styles.metricLabel}>Nghiệm thu UI/UX & BA:</div>
          <div
            className={styles.metricValue}
            style={{ color: summary.deliverablesAllVerified ? 'var(--pf-success)' : 'var(--pf-danger)', fontSize: 16 }}
          >
            {summary.deliverablesAllVerified ? 'Đầy đủ' : 'Chưa xong'}
          </div>
        </div>
      </div>

      {/* Action / Override */}
      <div className={styles.actionArea}>
        {isGatePassed ? (
          <button
            onClick={handleComplete}
            disabled={isSubmitting}
            className={styles.completeBtn}
          >
            <Award size={16} strokeWidth={1.8} />
            <span>{isSubmitting ? 'Đang hoàn thành...' : 'Đạt Chuẩn - Nghiệm Thu Hoàn Thành Dự Án'}</span>
          </button>
        ) : (
          <div>
            <div className={styles.blockingNotice}>
              <AlertTriangle size={15} strokeWidth={1.8} />
              <span>
                Release Gate đang CHẶN: Vẫn còn bug CRITICAL/HIGH hoặc sản phẩm UI/UX - BA chưa nghiệm thu (E-polyfactory-305).
              </span>
            </div>

            {isMentorOrDeveloper && (
              <div className={styles.overrideCard}>
                <span className={styles.overrideTitle}>
                  Quyền Ngoại Lệ Dành Riêng Cho Mentor / Developer:
                </span>
                <input
                  type="text"
                  placeholder="Lý do nghiệm thu đặc cách (bảo lưu bug sang sprint sau)..."
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                  className={styles.overrideInput}
                />
                <button
                  onClick={handleComplete}
                  disabled={!overrideReason.trim() || isSubmitting}
                  className={styles.overrideBtn}
                >
                  Nghiệm Thu Đặc Cách Bằng Quyền Mentor
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
