import React from 'react';
import styles from './ProjectGithubActivityTab.module.css';
import { ExternalLink, GitCommit, GitPullRequest } from 'lucide-react';

interface GitHubActivityItem {
  id: string;
  type: 'COMMIT' | 'PR_MERGED';
  authorName: string;
  githubUsername: string;
  message: string;
  shaOrPrNumber: string;
  expAwarded: number;
  timestamp: string;
}

interface ProjectGithubActivityTabProps {
  repoUrl?: string;
  activities: GitHubActivityItem[];
}

export const ProjectGithubActivityTab: React.FC<ProjectGithubActivityTabProps> = ({
  repoUrl,
  activities
}) => {
  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleArea}>
          <h3>Hoạt Động GitHub & Tự Động Thưởng EXP</h3>
          <p>
            HMAC-SHA256 Webhook tự động đối chiếu tài khoản, thưởng +5 EXP mỗi commit / +15 EXP mỗi PR merged.
          </p>
        </div>

        {repoUrl && (
          <a
            href={repoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.repoLink}
          >
            <ExternalLink size={14} strokeWidth={1.8} />
            <span>Mở Kho GitHub</span>
          </a>
        )}
      </div>

      <div className={styles.activityList}>
        {activities.length === 0 ? (
          <div className={styles.emptyState}>Chưa ghi nhận commit hoặc PR nào qua Webhook.</div>
        ) : (
          activities.map((act) => (
            <div key={act.id} className={styles.activityItem}>
              <div className={styles.leftGroup}>
                <div
                  className={`${styles.iconWrap} ${
                    act.type === 'COMMIT' ? styles.iconWrapCommit : styles.iconWrapPr
                  }`}
                >
                  {act.type === 'COMMIT' ? (
                    <GitCommit size={16} strokeWidth={1.8} />
                  ) : (
                    <GitPullRequest size={16} strokeWidth={1.8} />
                  )}
                </div>
                <div>
                  <div className={styles.activityMessage}>{act.message}</div>
                  <div className={styles.activityMeta}>
                    @{act.githubUsername} ({act.authorName}) • {act.shaOrPrNumber} • {act.timestamp}
                  </div>
                </div>
              </div>

              <div className={styles.expBadge}>
                +{act.expAwarded} EXP
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
