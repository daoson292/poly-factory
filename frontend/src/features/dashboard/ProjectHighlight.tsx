import React from 'react';
import { Folder, ArrowRight } from 'lucide-react';
import { cx } from '@/ui/cx';
import { Badge } from '@/ui/Badge';
import { useToast } from '@/ui/Toast';
import styles from './ProjectHighlight.module.css';

export interface ProjectHighlightProps {
  code?: string;
  title?: string;
  tag?: string;
  description?: string;
  gatePassed?: number;
  gateTotal?: number;
  statusText?: string;
  members?: { initials: string; color?: 'blue' | 'green' | 'violet' }[];
  overflowCount?: number;
  onOpenProject?: () => void;
  className?: string;
}

export const ProjectHighlight: React.FC<ProjectHighlightProps> = ({
  code = 'PROJ-PF',
  title = 'PolyFactory v2.2.0',
  tag = 'Monolith',
  description = 'Nền tảng quản lý xưởng thực chiến FPT Polytechnic.',
  gatePassed = 3,
  gateTotal = 4,
  statusText = 'Active',
  members = [
    { initials: 'S', color: 'blue' },
    { initials: 'T', color: 'green' },
    { initials: 'H', color: 'violet' },
  ],
  overflowCount = 3,
  onOpenProject,
  className,
}) => {
  const toast = useToast();
  const progressPercent = Math.round((gatePassed / (gateTotal || 1)) * 100);

  const handleOpen = () => {
    if (onOpenProject) {
      onOpenProject();
    } else {
      toast.info(`Đã mở dự án: ${title}`);
    }
  };

  return (
    <section className={cx(styles.card, className)} aria-labelledby="projectTitle">
      <div className={styles.cardHead}>
        <h2 className={styles.cardTitle} id="projectTitle">
          <span className={styles.cardTitleIcon}>
            <Folder size={16} strokeWidth={1.8} aria-hidden="true" />
          </span>
          Dự án nổi bật
        </h2>
        <Badge variant="success">{statusText}</Badge>
      </div>

      <div className={styles.projectBody}>
        <div className={styles.projectName}>
          {title} <Badge variant="neutral">{tag}</Badge>
        </div>

        <p className={styles.projectDesc}>{description}</p>

        <div className={styles.projectProgress}>
          <div className={styles.progressTop}>
            <span>Release gate</span>
            <strong>
              {gatePassed}/{gateTotal} điều kiện
            </strong>
          </div>
          <div
            className={styles.bar}
            role="progressbar"
            aria-valuenow={progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <span style={{ width: `${progressPercent}%` }} />
          </div>
        </div>

        <div className={styles.projectFoot}>
          <div className={styles.avatarStack} aria-label={`${members.length + overflowCount} thành viên`}>
            {members.map((m, idx) => (
              <span
                key={idx}
                className={cx(styles.stackAvatar, m.color && styles[m.color])}
              >
                {m.initials}
              </span>
            ))}
            {overflowCount > 0 && (
              <span className={styles.moreAvatar}>+{overflowCount}</span>
            )}
          </div>

          <button
            type="button"
            className={styles.textLink}
            onClick={handleOpen}
          >
            Mở dự án <ArrowRight size={12} strokeWidth={1.8} />
          </button>
        </div>
      </div>
    </section>
  );
};

export default ProjectHighlight;
