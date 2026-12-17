import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bug,
  CheckCircle2,
  FlaskConical,
  Image as ImageIcon,
  Lock,
  Play,
  Plus,
  ShieldAlert,
  SkipForward,
  XCircle,
} from 'lucide-react';
import { useRouter } from '../router/RouterContext';
import { useAppStore } from '../store/AppStoreContext';
import { BugItem, BugSeverity, BugStatus } from '../store/types';
import { Badge, Button, Dialog, Drawer, EmptyState, cx } from '../components/Primitives';
import ui from '../styles/ui.module.css';

const SEVERITY_LABEL: Record<BugSeverity, string> = {
  CRITICAL: 'Nghiêm trọng',
  HIGH: 'Cao',
  MEDIUM: 'Trung bình',
  LOW: 'Thấp',
};

const BUG_STATUS_LABEL: Record<BugStatus, string> = {
  OPEN: 'Mới mở',
  IN_PROGRESS: 'Đang xử lý',
  RESOLVED: 'Đã sửa · Chờ xác nhận',
  CLOSED: 'Đã đóng',
  REOPENED: 'Mở lại',
};

function severityTone(sev: BugSeverity) {
  if (sev === 'CRITICAL' || sev === 'HIGH') return 'danger' as const;
  if (sev === 'MEDIUM') return 'warning' as const;
  return 'neutral' as const;
}

function statusTone(st: BugStatus) {
  if (st === 'CLOSED') return 'success' as const;
  if (st === 'RESOLVED') return 'primary' as const;
  if (st === 'REOPENED') return 'danger' as const;
  if (st === 'IN_PROGRESS') return 'warning' as const;
  return 'neutral' as const;
}

/* ============================================================================
   0. Dedicated Tester Workspace Page (/testing?project=...)
   ============================================================================ */
