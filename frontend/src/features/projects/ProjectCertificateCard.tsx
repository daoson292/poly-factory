import React from 'react';
import { Position } from '../../types';
import styles from './ProjectCertificateCard.module.css';
import { Award } from 'lucide-react';

interface ProjectCertificateCardProps {
  certificateCode: string; // PF-CERT-YYYY-XXXX
  recipientName: string;
  projectName: string;
  position: Position;
  issuedDate: string;
  metricsSummary: string; // e.g. "32 Commits • 6 PRs Merged • 12 Test Cases Executed"
}

export const ProjectCertificateCard: React.FC<ProjectCertificateCardProps> = ({
  certificateCode,
  recipientName,
  projectName,
  position,
  issuedDate,
  metricsSummary
}) => {
  return (
    <div className={styles.card}>
      {/* Seal / Badge */}
      <div className={styles.sealWrap}>
        <Award size={32} strokeWidth={1.8} />
      </div>

      <div className={styles.orgHeader}>
        FPT POLYTECHNIC • POLYFACTORY WORKSHOP
      </div>

      <h2 className={styles.title}>
        CHỨNG CHỈ ĐÓNG GÓP DỰ ÁN THỰC CHIẾN
      </h2>

      <p className={styles.subTitle}>
        Chứng nhận thành tích hoàn thành dự án xuất sắc theo chuẩn công nghiệp
      </p>

      {/* Recipient */}
      <div className={styles.recipientSection}>
        <div className={styles.recipientLabel}>Trao tặng cho:</div>
        <div className={styles.recipientName}>
          {recipientName}
        </div>
        <div>
          <span className={styles.posBadge}>
            Vị trí chuyên môn: {position}
          </span>
        </div>
      </div>

      {/* Project & Metrics */}
      <div className={styles.metricsSummary}>
        <div>Dự án: <strong style={{ color: 'var(--pf-text)' }}>{projectName}</strong></div>
        <div className={styles.metricsHighlight}>{metricsSummary}</div>
      </div>

      {/* Footer & Verification Code */}
      <div className={styles.footer}>
        <div style={{ textAlign: 'left' }}>
          <div>Ngày cấp: {issuedDate}</div>
          <div style={{ marginTop: '2px' }}>Hội đồng Ban Chủ nhiệm Xưởng</div>
        </div>

        <div style={{ textAlign: 'right' }}>
          <div style={{ color: 'var(--pf-text-secondary)' }}>Mã tra cứu xác thực:</div>
          <div className={styles.certCode}>
            {certificateCode}
          </div>
        </div>
      </div>
    </div>
  );
};
