import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  CheckCircle2,
  Clock,
  FileText,
  MapPin,
  Maximize2,
  Plus,
  QrCode,
  RefreshCw,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { useRouter } from '../router/RouterContext';
import { useAppStore } from '../store/AppStoreContext';
import { Avatar, Badge, Button, Dialog, Drawer, EmptyState, Tabs, cx } from '../components/Primitives';
import { wsClient } from '../services/ws';
import ui from '../styles/ui.module.css';

function formatOtp(raw: string): string {
  const clean = raw.replace(/\s+/g, '');
  return clean.length === 6 ? `${clean.slice(0, 3)} ${clean.slice(3)}` : clean;
}

export const AttendancePage: React.FC = () => {
  const { searchParams, setQueryParam } = useRouter();
  const {
    room,
    shifts,
    tickets,
    attendanceLogs,
    hasPermission,
    fetchStationQr,
    checkInCurrentShift,
    manualCheckInMember,
    submitLeaveTicket,
    reviewLeaveTicket,
    closeShift,
    notify,
  } = useAppStore();

  const isLead = hasPermission('attendance.qr.create');
  const activeTab = searchParams.get('tab') || 'session';

  // Lead can toggle to self-scan mode when Mentor hosts a session
  const [selfScanOverride, setSelfScanOverride] = useState(false);
  const showLeadStation = isLead && !selfScanOverride;

  // Live 15s Rotating QR synced from Backend + WebSocket
  const [qrCountdown, setQrCountdown] = useState(15);
  const [qrOtp, setQrOtp] = useState('--- ---');
  const qrCanvasRef = useRef<HTMLCanvasElement>(null);
  const kioskCanvasRef = useRef<HTMLCanvasElement>(null);
  const [kioskOpen, setKioskOpen] = useState(false);

  // Roster filter (Lead)
  const [rosterFilter, setRosterFilter] = useState<'ALL' | 'CHECKED_IN' | 'PENDING' | 'EXCUSED'>('ALL');
  const [rosterSearch, setRosterSearch] = useState('');

  // Student check-in state
  const [studentOtp, setStudentOtp] = useState('');
  const [gpsDistance, setGpsDistance] = useState(14);
  const [otpErr, setOtpErr] = useState<string | null>(null);

  // Ticket filter & create modal
  const [ticketFilter, setTicketFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [newTicketOpen, setNewTicketOpen] = useState(false);
  const [ticketShift, setTicketShift] = useState('Ca 1 · Thứ 7, 07/11 (07:15 – 09:15)');
  const [ticketType, setTicketType] = useState<'LEAVE' | 'LATE'>('LEAVE');
  const [ticketReason, setTicketReason] = useState('');
  const [ticketErr, setTicketErr] = useState<string | null>(null);

  // Lead modals
  const [manualOpen, setManualOpen] = useState(false);
  const [manualEmail, setManualEmail] = useState('');
  const [manualReason, setManualReason] = useState('');
  const [manualErr, setManualErr] = useState<string | null>(null);

  const [delegateOpen, setDelegateOpen] = useState(false);
  const [delegateTarget, setDelegateTarget] = useState('longlh@fpt.edu.vn');
  const [closeShiftOpen, setCloseShiftOpen] = useState(false);

  const activeShift = shifts.find((s) => s.dayKey === 'T7' && s.shiftNumber === 1) || shifts[0];
  const pendingTicketsCount = tickets.filter((t) => t.status === 'PENDING').length;

  useEffect(() => {
    if (!activeShift?.id) return;
    let mounted = true;
    fetchStationQr(activeShift.id).then((res) => {
      if (mounted && res) {
        setQrOtp(formatOtp(res.code));
        setQrCountdown(res.expiresInSec);
      }
    });
    wsClient.subscribeStation(activeShift.id);
    const unsub = wsClient.onEvent((ev, data) => {
      if (ev === 'qr:rotated') {
        const p = data as { shiftId: string; code: string; expiresInSec: number };
        if (p.shiftId === activeShift.id) {
          setQrOtp(formatOtp(p.code));
          setQrCountdown(p.expiresInSec);
        }
      }
    });
    const timer = window.setInterval(() => {
      setQrCountdown((prev) => {
        if (prev <= 1) {
          fetchStationQr(activeShift.id).then((res) => {
            if (mounted && res) {
              setQrOtp(formatOtp(res.code));
              setQrCountdown(res.expiresInSec);
            }
          });
          return 15;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      mounted = false;
      unsub();
      wsClient.subscribeStation(null);
      window.clearInterval(timer);
    };
  }, [activeShift?.id, fetchStationQr]);

  useEffect(() => {
    const payload = `POLYFACTORY:${room.roomCode}:CA1:${qrOtp.replace(/\s+/g, '')}`;
    if (showLeadStation && activeTab === 'session' && qrCanvasRef.current) {
      QRCode.toCanvas(qrCanvasRef.current, payload, {
        width: 176,
        margin: 1,
        color: { dark: '#1F2329', light: '#FFFFFF' },
      }).catch(() => {});
    }
    if (kioskOpen && kioskCanvasRef.current) {
      QRCode.toCanvas(kioskCanvasRef.current, payload, {
        width: 280,
        margin: 2,
        color: { dark: '#1F2329', light: '#FFFFFF' },
      }).catch(() => {});
    }
  }, [qrOtp, showLeadStation, activeTab, kioskOpen, room.roomCode]);

  const filteredRoster = useMemo(() => {
    if (!activeShift) return [];
    const q = rosterSearch.trim().toLowerCase();
    return activeShift.roster.filter((r) => {
      const mStatus = rosterFilter === 'ALL' || r.status === rosterFilter;
      const mQ = !q || r.fullName.toLowerCase().includes(q) || r.email.toLowerCase().includes(q);
      return mStatus && mQ;
    });
  }, [activeShift, rosterFilter, rosterSearch]);

  const filteredTickets = useMemo(
    () => tickets.filter((t) => ticketFilter === 'ALL' || t.status === ticketFilter),
    [tickets, ticketFilter]
  );

  const myAttendanceHistory = attendanceLogs;

  const handleStudentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = studentOtp.replace(/\s+/g, '');
    if (!/^\d{6}$/.test(clean)) {
      setOtpErr('Vui lòng nhập đủ 6 chữ số đang hiển thị trên màn hình phòng xưởng.');
      return;
    }
    setOtpErr(null);
    checkInCurrentShift(activeShift.id, clean, gpsDistance);
    setStudentOtp('');
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualEmail.trim().includes('@') || manualReason.trim().length < 8) {
      setManualErr('Vui lòng nhập email thành viên và lý do điểm danh bù (tối thiểu 8 ký tự).');
      return;
    }
    manualCheckInMember(activeShift.id, manualEmail.trim(), manualReason.trim());
    setManualOpen(false);
    setManualEmail('');
    setManualReason('');
    setManualErr(null);
  };

  const handleCreateTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (ticketReason.trim().length < 10) {
      setTicketErr('Vui lòng mô tả lý do tối thiểu 10 ký tự.');
      return;
    }
    submitLeaveTicket(ticketShift, ticketType, ticketReason.trim());
    setNewTicketOpen(false);
    setTicketReason('');
    setTicketErr(null);
  };

  const checkedInCount = activeShift ? activeShift.roster.filter((r) => r.status === 'CHECKED_IN').length : 0;
  const pendingRosterCount = activeShift ? activeShift.roster.filter((r) => r.status === 'PENDING').length : 0;

  if (!activeShift) {
    return (
      <div className={ui.page}>
        <EmptyState
          icon={<QrCode size={22} />}
          title="Đang tải dữ liệu ca trực"
          description="Hệ thống đang đồng bộ lịch ca trực từ máy chủ..."
        />
      </div>
    );
  }

  return (
    <div className={ui.page}>
      {/* Page Header */}
      <div className={ui.pageHead}>
        <div>
          <div className={ui.row} style={{ gap: 8, marginBottom: 4 }}>
            <Badge tone="primary" dot>
              Ca 1 đang mở · 07:15 – 09:15
            </Badge>
            <span style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>
              Phòng {room.roomCode} · Trưởng ca: {activeShift.leadName}
            </span>
          </div>
          <h1 className={ui.pageTitle}>Điểm danh & Đơn xin phép</h1>
        </div>

        <div className={ui.row}>
          {isLead ? (
            <>
              <Button variant="secondary" size="sm" onClick={() => setSelfScanOverride((v) => !v)}>
                {selfScanOverride ? '← Về Trạm QR Trưởng ca' : 'Chuyển sang Quét mã của tôi'}
              </Button>
              <Button variant="secondary" size="sm" onClick={() => setDelegateOpen(true)}>
                Ủy quyền ca
              </Button>
              <Button variant="primary" size="sm" onClick={() => setManualOpen(true)}>
                <UserPlus size={14} /> Điểm danh bù
              </Button>
            </>
          ) : (
            <Button variant="secondary" size="sm" onClick={() => setNewTicketOpen(true)}>
              <Plus size={14} /> Gửi đơn xin nghỉ / muộn
            </Button>
          )}
        </div>
      </div>

      {/* Full-Width 2-Tab Navigation */}
      <Tabs
        ariaLabel="Phân mục điểm danh"
        activeId={activeTab}
        onChange={(id) => setQueryParam('tab', id)}
        tabs={[
          { id: 'session', label: showLeadStation ? 'Trạm điểm danh QR & Sĩ số ca' : 'Điểm danh ca hiện tại' },
          { id: 'tickets', label: 'Đơn xin nghỉ / đi muộn', count: pendingTicketsCount },
        ]}
      />

      {/* TAB 1: Attendance Session (Dedicated Full-Width Workspace) */}
      {activeTab === 'session' ? (
        showLeadStation ? (
          /* LEAD STATION: QR 15s (Left) + Live Attendance Roster Table (Right) */
          <div role="tabpanel" className={ui.gridAsym75} style={{ gridTemplateColumns: 'minmax(0, 324px) minmax(0, 1fr)' }}>
            {/* Left: Live QR Station */}
            <section className={ui.card}>
              <div className={ui.cardHeader}>
                <div className={ui.cardTitle}>
                  <QrCode size={16} style={{ color: 'var(--pf-primary)' }} /> Mã QR động 15 giây
                </div>
                <Badge tone="primary">
                  <RefreshCw size={12} /> <span className="pf-mono">{qrCountdown}s</span>
                </Badge>
              </div>

              <div className={ui.cardBody} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
                <div
                  style={{
                    padding: 14,
                    borderRadius: 12,
                    border: '1px solid var(--pf-border)',
                    background: '#FFFFFF',
                  }}
                >
                  <canvas ref={qrCanvasRef} aria-label="Mã QR điểm danh 15 giây" />
                </div>

                <div style={{ width: '100%' }}>
                  <div className={ui.progressTrack}>
                    <div className={ui.progressFill} style={{ width: `${(qrCountdown / 15) * 100}%` }} />
                  </div>
                </div>

                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>Mã 6 số nhập tay dự phòng</div>
                  <div className="pf-mono" style={{ fontSize: 26, fontWeight: 700, letterSpacing: '0.08em', marginTop: 2 }}>
                    {qrOtp}
                  </div>
                </div>

                <Button variant="secondary" fullWidth onClick={() => setKioskOpen(true)}>
                  <Maximize2 size={14} /> Phóng to chiếu màn hình xưởng
                </Button>

                <div style={{ fontSize: 12, color: 'var(--pf-text-muted)', textAlign: 'center' }}>
                  Xác thực vị trí GPS trong bán kính ≤ 30m tại phòng {room.roomCode}.
                </div>
              </div>
            </section>

            {/* Right: Live Check-in Roster Table */}
            <section className={ui.card} style={{ overflow: 'hidden' }}>
              <div className={ui.cardHeader}>
                <div className={ui.cardTitle}>
                  Sĩ số vào ca ({checkedInCount}/{activeShift.roster.length} có mặt)
                </div>
                <Button variant="dangerSoft" size="sm" onClick={() => setCloseShiftOpen(true)}>
                  Chốt sổ kết thúc ca
                </Button>
              </div>

              <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--pf-border)' }} className={ui.rowBetween}>
                <div className={ui.row} style={{ gap: 6 }}>
                  {[
                    { id: 'ALL', label: `Tất cả (${activeShift.roster.length})` },
                    { id: 'CHECKED_IN', label: `Có mặt (${checkedInCount})` },
                    { id: 'PENDING', label: `Chưa vào (${pendingRosterCount})` },
                    { id: 'EXCUSED', label: 'Có phép' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className={cx(ui.chip, rosterFilter === f.id && ui.chipActive)}
                      style={{ minHeight: 28 }}
                      onClick={() => setRosterFilter(f.id as typeof rosterFilter)}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <input
                  type="search"
                  className={ui.input}
                  style={{ maxWidth: 220, minHeight: 32 }}
                  placeholder="Tìm sinh viên..."
                  value={rosterSearch}
                  onChange={(e) => setRosterSearch(e.target.value)}
                />
              </div>

              <div className={ui.tableRegion} role="region" tabIndex={0} aria-label="Bảng điểm danh trực tiếp">
                <table className={ui.table}>
                  <thead>
                    <tr>
                      <th>Sinh viên</th>
                      <th>Trạng thái</th>
                      <th>Giờ vào & GPS</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRoster.map((r) => {
                      const gpsWarn = typeof r.distanceMeters === 'number' && r.distanceMeters > 30;
                      return (
                        <tr key={r.id}>
                          <td data-label="Sinh viên">
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                              <Avatar name={r.fullName} size="sm" />
                              <div>
                                <div style={{ fontWeight: 500 }}>{r.fullName}</div>
                                <div style={{ fontSize: 11, color: 'var(--pf-text-muted)' }}>{r.email}</div>
                              </div>
                            </div>
                          </td>
                          <td data-label="Trạng thái">
                            <Badge
                              tone={
                                r.status === 'CHECKED_IN'
                                  ? 'success'
                                  : r.status === 'EXCUSED'
                                  ? 'warning'
                                  : 'neutral'
                              }
                              dot
                            >
                              {r.status === 'CHECKED_IN'
                                ? 'Đã có mặt'
                                : r.status === 'EXCUSED'
                                ? 'Nghỉ có phép'
                                : 'Chưa vào ca'}
                            </Badge>
                          </td>
                          <td data-label="Giờ & GPS" className="pf-mono" style={{ fontSize: 12 }}>
                            {r.status === 'CHECKED_IN' ? (
                              <span style={{ color: gpsWarn ? 'var(--pf-danger)' : 'var(--pf-text-secondary)' }}>
                                {r.checkInTime}
                                {r.distanceMeters !== undefined ? ` · ${r.distanceMeters}m` : ''}
                                {gpsWarn ? ' (Ngoài 30m)' : ''}
                              </span>
                            ) : (
                              <span style={{ color: 'var(--pf-text-faint)' }}>—</span>
                            )}
                          </td>
                          <td data-label="Thao tác" style={{ textAlign: 'right' }}>
                            {r.status === 'PENDING' ? (
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() =>
                                  manualCheckInMember(activeShift.id, r.email, 'Xác nhận trực tiếp tại phòng P407')
                                }
                              >
                                Tích có mặt
                              </Button>
                            ) : (
                              <span style={{ fontSize: 12, color: 'var(--pf-text-faint)' }}>—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        ) : (
          /* STUDENT VIEW: Balanced 2-Column — Check-in Station + Recent Attendance History */
          <div role="tabpanel" className={ui.grid2} style={{ alignItems: 'start' }}>
            {/* Left: Self Check-in Card */}
            <section className={ui.card}>
              <div className={ui.cardHeader}>
                <div className={ui.cardTitle}>
                  <UserCheck size={16} style={{ color: 'var(--pf-primary)' }} /> Xác nhận vào ca tại {room.roomCode}
                </div>
                <Badge tone="success" dot>
                  Ca 1 · 07:15 – 09:15
                </Badge>
              </div>

              <form onSubmit={handleStudentSubmit} className={ui.cardBody} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div className={cx(ui.notice, gpsDistance <= 50 || room.temporaryRoom ? ui.noticeSuccess : ui.noticeWarning)}>
                  <div className={ui.rowBetween} style={{ width: '100%' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 500 }}>
                      <MapPin size={16} />
                      {room.temporaryRoom
                        ? `Đang đổi phòng tạm (${room.temporaryRoom}) — hệ thống nới lỏng kiểm tra GPS (cách P407 ~${gpsDistance}m)`
                        : gpsDistance <= 50
                        ? `Vị trí GPS hợp lệ tại phòng ${room.roomCode} (cách ~${gpsDistance}m, chuẩn ≤ 50m)`
                        : `Vị trí cách phòng ${room.roomCode} ~${gpsDistance}m (vượt giới hạn 50m)`}
                    </span>
                    <button
                      type="button"
                      onClick={() => setGpsDistance((d) => (d <= 50 ? 118 : 14))}
                      style={{ fontSize: 12, color: 'var(--pf-primary)', fontWeight: 500 }}
                    >
                      {gpsDistance <= 50 ? 'Thử ngoài 50m' : 'Về trong phòng'}
                    </button>
                  </div>
                </div>

                <div className={ui.field}>
                  <label htmlFor="att-otp" className={ui.label}>
                    Mã 6 số trên màn hình xưởng (mã hiện tại: <strong className="pf-mono">{qrOtp}</strong>)
                  </label>
                  <input
                    id="att-otp"
                    className={cx(ui.input, 'pf-mono', Boolean(otpErr) && ui.inputInvalid)}
                    style={{ fontSize: 18, letterSpacing: '0.12em', minHeight: 46 }}
                    placeholder="000 000"
                    value={studentOtp}
                    onChange={(e) => setStudentOtp(e.target.value)}
                  />
                  {otpErr ? <span className={ui.fieldError}>{otpErr}</span> : null}
                  <span className={ui.helper}>
                    Trên điện thoại, bạn có thể dùng Zalo Mini App để quét trực tiếp mã QR nhanh hơn.
                  </span>
                </div>

                <Button type="submit" variant="primary" size="lg" fullWidth>
                  <CheckCircle2 size={16} /> Xác nhận điểm danh Ca 1
                </Button>
              </form>
            </section>

            {/* Right: Recent Attendance History (eliminates empty whitespace!) */}
            <section className={ui.card} style={{ overflow: 'hidden' }}>
              <div className={ui.cardHeader}>
                <div className={ui.cardTitle}>
                  <Clock size={16} style={{ color: 'var(--pf-text-secondary)' }} /> Lịch sử điểm danh gần đây
                </div>
              </div>
              {myAttendanceHistory.length === 0 ? (
                <EmptyState
                  icon={<Clock size={20} />}
                  title="Chưa có lượt điểm danh nào"
                  description="Sau khi xác nhận điểm danh thành công, lịch sử vào ca của bạn sẽ hiển thị tại đây."
                />
              ) : (
                <div className={ui.dividerList}>
                  {myAttendanceHistory.map((item) => (
                    <div key={item.id} className={ui.cardBodyCompact}>
                      <div className={ui.rowBetween}>
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 500 }}>{item.shiftLabel}</div>
                          <div className="pf-mono" style={{ fontSize: 12, color: 'var(--pf-text-muted)', marginTop: 2 }}>
                            {item.timestamp}
                          </div>
                        </div>
                        <Badge tone={item.onTime ? 'success' : 'warning'}>{item.locationStatus}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )
      ) : null}

      {/* TAB 2: Leave / Late Tickets Management Table (Full-Width) */}
      {activeTab === 'tickets' ? (
        <section role="tabpanel" className={ui.card} style={{ overflow: 'hidden' }}>
          <div className={ui.cardHeader}>
            <div className={ui.row} style={{ gap: 6 }}>
              {[
                { id: 'ALL', label: `Tất cả (${tickets.length})` },
                { id: 'PENDING', label: `Chờ duyệt (${pendingTicketsCount})` },
                { id: 'APPROVED', label: 'Đã duyệt' },
                { id: 'REJECTED', label: 'Từ chối' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={cx(ui.chip, ticketFilter === f.id && ui.chipActive)}
                  onClick={() => setTicketFilter(f.id as typeof ticketFilter)}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <Button variant="primary" size="sm" onClick={() => setNewTicketOpen(true)}>
              <Plus size={14} /> Tạo đơn xin phép
            </Button>
          </div>

          {filteredTickets.length === 0 ? (
            <EmptyState
              icon={<FileText size={20} />}
              title="Không có đơn xin phép nào ở trạng thái này"
              description="Đơn xin nghỉ hoặc đi muộn được duyệt sẽ bảo toàn chuỗi chuyên cần của bạn."
            />
          ) : (
            <div className={ui.tableRegion} role="region" tabIndex={0} aria-label="Bảng đơn xin phép">
              <table className={ui.table}>
                <thead>
                  <tr>
                    <th>Thành viên</th>
                    <th>Loại & Ca trực</th>
                    <th>Lý do</th>
                    <th>Trạng thái</th>
                    {isLead ? <th>Phê duyệt</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {filteredTickets.map((tk) => (
                    <tr key={tk.id}>
                      <td data-label="Thành viên">
                        <div style={{ fontWeight: 500 }}>{tk.studentName}</div>
                        <div style={{ fontSize: 11, color: 'var(--pf-text-muted)' }}>{tk.createdAt}</div>
                      </td>
                      <td data-label="Ca trực">
                        <Badge tone="neutral">{tk.type === 'LEAVE' ? 'Xin nghỉ' : 'Xin đi muộn'}</Badge>
                        <div style={{ fontSize: 12, color: 'var(--pf-text-secondary)', marginTop: 4 }}>
                          {tk.shiftLabel}
                        </div>
                      </td>
                      <td data-label="Lý do" style={{ maxWidth: 320, fontSize: 13 }}>
                        {tk.reason}
                      </td>
                      <td data-label="Trạng thái">
                        <Badge
                          tone={
                            tk.status === 'APPROVED'
                              ? 'success'
                              : tk.status === 'REJECTED'
                              ? 'danger'
                              : 'warning'
                          }
                          dot
                        >
                          {tk.status === 'APPROVED'
                            ? 'Đã duyệt có phép'
                            : tk.status === 'REJECTED'
                            ? 'Từ chối'
                            : 'Chờ duyệt'}
                        </Badge>
                      </td>
                      {isLead ? (
                        <td data-label="Phê duyệt">
                          {tk.status === 'PENDING' ? (
                            <div className={ui.row} style={{ gap: 6 }}>
                              <Button
                                variant="primary"
                                size="sm"
                                onClick={() => reviewLeaveTicket(tk.id, 'APPROVED')}
                              >
                                Duyệt
                              </Button>
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => reviewLeaveTicket(tk.id, 'REJECTED')}
                              >
                                Từ chối
                              </Button>
                            </div>
                          ) : (
                            <span style={{ fontSize: 12, color: 'var(--pf-text-faint)' }}>Đã xử lý</span>
                          )}
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      {/* Fullscreen Kiosk QR Modal */}
      <Dialog
        open={kioskOpen}
        onClose={() => setKioskOpen(false)}
        title={`Màn hình điểm danh phòng ${room.roomCode} — Ca 1 (07:15 – 09:15)`}
        size="lg"
      >
        <div style={{ textAlign: 'center', padding: '16px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
          <Badge tone="primary">Tự động đổi mã sau {qrCountdown} giây · GPS ≤ 30m</Badge>
          <div style={{ padding: 16, background: '#FFFFFF', borderRadius: 12, border: '1px solid var(--pf-border)' }}>
            <canvas ref={kioskCanvasRef} />
          </div>
          <div style={{ fontSize: 13, color: 'var(--pf-text-muted)' }}>Mã 6 số nhập tay</div>
          <div className="pf-mono" style={{ fontSize: 36, fontWeight: 700, letterSpacing: '0.1em' }}>
            {qrOtp}
          </div>
        </div>
      </Dialog>

      {/* Create Ticket Dialog */}
      <Dialog
        open={newTicketOpen}
        onClose={() => setNewTicketOpen(false)}
        title="Gửi đơn xin nghỉ / đi muộn"
        footer={
          <>
            <Button variant="secondary" onClick={() => setNewTicketOpen(false)}>
              Hủy
            </Button>
            <Button variant="primary" onClick={handleCreateTicket}>
              Gửi đơn cho Trưởng ca
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateTicket} className={ui.stack}>
          <div className={ui.field}>
            <label htmlFor="tk-shift" className={ui.label}>
              Ca trực áp dụng
            </label>
            <select
              id="tk-shift"
              className={ui.select}
              value={ticketShift}
              onChange={(e) => setTicketShift(e.target.value)}
            >
              <option value="Ca 1 · Thứ 7, 07/11 (07:15 – 09:15)">Ca 1 · Thứ 7, 07/11 (07:15 – 09:15)</option>
              <option value="Ca 4 · Thứ 7, 07/11 (14:45 – 16:45)">Ca 4 · Thứ 7, 07/11 (14:45 – 16:45)</option>
            </select>
          </div>
          <div className={ui.field}>
            <label htmlFor="tk-type" className={ui.label}>
              Loại đơn
            </label>
            <select
              id="tk-type"
              className={ui.select}
              value={ticketType}
              onChange={(e) => setTicketType(e.target.value as 'LEAVE' | 'LATE')}
            >
              <option value="LEAVE">Xin nghỉ có phép</option>
              <option value="LATE">Xin đến muộn 15 – 30 phút</option>
            </select>
          </div>
          <div className={ui.field}>
            <label htmlFor="tk-reason" className={ui.label}>
              Lý do chi tiết (tối thiểu 10 ký tự)
            </label>
            <textarea
              id="tk-reason"
              className={cx(ui.textarea, Boolean(ticketErr) && ui.inputInvalid)}
              placeholder="Nêu rõ lý do để Trưởng ca xét duyệt..."
              value={ticketReason}
              onChange={(e) => setTicketReason(e.target.value)}
            />
            {ticketErr ? <span className={ui.fieldError}>{ticketErr}</span> : null}
          </div>
        </form>
      </Dialog>

      {/* Manual Override Drawer */}
      <Drawer
        open={manualOpen}
        onClose={() => setManualOpen(false)}
        title="Điểm danh bù / thủ công (Ghi Audit Log)"
        footer={
          <>
            <Button variant="secondary" onClick={() => setManualOpen(false)}>
              Hủy
            </Button>
            <Button variant="primary" onClick={handleManualSubmit}>
              Lưu điểm danh bù
            </Button>
          </>
        }
      >
        <form onSubmit={handleManualSubmit} className={ui.stack}>
          <div className={ui.field}>
            <label htmlFor="att-m-email" className={ui.label}>
              Email sinh viên (@fpt.edu.vn)
            </label>
            <input
              id="att-m-email"
              className={ui.input}
              placeholder="vd: tamtm@fpt.edu.vn"
              value={manualEmail}
              onChange={(e) => setManualEmail(e.target.value)}
            />
          </div>
          <div className={ui.field}>
            <label htmlFor="att-m-reason" className={ui.label}>
              Lý do can thiệp thủ công (bắt buộc)
            </label>
            <textarea
              id="att-m-reason"
              className={ui.textarea}
              placeholder="Ví dụ: Thiết bị hỏng camera, sinh viên có mặt thực tế từ 07:15..."
              value={manualReason}
              onChange={(e) => setManualReason(e.target.value)}
            />
          </div>
          {manualErr ? <div className={ui.fieldError}>{manualErr}</div> : null}
        </form>
      </Drawer>

      {/* Delegate Shift Dialog */}
      <Dialog
        open={delegateOpen}
        onClose={() => setDelegateOpen(false)}
        title="Ủy quyền trực ca hôm nay"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDelegateOpen(false)}>
              Hủy
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                notify(`Đã ủy quyền điều hành ca hôm nay cho ${delegateTarget}.`);
                setDelegateOpen(false);
              }}
            >
              Xác nhận ủy quyền
            </Button>
          </>
        }
      >
        <div className={ui.field}>
          <label htmlFor="att-del" className={ui.label}>
            Chọn thành viên nhận ủy quyền tạm thời
          </label>
          <select
            id="att-del"
            className={ui.select}
            value={delegateTarget}
            onChange={(e) => setDelegateTarget(e.target.value)}
          >
            <option value="longlh@fpt.edu.vn">Lê Hoàng Long (longlh@fpt.edu.vn)</option>
            <option value="thaontp@fpt.edu.vn">Nguyễn Thị Phương Thảo (thaontp@fpt.edu.vn)</option>
            <option value="tamtm@fpt.edu.vn">Trần Minh Tâm (tamtm@fpt.edu.vn)</option>
          </select>
        </div>
      </Dialog>

      {/* Close Shift Confirm Dialog */}
      <Dialog
        open={closeShiftOpen}
        onClose={() => setCloseShiftOpen(false)}
        title="Chốt sổ kết thúc Ca 1?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCloseShiftOpen(false)}>
              Quay lại
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                closeShift(activeShift.id);
                setCloseShiftOpen(false);
              }}
            >
              Xác nhận chốt sổ
            </Button>
          </>
        }
      >
        <p style={{ fontSize: 13, color: 'var(--pf-text-secondary)' }}>
          Hiện còn <strong>{pendingRosterCount} thành viên chưa điểm danh</strong> và không có đơn nghỉ được duyệt. Sau
          khi chốt sổ, các trường hợp này sẽ được ghi nhận vắng không phép.
        </p>
      </Dialog>
    </div>
  );
};
