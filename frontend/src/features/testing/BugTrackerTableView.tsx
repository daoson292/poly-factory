import React, { useState } from 'react';
import { BugItem } from '../../types';
import styles from './BugTrackerTableView.module.css';
import { Bug, Eye } from 'lucide-react';

interface BugTrackerTableViewProps {
  bugs: BugItem[];
  onSelectBug: (bug: BugItem) => void;
  onOpenReportModal: () => void;
}

export const BugTrackerTableView: React.FC<BugTrackerTableViewProps> = ({
  bugs,
  onSelectBug,
  onOpenReportModal
}) => {
  const [severityFilter, setSeverityFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const filteredBugs = bugs.filter((b) => {
    const matchSev = severityFilter === 'ALL' || b.severity === severityFilter;
    const matchSta = statusFilter === 'ALL' || b.status === statusFilter;
    return matchSev && matchSta;
  });

  const getSeverityBadgeStyle = (sev: string) => {
    switch (sev) {
      case 'CRITICAL':
        return { backgroundColor: 'var(--pf-danger-soft)', color: 'var(--pf-danger)', border: '1px solid var(--pf-danger)' };
      case 'HIGH':
        return { backgroundColor: 'var(--pf-warning-soft)', color: 'var(--pf-warning)', border: '1px solid var(--pf-warning)' };
      case 'MEDIUM':
        return { backgroundColor: 'var(--pf-info-soft)', color: 'var(--pf-info)', border: '1px solid var(--pf-info)' };
      default:
        return { backgroundColor: 'var(--pf-surface-3)', color: 'var(--pf-text-muted)', border: '1px solid var(--pf-border)' };
    }
  };

  const getStatusBadgeStyle = (sta: string) => {
    switch (sta) {
      case 'OPEN':
        return { backgroundColor: 'var(--pf-info-soft)', color: 'var(--pf-info)' };
      case 'IN_PROGRESS':
        return { backgroundColor: 'var(--pf-warning-soft)', color: 'var(--pf-warning)' };
      case 'RESOLVED':
        return { backgroundColor: 'var(--pf-success-soft)', color: 'var(--pf-success)' };
      case 'CLOSED':
        return { backgroundColor: 'var(--pf-surface-3)', color: 'var(--pf-text-faint)' };
      case 'REOPENED':
        return { backgroundColor: 'var(--pf-danger-soft)', color: 'var(--pf-danger)' };
      default:
        return { backgroundColor: 'var(--pf-surface-2)', color: 'var(--pf-text-muted)' };
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleArea}>
          <h3>Bảng Theo Dõi Bug (Quy Tắc 4 Mắt)</h3>
          <p>
            Nghiêm cấm người sửa tự đóng bug (E-polyfactory-302), trần 100 EXP/người/tháng.
          </p>
        </div>

        <button onClick={onOpenReportModal} className={styles.reportBtn}>
          <Bug size={15} strokeWidth={1.8} />
          <span>Báo Cáo Lỗi Mới</span>
        </button>
      </div>

      {/* Filter Bars */}
      <div className={styles.filtersRow}>
        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value)}
          className={styles.selectInput}
        >
          <option value="ALL">Tất cả mức độ (Severity)</option>
          <option value="CRITICAL">CRITICAL</option>
          <option value="HIGH">HIGH</option>
          <option value="MEDIUM">MEDIUM</option>
          <option value="LOW">LOW</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={styles.selectInput}
        >
          <option value="ALL">Tất cả trạng thái (Status)</option>
          <option value="OPEN">OPEN</option>
          <option value="IN_PROGRESS">IN_PROGRESS</option>
          <option value="RESOLVED">RESOLVED</option>
          <option value="CLOSED">CLOSED</option>
          <option value="REOPENED">REOPENED</option>
        </select>
      </div>

      {/* Bugs Table */}
      <div className={styles.tableWrapper}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Mã Lỗi</th>
              <th>Tiêu Đề Bug</th>
              <th>Mức Độ</th>
              <th>Trạng Thái</th>
              <th>Người Báo (Tester)</th>
              <th>Người Sửa (Dev)</th>
              <th>Thao Tác</th>
            </tr>
          </thead>
          <tbody>
            {filteredBugs.length === 0 ? (
              <tr>
                <td colSpan={7} className={styles.emptyCell}>
                  Không có lỗi nào phù hợp với bộ lọc.
                </td>
              </tr>
            ) : (
              filteredBugs.map((b) => (
                <tr key={b.id} onClick={() => onSelectBug(b)}>
                  <td>
                    <span className={styles.bugCode}>{b.code}</span>
                  </td>
                  <td>
                    <div style={{ fontWeight: 600, color: 'var(--pf-text)' }}>{b.title}</div>
                  </td>
                  <td>
                    <span className={styles.badge} style={getSeverityBadgeStyle(b.severity)}>
                      {b.severity}
                    </span>
                  </td>
                  <td>
                    <span className={styles.badge} style={getStatusBadgeStyle(b.status)}>
                      {b.status}
                    </span>
                  </td>
                  <td>
                    <span style={{ color: 'var(--pf-text)' }}>{b.reporterName}</span>
                  </td>
                  <td>
                    <span style={{ color: b.fixerName ? 'var(--pf-text)' : 'var(--pf-text-faint)' }}>
                      {b.fixerName || 'Chưa gán'}
                    </span>
                  </td>
                  <td>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectBug(b);
                      }}
                      className={styles.actionBtn}
                    >
                      <Eye size={12} strokeWidth={1.8} />
                      <span>Xem</span>
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
