import React from 'react';
import { Position } from '../../types';
import styles from './ProjectMembersTab.module.css';
import { Crown, Check, Clock } from 'lucide-react';

interface ProjectMemberItem {
  id: string;
  fullName: string;
  email: string;
  position: Position;
  isProjectLead: boolean;
  canTest: boolean;
  isDeliverableVerified: boolean;
}

interface ProjectMembersTabProps {
  members: ProjectMemberItem[];
  isProjectLeadOrAdmin: boolean;
  onVerifyDeliverable: (memberId: string) => Promise<void>;
  onToggleCanTest: (memberId: string, current: boolean) => Promise<void>;
}

export const ProjectMembersTab: React.FC<ProjectMembersTabProps> = ({
  members,
  isProjectLeadOrAdmin,
  onVerifyDeliverable,
  onToggleCanTest
}) => {
  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h3>Thành Viên Dự Án ({members.length})</h3>
        <span className={styles.subtitle}>
          Quản lý quyền Tester & Nghiệm thu sản phẩm UI/UX - BA
        </span>
      </div>

      <div className={styles.tableWrapper}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Thành Viên</th>
              <th>Vị trí chuyên môn</th>
              <th>Vai Trò Trong Dự Án</th>
              <th>Quyền Kiểm Thử (canTest)</th>
              <th>Nghiệm Thu Sản Phẩm</th>
            </tr>
          </thead>
          <tbody>
            {members.map((m) => {
              const isDesignOrBa = m.position === 'UI_UX' || m.position === 'BA';
              return (
                <tr key={m.id}>
                  <td>
                    <div className={styles.memberName}>{m.fullName}</div>
                    <div className={styles.memberEmail}>{m.email}</div>
                  </td>
                  <td>
                    <span className={styles.positionBadge}>{m.position}</span>
                  </td>
                  <td>
                    {m.isProjectLead ? (
                      <span className={styles.leadBadge}>
                        <Crown size={12} strokeWidth={1.8} />
                        <span>PROJECT LEAD</span>
                      </span>
                    ) : (
                      <span style={{ color: 'var(--pf-text-secondary)' }}>Thành viên</span>
                    )}
                  </td>
                  <td>
                    {isProjectLeadOrAdmin ? (
                      <button
                        onClick={() => onToggleCanTest(m.id, m.canTest)}
                        className={`${styles.toggleBtn} ${m.canTest ? styles.toggleBtnActive : styles.toggleBtnInactive}`}
                      >
                        {m.canTest && <Check size={12} strokeWidth={1.8} />}
                        <span>{m.canTest ? 'ĐƯỢC TEST' : 'CHƯA CẤP'}</span>
                      </button>
                    ) : (
                      <span style={{ color: m.canTest ? 'var(--pf-success)' : 'var(--pf-text-muted)' }}>
                        {m.canTest ? 'Có' : 'Không'}
                      </span>
                    )}
                  </td>
                  <td>
                    {isDesignOrBa ? (
                      isProjectLeadOrAdmin ? (
                        <button
                          onClick={() => onVerifyDeliverable(m.id)}
                          className={`${styles.toggleBtn} ${m.isDeliverableVerified ? styles.verifiedBtn : styles.pendingBtn}`}
                        >
                          {m.isDeliverableVerified ? (
                            <>
                              <Check size={12} strokeWidth={1.8} />
                              <span>ĐÃ NGHIỆM THU</span>
                            </>
                          ) : (
                            <>
                              <Clock size={12} strokeWidth={1.8} />
                              <span>CHỜ NGHIỆM THU</span>
                            </>
                          )}
                        </button>
                      ) : (
                        <span style={{ color: m.isDeliverableVerified ? 'var(--pf-success)' : 'var(--pf-warning)' }}>
                          {m.isDeliverableVerified ? 'Đã nghiệm thu' : 'Chờ nghiệm thu'}
                        </span>
                      )
                    ) : (
                      <span style={{ color: 'var(--pf-text-faint)' }}>N/A (Code)</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
