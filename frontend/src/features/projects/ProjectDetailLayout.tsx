import React from 'react';
import { ProjectSummary } from '../../types';
import styles from './ProjectDetailLayout.module.css';
import {
  ArrowLeft,
  FileText,
  Users,
  GitBranch,
  FlaskConical,
  ShieldCheck
} from 'lucide-react';

interface ProjectDetailLayoutProps {
  project: ProjectSummary;
  activeTab: number; // 1 to 5
  onTabChange: (tabIndex: number) => void;
  onBack: () => void;
  children: React.ReactNode;
}

export const ProjectDetailLayout: React.FC<ProjectDetailLayoutProps> = ({
  project,
  activeTab,
  onTabChange,
  onBack,
  children
}) => {
  const tabs = [
    { id: 1, label: 'Tổng quan', Icon: FileText },
    { id: 2, label: 'Thành viên', Icon: Users },
    { id: 3, label: 'GitHub', Icon: GitBranch },
    { id: 4, label: 'Kiểm thử', Icon: FlaskConical },
    { id: 5, label: 'Release gate', Icon: ShieldCheck }
  ];

  const getStatusClass = (status: string) => {
    switch (status) {
      case 'ACTIVE':
        return styles.statusActive;
      case 'PLANNING':
        return styles.statusPlanning;
      case 'COMPLETED':
      default:
        return styles.statusCompleted;
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'ACTIVE':
        return 'Đang triển khai';
      case 'PLANNING':
        return 'Lên kế hoạch';
      case 'COMPLETED':
        return 'Đã nghiệm thu';
      default:
        return status;
    }
  };

  return (
    <div className={styles.container}>
      {/* Header with Back button */}
      <div className={styles.header}>
        <button onClick={onBack} className={styles.backBtn}>
          <ArrowLeft size={14} strokeWidth={1.8} />
          <span>Quay lại danh sách</span>
        </button>
        <div className={styles.titleRow}>
          <span className={styles.projectCodeBadge}>{project.code}</span>
          <h2 className={styles.projectTitle}>{project.name}</h2>
          <span className={`${styles.statusPill} ${getStatusClass(project.status)}`}>
            {getStatusLabel(project.status)}
          </span>
        </div>
      </div>

      {/* 5 Tabs Navigation */}
      <div className={styles.tabsNav} role="tablist">
        {tabs.map((t) => {
          const Icon = t.Icon;
          const isActive = activeTab === t.id;
          return (
            <button
              key={t.id}
              role="tab"
              aria-selected={isActive}
              onClick={() => onTabChange(t.id)}
              className={`${styles.tabBtn} ${isActive ? styles.tabBtnActive : ''}`}
            >
              <span className={styles.tabIcon}>
                <Icon size={16} strokeWidth={1.8} />
              </span>
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className={styles.tabContent}>
        {children}
      </div>
    </div>
  );
};
