import React, { useMemo, useState } from 'react';
import {
  Activity,
  Award,
  Download,
  FileSpreadsheet,
  Lock,
  Play,
  Plus,
  Server,
  Shield,
  Terminal,
  Upload,
} from 'lucide-react';
import { useRouter } from '../router/RouterContext';
import { useAppStore } from '../store/AppStoreContext';
import { POLYPERMS_GROUPS, POSITION_LABELS } from '../store/initialData';
import { formatPercentVi, getRoleLabelVi } from '../store/level';
import { AccountStatus, AchievementRecord, UserAccount, UserRole } from '../store/types';
import { Badge, Button, Dialog, EmptyState, Tabs, cx } from '../components/Primitives';
import ui from '../styles/ui.module.css';

const ROLE_CHAIN: { role: UserRole; label: string; inherits?: string }[] = [
  { role: 'TRAINEE', label: 'Thực tập sinh' },
  { role: 'MEMBER', label: 'Thành viên', inherits: 'Thực tập sinh' },
  { role: 'TEAM_LEAD', label: 'Trưởng nhóm', inherits: 'Thành viên' },
  { role: 'LAB_MANAGER', label: 'Chủ nhiệm xưởng', inherits: 'Trưởng nhóm' },
  { role: 'DEVELOPER', label: 'Developer', inherits: 'Chủ nhiệm xưởng' },
];

const ALL_PERM_NODES = POLYPERMS_GROUPS.flatMap((g) => g.nodes);

function maskSensitiveLog(line: string): string {
  return line
    .replace(/(Bearer\s+)[A-Za-z0-9\-._~+/]+=*/gi, '$1***MASKED***')
    .replace(/(password|secret|token)=([^\s&]+)/gi, '$1=***MASKED***');
}

