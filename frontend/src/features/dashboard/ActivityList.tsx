import React from 'react';
import { Activity, GitPullRequest, Check, Bug, Building2, ChevronRight, ArrowRight } from 'lucide-react';
import { cx } from '@/ui/cx';
import { useToast } from '@/ui/Toast';
import styles from './ActivityList.module.css';

export interface ActivityEventItem {
  id: string;
  type: 'git' | 'quest' | 'bug' | 'room';
  actor?: string;
  actionText: string;
  target?: string;
  context: string;
  timestamp: string;
  expReward?: number;
  actionLabel?: string;
  onActionClick?: () => void;
}

export interface ActivityListProps {
  events?: ActivityEventItem[];
  onViewAll?: () => void;
  className?: string;
}

const DEFAULT_EVENTS: ActivityEventItem[] = [
  {
    id: 'act-1',
    type: 'git',
    actor: 'Lê Minh Trí',
    actionText: 'đã merge',
    target: 'PR #14',
    context: 'PolyFactory',
    timestamp: '12 phút trước',
    expReward: 15,
  },
  {
    id: 'act-2',
    type: 'quest',
    actionText: 'Bạn hoàn thành nhiệm vụ',
    target: '“Đăng ký lịch trực”',
    context: 'Nhiệm vụ tuần',
    timestamp: '2 giờ trước',
    expReward: 10,
  },
  {
    id: 'act-3',
    type: 'bug',
    actor: 'Nguyễn Văn Hoàng',
    actionText: 'đã báo cáo',
    target: 'BUG-02',
    context: 'Kiểm thử M17',
    timestamp: '3 giờ trước',
    actionLabel: 'Mở BUG-02',
  },
  {
    id: 'act-4',
    type: 'room',
    actor: 'Xưởng P407',
    actionText: 'đã mở cửa cho ca trực sáng.',
    context: 'Ban quản lý xưởng',
    timestamp: 'Hôm nay, 07:00',
  },
];

export const ActivityList: React.FC<ActivityListProps> = ({
  events = DEFAULT_EVENTS,
  onViewAll,
  className,
}) => {
  const toast = useToast();

  const getIcon = (type: ActivityEventItem['type']) => {
    switch (type) {
      case 'git':
        return <GitPullRequest size={13} strokeWidth={1.8} />;
      case 'quest':
        return <Check size={13} strokeWidth={2} />;
      case 'bug':
        return <Bug size={13} strokeWidth={1.8} />;
      case 'room':
      default:
        return <Building2 size={13} strokeWidth={1.8} />;
    }
  };

  const getIconColorClass = (type: ActivityEventItem['type']) => {
    switch (type) {
      case 'git':
        return styles.blue;
      case 'quest':
        return styles.green;
      case 'bug':
        return styles.red;
      case 'room':
      default:
        return styles.orange;
    }
  };

  return (
    <section className={cx(styles.card, className)} aria-labelledby="activityTitle">
      <div className={styles.cardHead}>
        <div>
          <h2 className={styles.cardTitle} id="activityTitle">
            <span className={styles.cardTitleIcon}>
              <Activity size={16} strokeWidth={1.8} aria-hidden="true" />
            </span>
            Hoạt động gần đây
          </h2>
          <p className={styles.cardSub}>Cập nhật từ xưởng, dự án và nhiệm vụ của bạn</p>
        </div>
        <button
          type="button"
          className={styles.textLink}
          onClick={() => {
            if (onViewAll) {
              onViewAll();
            } else {
              toast.info('Đã mở toàn bộ lịch sử hoạt động');
            }
          }}
        >
          Xem tất cả <ArrowRight size={12} strokeWidth={1.8} />
        </button>
      </div>

      <div className={styles.activityList}>
        {events.length === 0 ? (
          <div className={styles.emptyState}>Chưa có hoạt động nào trong tuần.</div>
        ) : (
          events.map((ev) => (
            <div key={ev.id} className={styles.activityItem}>
              <span
                className={cx(styles.activityIcon, getIconColorClass(ev.type))}
                aria-hidden="true"
              >
                {getIcon(ev.type)}
              </span>

              <div className={styles.activityCopy}>
                <div className={styles.activityText}>
                  {ev.actor && <strong>{ev.actor} </strong>}
                  {ev.actionText}
                  {ev.target && <strong> {ev.target}</strong>}
                  {!ev.actor && !ev.target && '.'}
                </div>
                <div className={styles.activityMeta}>
                  <span>{ev.context}</span>
                  <i className={styles.metaDot} aria-hidden="true" />
                  <span>{ev.timestamp}</span>
                </div>
              </div>

              {ev.expReward !== undefined && (
                <span className={styles.activityExp}>+{ev.expReward} EXP</span>
              )}

              {ev.actionLabel && (
                <button
                  type="button"
                  className={styles.actionBtn}
                  aria-label={ev.actionLabel}
                  onClick={() => {
                    if (ev.onActionClick) {
                      ev.onActionClick();
                    } else {
                      toast.info(`Đã mở: ${ev.target || ev.actionLabel}`);
                    }
                  }}
                >
                  <ChevronRight size={14} strokeWidth={1.8} />
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </section>
  );
};

export default ActivityList;
