import React from 'react';
import { Calendar, Clock, Zap, Bug, ArrowUp, ArrowDown } from 'lucide-react';
import { cx } from '@/ui/cx';
import styles from './KpiCard.module.css';

export interface KpiCardProps {
  label: string;
  icon: React.ReactNode;
  iconColor?: 'orange' | 'green' | 'blue' | 'red';
  value: string | number;
  unit?: string;
  ofText?: string;
  delta?: {
    value: string;
    direction?: 'up' | 'down' | 'neutral';
  };
  footnote?: string;
  progressPercent?: number;
  progressColor?: 'orange' | 'green' | 'blue';
  showSparkline?: boolean;
  className?: string;
}

export const KpiCard: React.FC<KpiCardProps> = ({
  label,
  icon,
  iconColor = 'orange',
  value,
  unit,
  ofText,
  delta,
  footnote,
  progressPercent,
  progressColor = 'orange',
  showSparkline = false,
  className,
}) => {
  return (
    <article className={cx(styles.kpi, className)}>
      <div className={styles.kpiTop}>
        <span className={styles.kpiLabel}>{label}</span>
        <span className={cx(styles.kpiIcon, styles[iconColor])} aria-hidden="true">
          {icon}
        </span>
      </div>

      <div className={styles.kpiValue}>
        {value}
        {unit && <span className={styles.unit}>{unit}</span>}
        {ofText && <span className={styles.ofText}>{ofText}</span>}
      </div>

      <div className={styles.kpiFoot}>
        {delta && (
          <span
            className={cx(
              styles.delta,
              delta.direction === 'down' && styles.down,
              delta.direction === 'neutral' && styles.neutral
            )}
          >
            {delta.direction === 'up' && (
              <ArrowUp size={11} strokeWidth={2.2} aria-hidden="true" />
            )}
            {delta.direction === 'down' && (
              <ArrowDown size={11} strokeWidth={2.2} aria-hidden="true" />
            )}
            {delta.value}
          </span>
        )}

        {footnote && <span>{footnote}</span>}

        {progressPercent !== undefined && (
          <div
            className={cx(
              styles.progressMini,
              progressColor === 'green' && styles.green,
              progressColor === 'blue' && styles.blue
            )}
            role="progressbar"
            aria-valuenow={progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <span style={{ width: `${Math.min(100, Math.max(0, progressPercent))}%` }} />
          </div>
        )}

        {showSparkline && (
          <svg className={styles.spark} viewBox="0 0 64 20" aria-hidden="true">
            <path
              className={styles.area}
              d="M1 17 L1 14 C6 13 9 15 14 12 C19 9 22 11 27 8 C32 5 36 9 41 6 C46 3 50 6 55 3 C58 1 61 2 63 1 L63 19 L1 19 Z"
            />
            <path d="M1 14 C6 13 9 15 14 12 C19 9 22 11 27 8 C32 5 36 9 41 6 C46 3 50 6 55 3 C58 1 61 2 63 1" />
          </svg>
        )}
      </div>
    </article>
  );
};

export interface DefaultKpiMetrics {
  attendanceRate?: number;
  attendanceDelta?: string;
  weeklyShiftsCount?: number;
  assignedShiftsCount?: number;
  expPoints?: number;
  level?: number;
  currentExp?: number;
  nextLevelExp?: number;
  openBugsCount?: number;
  criticalBugsCount?: number;
}

export interface KpiGridProps {
  metrics?: DefaultKpiMetrics;
  className?: string;
}

export const KpiGrid: React.FC<KpiGridProps> = ({ metrics, className }) => {
  const m = {
    attendanceRate: metrics?.attendanceRate ?? 87.5,
    attendanceDelta: metrics?.attendanceDelta ?? '+4.2%',
    weeklyShiftsCount: metrics?.weeklyShiftsCount ?? 7,
    assignedShiftsCount: metrics?.assignedShiftsCount ?? 2,
    expPoints: metrics?.expPoints ?? 1850,
    level: metrics?.level ?? 12,
    currentExp: metrics?.currentExp ?? 140,
    nextLevelExp: metrics?.nextLevelExp ?? 200,
    openBugsCount: metrics?.openBugsCount ?? 1,
    criticalBugsCount: metrics?.criticalBugsCount ?? 0,
  };

  const expProgress = Math.round((m.currentExp / (m.nextLevelExp || 200)) * 100);

  return (
    <section className={cx(styles.kpiGrid, className)} aria-label="Chỉ số nhanh">
      <KpiCard
        label="Chuyên cần"
        icon={<Calendar size={14} strokeWidth={1.8} />}
        iconColor="green"
        value={m.attendanceRate}
        unit="%"
        delta={{ value: m.attendanceDelta, direction: 'up' }}
        footnote="so với 12 tuần"
        showSparkline={true}
      />

      <KpiCard
        label="Ca tuần này"
        icon={<Clock size={14} strokeWidth={1.8} />}
        iconColor="orange"
        value={m.weeklyShiftsCount}
        ofText=" ca"
        footnote={`${m.assignedShiftsCount} ca triệu tập`}
        progressPercent={100}
        progressColor="green"
      />

      <KpiCard
        label="Điểm EXP"
        icon={<Zap size={14} strokeWidth={1.8} />}
        iconColor="blue"
        value={m.expPoints.toLocaleString('vi-VN')}
        footnote={`Lv.${m.level} · ${m.currentExp}/${m.nextLevelExp}`}
        progressPercent={expProgress}
        progressColor="orange"
      />

      <KpiCard
        label="Bug đang mở"
        icon={<Bug size={14} strokeWidth={1.8} />}
        iconColor="red"
        value={m.openBugsCount}
        delta={{ value: 'Ổn định', direction: 'neutral' }}
        footnote={`${m.criticalBugsCount} nghiêm trọng`}
      />
    </section>
  );
};

export default KpiGrid;