export const TestingWorkspacePage: React.FC = () => {
  const { navigate, searchParams, setQueryParam } = useRouter();
  const { currentUser, projects } = useAppStore();

  const selectedProjectId = searchParams.get('project') || projects[0]?.id || '';
  const activeProject = projects.find((p) => p.id === selectedProjectId) || projects[0];

  if (!activeProject) {
    return (
      <div className={ui.page}>
        <EmptyState
          icon={<FlaskConical size={20} />}
          title="Chưa có dự án nào để kiểm thử"
          description="Khi xưởng có dự án mới, bạn có thể chọn dự án tại đây để chạy kiểm thử và báo lỗi."
        />
      </div>
    );
  }

  const memberRecord = activeProject.members.find((m) => m.email === currentUser.email);
  const hasTesterAccess = Boolean(memberRecord?.canTest) || currentUser.role === 'LAB_MANAGER' || currentUser.role === 'DEVELOPER';

  return (
    <div className={ui.pageWide}>
      <div className={ui.pageHead}>
        <div style={{ maxWidth: 540 }}>
          <div className={ui.row} style={{ gap: 8, marginBottom: 4 }}>
            <Badge tone={hasTesterAccess ? 'success' : 'neutral'} dot>
              {hasTesterAccess ? 'Đã cấp quyền Tester dự án này' : 'Chế độ xem & sửa lỗi'}
            </Badge>
            <button
              type="button"
              onClick={() => navigate(`/projects/${activeProject.id}`)}
              style={{ fontSize: 12, color: 'var(--pf-primary)', fontWeight: 500 }}
            >
              Xem thông tin & pull code {activeProject.code} →
            </button>
          </div>
          <h1 className={ui.pageTitle}>Kiểm thử & Quản lý lỗi</h1>
          <p className={ui.pageSub}>
            Không gian cho Tester theo từng dự án: kịch bản kiểm thử, Test Run Split-View và lỗi theo luật 4 mắt.
          </p>
        </div>

        <div className={ui.row}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
            <span style={{ color: 'var(--pf-text-muted)' }}>Dự án:</span>
            <select
              className={ui.select}
              style={{ width: 'auto', minWidth: 250 }}
              value={activeProject.id}
              onChange={(e) => setQueryParam('project', e.target.value)}
              aria-label="Chọn dự án cần kiểm thử"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  [{p.code}] {p.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <ProjectTestingTab projectId={activeProject.id} />
    </div>
  );
};

/* ============================================================================
   1. Project Testing & Bug Tracker Tab (reused inside /testing)
   ============================================================================ */
export const ProjectTestingTab: React.FC<{ projectId: string }> = ({ projectId }) => {
  const { navigate } = useRouter();
  const {
    currentUser,
    users,
    projects,
    testCases,
    testRuns,
    bugs,
    createBug,
    updateBugStatus,
    triageBug,
    hasPermission,
  } = useAppStore();

  const [subView, setSubView] = useState<'bugs' | 'suites' | 'runs'>('bugs');
  const [sevFilter, setSevFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchText, setSearchText] = useState('');

  const [selectedBugId, setSelectedBugId] = useState<string | null>(null);
  const [fixRefInput, setFixRefInput] = useState('');
  const [fixRefError, setFixRefError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [bugTitle, setBugTitle] = useState('');
  const [bugSev, setBugSev] = useState<BugSeverity>('MEDIUM');
  const [bugSteps, setBugSteps] = useState('');
  const [bugExpected, setBugExpected] = useState('');
  const [bugActual, setBugActual] = useState('');
  const [bugEvidenceUrl, setBugEvidenceUrl] = useState('');
  const [bugFormError, setBugFormError] = useState<string | null>(null);

  const projectBugs = useMemo(() => bugs.filter((b) => b.projectId === projectId), [bugs, projectId]);
  const projectRuns = useMemo(() => testRuns.filter((r) => r.projectId === projectId), [testRuns, projectId]);

  const filteredBugs = useMemo(() => {
    return projectBugs.filter((b) => {
      const mSev = sevFilter === 'ALL' || b.severity === sevFilter;
      const mSt = statusFilter === 'ALL' || b.status === statusFilter;
      const mQ =
        !searchText.trim() ||
        `${b.code} ${b.title}`.toLowerCase().includes(searchText.trim().toLowerCase());
      return mSev && mSt && mQ;
    });
  }, [projectBugs, sevFilter, statusFilter, searchText]);

  const selectedBug: BugItem | null = projectBugs.find((b) => b.id === selectedBugId) || null;
  const isBugFixerSelf = selectedBug?.fixerEmail === currentUser.email;
  const canTriage = hasPermission('project.create') || currentUser.positions.includes('QA_QC');

  const fixerOptions = useMemo(() => {
    if (!selectedBug) return [];
    const bugProject = projects.find((p) => p.id === selectedBug.projectId);
    const base =
      bugProject && bugProject.members.length > 0
        ? bugProject.members.map((m) => ({ key: m.id, email: m.email, fullName: m.fullName }))
        : users
            .filter((u) => u.status === 'ACTIVE')
            .map((u) => ({ key: u.id, email: u.email, fullName: u.fullName }));

    if (selectedBug.fixerEmail && !base.some((o) => o.email === selectedBug.fixerEmail)) {
      return [
        ...base,
        {
          key: `current-${selectedBug.fixerEmail}`,
          email: selectedBug.fixerEmail,
          fullName: selectedBug.fixerName || selectedBug.fixerEmail,
        },
      ];
    }
    return base;
  }, [projects, selectedBug, users]);

  const handleCreateBug = (e: React.FormEvent) => {
    e.preventDefault();
    if (bugTitle.trim().length < 6 || bugSteps.trim().length < 6) {
      setBugFormError('Vui lòng nhập tiêu đề lỗi và các bước tái hiện rõ ràng.');
      return;
    }
    if (bugEvidenceUrl.trim() && !bugEvidenceUrl.trim().startsWith('http')) {
      setBugFormError('Link minh chứng lỗi phải bắt đầu bằng https://');
      return;
    }
    createBug({
      projectId,
      title: bugTitle,
      severity: bugSev,
      stepsToReproduce: bugSteps,
      expectedResult: bugExpected,
      actualResult: bugActual,
      evidenceUrls: bugEvidenceUrl.trim()
        ? [{ name: 'Minh chứng lỗi (link ngoài)', url: bugEvidenceUrl.trim() }]
        : [],
    });
    setCreateOpen(false);
    setBugTitle('');
    setBugSteps('');
    setBugExpected('');
    setBugActual('');
    setBugEvidenceUrl('');
    setBugFormError(null);
  };

  const openBugsCount = projectBugs.filter((b) => b.status !== 'CLOSED').length;
  const criticalCount = projectBugs.filter((b) => b.status !== 'CLOSED' && b.severity === 'CRITICAL').length;

  return (
    <div className={ui.stack} role="tabpanel">
      {/* Compact Quality Strip */}
      <div className={ui.card} style={{ padding: '12px 16px' }}>
        <div className={ui.rowBetween}>
          <div className={ui.row} style={{ gap: 16 }}>
            <span style={{ fontSize: 13 }}>
              Lỗi đang mở: <strong className="pf-mono">{openBugsCount}</strong>{' '}
              <span style={{ color: 'var(--pf-text-muted)' }}>({criticalCount} Nghiêm trọng)</span>
            </span>
            <span style={{ fontSize: 13 }}>
              Kịch bản kiểm thử: <strong className="pf-mono">{testCases.length}</strong>
            </span>
            <span style={{ fontSize: 13 }}>
              Đợt kiểm thử: <strong className="pf-mono">{projectRuns.length}</strong>
            </span>
          </div>

          <div className={ui.row}>
            <div className={ui.segmented} role="group" aria-label="Phân mục kiểm thử">
              <button
                type="button"
                className={cx(ui.segmentedBtn, subView === 'bugs' && ui.segmentedBtnActive)}
                onClick={() => setSubView('bugs')}
              >
                <Bug size={14} /> Danh sách lỗi ({projectBugs.length})
              </button>
              <button
                type="button"
                className={cx(ui.segmentedBtn, subView === 'runs' && ui.segmentedBtnActive)}
                onClick={() => setSubView('runs')}
              >
                <Play size={14} /> Đợt kiểm thử ({projectRuns.length})
              </button>
              <button
                type="button"
                className={cx(ui.segmentedBtn, subView === 'suites' && ui.segmentedBtnActive)}
                onClick={() => setSubView('suites')}
              >
                <FlaskConical size={14} /> Kho kịch bản ({testCases.length})
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Subview 1: Bug Tracker Table */}
      {subView === 'bugs' ? (
        <section className={ui.card} style={{ overflow: 'hidden' }}>
          <div className={ui.cardHeader}>
            <div className={ui.row} style={{ flex: 1 }}>
              <input
                type="search"
                className={ui.input}
                style={{ maxWidth: 260 }}
                placeholder="Tìm mã lỗi hoặc tiêu đề..."
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
              />
              <select
                className={ui.select}
                style={{ width: 'auto' }}
                value={sevFilter}
                onChange={(e) => setSevFilter(e.target.value)}
                aria-label="Lọc mức độ"
              >
                <option value="ALL">Tất cả mức độ</option>
                <option value="CRITICAL">Nghiêm trọng</option>
                <option value="HIGH">Cao</option>
                <option value="MEDIUM">Trung bình</option>
                <option value="LOW">Thấp</option>
              </select>
              <select
                className={ui.select}
                style={{ width: 'auto' }}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Lọc trạng thái"
              >
                <option value="ALL">Tất cả trạng thái</option>
                <option value="OPEN">Mới mở</option>
                <option value="IN_PROGRESS">Đang xử lý</option>
                <option value="RESOLVED">Chờ xác nhận đóng</option>
                <option value="CLOSED">Đã đóng</option>
                <option value="REOPENED">Mở lại</option>
              </select>
            </div>

            <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
              <Plus size={14} /> Báo lỗi mới
            </Button>
          </div>

          <div
            style={{
              padding: '10px 16px',
              background: 'var(--pf-surface-subtle)',
              borderBottom: '1px solid var(--pf-border)',
              fontSize: 12,
              color: 'var(--pf-text-secondary)',
            }}
          >
            <strong>Nguyên tắc kiểm tra chéo (Luật 4 mắt):</strong> Người sửa lỗi không được tự đóng lỗi của chính mình
            — cần Tester hoặc thành viên khác xác nhận lại.
          </div>

          {filteredBugs.length === 0 ? (
            <EmptyState
              icon={<Bug size={20} />}
              title="Không có lỗi nào khớp bộ lọc"
              description="Thử đặt lại bộ lọc trạng thái hoặc bấm Báo lỗi mới nếu bạn phát hiện vấn đề."
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setSevFilter('ALL');
                    setStatusFilter('ALL');
                    setSearchText('');
                  }}
                >
                  Xóa bộ lọc
                </Button>
              }
            />
          ) : (
            <div className={ui.tableRegion} role="region" tabIndex={0} aria-label="Bảng danh sách lỗi">
              <table className={ui.table}>
                <thead>
                  <tr>
                    <th>Mã</th>
                    <th>Mô tả lỗi</th>
                    <th>Mức độ</th>
                    <th>Trạng thái</th>
                    <th>Người báo → Người sửa</th>
                    <th>Cập nhật</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBugs.map((b) => (
                    <tr
                      key={b.id}
                      onClick={() => {
                        setSelectedBugId(b.id);
                        setFixRefInput(b.fixReference || '');
                        setFixRefError(null);
                      }}
                      style={{ cursor: 'pointer' }}
                    >
                      <td data-label="Mã" className="pf-mono" style={{ color: 'var(--pf-text-muted)', whiteSpace: 'nowrap' }}>
                        {b.code}
                      </td>
                      <td data-label="Mô tả lỗi" style={{ fontWeight: 500 }}>
                        {b.title}
                      </td>
                      <td data-label="Mức độ">
                        <Badge tone={severityTone(b.severity)}>{SEVERITY_LABEL[b.severity]}</Badge>
                      </td>
                      <td data-label="Trạng thái">
                        <Badge tone={statusTone(b.status)} dot>
                          {BUG_STATUS_LABEL[b.status]}
                        </Badge>
                      </td>
                      <td data-label="Người báo / Sửa" style={{ fontSize: 12, color: 'var(--pf-text-secondary)' }}>
                        {b.reporterName} → {b.fixerName || 'Chưa nhận'}
                      </td>
                      <td data-label="Cập nhật" style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>
                        {b.updatedAt}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      {/* Subview 2: Test Runs List */}
      {subView === 'runs' ? (
        <div className={ui.stackSm}>
          {projectRuns.length === 0 ? (
            <div className={ui.card}>
              <EmptyState
                icon={<Play size={20} />}
                title="Chưa có đợt kiểm thử nào"
                description="Tạo một đợt kiểm thử mới từ kho kịch bản để bắt đầu chạy đánh giá trước khi nghiệm thu."
              />
            </div>
          ) : (
            projectRuns.map((run) => {
              const total = run.results.length;
              const done = run.results.filter((r) => r.status !== 'UNTESTED').length;
              const passed = run.results.filter((r) => r.status === 'PASSED').length;
              const pct = total === 0 ? 0 : Math.round((done / total) * 100);
              return (
                <div key={run.id} className={ui.card} style={{ padding: 18 }}>
                  <div className={ui.rowBetween}>
                    <div>
                      <div className={ui.row} style={{ gap: 8 }}>
                        <strong style={{ fontSize: 15 }}>{run.title}</strong>
                        <Badge tone={run.status === 'CLOSED' ? 'success' : 'primary'}>
                          {run.status === 'CLOSED' ? 'Đã khóa sổ' : 'Đang mở'}
                        </Badge>
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--pf-text-muted)', marginTop: 4 }}>
                        Tạo ngày {run.createdAt} · Tiến độ:{' '}
                        <span className="pf-mono">
                          {done}/{total} ({pct}%)
                        </span>{' '}
                        · Đạt: <span className="pf-mono">{passed}</span>
                      </div>
                    </div>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => navigate(`/projects/${projectId}/runs/${run.id}`)}
                    >
                      <Play size={14} /> {run.status === 'CLOSED' ? 'Xem kết quả' : 'Mở trình chạy Split-View'}
                    </Button>
                  </div>
                  <div className={ui.progressTrack} style={{ marginTop: 12 }}>
                    <div className={ui.progressFill} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : null}

      {/* Subview 3: Test Suites / Cases */}
      {subView === 'suites' ? (
        <section className={ui.card} style={{ overflow: 'hidden' }}>
          <div className={ui.cardHeader}>
            <div className={ui.cardTitle}>Bộ kịch bản kiểm thử cốt lõi</div>
            {projectRuns[0] ? (
              <Button
                variant="primary"
                size="sm"
                onClick={() => navigate(`/projects/${projectId}/runs/${projectRuns[0].id}`)}
              >
                <Play size={14} /> Chạy kiểm thử Split-View
              </Button>
            ) : null}
          </div>
          <div className={ui.dividerList}>
            {testCases.map((tc) => (
              <div key={tc.id} className={ui.cardBodyCompact}>
                <div className={ui.rowBetween}>
                  <div>
                    <div className={ui.row} style={{ gap: 8 }}>
                      <span className="pf-mono" style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>
                        {tc.code}
                      </span>
                      <strong style={{ fontSize: 13 }}>{tc.title}</strong>
                      <Badge tone={tc.priority === 'P1' ? 'danger' : 'neutral'}>{tc.priority}</Badge>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--pf-text-muted)', marginTop: 4 }}>
                      Điều kiện: {tc.precondition}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Bug Detail Drawer with 4-Eyes Rule */}
      <Drawer
        open={Boolean(selectedBug)}
        onClose={() => setSelectedBugId(null)}
        title={selectedBug ? `${selectedBug.code} · Chi tiết lỗi` : 'Chi tiết lỗi'}
        footer={
          selectedBug ? (
            <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              {selectedBug.status === 'OPEN' || selectedBug.status === 'REOPENED' ? (
                <Button variant="primary" onClick={() => updateBugStatus(selectedBug.id, 'IN_PROGRESS')}>
                  Nhận xử lý lỗi này
                </Button>
              ) : null}

              {selectedBug.status === 'IN_PROGRESS' ? (
                <Button
                  variant="primary"
                  onClick={() => {
                    if (!fixRefInput.trim().startsWith('http')) {
                      setFixRefError('Vui lòng nhập đường dẫn Pull Request hoặc Commit sửa lỗi hợp lệ.');
                      return;
                    }
                    setFixRefError(null);
                    updateBugStatus(selectedBug.id, 'RESOLVED', fixRefInput.trim());
                  }}
                >
                  Đánh dấu Đã sửa (Chờ kiểm tra)
                </Button>
              ) : null}

              {selectedBug.status === 'RESOLVED' ? (
                <div className={ui.row}>
                  <Button
                    variant="secondary"
                    onClick={() => updateBugStatus(selectedBug.id, 'REOPENED')}
                  >
                    Mở lại lỗi
                  </Button>
                  <Button
                    variant="primary"
                    disabled={isBugFixerSelf}
                    onClick={() => updateBugStatus(selectedBug.id, 'CLOSED')}
                  >
                    {isBugFixerSelf ? <Lock size={14} /> : <CheckCircle2 size={14} />}
                    Xác nhận đóng lỗi
                  </Button>
                </div>
              ) : null}

              {selectedBug.status === 'CLOSED' ? (
                <Badge tone="success">Lỗi đã được nghiệm thu và đóng hoàn tất</Badge>
              ) : null}
            </div>
          ) : null
        }
      >
        {selectedBug ? (
          <div className={ui.stack}>
            <div className={ui.row} style={{ gap: 8 }}>
              <Badge tone={severityTone(selectedBug.severity)}>{SEVERITY_LABEL[selectedBug.severity]}</Badge>
              <Badge tone={statusTone(selectedBug.status)} dot>
                {BUG_STATUS_LABEL[selectedBug.status]}
              </Badge>
            </div>

            <h3 style={{ fontSize: 16, fontWeight: 600 }}>{selectedBug.title}</h3>

            <div className={ui.grid2} style={{ fontSize: 12, padding: 12, borderRadius: 8, background: 'var(--pf-surface-subtle)' }}>
              <div>
                <div style={{ color: 'var(--pf-text-muted)' }}>Người báo lỗi</div>
                <div style={{ fontWeight: 600, marginTop: 2 }}>{selectedBug.reporterName}</div>
              </div>
              <div>
                <div style={{ color: 'var(--pf-text-muted)' }}>Người phụ trách sửa</div>
                <div style={{ fontWeight: 600, marginTop: 2 }}>{selectedBug.fixerName || 'Chưa phân công'}</div>
              </div>
            </div>

            {selectedBug.status === 'RESOLVED' && isBugFixerSelf ? (
              <div className={cx(ui.notice, ui.noticeWarning)}>
                <span style={{ display: 'inline-flex', alignItems: 'flex-start', gap: 8 }}>
                  <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>
                    Theo quy tắc kiểm tra chéo (Luật 4 mắt), bạn là người đã sửa lỗi này nên không thể tự bấm đóng. Hãy
                    nhờ <strong>{selectedBug.reporterName}</strong> hoặc Tester khác xác nhận lại.
                  </span>
                </span>
              </div>
            ) : null}

            <div className={ui.field}>
              <span className={ui.label}>Các bước tái hiện</span>
              <pre
                style={{
                  whiteSpace: 'pre-wrap',
                  fontFamily: 'var(--pf-font-sans)',
                  fontSize: 13,
                  background: 'var(--pf-surface-subtle)',
                  padding: 12,
                  borderRadius: 8,
                  margin: 0,
                }}
              >
                {selectedBug.stepsToReproduce}
              </pre>
            </div>

            <div className={ui.grid2}>
              <div className={ui.field}>
                <span className={ui.label}>Kết quả kỳ vọng</span>
                <p style={{ fontSize: 13, color: 'var(--pf-text-secondary)' }}>{selectedBug.expectedResult}</p>
              </div>
              <div className={ui.field}>
                <span className={ui.label}>Kết quả thực tế</span>
                <p style={{ fontSize: 13, color: 'var(--pf-danger)' }}>{selectedBug.actualResult}</p>
              </div>
            </div>

            {selectedBug.evidenceUrls.length > 0 ? (
              <div className={ui.field}>
                <span className={ui.label}>Ảnh minh chứng ({selectedBug.evidenceUrls.length})</span>
                <div className={ui.row}>
                  {selectedBug.evidenceUrls.map((img, i) => (
                    <a
                      key={i}
                      href={img.url}
                      target="_blank"
                      rel="noreferrer"
                      style={{
                        border: '1px solid var(--pf-border)',
                        borderRadius: 8,
                        overflow: 'hidden',
                        width: 120,
                      }}
                    >
                      <img src={img.url} alt={img.name} style={{ width: '100%', height: 76, objectFit: 'cover' }} />
                    </a>
                  ))}
                </div>
              </div>
            ) : null}

            {selectedBug.status === 'IN_PROGRESS' ? (
              <div className={ui.field}>
                <label htmlFor="fix-ref" className={ui.label}>
                  Đường dẫn Pull Request / Commit đã sửa (bắt buộc)
                </label>
                <input
                  id="fix-ref"
                  className={cx(ui.input, Boolean(fixRefError) && ui.inputInvalid)}
                  placeholder="https://github.com/fpt-polyfactory/.../pull/..."
                  value={fixRefInput}
                  onChange={(e) => setFixRefInput(e.target.value)}
                />
                {fixRefError ? <span className={ui.fieldError}>{fixRefError}</span> : null}
              </div>
            ) : selectedBug.fixReference ? (
              <div className={ui.field}>
                <span className={ui.label}>Tham chiếu bản sửa (PR / Commit)</span>
                <a
                  href={selectedBug.fixReference}
                  target="_blank"
                  rel="noreferrer"
                  style={{ fontSize: 13, color: 'var(--pf-primary)', wordBreak: 'break-all' }}
                >
                  {selectedBug.fixReference}
                </a>
              </div>
            ) : null}

            {canTriage && selectedBug.status !== 'CLOSED' ? (
              <div style={{ paddingTop: 12, borderTop: '1px solid var(--pf-border)' }} className={ui.grid2}>
                <div className={ui.field}>
                  <label htmlFor="tr-sev" className={ui.label}>
                    Phân loại mức độ (Triage)
                  </label>
                  <select
                    id="tr-sev"
                    className={ui.select}
                    value={selectedBug.severity}
                    onChange={(e) => triageBug(selectedBug.id, e.target.value as BugSeverity)}
                  >
                    <option value="CRITICAL">Nghiêm trọng</option>
                    <option value="HIGH">Cao</option>
                    <option value="MEDIUM">Trung bình</option>
                    <option value="LOW">Thấp</option>
                  </select>
                </div>
                <div className={ui.field}>
                  <label htmlFor="tr-fixer" className={ui.label}>
                    Gán người sửa
                  </label>
                  <select
                    id="tr-fixer"
                    className={ui.select}
                    value={selectedBug.fixerEmail || ''}
                    onChange={(e) => triageBug(selectedBug.id, selectedBug.severity, e.target.value)}
                  >
                    <option value="">-- Chọn thành viên --</option>
                    {fixerOptions.map((opt) => (
                      <option key={opt.key} value={opt.email}>
                        {opt.fullName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </Drawer>

      {/* Create Bug Modal */}
      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Báo lỗi phần mềm mới"
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Hủy
            </Button>
            <Button variant="primary" onClick={handleCreateBug}>
              Gửi báo lỗi
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateBug} className={ui.stack}>
          <div className={ui.grid2}>
            <div className={ui.field}>
              <label htmlFor="b-title" className={ui.label}>
                Tiêu đề lỗi
              </label>
              <input
                id="b-title"
                className={ui.input}
                placeholder="Mô tả ngắn gọn lỗi gặp phải..."
                value={bugTitle}
                onChange={(e) => setBugTitle(e.target.value)}
              />
            </div>
            <div className={ui.field}>
              <label htmlFor="b-sev" className={ui.label}>
                Mức độ nghiêm trọng
              </label>
              <select
                id="b-sev"
                className={ui.select}
                value={bugSev}
                onChange={(e) => setBugSev(e.target.value as BugSeverity)}
              >
                <option value="CRITICAL">Nghiêm trọng (Chặn nghiệm thu)</option>
                <option value="HIGH">Cao (Chặn nghiệm thu)</option>
                <option value="MEDIUM">Trung bình</option>
                <option value="LOW">Thấp</option>
              </select>
            </div>
          </div>

          <div className={ui.field}>
            <label htmlFor="b-steps" className={ui.label}>
              Các bước tái hiện
            </label>
            <textarea
              id="b-steps"
              className={ui.textarea}
              placeholder="Bước 1: Mở trang...&#10;Bước 2: Bấm nút..."
              value={bugSteps}
              onChange={(e) => setBugSteps(e.target.value)}
            />
          </div>

          <div className={ui.grid2}>
            <div className={ui.field}>
              <label htmlFor="b-exp" className={ui.label}>
                Kết quả kỳ vọng
              </label>
              <input
                id="b-exp"
                className={ui.input}
                value={bugExpected}
                onChange={(e) => setBugExpected(e.target.value)}
              />
            </div>
            <div className={ui.field}>
              <label htmlFor="b-act" className={ui.label}>
                Kết quả thực tế
              </label>
              <input
                id="b-act"
                className={ui.input}
                value={bugActual}
                onChange={(e) => setBugActual(e.target.value)}
              />
            </div>
          </div>

          <div className={ui.field}>
            <label htmlFor="b-img" className={ui.label}>
              Link ảnh / video minh chứng (Google Drive, Loom, Figma — tùy chọn)
            </label>
            <input
              id="b-img"
              type="url"
              className={ui.input}
              placeholder="https://drive.google.com/..."
              value={bugEvidenceUrl}
              onChange={(e) => setBugEvidenceUrl(e.target.value)}
            />
          </div>

          {bugFormError ? <div className={ui.fieldError}>{bugFormError}</div> : null}
        </form>
      </Dialog>
    </div>
  );
};

/* ============================================================================
   2. Standalone Split-View Test Run Execution (/projects/:projectId/runs/:runId)
   ============================================================================ */
export const TestRunSplitViewPage: React.FC<{ projectId: string; runId: string }> = ({ projectId, runId }) => {
  const { navigate } = useRouter();
  const { testRuns, testCases, updateTestRunResult, closeTestRun, createBug } = useAppStore();

  const run = testRuns.find((r) => r.id === runId) || testRuns[0];
  const [selectedResId, setSelectedResId] = useState<string>(run?.results[0]?.id || '');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [autoAdvance, setAutoAdvance] = useState(true);
  const [actualNote, setActualNote] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);

  if (!run) {
    return (
      <div className={ui.page}>
        <EmptyState
          icon={<FlaskConical size={20} />}
          title="Không tìm thấy đợt kiểm thử"
          description="Đợt kiểm thử này có thể đã bị xóa hoặc đường dẫn không hợp lệ."
          action={<Button onClick={() => navigate(`/projects/${projectId}?tab=testing`)}>Quay lại dự án</Button>}
        />
      </div>
    );
  }

  const filteredResults = run.results.filter((r) => filterStatus === 'ALL' || r.status === filterStatus);
  const activeRes = run.results.find((r) => r.id === selectedResId) || run.results[0];
  const activeCase = testCases.find((tc) => tc.id === activeRes?.testCaseId) || testCases[0];

  const total = run.results.length;
  const completed = run.results.filter((r) => r.status !== 'UNTESTED').length;
  const pct = total === 0 ? 0 : Math.round((completed / total) * 100);

  const selectResult = (resId: string) => {
    setSelectedResId(resId);
    const found = run.results.find((r) => r.id === resId);
    setActualNote(found?.actualResult || '');
    setNoteError(null);
  };

  const handleEvaluate = (status: 'PASSED' | 'FAILED' | 'BLOCKED' | 'SKIPPED') => {
    if ((status === 'FAILED' || status === 'BLOCKED') && actualNote.trim().length < 5) {
      setNoteError('Vui lòng ghi chú kết quả thực tế gặp phải trước khi đánh dấu Lỗi hoặc Bị chặn.');
      return;
    }
    setNoteError(null);
    updateTestRunResult(run.id, activeRes.id, status, actualNote.trim());
    if (autoAdvance) {
      const next = run.results.find((r) => r.id !== activeRes.id && r.status === 'UNTESTED');
      if (next) selectResult(next.id);
    }
  };

  const handleQuickBugFromStep = () => {
    createBug({
      projectId,
      title: `[${activeCase.code}] ${activeCase.title}`,
      severity: activeCase.priority === 'P1' ? 'HIGH' : 'MEDIUM',
      stepsToReproduce: activeCase.steps.map((s) => `Bước ${s.stepNumber}: ${s.action}`).join('\n'),
      expectedResult: activeCase.steps.map((s) => s.expected).join('; '),
      actualResult: actualNote.trim() || 'Kịch bản không đạt kết quả kỳ vọng khi chạy đợt kiểm thử.',
      evidenceUrls: [],
    });
  };

  return (
    <div className={ui.pageWide}>
      {/* Fixed Header Strip */}
      <div className={ui.card} style={{ padding: '14px 18px' }}>
        <div className={ui.rowBetween}>
          <div>
            <button
              type="button"
              onClick={() => navigate(`/testing?project=${projectId}`)}
              style={{ fontSize: 12, color: 'var(--pf-text-muted)', display: 'inline-flex', alignItems: 'center', gap: 5, marginBottom: 4 }}
            >
              <ArrowLeft size={13} /> Quay lại danh sách kiểm thử dự án
            </button>
            <h1 style={{ fontSize: 18, fontWeight: 600 }}>{run.title}</h1>
          </div>

          <div className={ui.row}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--pf-text-secondary)' }}>
              <input
                type="checkbox"
                checked={autoAdvance}
                onChange={(e) => setAutoAdvance(e.target.checked)}
              />
              Tự chuyển câu tiếp theo
            </label>
            <Button
              variant="primary"
              size="sm"
              disabled={pct < 100 || run.status === 'CLOSED'}
              onClick={() => closeTestRun(run.id)}
            >
              {run.status === 'CLOSED'
                ? 'Đã khóa sổ'
                : pct < 100
                ? `Hoàn thành 100% để khóa (${pct}%)`
                : 'Khóa sổ đợt kiểm thử'}
            </Button>
          </div>
        </div>
        <div className={ui.progressTrack} style={{ marginTop: 12 }}>
          <div className={ui.progressFill} style={{ width: `${pct}%` }} />
        </div>
      </div>

      {/* Split View 2 Columns */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(260px, 340px) minmax(0, 1fr)',
          gap: 16,
          alignItems: 'start',
        }}
      >
        {/* Left List */}
        <aside className={ui.card} style={{ overflow: 'hidden' }}>
          <div style={{ padding: 10, borderBottom: '1px solid var(--pf-border)' }} className={ui.row}>
            {(['ALL', 'UNTESTED', 'PASSED', 'FAILED'] as const).map((st) => (
              <button
                key={st}
                type="button"
                className={cx(ui.chip, filterStatus === st && ui.chipActive)}
                style={{ minHeight: 28, padding: '0 9px' }}
                onClick={() => setFilterStatus(st)}
              >
                {st === 'ALL' ? 'Tất cả' : st === 'UNTESTED' ? 'Chưa chạy' : st === 'PASSED' ? 'Đạt' : 'Lỗi'}
              </button>
            ))}
          </div>

          <div className={ui.dividerList}>
            {filteredResults.map((res) => {
              const tc = testCases.find((c) => c.id === res.testCaseId);
              if (!tc) return null;
              const selected = res.id === activeRes.id;
              return (
                <button
                  key={res.id}
                  type="button"
                  onClick={() => selectResult(res.id)}
                  style={{
                    width: '100%',
                    padding: '12px 14px',
                    textAlign: 'left',
                    background: selected ? 'var(--pf-primary-soft)' : 'transparent',
                    borderLeft: `3px solid ${selected ? 'var(--pf-primary)' : 'transparent'}`,
                  }}
                >
                  <div className={ui.rowBetween} style={{ marginBottom: 4 }}>
                    <span className="pf-mono" style={{ fontSize: 11, color: 'var(--pf-text-muted)' }}>
                      {tc.code}
                    </span>
                    <Badge
                      tone={
                        res.status === 'PASSED'
                          ? 'success'
                          : res.status === 'FAILED'
                          ? 'danger'
                          : res.status === 'BLOCKED'
                          ? 'warning'
                          : 'neutral'
                      }
                    >
                      {res.status === 'PASSED'
                        ? 'Đạt'
                        : res.status === 'FAILED'
                        ? 'Lỗi'
                        : res.status === 'BLOCKED'
                        ? 'Bị chặn'
                        : res.status === 'SKIPPED'
                        ? 'Bỏ qua'
                        : 'Chưa chạy'}
                    </Badge>
                  </div>
                  <div className="pf-clamp-2" style={{ fontSize: 13, fontWeight: 500 }}>
                    {tc.title}
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right Execution Panel */}
        <section className={ui.card}>
          <div className={ui.cardHeader}>
            <div>
              <div className={ui.row} style={{ gap: 8 }}>
                <span className="pf-mono" style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>
                  {activeCase.code}
                </span>
                <Badge tone={activeCase.priority === 'P1' ? 'danger' : 'neutral'}>{activeCase.priority}</Badge>
              </div>
              <h2 style={{ fontSize: 16, fontWeight: 600, marginTop: 4 }}>{activeCase.title}</h2>
            </div>

            <Button variant="dangerSoft" size="sm" onClick={handleQuickBugFromStep}>
              <Bug size={14} /> Tạo lỗi ngay từ bước này
            </Button>
          </div>

          <div className={ui.cardBody} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ padding: 12, borderRadius: 8, background: 'var(--pf-surface-subtle)', fontSize: 13 }}>
              <strong>Điều kiện tiên quyết:</strong> {activeCase.precondition}
            </div>

            <div className={ui.stackSm}>
              <span className={ui.label}>Các bước thực hiện</span>
              {activeCase.steps.map((st) => (
                <div key={st.stepNumber} className={ui.card} style={{ padding: 12 }}>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>
                    Bước {st.stepNumber}: {st.action}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--pf-text-secondary)', marginTop: 4 }}>
                    Kỳ vọng: {st.expected}
                  </div>
                </div>
              ))}
            </div>

            <div className={ui.field}>
              <label htmlFor="run-actual" className={ui.label}>
                Kết quả thực tế / Ghi chú kiểm thử (bắt buộc nếu đánh dấu Lỗi hoặc Bị chặn)
              </label>
              <textarea
                id="run-actual"
                className={cx(ui.textarea, Boolean(noteError) && ui.inputInvalid)}
                placeholder="Ghi lại kết quả quan sát được hoặc mã phản hồi..."
                value={actualNote}
                onChange={(e) => setActualNote(e.target.value)}
              />
              {noteError ? <span className={ui.fieldError}>{noteError}</span> : null}
            </div>

            <div className={ui.grid4} style={{ gap: 10 }}>
              <Button variant="primary" disabled={run.status === 'CLOSED'} onClick={() => handleEvaluate('PASSED')}>
                <CheckCircle2 size={15} /> Đạt (Passed)
              </Button>
              <Button variant="danger" disabled={run.status === 'CLOSED'} onClick={() => handleEvaluate('FAILED')}>
                <XCircle size={15} /> Lỗi (Failed)
              </Button>
              <Button variant="secondary" disabled={run.status === 'CLOSED'} onClick={() => handleEvaluate('BLOCKED')}>
                <ShieldAlert size={15} /> Bị chặn
              </Button>
              <Button variant="ghost" disabled={run.status === 'CLOSED'} onClick={() => handleEvaluate('SKIPPED')}>
                <SkipForward size={15} /> Bỏ qua
              </Button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
