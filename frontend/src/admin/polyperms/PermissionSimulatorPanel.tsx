import React, { useState } from 'react';
import styles from './PermissionSimulatorPanel.module.css';
import {
  FlaskConical,
  CheckCircle2,
  XCircle,
  Play
} from 'lucide-react';

interface SimulationStep {
  stepNumber: number;
  stepName: string;
  result: 'PASS' | 'FAIL' | 'SKIPPED' | 'MATCHED';
  detail: string;
}

interface SimulationResult {
  hasPermission: boolean;
  finalStepMatched: number;
  reason: string;
  steps: SimulationStep[];
}

interface PermissionSimulatorPanelProps {
  onSimulate: (userEmail: string, node: string) => Promise<SimulationResult>;
}

export const PermissionSimulatorPanel: React.FC<PermissionSimulatorPanelProps> = ({
  onSimulate
}) => {
  const [userEmail, setUserEmail] = useState('');
  const [permissionNode, setPermissionNode] = useState('attendance.close');
  const [result, setResult] = useState<SimulationResult | null>(null);
  const [isSimulating, setIsSimulating] = useState(false);

  const handleSimulate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSimulating(true);
    const simRes = await onSimulate(userEmail, permissionNode);
    setResult(simRes);
    setIsSimulating(false);
  };

  const getStepResultBadgeStyle = (res: string) => {
    switch (res) {
      case 'MATCHED':
        return { backgroundColor: 'var(--pf-primary)', color: '#ffffff' };
      case 'PASS':
        return { backgroundColor: 'var(--pf-success-soft)', color: 'var(--pf-success)' };
      case 'FAIL':
        return { backgroundColor: 'var(--pf-danger-soft)', color: 'var(--pf-danger)' };
      default:
        return { backgroundColor: 'var(--pf-surface-3)', color: 'var(--pf-text-muted)' };
    }
  };

  return (
    <div className={styles.container}>
      <h3 className={styles.headerTitle}>
        <FlaskConical size={20} strokeWidth={1.8} color="var(--pf-primary)" />
        <span>Khung Thử Quyền Động (7-Step Simulator)</span>
      </h3>
      <p className={styles.headerDesc}>
        Kiểm tra và giải trình nguồn gốc quyền của bất kỳ thành viên nào theo thuật toán 7 bước PolyPerms.
      </p>

      <form onSubmit={handleSimulate} className={styles.form}>
        <input
          type="email"
          required
          placeholder="Email thành viên: sondao@fpt.edu.vn"
          value={userEmail}
          onChange={(e) => setUserEmail(e.target.value)}
          className={styles.inputEmail}
        />
        <input
          type="text"
          required
          placeholder="Node quyền: attendance.close"
          value={permissionNode}
          onChange={(e) => setPermissionNode(e.target.value)}
          className={styles.inputNode}
        />
        <button
          type="submit"
          disabled={isSimulating}
          className={styles.submitBtn}
        >
          <Play size={14} strokeWidth={1.8} />
          <span>{isSimulating ? 'Đang tính toán...' : 'Thử Quyền Ngay'}</span>
        </button>
      </form>

      {/* Simulator 7 Steps Output */}
      {result && (
        <div>
          {/* Final Verdict Banner */}
          <div
            className={`${styles.verdictBanner} ${
              result.hasPermission ? styles.verdictAllowed : styles.verdictDenied
            }`}
          >
            <div>
              <div
                className={styles.verdictTitle}
                style={{ color: result.hasPermission ? 'var(--pf-success)' : 'var(--pf-danger)' }}
              >
                {result.hasPermission ? (
                  <>
                    <CheckCircle2 size={18} strokeWidth={1.8} />
                    <span>KẾT QUẢ: ĐƯỢC PHÉP THỰC HIỆN</span>
                  </>
                ) : (
                  <>
                    <XCircle size={18} strokeWidth={1.8} />
                    <span>KẾT QUẢ: BỊ TỪ CHỐI QUYỀN</span>
                  </>
                )}
              </div>
              <div className={styles.verdictReason}>
                {result.reason} (Chốt tại Bước {result.finalStepMatched})
              </div>
            </div>
          </div>

          {/* 7 Steps Detail List */}
          <div className={styles.stepsList}>
            {result.steps.map((st) => (
              <div key={st.stepNumber} className={styles.stepCard}>
                <div className={styles.stepLeft}>
                  <span
                    className={styles.stepNumberCircle}
                    style={{
                      backgroundColor: st.result === 'MATCHED' ? 'var(--pf-primary)' : 'var(--pf-surface-3)',
                      color: st.result === 'MATCHED' ? '#ffffff' : 'var(--pf-text-secondary)'
                    }}
                  >
                    {st.stepNumber}
                  </span>
                  <div>
                    <div className={styles.stepName}>{st.stepName}</div>
                    <div className={styles.stepDetail}>{st.detail}</div>
                  </div>
                </div>

                <span
                  className={styles.stepResultBadge}
                  style={getStepResultBadgeStyle(st.result)}
                >
                  {st.result}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