export const AdminPage: React.FC = () => {
  const { searchParams, setQueryParam } = useRouter();
  const {
    users,
    bugs,
    rolePerms,
    auditLogs,
    hasPermission,
    addWhitelistUsers,
    updateUserStatus,
    grantAchievement,
    toggleRolePermission,
    downloadAttendanceCsv,
    notify,
  } = useAppStore();

  const canManageWhitelist = hasPermission('member.create') || hasPermission('member.status.manage');
  const isDeveloper = hasPermission('system.config.manage');

  const availableTabs = useMemo(() => {
    const list: { id: string; label: string }[] = [];
    if (canManageWhitelist) list.push({ id: 'whitelist', label: 'Whitelist & Thành viên' });
    list.push({ id: 'reports', label: 'Báo cáo & Xuất Excel' });
    if (isDeveloper) {
      list.push({ id: 'polyperms', label: 'Phân quyền PolyPerms' });
      list.push({ id: 'server', label: 'Giám sát Server' });
      list.push({ id: 'console', label: 'Live Console' });
      list.push({ id: 'audit', label: 'Nhật ký kiểm toán' });
    }
    return list;
  }, [canManageWhitelist, isDeveloper]);

  const rawSection = searchParams.get('section') || availableTabs[0]?.id || 'reports';
  const activeSection = availableTabs.some((t) => t.id === rawSection) ? rawSection : availableTabs[0]?.id || 'reports';

  // Whitelist states
  const [searchUser, setSearchUser] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('TRAINEE');
  const [addErr, setAddErr] = useState<string | null>(null);

  // 2-step Excel Import Preview/Confirm
  const [importOpen, setImportOpen] = useState(false);
  const [importPreviewRows, setImportPreviewRows] = useState<
    { fullName: string; email: string; role: UserRole; valid: boolean; reason?: string }[] | null
  >(null);

  // Grant Achievement Dialog (Replaces Adjust EXP)
  const [achTarget, setAchTarget] = useState<UserAccount | null>(null);
  const [achTitle, setAchTitle] = useState('');
  const [achCategory, setAchCategory] = useState<AchievementRecord['category']>('PROJECT');
  const [achProjectCode, setAchProjectCode] = useState('PF-PORTAL');
  const [achDetail, setAchDetail] = useState('');
  const [achErr, setAchErr] = useState<string | null>(null);

  // PolyPerms Editor & 7-Step Simulator
  const [selectedRole, setSelectedRole] = useState<UserRole>('TEAM_LEAD');
  const [simEmail, setSimEmail] = useState('sondaopk@fpt.edu.vn');
  const [simNode, setSimNode] = useState('attendance.qr.create');
  const [simResult, setSimResult] = useState<{
    granted: boolean;
    steps: { num: number; name: string; status: 'PASS' | 'MATCHED' | 'SKIPPED' | 'DENIED'; detail: string }[];
  } | null>(null);

  // Live Console
  const [logLevel, setLogLevel] = useState<'ALL' | 'INFO' | 'WARN' | 'ERROR'>('ALL');
  const [consoleLogs, setConsoleLogs] = useState<
    { id: string; ts: string; level: 'INFO' | 'WARN' | 'ERROR'; msg: string }[]
  >([
    { id: 'l1', ts: '07:15:02', level: 'INFO', msg: 'POST /api/attendance/sessions 201 14ms · P407 Ca 1' },
    { id: 'l2', ts: '07:16:18', level: 'INFO', msg: 'POST /api/attendance/scan 200 22ms · Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.secret' },
    { id: 'l3', ts: '07:18:45', level: 'WARN', msg: 'GPS distance 118m > 30m threshold · flagged for Lead review' },
    { id: 'l4', ts: '07:20:09', level: 'ERROR', msg: 'POST /api/auth/google 403 · email ngoai@gmail.com not in whitelist (password=123456)' },
  ]);

  const filteredUsers = useMemo(() => {
    const q = searchUser.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) => u.fullName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
    );
  }, [users, searchUser]);

  const handleAddSingle = (e: React.FormEvent) => {
    e.preventDefault();
    if (newName.trim().length < 2 || !newEmail.trim().toLowerCase().endsWith('@fpt.edu.vn')) {
      setAddErr('Vui lòng nhập họ tên và email đuôi @fpt.edu.vn hợp lệ.');
      return;
    }
    addWhitelistUsers([{ fullName: newName.trim(), email: newEmail.trim(), role: newRole }]);
    setAddOpen(false);
    setNewName('');
    setNewEmail('');
    setAddErr(null);
  };

  const simulateExcelPreview = () => {
    setImportPreviewRows([
      { fullName: 'Phạm Quang Minh', email: 'minhpq@fpt.edu.vn', role: 'TRAINEE', valid: true },
      { fullName: 'Đỗ Ngọc Ánh', email: 'anhdn@fpt.edu.vn', role: 'TRAINEE', valid: true },
      { fullName: 'Đào Duy Sơn', email: 'sondaopk@fpt.edu.vn', role: 'TRAINEE', valid: false, reason: 'Email đã tồn tại trong xưởng' },
      { fullName: 'Tài khoản ngoài', email: 'student@gmail.com', role: 'TRAINEE', valid: false, reason: 'Sai định dạng @fpt.edu.vn' },
    ]);
  };

  const handleGrantAchievement = (e: React.FormEvent) => {
    e.preventDefault();
    if (achTitle.trim().length < 5 || achDetail.trim().length < 8) {
      setAchErr('Vui lòng nhập tên thành tựu và mô tả đóng góp cụ thể.');
      return;
    }
    if (achTarget) {
      grantAchievement(achTarget.id, {
        title: achTitle,
        category: achCategory,
        projectCode: achProjectCode,
        detail: achDetail,
      });
    }
    setAchTarget(null);
    setAchTitle('');
    setAchDetail('');
    setAchErr(null);
  };

  const downloadCsvReport = (type: 'attendance' | 'testing') => {
    const bom = '\uFEFF';
    const content =
      type === 'attendance'
        ? 'Họ và tên,Email,Chuyên môn,Tỷ lệ chuyên cần,Số dự án đóng góp,Số thẻ thành tựu\n' +
          users
            .map(
              (u) =>
                `"${u.fullName}",${u.email},"${u.positions.map((p) => POSITION_LABELS[p]).join(' / ')}",${u.attendanceRate}%,${u.stats?.completedProjectsCount ?? 0},${u.achievements.length}`
            )
            .join('\n')
        : 'Mã lỗi,Tiêu đề,Mức độ,Trạng thái,Người báo,Người sửa\n' +
          bugs
            .map((b) => `${b.code},"${b.title}",${b.severity},${b.status},"${b.reporterName}","${b.fixerName || ''}"`)
            .join('\n');
    const blob = new Blob([bom + content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = type === 'attendance' ? 'polyfactory-chuyen-can.csv' : 'polyfactory-chat-luong-kiem-thu.csv';
    a.click();
    URL.revokeObjectURL(url);
    notify(`Đã tải xuống báo cáo ${type === 'attendance' ? 'Chuyên cần' : 'Chất lượng kiểm thử'} (CSV UTF-8).`);
  };

  const runSevenStepSim = () => {
    const user = users.find((u) => u.email.toLowerCase() === simEmail.trim().toLowerCase());
    if (!user) {
      setSimResult({
        granted: false,
        steps: [
          { num: 1, name: 'Xác định danh tính người dùng', status: 'DENIED', detail: `Không tìm thấy tài khoản ${simEmail}` },
        ],
      });
      return;
    }
    const order: UserRole[] = ['TRAINEE', 'MEMBER', 'TEAM_LEAD', 'LAB_MANAGER', 'DEVELOPER'];
    const uIdx = order.indexOf(user.role);
    let matchedRole: UserRole | null = null;
    for (let i = 0; i <= uIdx; i++) {
      if (rolePerms[order[i]]?.includes(simNode)) {
        matchedRole = order[i];
        break;
      }
    }
    const granted = Boolean(matchedRole) && user.status === 'ACTIVE';
    setSimResult({
      granted,
      steps: [
        {
          num: 1,
          name: 'Trạng thái tài khoản',
          status: user.status === 'ACTIVE' ? 'PASS' : 'DENIED',
          detail: user.status === 'ACTIVE' ? 'Tài khoản đang hoạt động (ACTIVE)' : `Tài khoản đang ở trạng thái ${user.status}`,
        },
        { num: 2, name: 'Vai trò chính', status: matchedRole === user.role ? 'MATCHED' : 'PASS', detail: `Vai trò chính: ${getRoleLabelVi(user.role)}` },
        {
          num: 3,
          name: 'Kế thừa theo cây vai trò',
          status: matchedRole && matchedRole !== user.role ? 'MATCHED' : 'SKIPPED',
          detail: matchedRole ? `Kế thừa quyền ${simNode} từ ${getRoleLabelVi(matchedRole)}` : 'Không có trong chuỗi kế thừa vai trò',
        },
        { num: 4, name: 'Nhóm thứ cấp (Secondary Groups)', status: 'SKIPPED', detail: 'Không có ngoại lệ nhóm phụ' },
        { num: 5, name: 'Ghi đè cá nhân (+node)', status: 'SKIPPED', detail: 'Không có node cấp riêng' },
        { num: 6, name: 'Kiểm tra cấm phủ quyết (-node)', status: 'PASS', detail: 'Không bị cấm tường minh' },
        {
          num: 7,
          name: 'Kết luận cuối cùng',
          status: granted ? 'MATCHED' : 'DENIED',
          detail: granted ? 'ĐƯỢC PHÉP thực thi hành động này' : 'BỊ TỪ CHỐI quyền truy cập',
        },
      ],
    });
  };

  const roleIdx = ROLE_CHAIN.findIndex((r) => r.role === selectedRole);
  const selectedRoleInfo = ROLE_CHAIN[roleIdx];

  return (
    <div className={ui.page}>
      <div className={ui.pageHead}>
        <div>
          <h1 className={ui.pageTitle}>Quản trị xưởng, Phân quyền & Báo cáo</h1>
          <p className={ui.pageSub}>
            Quản lý danh sách trắng thành viên, ghi nhận thành tựu đóng góp, xuất báo cáo chuyên cần và cấu hình hệ
            thống.
          </p>
        </div>
      </div>

      <Tabs
        ariaLabel="Phân mục quản trị xưởng"
        activeId={activeSection}
        onChange={(id) => setQueryParam('section', id)}
        tabs={availableTabs}
      />

      {/* SECTION 1: Whitelist & Members */}
      {activeSection === 'whitelist' ? (
        <section role="tabpanel" className={ui.card} style={{ overflow: 'hidden' }}>
          <div className={ui.cardHeader}>
            <input
              type="search"
              className={ui.input}
              style={{ maxWidth: 300 }}
              placeholder="Tìm thành viên theo tên hoặc email..."
              value={searchUser}
              onChange={(e) => setSearchUser(e.target.value)}
            />
            <div className={ui.row}>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setImportPreviewRows(null);
                  setImportOpen(true);
                }}
              >
                <Upload size={14} /> Nhập Excel (2 bước)
              </Button>
              <Button variant="primary" size="sm" onClick={() => setAddOpen(true)}>
                <Plus size={14} /> Thêm sinh viên
              </Button>
            </div>
          </div>

          <div className={ui.tableRegion} role="region" tabIndex={0} aria-label="Bảng Whitelist thành viên">
            <table className={ui.table}>
              <thead>
                <tr>
                  <th>Thành viên</th>
                  <th>Vai trò</th>
                  <th>Trạng thái</th>
                  <th>Chuyên môn & Đóng góp</th>
                  <th>Thao tác quản trị</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((u) => (
                  <tr key={u.id}>
                    <td data-label="Thành viên">
                      <div style={{ fontWeight: 500 }}>{u.fullName}</div>
                      <div style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>{u.email}</div>
                    </td>
                    <td data-label="Vai trò">
                      <Badge tone="neutral">{getRoleLabelVi(u.role)}</Badge>
                    </td>
                    <td data-label="Trạng thái">
                      <Badge
                        tone={
                          u.status === 'ACTIVE'
                            ? 'success'
                            : u.status === 'PENDING_ACTIVATION'
                            ? 'warning'
                            : u.status === 'LOCKED'
                            ? 'danger'
                            : 'neutral'
                        }
                      >
                        {u.status === 'ACTIVE'
                          ? 'Đang hoạt động'
                          : u.status === 'PENDING_ACTIVATION'
                          ? 'Chờ kích hoạt'
                          : u.status === 'ALUMNI'
                          ? 'Cựu thành viên'
                          : 'Đang khóa'}
                      </Badge>
                    </td>
                    <td data-label="Đóng góp">
                      <div style={{ fontSize: 12 }}>
                        {u.positions.map((p) => POSITION_LABELS[p]).join(', ') || 'Chưa chọn'}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--pf-text-muted)', marginTop: 2 }}>
                        <span className="pf-mono">{u.stats?.completedProjectsCount ?? 0}</span> dự án ·{' '}
                        <span className="pf-mono">{u.achievements.length}</span> thẻ thành tựu
                      </div>
                    </td>
                    <td data-label="Thao tác">
                      <div className={ui.row} style={{ gap: 6 }}>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setAchTarget(u);
                            setAchTitle('');
                            setAchDetail('');
                            setAchErr(null);
                          }}
                        >
                          <Award size={13} /> Ghi nhận thành tựu
                        </Button>
                        {u.status === 'LOCKED' ? (
                          <Button variant="secondary" size="sm" onClick={() => updateUserStatus(u.id, 'ACTIVE')}>
                            Khôi phục
                          </Button>
                        ) : (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              updateUserStatus(u.id, u.status === 'ALUMNI' ? 'ACTIVE' : ('ALUMNI' as AccountStatus))
                            }
                          >
                            {u.status === 'ALUMNI' ? 'Kích hoạt lại' : 'Cựu TV'}
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {/* SECTION 2: Reports & Real CSV/Excel Export */}
      {activeSection === 'reports' ? (
        <div role="tabpanel" className={ui.stack}>
          <div className={ui.rowBetween}>
            <span style={{ fontSize: 13, color: 'var(--pf-text-secondary)' }}>
              Kỳ báo cáo: <strong>Tháng 11/2026</strong> · Dữ liệu đồng bộ toàn xưởng P407
            </span>
            <div className={ui.row}>
              <Button variant="secondary" size="sm" onClick={() => downloadCsvReport('testing')}>
                <Download size={14} /> Tải Excel Chất lượng Kiểm thử
              </Button>
              <Button variant="primary" size="sm" onClick={downloadAttendanceCsv}>
                <FileSpreadsheet size={14} /> Tải Excel Chuyên cần
              </Button>
            </div>
          </div>

          <div className={ui.grid2}>
            <section className={ui.card} style={{ padding: 20 }}>
              <h2 style={{ fontSize: 15, fontWeight: 600, marginBottom: 12 }}>Tổng quan Chuyên cần xưởng</h2>
              <div className="pf-mono" style={{ fontSize: 28, fontWeight: 700, color: 'var(--pf-success)' }}>
                87,5%
              </div>
              <p style={{ fontSize: 12, color: 'var(--pf-text-muted)', marginTop: 4 }}>
                105 ca có mặt hợp lệ / 120 ca đăng ký · 10 ca nghỉ có phép · 5 ca vắng không phép
              </p>

              <div
                style={{
                  display: 'flex',
                  height: 10,
                  borderRadius: 999,
                  overflow: 'hidden',
                  marginTop: 14,
                  background: 'var(--pf-surface-3)',
                }}
              >
                <div style={{ width: '87.5%', background: 'var(--pf-success)' }} />
                <div style={{ width: '8.3%', background: 'var(--pf-warning)' }} />
                <div style={{ width: '4.2%', background: 'var(--pf-danger)' }} />
              </div>

              <div className={ui.row} style={{ marginTop: 10, fontSize: 12, color: 'var(--pf-text-secondary)' }}>
                <span>Có mặt: 87,5%</span>
                <span>·</span>
                <span>Có phép: 8,3%</span>
                <span>·</span>
                <span>Không phép: 4,2%</span>
              </div>
            </section>

            <section className={ui.card} style={{ padding: 20 }}>
              <h2 style={{ fontSize: 15, fontWeight: 600, marginBottom: 12 }}>Chất lượng Kiểm thử & Xử lý lỗi</h2>
              <div className="pf-mono" style={{ fontSize: 28, fontWeight: 700, color: 'var(--pf-primary)' }}>
                {bugs.filter((b) => b.status === 'CLOSED').length} / {bugs.length} lỗi đã đóng
              </div>
              <p style={{ fontSize: 12, color: 'var(--pf-text-muted)', marginTop: 4 }}>
                Lỗi nghiêm trọng tồn đọng:{' '}
                <strong>{bugs.filter((b) => b.status !== 'CLOSED' && b.severity === 'CRITICAL').length}</strong> · 100%
                lỗi đóng đều qua kiểm tra chéo 4 mắt.
              </p>

              <div style={{ marginTop: 16 }}>
                <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>
                  Cảnh báo chuyên cần dưới ngưỡng 80%:
                </div>
                {users
                  .filter((u) => u.status === 'ACTIVE' && u.attendanceRate < 80)
                  .map((u) => (
                    <div key={u.id} className={ui.rowBetween} style={{ fontSize: 12, padding: '6px 0' }}>
                      <span>{u.fullName}</span>
                      <Badge tone="danger">{formatPercentVi(u.attendanceRate)}</Badge>
                    </div>
                  ))}
              </div>
            </section>
          </div>
        </div>
      ) : null}

      {/* SECTION 3: PolyPerms 26-node Tree Editor + 7-Step Simulator */}
      {activeSection === 'polyperms' && isDeveloper ? (
        <div role="tabpanel" className={ui.stack}>
          <section className={ui.card}>
            <div className={ui.cardHeader}>
              <div className={ui.cardTitle}>
                <Shield size={16} style={{ color: 'var(--pf-primary)' }} /> Cây phân quyền động PolyPerms (26 nút quyền)
              </div>
            </div>

            <div className={ui.cardBody} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className={ui.row} style={{ gap: 8 }}>
                {ROLE_CHAIN.map((r) => (
                  <button
                    key={r.role}
                    type="button"
                    className={cx(ui.chip, selectedRole === r.role && ui.chipActive)}
                    onClick={() => setSelectedRole(r.role)}
                  >
                    {r.label}
                  </button>
                ))}
              </div>

              <div style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>
                Vai trò đang xem: <strong>{selectedRoleInfo.label}</strong>
                {selectedRoleInfo.inherits
                  ? ` — tự động kế thừa toàn bộ quyền của cấp ${selectedRoleInfo.inherits} trở xuống.`
                  : ' — vai trò nền tảng khởi đầu.'}
              </div>

              {POLYPERMS_GROUPS.map((grp) => (
                <div key={grp.group} className={ui.stackSm}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--pf-text-secondary)' }}>{grp.group}</div>
                  <div className={ui.grid3} style={{ gap: 10 }}>
                    {grp.nodes.map((node) => {
                      const direct = rolePerms[selectedRole]?.includes(node.id);
                      const inheritedFrom = ROLE_CHAIN.slice(0, roleIdx).find((r) =>
                        rolePerms[r.role]?.includes(node.id)
                      );
                      return (
                        <div
                          key={node.id}
                          style={{
                            padding: 12,
                            borderRadius: 9,
                            border: `1px solid ${direct ? 'var(--pf-primary-border)' : 'var(--pf-border)'}`,
                            background: direct
                              ? 'var(--pf-primary-soft)'
                              : inheritedFrom
                              ? 'var(--pf-surface-subtle)'
                              : 'var(--pf-surface)',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            gap: 8,
                          }}
                        >
                          <div>
                            <div className="pf-mono" style={{ fontSize: 12, fontWeight: 600 }}>
                              {node.id}
                            </div>
                            <div style={{ fontSize: 12, color: 'var(--pf-text-secondary)', marginTop: 2 }}>
                              {node.label}
                            </div>
                          </div>
                          <div className={ui.rowBetween}>
                            {inheritedFrom ? (
                              <Badge tone="neutral">Kế thừa ({inheritedFrom.label})</Badge>
                            ) : direct ? (
                              <Badge tone="primary">Đang cấp trực tiếp</Badge>
                            ) : (
                              <Badge tone="neutral">Chưa cấp</Badge>
                            )}
                            {!inheritedFrom ? (
                              <Button
                                size="sm"
                                variant={direct ? 'secondary' : 'primary'}
                                onClick={() => toggleRolePermission(selectedRole, node.id)}
                              >
                                {direct ? 'Thu hồi' : 'Cấp'}
                              </Button>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className={ui.card}>
            <div className={ui.cardHeader}>
              <div className={ui.cardTitle}>Bộ giả lập kiểm tra quyền 7 bước</div>
            </div>
            <div className={ui.cardBody} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className={ui.grid3}>
                <select
                  className={ui.select}
                  value={simEmail}
                  onChange={(e) => setSimEmail(e.target.value)}
                  aria-label="Chọn thành viên kiểm tra"
                >
                  {users.map((u) => (
                    <option key={u.id} value={u.email}>
                      {u.fullName} ({u.email})
                    </option>
                  ))}
                </select>
                <select
                  className={ui.select}
                  value={simNode}
                  onChange={(e) => setSimNode(e.target.value)}
                  aria-label="Chọn nút quyền"
                >
                  {ALL_PERM_NODES.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.id} — {n.label}
                    </option>
                  ))}
                </select>
                <Button variant="primary" onClick={runSevenStepSim}>
                  <Play size={14} /> Chạy giả lập 7 bước
                </Button>
              </div>

              {simResult ? (
                <div className={ui.stackSm}>
                  <div className={cx(ui.notice, simResult.granted ? ui.noticeSuccess : ui.noticeDanger)}>
                    <strong>Kết luận: {simResult.granted ? 'ĐƯỢC PHÉP (GRANTED)' : 'BỊ TỪ CHỐI (DENIED)'}</strong>
                  </div>
                  <div className={ui.card} style={{ overflow: 'hidden' }}>
                    <div className={ui.dividerList}>
                      {simResult.steps.map((s) => (
                        <div key={s.num} style={{ padding: '9px 14px' }} className={ui.rowBetween}>
                          <span style={{ fontSize: 13 }}>
                            <strong>Bước {s.num}:</strong> {s.name} —{' '}
                            <span style={{ color: 'var(--pf-text-secondary)' }}>{s.detail}</span>
                          </span>
                          <Badge
                            tone={
                              s.status === 'MATCHED'
                                ? 'primary'
                                : s.status === 'PASS'
                                ? 'success'
                                : s.status === 'DENIED'
                                ? 'danger'
                                : 'neutral'
                            }
                          >
                            {s.status}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          </section>
        </div>
      ) : null}

      {/* SECTION 4: Server Hardware Telemetry */}
      {activeSection === 'server' && isDeveloper ? (
        <div role="tabpanel" className={ui.grid4}>
          {[
            { label: 'RAM Docker Compose', val: '850 / 1.200 MB', pct: 71, sub: 'Ngưỡng cảnh báo > 85%' },
            { label: 'Tải CPU (2 vCPU)', val: '24%', pct: 24, sub: 'Ngưỡng cảnh báo > 90%' },
            { label: 'PostgreSQL Pool', val: '6 / 18 kết nối', pct: 33, sub: 'Ổn định, không nghẽn' },
            { label: 'Thời gian hoạt động', val: '14 ngày 06g', pct: 100, sub: 'Uptime 99,98%' },
          ].map((m) => (
            <div key={m.label} className={ui.card} style={{ padding: 18 }}>
              <div className={ui.rowBetween} style={{ marginBottom: 8 }}>
                <span style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>{m.label}</span>
                <Server size={15} style={{ color: 'var(--pf-text-faint)' }} />
              </div>
              <div className="pf-mono" style={{ fontSize: 20, fontWeight: 700 }}>
                {m.val}
              </div>
              <div className={ui.progressTrack} style={{ margin: '10px 0 8px' }}>
                <div className={ui.progressFill} style={{ width: `${m.pct}%` }} />
              </div>
              <div style={{ fontSize: 11, color: 'var(--pf-text-muted)' }}>{m.sub}</div>
            </div>
          ))}
        </div>
      ) : null}

      {/* SECTION 5: Live Console WebSocket */}
      {activeSection === 'console' && isDeveloper ? (
        <section role="tabpanel" className={ui.card} style={{ overflow: 'hidden' }}>
          <div className={ui.cardHeader}>
            <div className={ui.cardTitle}>
              <Terminal size={16} /> Live Console (WebSocket)
              <Badge tone="success" dot>
                Tự động che Token & Mật khẩu
              </Badge>
            </div>
            <div className={ui.row} style={{ gap: 6 }}>
              {(['ALL', 'INFO', 'WARN', 'ERROR'] as const).map((lv) => (
                <button
                  key={lv}
                  type="button"
                  className={cx(ui.chip, logLevel === lv && ui.chipActive)}
                  style={{ minHeight: 28 }}
                  onClick={() => setLogLevel(lv)}
                >
                  {lv}
                </button>
              ))}
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  setConsoleLogs((prev) => [
                    {
                      id: `l-${Date.now()}`,
                      ts: new Date().toLocaleTimeString('vi-VN'),
                      level: 'INFO',
                      msg: 'GET /api/rooms/current 200 6ms · token=eyJhbGciOiJIUzI1NiJ9.live',
                    },
                    ...prev,
                  ])
                }
              >
                <Activity size={13} /> Giả lập dòng log
              </Button>
            </div>
          </div>

          <div
            className="pf-mono"
            style={{
              background: '#161b22',
              color: '#e6edf3',
              padding: 16,
              fontSize: 12,
              lineHeight: 1.7,
              minHeight: 240,
              maxHeight: 380,
              overflowY: 'auto',
            }}
          >
            {consoleLogs
              .filter((l) => logLevel === 'ALL' || l.level === logLevel)
              .map((l) => (
                <div key={l.id}>
                  <span style={{ color: '#8b949e' }}>[{l.ts}]</span>{' '}
                  <span
                    style={{
                      color: l.level === 'ERROR' ? '#f87171' : l.level === 'WARN' ? '#fbbf24' : '#4ade80',
                      fontWeight: 600,
                    }}
                  >
                    {l.level.padEnd(5, ' ')}
                  </span>{' '}
                  <span>{maskSensitiveLog(l.msg)}</span>
                </div>
              ))}
          </div>
        </section>
      ) : null}

      {/* SECTION 6: Immutable Audit Log */}
      {activeSection === 'audit' && isDeveloper ? (
        <section role="tabpanel" className={ui.card} style={{ overflow: 'hidden' }}>
          <div className={ui.cardHeader}>
            <div className={ui.cardTitle}>
              <Lock size={15} /> Nhật ký kiểm toán hệ thống (Audit Log bất biến)
            </div>
          </div>
          {auditLogs.length === 0 ? (
            <EmptyState
              icon={<Lock size={20} />}
              title="Chưa có nhật ký kiểm toán"
              description="Mọi thay đổi nhạy cảm sẽ được ghi nhận tự động tại đây."
            />
          ) : (
            <div className={ui.tableRegion} role="region" tabIndex={0} aria-label="Bảng Audit Log">
              <table className={ui.table}>
                <thead>
                  <tr>
                    <th>Thời gian</th>
                    <th>Người thực hiện</th>
                    <th>Hành động</th>
                    <th>Đối tượng</th>
                    <th>Chi tiết</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map((a) => (
                    <tr key={a.id}>
                      <td data-label="Thời gian" className="pf-mono" style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>
                        {a.timestamp}
                      </td>
                      <td data-label="Người thực hiện" style={{ fontSize: 12 }}>
                        {a.actor}
                      </td>
                      <td data-label="Hành động">
                        <Badge tone="neutral">{a.action}</Badge>
                      </td>
                      <td data-label="Đối tượng" style={{ fontWeight: 500 }}>
                        {a.target}
                      </td>
                      <td data-label="Chi tiết" style={{ fontSize: 12, color: 'var(--pf-text-secondary)' }}>
                        {a.detail}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      {/* Add Single Whitelist Modal */}
      <Dialog
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Thêm sinh viên vào danh sách Whitelist"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAddOpen(false)}>
              Hủy
            </Button>
            <Button variant="primary" onClick={handleAddSingle}>
              Thêm vào Whitelist
            </Button>
          </>
        }
      >
        <form onSubmit={handleAddSingle} className={ui.stack}>
          <div className={ui.field}>
            <label htmlFor="wl-name" className={ui.label}>
              Họ và tên
            </label>
            <input
              id="wl-name"
              className={ui.input}
              placeholder="Ví dụ: Phạm Quang Minh"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
          </div>
          <div className={ui.field}>
            <label htmlFor="wl-email" className={ui.label}>
              Email FPT Education (@fpt.edu.vn)
            </label>
            <input
              id="wl-email"
              type="email"
              className={ui.input}
              placeholder="minhpq@fpt.edu.vn"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
            />
          </div>
          <div className={ui.field}>
            <label htmlFor="wl-role" className={ui.label}>
              Vai trò khởi đầu
            </label>
            <select
              id="wl-role"
              className={ui.select}
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as UserRole)}
            >
              <option value="TRAINEE">Thực tập sinh (Trainee)</option>
              <option value="MEMBER">Thành viên (Member)</option>
              <option value="TEAM_LEAD">Trưởng nhóm (Team Lead)</option>
            </select>
          </div>
          {addErr ? <div className={ui.fieldError}>{addErr}</div> : null}
        </form>
      </Dialog>

      {/* 2-Step Excel Import Preview & Confirm Modal */}
      <Dialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Nhập danh sách sinh viên từ Excel (2 bước an toàn)"
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setImportOpen(false)}>
              Đóng
            </Button>
            {importPreviewRows ? (
              <Button
                variant="primary"
                onClick={() => {
                  const valid = importPreviewRows.filter((r) => r.valid);
                  addWhitelistUsers(valid.map((v) => ({ fullName: v.fullName, email: v.email, role: v.role })));
                  setImportOpen(false);
                }}
              >
                Xác nhận thêm {importPreviewRows.filter((r) => r.valid).length} sinh viên hợp lệ
              </Button>
            ) : null}
          </>
        }
      >
        {!importPreviewRows ? (
          <div className={ui.emptyState} style={{ padding: '24px 16px' }}>
            <FileSpreadsheet size={28} style={{ color: 'var(--pf-primary)' }} />
            <div style={{ fontSize: 14, fontWeight: 600 }}>Bước 1: Kiểm tra trước file Excel (.xlsx / .csv)</div>
            <p style={{ fontSize: 13, color: 'var(--pf-text-muted)', maxWidth: 420 }}>
              Hệ thống sẽ kiểm tra định dạng email @fpt.edu.vn và phát hiện trùng lặp trước khi ghi vào cơ sở dữ liệu.
            </p>
            <Button variant="primary" size="sm" onClick={simulateExcelPreview}>
              Chạy xem trước file mẫu (4 dòng)
            </Button>
          </div>
        ) : (
          <div className={ui.stack}>
            <div className={ui.row}>
              <Badge tone="success">{importPreviewRows.filter((r) => r.valid).length} dòng hợp lệ</Badge>
              <Badge tone="danger">{importPreviewRows.filter((r) => !r.valid).length} dòng lỗi / trùng (sẽ bỏ qua)</Badge>
            </div>
            <div className={ui.tableRegion}>
              <table className={ui.table}>
                <thead>
                  <tr>
                    <th>Họ tên</th>
                    <th>Email</th>
                    <th>Kiểm tra</th>
                  </tr>
                </thead>
                <tbody>
                  {importPreviewRows.map((row, idx) => (
                    <tr key={idx}>
                      <td data-label="Họ tên">{row.fullName}</td>
                      <td data-label="Email" className="pf-mono" style={{ fontSize: 12 }}>
                        {row.email}
                      </td>
                      <td data-label="Kiểm tra">
                        {row.valid ? (
                          <Badge tone="success">Hợp lệ</Badge>
                        ) : (
                          <Badge tone="danger">{row.reason}</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Dialog>

      {/* Grant Achievement Card Dialog (Replaces EXP adjustment) */}
      <Dialog
        open={Boolean(achTarget)}
        onClose={() => setAchTarget(null)}
        title={`Ghi nhận thẻ thành tựu: ${achTarget?.fullName || ''}`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setAchTarget(null)}>
              Hủy
            </Button>
            <Button variant="primary" onClick={handleGrantAchievement}>
              Cấp thẻ thành tựu
            </Button>
          </>
        }
      >
        <form onSubmit={handleGrantAchievement} className={ui.stack}>
          <div className={ui.grid2}>
            <div className={ui.field}>
              <label htmlFor="ach-cat" className={ui.label}>
                Nhóm thành tựu
              </label>
              <select
                id="ach-cat"
                className={ui.select}
                value={achCategory}
                onChange={(e) => setAchCategory(e.target.value as AchievementRecord['category'])}
              >
                <option value="PROJECT">Đóng góp Dự án</option>
                <option value="TESTING">Kiểm thử QA / Bắt lỗi</option>
                <option value="LEADERSHIP">Điều hành / Trưởng ca</option>
                <option value="TRAINING">Đào tạo nhập môn</option>
              </select>
            </div>
            <div className={ui.field}>
              <label htmlFor="ach-proj" className={ui.label}>
                Mã dự án liên quan (tùy chọn)
              </label>
              <input
                id="ach-proj"
                className={ui.input}
                placeholder="VD: PF-PORTAL"
                value={achProjectCode}
                onChange={(e) => setAchProjectCode(e.target.value)}
              />
            </div>
          </div>

          <div className={ui.field}>
            <label htmlFor="ach-title" className={ui.label}>
              Tên thẻ thành tựu
            </label>
            <input
              id="ach-title"
              className={ui.input}
              placeholder="Ví dụ: Tester chủ lực phát hiện 10 lỗi quan trọng"
              value={achTitle}
              onChange={(e) => setAchTitle(e.target.value)}
            />
          </div>

          <div className={ui.field}>
            <label htmlFor="ach-detail" className={ui.label}>
              Mô tả đóng góp cụ thể
            </label>
            <textarea
              id="ach-detail"
              className={cx(ui.textarea, Boolean(achErr) && ui.inputInvalid)}
              placeholder="Ghi rõ vai trò và đóng góp thực tế của thành viên trong dự án..."
              value={achDetail}
              onChange={(e) => setAchDetail(e.target.value)}
            />
            {achErr ? <span className={ui.fieldError}>{achErr}</span> : null}
          </div>
        </form>
      </Dialog>
    </div>
  );
};
