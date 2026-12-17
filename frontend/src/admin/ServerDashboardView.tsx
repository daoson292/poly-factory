import React from 'react';
import styles from './ServerDashboardView.module.css';
import { HardDrive, Cpu, Database } from 'lucide-react';

interface ServerMetrics {
  cpuUsagePercent: number;
  memoryUsedMb: number;
  memoryLimitMb: number; // 1200 MB
  postgresConnections: number;
  maxPostgresConnections: number; // 18
  uptimeSeconds: number;
}

interface ServerDashboardViewProps {
  metrics: ServerMetrics;
}

export const ServerDashboardView: React.FC<ServerDashboardViewProps> = ({ metrics }) => {
  const ramPercent = Math.round((metrics.memoryUsedMb / metrics.memoryLimitMb) * 100);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h2>Giám Sát Hạ Tầng & Phần Cứng Server</h2>
        <p>
          Đảm bảo toàn bộ hệ thống vận hành trong giới hạn RAM trần ≤ 1.2 GB (NFR-polyfactory-030).
        </p>
      </div>

      <div className={styles.grid}>
        {/* RAM Metric Card */}
        <div className={styles.card}>
          <div className={styles.cardHead}>
            <span className={styles.cardLabel}>Tổng RAM Docker Compose</span>
            <div className={styles.iconCircle}>
              <HardDrive size={18} strokeWidth={1.8} />
            </div>
          </div>
          <div
            className={styles.metricValue}
            style={{ color: ramPercent > 85 ? 'var(--pf-danger)' : 'var(--pf-success)' }}
          >
            {metrics.memoryUsedMb} MB / {metrics.memoryLimitMb} MB
          </div>
          <div className={styles.progressBarTrack}>
            <div
              className={styles.progressBarFill}
              style={{
                width: `${ramPercent}%`,
                backgroundColor: ramPercent > 85 ? 'var(--pf-danger)' : 'var(--pf-success)'
              }}
            />
          </div>
          <div className={styles.cardSub}>
            Giới hạn: Postgres (400M) • Backend (600M) • Nginx (100M)
          </div>
        </div>

        {/* CPU Metric Card */}
        <div className={styles.card}>
          <div className={styles.cardHead}>
            <span className={styles.cardLabel}>Tải CPU</span>
            <div className={styles.iconCircle}>
              <Cpu size={18} strokeWidth={1.8} color="var(--pf-info)" />
            </div>
          </div>
          <div className={styles.metricValue} style={{ color: 'var(--pf-info)' }}>
            {metrics.cpuUsagePercent}%
          </div>
          <div className={styles.progressBarTrack}>
            <div
              className={styles.progressBarFill}
              style={{
                width: `${metrics.cpuUsagePercent}%`,
                backgroundColor: 'var(--pf-info)'
              }}
            />
          </div>
          <div className={styles.cardSub}>
            CPU 2 vCPU Intel Xeon máy chủ xưởng P407
          </div>
        </div>

        {/* Postgres Pool Card */}
        <div className={styles.card}>
          <div className={styles.cardHead}>
            <span className={styles.cardLabel}>PostgreSQL Connection Pool</span>
            <div className={styles.iconCircle}>
              <Database size={18} strokeWidth={1.8} color="var(--pf-violet)" />
            </div>
          </div>
          <div className={styles.metricValue} style={{ color: 'var(--pf-violet)' }}>
            {metrics.postgresConnections} / {metrics.maxPostgresConnections} Pools
          </div>
          <div className={styles.progressBarTrack}>
            <div
              className={styles.progressBarFill}
              style={{
                width: `${(metrics.postgresConnections / metrics.maxPostgresConnections) * 100}%`,
                backgroundColor: 'var(--pf-violet)'
              }}
            />
          </div>
          <div className={styles.cardSub}>
            Cấu hình Connection Limit = 18 chống tràn tài nguyên
          </div>
        </div>
      </div>
    </div>
  );
};
