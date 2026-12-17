import React, { useState } from 'react';
import { TestCaseItem } from '../../types';
import styles from './TestRunExecutionSplitView.module.css';
import {
  FlaskConical,
  Lock,
  Bug,
  Check,
  X,
  Ban,
  SkipForward
} from 'lucide-react';

export type ResultStatus = 'UNTESTED' | 'PASSED' | 'FAILED' | 'BLOCKED' | 'SKIPPED';

interface TestRunCase {
  id: string;
  testCase: TestCaseItem;
  status: ResultStatus;
  actualResult?: string;
  bugId?: string;
}

interface TestRunExecutionSplitViewProps {
  testRunTitle: string;
  cases: TestRunCase[];
  onSetResult: (resultId: string, status: ResultStatus, actualResult?: string) => Promise<void>;
  onCreateBugFromStep: (resultId: string, caseTitle: string, failedStep: number) => void;
  onCloseTestRun: () => Promise<void>;
}

export const TestRunExecutionSplitView: React.FC<TestRunExecutionSplitViewProps> = ({
  testRunTitle,
  cases,
  onSetResult,
  onCreateBugFromStep,
  onCloseTestRun
}) => {
  const [selectedCaseId, setSelectedCaseId] = useState<string>(cases[0]?.id || '');
  const [filter, setFilter] = useState<ResultStatus | 'ALL'>('ALL');
  const [actualResultInput, setActualResultInput] = useState('');

  const currentItem = cases.find(c => c.id === selectedCaseId) || cases[0];

  const total = cases.length;
  const executed = cases.filter(c => c.status !== 'UNTESTED').length;
  const passed = cases.filter(c => c.status === 'PASSED').length;
  const failed = cases.filter(c => c.status === 'FAILED').length;
  const progressPercent = total > 0 ? Math.round((executed / total) * 100) : 0;

  const filteredCases = filter === 'ALL' ? cases : cases.filter(c => c.status === filter);

  const handleQuickScore = async (status: ResultStatus) => {
    if (!currentItem) return;
    await onSetResult(currentItem.id, status, actualResultInput);
    setActualResultInput('');
    // Auto advance to next untested case
    const nextUntested = cases.find(c => c.id !== currentItem.id && c.status === 'UNTESTED');
    if (nextUntested) {
      setSelectedCaseId(nextUntested.id);
    }
  };

  const getStatusBadgeStyle = (s: ResultStatus) => {
    switch (s) {
      case 'PASSED':
        return { backgroundColor: 'var(--pf-success-soft)', color: 'var(--pf-success)', border: '1px solid var(--pf-success)' };
      case 'FAILED':
        return { backgroundColor: 'var(--pf-danger-soft)', color: 'var(--pf-danger)', border: '1px solid var(--pf-danger)' };
      case 'BLOCKED':
        return { backgroundColor: 'var(--pf-warning-soft)', color: 'var(--pf-warning)', border: '1px solid var(--pf-warning)' };
      case 'SKIPPED':
        return { backgroundColor: 'var(--pf-surface-3)', color: 'var(--pf-text-muted)', border: '1px solid var(--pf-border)' };
      default:
        return { backgroundColor: 'var(--pf-info-soft)', color: 'var(--pf-info)', border: '1px solid var(--pf-info)' };
    }
  };

  const getCaseItemBorderStyle = (s: ResultStatus) => {
    switch (s) {
      case 'PASSED':
        return '3px solid var(--pf-success)';
      case 'FAILED':
        return '3px solid var(--pf-danger)';
      case 'BLOCKED':
        return '3px solid var(--pf-warning)';
      case 'SKIPPED':
        return '3px solid var(--pf-text-faint)';
      default:
        return '3px solid var(--pf-info)';
    }
  };

  return (
    <div className={styles.container}>
      {/* Top Header & Progress */}
      <div className={styles.header}>
        <div className={styles.titleGroup}>
          <div className={styles.titleRow}>
            <FlaskConical size={18} strokeWidth={1.8} color="var(--pf-primary)" />
            <h3>{testRunTitle}</h3>
          </div>
          <span className={styles.subtitle}>
            Tiến độ: {executed}/{total} ({progressPercent}%) • Pass: {passed} • Fail: {failed}
          </span>
        </div>

        <button
          onClick={onCloseTestRun}
          disabled={progressPercent < 100}
          className={`${styles.closeRunBtn} ${progressPercent === 100 ? styles.closeRunBtnComplete : styles.closeRunBtnDisabled}`}
        >
          <Lock size={14} strokeWidth={1.8} />
          <span>
            {progressPercent === 100 ? 'Khóa Sổ Đợt Kiểm Thử (+15 EXP)' : `Chưa hoàn thành (${progressPercent}%)`}
          </span>
        </button>
      </div>

      {/* Progress Bar */}
      <div className={styles.progressBarTrack}>
        <div className={styles.progressBarFill} style={{ width: `${progressPercent}%` }} />
      </div>

      {/* Split-View Layout */}
      <div className={styles.splitView}>
        {/* Left Column: Test Cases Checklist */}
        <div className={styles.leftCol}>
          {/* Filter pills */}
          <div className={styles.filterPills}>
            {(['ALL', 'UNTESTED', 'PASSED', 'FAILED'] as const).map((st) => (
              <button
                key={st}
                onClick={() => setFilter(st)}
                className={`${styles.pillBtn} ${filter === st ? styles.pillBtnActive : ''}`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className={styles.casesList}>
            {filteredCases.map((item) => {
              const isActive = item.id === currentItem?.id;
              return (
                <div
                  key={item.id}
                  onClick={() => setSelectedCaseId(item.id)}
                  className={`${styles.caseItem} ${isActive ? styles.caseItemActive : ''}`}
                  style={{ borderLeft: getCaseItemBorderStyle(item.status) }}
                >
                  <div className={styles.caseItemCode}>{item.testCase.code}</div>
                  <div className={styles.caseItemTitle}>{item.testCase.title}</div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Case Snapshot & Execution Evaluation */}
        {currentItem ? (
          <div className={styles.rightCol}>
            <div className={styles.caseHeader}>
              <div>
                <span className={styles.caseCode}>{currentItem.testCase.code}</span>
                <h4 className={styles.caseTitle}>{currentItem.testCase.title}</h4>
              </div>
              <span className={styles.statusBadge} style={getStatusBadgeStyle(currentItem.status)}>
                {currentItem.status}
              </span>
            </div>

            {/* Steps execution list */}
            <div className={styles.stepsSection}>
              <div className={styles.stepsTitle}>Các Bước Kiểm Thử:</div>
              <div className={styles.stepsList}>
                {currentItem.testCase.steps.map((st) => (
                  <div key={st.stepNumber} className={styles.stepCard}>
                    <div>
                      <div className={styles.stepAction}>Bước {st.stepNumber}: {st.action}</div>
                      <div className={styles.stepExpected}>Kỳ vọng: {st.expectedResult}</div>
                    </div>
                    <button
                      onClick={() => onCreateBugFromStep(currentItem.id, currentItem.testCase.title, st.stepNumber)}
                      className={styles.reportBugBtn}
                    >
                      <Bug size={13} strokeWidth={1.8} />
                      <span>Báo Bug</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Actual Result Input */}
            <div className={styles.actualResultGroup}>
              <label className={styles.actualResultLabel}>
                Kết quả thực tế / Ghi chú (Bắt buộc nếu FAILED theo E-polyfactory-301):
              </label>
              <input
                type="text"
                placeholder="Hệ thống văng mã lỗi 500 thay vì hiển thị cảnh báo..."
                value={actualResultInput}
                onChange={(e) => setActualResultInput(e.target.value)}
                className={styles.actualResultInput}
              />
            </div>

            {/* Quick Evaluation 4 Buttons */}
            <div className={styles.evalButtonGroup}>
              <button
                onClick={() => handleQuickScore('PASSED')}
                className={`${styles.evalBtn} ${styles.evalPassed}`}
              >
                <Check size={16} strokeWidth={1.8} />
                <span>PASSED</span>
              </button>
              <button
                onClick={() => handleQuickScore('FAILED')}
                className={`${styles.evalBtn} ${styles.evalFailed}`}
              >
                <X size={16} strokeWidth={1.8} />
                <span>FAILED</span>
              </button>
              <button
                onClick={() => handleQuickScore('BLOCKED')}
                className={`${styles.evalBtn} ${styles.evalBlocked}`}
              >
                <Ban size={16} strokeWidth={1.8} />
                <span>BLOCKED</span>
              </button>
              <button
                onClick={() => handleQuickScore('SKIPPED')}
                className={`${styles.evalBtn} ${styles.evalSkipped}`}
              >
                <SkipForward size={16} strokeWidth={1.8} />
                <span>SKIPPED</span>
              </button>
            </div>
          </div>
        ) : (
          <div className={styles.emptySelection}>
            Chọn kịch bản kiểm thử ở cột bên trái để bắt đầu chấm điểm.
          </div>
        )}
      </div>
    </div>
  );
};
