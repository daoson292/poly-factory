import React from 'react';
import styles from './AttendanceAndQualityReportPage.module.css';
import {
  BarChart3,
  FileSpreadsheet,
  FlaskConical
} from 'lucide-react';

interface AttendanceMetrics {
  totalScheduledShifts: number;
  attendedShifts: number;
  walkInShifts: number; // separated from scheduled denominator
  excusedAbsences: number;
  unexcusedAbsences: number;
  attendanceRatePercent: number;
}

interface TestingQualityMetrics {
  totalTestCases: number;
  executedCasesCount: number;
  passRatePercent: number;
  totalBugsReported: number;
  closedBugsCount: number;
  criticalBugsPending: number;
}

interface AttendanceAndQualityReportPageProps {
  attendanceMetrics: AttendanceMetrics;
  testingMetrics: TestingQualityMetrics;
  onDownloadAttendanceExcel: () => void;
  onDownloadTestingExcel: () => void;
}

export const AttendanceAndQualityReportPage: React.FC<AttendanceAndQualityReportPageProps> = ({
  attendanceMetrics,
  testingMetrics,
  onDownloadAttendanceExcel,
  onDownloadTestingExcel
}) => {
  const totalAbs = attendanceMetrics.attendedShifts + attendanceMetrics.excusedAbsences + attendanceMetrics.unexcusedAbsences;
  const attendedPct = totalAbs > 0 ? (attendanceMetrics.attendedShifts / totalAbs) * 100 : 0;
  const excusedPct = totalAbs > 0 ? (attendanceMetrics.excusedAbsences / totalAbs) * 100 : 0;
  const unexcusedPct = totalAbs > 0 ? (attendanceMetrics.unexcusedAbsences / totalAbs) * 100 : 0;

  return (
    <div className={styles.container}>
      <div className={styles.pageHeader}>
        <h2>Báo Cáo Thống Kê & Xuất Dữ Liệu Excel</h2>
        <p>
          Tách biệt hoàn toàn ca Walk-in khỏi mẫu số chuyên cần theo luật BR-088 SRS v2.2.0.
        </p>
      </div>

      {/* Attendance Report Card */}
      <div className={styles.reportCard}>
        <div className={styles.reportHead}>
          <div className={styles.reportTitleArea}>
            <div className={styles.reportTitleRow}>
              <BarChart3 size={18} strokeWidth={1.8} color="var(--pf-primary)" />
              <h3>Báo Cáo Chuyên Cần 4 Chỉ Số</h3>
            </div>
            <span className={`${styles.rateHighlight} ${styles.rateGreen}`}>
              Tỷ Lệ Chuyên Cần Toàn Xưởng: {attendanceMetrics.attendanceRatePercent}%
            </span>
          </div>

          <button onClick={onDownloadAttendanceExcel} className={styles.exportBtn}>
            <FileSpreadsheet size={15} strokeWidth={1.8} />
            <span>Xuất File Excel (.xlsx)</span>
          </button>
        </div>

        <div className={styles.metricsGrid}>
          <div className={styles.kpiCard}>
            <div className={styles.kpiLabel}>Tổng ca đăng ký:</div>
            <div className={styles.kpiVal}>{attendanceMetrics.totalScheduledShifts}</div>
          </div>
          <div className={styles.kpiCard}>
            <div className={styles.kpiLabel}>Ca có mặt theo lịch:</div>
            <div className={styles.kpiVal} style={{ color: 'var(--pf-success)' }}>
              {attendanceMetrics.attendedShifts}
            </div>
          </div>
          <div className={styles.kpiCard}>
            <div className={styles.kpiLabel}>Ca tự do (Walk-in):</div>
            <div className={styles.kpiVal} style={{ color: 'var(--pf-info)' }}>
              +{attendanceMetrics.walkInShifts}
            </div>
            <div className={styles.kpiSub}>(Không tính vào mẫu số)</div>
          </div>
          <div className={styles.kpiCard}>
            <div className={styles.kpiLabel}>Vắng có phép:</div>
            <div className={styles.kpiVal} style={{ color: 'var(--pf-warning)' }}>
              {attendanceMetrics.excusedAbsences}
            </div>
          </div>
          <div className={styles.kpiCard}>
            <div className={styles.kpiLabel}>Vắng không phép (-20 EXP):</div>
            <div className={styles.kpiVal} style={{ color: 'var(--pf-danger)' }}>
              {attendanceMetrics.unexcusedAbsences}
            </div>
          </div>
        </div>

        {/* Visual Stacked Progress Chart */}
        <div className={styles.chartContainer}>
          <div className={styles.chartLabel}>Phân Bổ Ca Chuyên Cần (Attended / Excused / Unexcused):</div>
          <div className={styles.stackedBar}>
            <div className={styles.barAttended} style={{ width: `${attendedPct}%` }} title={`Có mặt: ${Math.round(attendedPct)}%`} />
            <div className={styles.barExcused} style={{ width: `${excusedPct}%` }} title={`Có phép: ${Math.round(excusedPct)}%`} />
            <div className={styles.barUnexcused} style={{ width: `${unexcusedPct}%` }} title={`Không phép: ${Math.round(unexcusedPct)}%`} />
          </div>
        </div>
      </div>

      {/* Testing M17 Quality Report Card */}
      <div className={styles.reportCard}>
        <div className={styles.reportHead}>
          <div className={styles.reportTitleArea}>
            <div className={styles.reportTitleRow}>
              <FlaskConical size={18} strokeWidth={1.8} color="var(--pf-info)" />
              <h3>Báo Cáo Chất Lượng Kiểm Thử M17</h3>
            </div>
            <span className={`${styles.rateHighlight} ${styles.rateBlue}`}>
              Tỷ Lệ Test Pass: {testingMetrics.passRatePercent}%
            </span>
          </div>

          <button onClick={onDownloadTestingExcel} className={styles.exportBtn}>
            <FileSpreadsheet size={15} strokeWidth={1.8} />
            <span>Xuất Báo Cáo QA Excel (.xlsx)</span>
          </button>
        </div>

        <div className={styles.metricsGrid}>
          <div className={styles.kpiCard}>
            <div className={styles.kpiLabel}>Tổng số TestCase:</div>
            <div className={styles.kpiVal}>{testingMetrics.totalTestCases}</div>
          </div>
          <div className={styles.kpiCard}>
            <div className={styles.kpiLabel}>Đã thực thi (Executed):</div>
            <div className={styles.kpiVal} style={{ color: 'var(--pf-success)' }}>
              {testingMetrics.executedCasesCount}
            </div>
          </div>
          <div className={styles.kpiCard}>
            <div className={styles.kpiLabel}>Tổng số Bug đã bắt:</div>
            <div className={styles.kpiVal} style={{ color: 'var(--pf-danger)' }}>
              {testingMetrics.totalBugsReported}
            </div>
          </div>
          <div className={styles.kpiCard}>
            <div className={styles.kpiLabel}>Bug đã đóng (Closed):</div>
            <div className={styles.kpiVal} style={{ color: 'var(--pf-success)' }}>
              {testingMetrics.closedBugsCount}
            </div>
          </div>
          <div className={styles.kpiCard}>
            <div className={styles.kpiLabel}>Bug CRITICAL chưa đóng:</div>
            <div
              className={styles.kpiVal}
              style={{
                color: testingMetrics.criticalBugsPending === 0 ? 'var(--pf-success)' : 'var(--pf-danger)'
              }}
            >
              {testingMetrics.criticalBugsPending}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
