import React from 'react';
import { Target, QrCode, ClipboardList, Bug, CheckSquare, ChevronRight, ArrowRight, Coffee } from 'lucide-react';
import { cx } from '@/ui/cx';
import { useToast } from '@/ui/Toast';
import styles from './ActionQueue.module.css';

export interface ActionTaskItem {
  id: string;
  title: string;
  meta: string;
  iconType: 'qr' | 'proof' | 'bug' | 'task';
  onClick?: () => void;
}

export interface ActionQueueProps {
  tasks?: ActionTaskItem[];
  onOpenWorkCenter?: () => void;
  className?: string;
}

const DEFAULT_TASKS: ActionTaskItem[] = [
  {
    id: 't-qr-1',
    title: 'Điểm danh ca 1',
    meta: 'Bắt đầu 07:30 · còn 42 phút',
    iconType: 'qr',
  },
  {
    id: 't-proof-2',
    title: 'Nộp minh chứng Task 2',
    meta: 'Lộ trình nhập môn · hạn hôm nay',
    iconType: 'proof',
  },
  {
    id: 't-bug-3',
    title: 'Xác minh BUG-02',
    meta: 'Dự án PolyFactory · 3 giờ trước',
    iconType: 'bug',
  },
];

export const ActionQueue: React.FC<ActionQueueProps> = ({
  tasks = DEFAULT_TASKS,
  onOpenWorkCenter,
  className,
}) => {
  const toast = useToast();

  const getIcon = (type: ActionTaskItem['iconType']) => {
    switch (type) {
      case 'qr':
        return <QrCode size={14} strokeWidth={1.8} />;
      case 'proof':
        return <ClipboardList size={14} strokeWidth={1.8} />;
      case 'bug':
        return <Bug size={14} strokeWidth={1.8} />;
      case 'task':
      default:
        return <CheckSquare size={14} strokeWidth={1.8} />;
    }
  };

  const getIconColorClass = (type: ActionTaskItem['iconType']) => {
    switch (type) {
      case 'qr':
        return styles.orange;
      case 'proof':
        return styles.amber;
      case 'bug':
        return styles.blue;
      case 'task':
      default:
        return styles.green;
    }
  };

  const handleTaskClick = (task: ActionTaskItem) => {
    if (task.onClick) {
      task.onClick();
    } else {
      toast.info(`Đã mở: ${task.title}`);
    }
  };

  return (
    <section className={cx(styles.card, className)} aria-labelledby="actionTitle">
      <div className={styles.cardHead}>
        <div>
          <h2 className={styles.cardTitle} id="actionTitle">
            <span className={styles.cardTitleIcon}>
              <Target size={16} strokeWidth={1.8} aria-hidden="true" />
            </span>
            Cần bạn xử lý
          </h2>
          <p className={styles.cardSub}>Ưu tiên theo hạn chót</p>
        </div>
        <span className={styles.countBadge}>{tasks.length}</span>
      </div>

      <div className={styles.actionList}>
        {tasks.length === 0 ? (
          <div className={styles.emptyState}>
            <Coffee size={24} style={{ marginBottom: 6, opacity: 0.6 }} />
            <div>Không có việc nào cần xử lý. Nghỉ ngơi thôi.</div>
          </div>
        ) : (
          tasks.map((task) => (
            <button
              key={task.id}
              type="button"
              className={styles.actionItem}
              onClick={() => handleTaskClick(task)}
            >
              <span className={cx(styles.actionIcon, getIconColorClass(task.iconType))} aria-hidden="true">
                {getIcon(task.iconType)}
              </span>
              <span className={styles.actionCopy}>
                <span className={styles.actionTitle}>{task.title}</span>
                <span className={styles.actionMeta}>{task.meta}</span>
              </span>
              <ChevronRight size={14} className={styles.chevron} aria-hidden="true" strokeWidth={1.8} />
            </button>
          ))
        )}
      </div>

      <div className={styles.cardFoot}>
        <button
          type="button"
          className={styles.textLink}
          onClick={() => {
            if (onOpenWorkCenter) {
              onOpenWorkCenter();
            } else {
              toast.info('Đã mở trung tâm công việc');
            }
          }}
        >
          Mở trung tâm công việc <ArrowRight size={12} strokeWidth={1.8} />
        </button>
      </div>
    </section>
  );
};

export default ActionQueue;
