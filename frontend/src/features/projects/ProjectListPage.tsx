import React, { useState } from 'react';
import { ProjectSummary } from '../../types';
import styles from './ProjectListPage.module.css';
import {
  FolderGit2,
  Users,
  Plus,
  LayoutGrid,
  List,
  ChevronRight,
  User
} from 'lucide-react';

interface ProjectListPageProps {
  projects: ProjectSummary[];
  onSelectProject: (projectId: string) => void;
  onCreateProject?: () => void;
}

type StatusFilter = 'ALL' | 'ACTIVE' | 'PLANNING' | 'COMPLETED' | 'ARCHIVED';

export const ProjectListPage: React.FC<ProjectListPageProps> = ({
  projects,
  onSelectProject,
  onCreateProject
}) => {
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');

  const filteredProjects = projects.filter((p) => {
    if (statusFilter === 'ALL') return true;
    return p.status === statusFilter;
  });

  const getStatusClass = (status: string) => {
    switch (status) {
      case 'ACTIVE':
        return styles.statusActive;
      case 'PLANNING':
        return styles.statusPlanning;
      case 'COMPLETED':
        return styles.statusCompleted;
      case 'ARCHIVED':
      default:
        return styles.statusArchived;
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
      case 'ARCHIVED':
        return 'Lưu trữ';
      default:
        return status;
    }
  };

  return (
    <div className={styles.container}>
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.titleArea}>
          <h2>Danh Sách Dự Án Thực Chiến Xưởng</h2>
          <p>
            Nghiệm thu đa vị trí chuyên môn, đồng bộ GitHub Webhook & bảo đảm chất lượng với M17.
          </p>
        </div>
        {onCreateProject && (
          <button onClick={onCreateProject} className={styles.createBtn}>
            <Plus size={16} strokeWidth={1.8} />
            <span>Khởi Tạo Dự Án Mới</span>
          </button>
        )}
      </div>

      {/* Toolbar: Filters and View Toggle */}
      <div className={styles.toolbar}>
        <div className={styles.filterGroup}>
          {(['ALL', 'ACTIVE', 'PLANNING', 'COMPLETED', 'ARCHIVED'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`${styles.filterBtn} ${statusFilter === st ? styles.filterBtnActive : ''}`}
            >
              {st === 'ALL' ? 'Tất cả trạng thái' : getStatusLabel(st)}
            </button>
          ))}
        </div>

        <div className={styles.viewToggle}>
          <button
            onClick={() => setViewMode('grid')}
            className={`${styles.toggleBtn} ${viewMode === 'grid' ? styles.toggleBtnActive : ''}`}
            title="Dạng lưới thẻ"
            aria-label="Grid view"
          >
            <LayoutGrid size={16} strokeWidth={1.8} />
          </button>
          <button
            onClick={() => setViewMode('table')}
            className={`${styles.toggleBtn} ${viewMode === 'table' ? styles.toggleBtnActive : ''}`}
            title="Dạng bảng"
            aria-label="Table view"
          >
            <List size={16} strokeWidth={1.8} />
          </button>
        </div>
      </div>

      {/* Content */}
      {filteredProjects.length === 0 ? (
        <div className={styles.emptyState}>
          <FolderGit2 size={32} strokeWidth={1.8} style={{ margin: '0 auto 12px', opacity: 0.5 }} />
          <p style={{ margin: 0, fontWeight: 500 }}>Không tìm thấy dự án nào phù hợp với bộ lọc.</p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className={styles.cardGrid}>
          {filteredProjects.map((p) => (
            <div
              key={p.id}
              onClick={() => onSelectProject(p.id)}
              className={styles.projectCard}
            >
              <div>
                <div className={styles.cardHead}>
                  <span className={styles.projectCode}>{p.code}</span>
                  <span className={`${styles.statusPill} ${getStatusClass(p.status)}`}>
                    {getStatusLabel(p.status)}
                  </span>
                </div>
                <h3 className={styles.projectName}>{p.name}</h3>
                <p className={styles.projectDesc}>{p.description}</p>
              </div>

              <div className={styles.cardFoot}>
                <span className={styles.leadInfo}>
                  <User size={13} strokeWidth={1.8} />
                  <span>Lead: <strong>{p.leadName || 'Chưa gán'}</strong></span>
                </span>
                <span className={styles.memberCount}>
                  <Users size={13} strokeWidth={1.8} />
                  <span>{p.membersCount} thành viên</span>
                </span>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className={styles.tableContainer}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Mã DA</th>
                <th>Tên dự án</th>
                <th>Trạng thái</th>
                <th>Trưởng nhóm (Lead)</th>
                <th>Thành viên</th>
                <th style={{ width: 40 }}></th>
              </tr>
            </thead>
            <tbody>
              {filteredProjects.map((p) => (
                <tr key={p.id} onClick={() => onSelectProject(p.id)}>
                  <td>
                    <span className={styles.projectCode}>{p.code}</span>
                  </td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{p.name}</div>
                    <div className={styles.tableDesc}>{p.description}</div>
                  </td>
                  <td>
                    <span className={`${styles.statusPill} ${getStatusClass(p.status)}`}>
                      {getStatusLabel(p.status)}
                    </span>
                  </td>
                  <td>
                    <span className={styles.leadInfo}>
                      <User size={13} strokeWidth={1.8} />
                      <strong>{p.leadName || 'Chưa gán'}</strong>
                    </span>
                  </td>
                  <td>
                    <span className={styles.memberCount}>
                      <Users size={13} strokeWidth={1.8} />
                      {p.membersCount}
                    </span>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <ChevronRight size={16} strokeWidth={1.8} color="var(--pf-text-muted)" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
