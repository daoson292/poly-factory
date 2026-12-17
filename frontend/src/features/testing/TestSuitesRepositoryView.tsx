import React, { useState } from 'react';
import { TestCaseItem } from '../../types';
import styles from './TestSuitesRepositoryView.module.css';
import { Play, Folder, Plus, X, ArrowRight } from 'lucide-react';

interface TestSuiteGroup {
  id: string;
  name: string;
  description?: string;
  testCases: TestCaseItem[];
}

interface TestSuitesRepositoryViewProps {
  suites: TestSuiteGroup[];
  onOpenCreateCaseModal: (suiteId: string) => void;
  onStartTestRun: () => void;
}

export const TestSuitesRepositoryView: React.FC<TestSuitesRepositoryViewProps> = ({
  suites,
  onOpenCreateCaseModal,
  onStartTestRun
}) => {
  const [selectedCase, setSelectedCase] = useState<TestCaseItem | null>(null);

  const getPriorityBadgeStyle = (p: string) => {
    switch (p) {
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

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleArea}>
          <h3>Kho Kịch Bản Kiểm Thử (Test Suite 1 Cấp)</h3>
          <p>
            Phân loại kịch bản rõ ràng, gắn bước thực hiện chi tiết cho Tester thực thi.
          </p>
        </div>

        <button onClick={onStartTestRun} className={styles.startRunBtn}>
          <Play size={15} strokeWidth={1.8} />
          <span>Bắt Đầu Đợt Test Run Mới</span>
        </button>
      </div>

      <div className={styles.suitesList}>
        {suites.map((suite) => (
          <div key={suite.id} className={styles.suiteCard}>
            <div className={styles.suiteHead}>
              <div className={styles.suiteTitleGroup}>
                <Folder size={18} strokeWidth={1.8} color="var(--pf-primary)" />
                <span className={styles.suiteName}>{suite.name}</span>
                <span className={styles.caseCount}>({suite.testCases.length} kịch bản)</span>
              </div>
              <button
                onClick={() => onOpenCreateCaseModal(suite.id)}
                className={styles.addCaseBtn}
              >
                <Plus size={14} strokeWidth={1.8} />
                <span>Thêm Kịch Bản</span>
              </button>
            </div>

            <div className={styles.casesList}>
              {suite.testCases.map((tc) => (
                <div
                  key={tc.id}
                  onClick={() => setSelectedCase(tc)}
                  className={styles.caseRow}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span className={styles.caseCode}>{tc.code}</span>
                    <span className={styles.caseTitle}>{tc.title}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className={styles.priorityBadge} style={getPriorityBadgeStyle(tc.priority)}>
                      {tc.priority}
                    </span>
                    <span className={styles.stepsCount}>{tc.steps.length} bước</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Case Details Drawer / Modal */}
      {selectedCase && (
        <div className={styles.backdrop} onClick={() => setSelectedCase(null)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span style={{ color: 'var(--pf-primary)', fontWeight: 700, fontSize: 16, fontFamily: 'var(--pf-font-mono)' }}>
                {selectedCase.code}
              </span>
              <button onClick={() => setSelectedCase(null)} className={styles.closeBtn} aria-label="Close">
                <X size={18} strokeWidth={1.8} />
              </button>
            </div>
            <h4 style={{ margin: '0 0 16px 0', color: 'var(--pf-text)', fontSize: 16 }}>{selectedCase.title}</h4>

            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--pf-text)', marginBottom: 8 }}>
              Các Bước Thực Hiện:
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 260, overflowY: 'auto' }}>
              {selectedCase.steps.map((st) => (
                <div key={st.stepNumber} className={styles.stepItem}>
                  <div style={{ color: 'var(--pf-primary)', fontWeight: 600 }}>Bước {st.stepNumber}: {st.action}</div>
                  <div style={{ color: 'var(--pf-text-muted)', marginTop: 2, display: 'flex', alignItems: 'center', gap: 4 }}>
                    <ArrowRight size={12} strokeWidth={1.8} />
                    <span>Kỳ vọng: {st.expectedResult}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
