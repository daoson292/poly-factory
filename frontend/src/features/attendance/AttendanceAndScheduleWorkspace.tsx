import React, { useState, useEffect } from 'react';
import { UserProfile, ShiftSchedule, AttendanceRecord } from '../../types';
import { WeeklyShiftGrid, ShiftScheduleItem } from '../schedule/WeeklyShiftGrid';
import { LeadQrGeneratorView, UnattendedMember } from './LeadQrGeneratorView';
import { MemberQrScannerView } from './MemberQrScannerView';
import { DelegateShiftModal } from './DelegateShiftModal';
import { Drawer } from '@/ui/Drawer';
import { Button } from '@/ui/Button';
import { useToast } from '@/ui/Toast';

export interface AttendanceAndScheduleWorkspaceProps {
  currentUser: UserProfile;
  shifts: ShiftSchedule[];
  attendanceRecords: AttendanceRecord[];
  onRegisterShift?: (shiftId: string) => Promise<boolean | void> | void;
  onCancelShift?: (shiftId: string) => Promise<boolean | void> | void;
  onCopyLastWeek?: () => void;
  onManualCheckInRecord?: (email: string, isWalkIn?: boolean) => void;
  onDelegateShiftConfirm?: (delegateUserId: string) => void;
  currentDateStr?: string;
}

export const AttendanceAndScheduleWorkspace: React.FC<AttendanceAndScheduleWorkspaceProps> = ({
  currentUser,
  shifts,
  attendanceRecords,
  onRegisterShift,
  onCancelShift,
  onCopyLastWeek,
  onManualCheckInRecord,
  onDelegateShiftConfirm,
  currentDateStr = '2026-11-07',
}) => {
  const toast = useToast();

  // Screen width for PWA / Mobile tab layout
  const [isMobile, setIsMobile] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth < 1024;
    }
    return false;
  });

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 1024);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Mobile active tab: 1 = "Lịch tuần 6 ca", 2 = "Ca hiện tại & QR"
  const [mobileTab, setMobileTab] = useState<'SCHEDULE' | 'ATTENDANCE'>('ATTENDANCE');

  // Permission check: Is Team Lead, Mentor or Developer
  const isLead =
    currentUser.role === 'TEAM_LEAD' ||
    currentUser.role === 'MENTOR' ||
    currentUser.role === 'DEVELOPER';
  // Mode toggle for Lead: 'LEAD_PANEL' vs 'MY_QR'
  const [leadMode, setLeadMode] = useState<'LEAD_PANEL' | 'MY_QR'>('LEAD_PANEL');

  // Drawers state
  const [absenceDrawerShift, setAbsenceDrawerShift] = useState<ShiftScheduleItem | null>(null);
  const [absenceReason, setAbsenceReason] = useState('Trùng lịch thi/học');
  const [absenceNote, setAbsenceNote] = useState('');

  const [rosterDrawerShift, setRosterDrawerShift] = useState<ShiftScheduleItem | null>(null);
  const [isOldShiftDrawerOpen, setIsOldShiftDrawerOpen] = useState(false);
  const [oldShiftDate, setOldShiftDate] = useState('2026-11-06');
  const [oldShiftNum, setOldShiftNum] = useState(1);
  const [oldShiftEmail, setOldShiftEmail] = useState('');
  const [oldShiftReason, setOldShiftReason] = useState('');

  const [isDelegateModalOpen, setIsDelegateModalOpen] = useState(false);

  // Local state for unattended members list in current shift
  const [unattendedList, setUnattendedList] = useState<UnattendedMember[]>([
    { id: 'u1', fullName: 'Trần Văn An', email: 'antv@fpt.edu.vn', hasPendingTicket: true, ticketReason: 'Trùng lịch học GDQP' },
    { id: 'u2', fullName: 'Nguyễn Thị Bình', email: 'binhnt@fpt.edu.vn', hasPendingTicket: false },
    { id: 'u3', fullName: 'Đỗ Minh Cường', email: 'cuongdm@fpt.edu.vn', hasPendingTicket: false },
  ]);

  // Handle manual check in from lead board
  const handleLeadManualCheckIn = (email: string, isWalkIn = false) => {
    // Remove from unattended if existing
    setUnattendedList((prev) => prev.filter((m) => m.email !== email));
    if (onManualCheckInRecord) {
      onManualCheckInRecord(email, isWalkIn);
    }
    toast.success(
      isWalkIn
        ? `Đã thêm thành viên ngoài lịch (${email}) vào ca.`
        : `Đã tích có mặt cho ${email} (+0 EXP).`
    );
  };

  // Handle ticket approval
  const handleApproveTicket = (memberId: string) => {
    const member = unattendedList.find((m) => m.id === memberId);
    setUnattendedList((prev) => prev.filter((m) => m.id !== memberId));
    toast.success(`Đã duyệt đơn nghỉ phép có lý do cho ${member?.fullName || 'thành viên'}.`);
  };

  // Submit absence ticket
  const handleSubmitAbsenceTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!absenceDrawerShift) return;
    toast.success(
      `Đã gửi đơn xin nghỉ Ca ${absenceDrawerShift.shiftNumber} (${absenceDrawerShift.workDate}) cho Trưởng ca duyệt!`
    );
    // Zero-click: auto close drawer
    setAbsenceDrawerShift(null);
    setAbsenceNote('');
  };

  // Submit old shift manual check in
  const handleSubmitOldShift = (e: React.FormEvent) => {
    e.preventDefault();
    if (!oldShiftEmail.trim() || !oldShiftReason.trim()) {
      toast.error('Vui lòng nhập đầy đủ Email và Lý do điểm danh bù.');
      return;
    }
    toast.success(`Đã ghi nhận điểm danh bù Ca ${oldShiftNum} (${oldShiftDate}) cho ${oldShiftEmail}.`);
    setIsOldShiftDrawerOpen(false);
    setOldShiftEmail('');
    setOldShiftReason('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Mobile PWA Segmented Tab Bar (<1024px) */}
      {isMobile && (
        <div
          style={{
            display: 'flex',
            backgroundColor: '#111827',
            padding: '4px',
            borderRadius: '10px',
            border: '1px solid #1f2937',
            gap: '6px',
          }}
        >
          <button
            type="button"
            onClick={() => setMobileTab('ATTENDANCE')}
            style={{
              flex: 1,
              padding: '10px',
              borderRadius: '8px',
              border: 'none',
              backgroundColor: mobileTab === 'ATTENDANCE' ? '#f97316' : 'transparent',
              color: '#ffffff',
              fontWeight: 700,
              fontSize: '13px',
              cursor: 'pointer',
              transition: 'background-color 0.2s',
            }}
          >
            {isLead ? '👑 Ca hiện tại & QR Lead' : '📷 Điểm danh QR của tôi'}
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('SCHEDULE')}
            style={{
              flex: 1,
              padding: '10px',
              borderRadius: '8px',
              border: 'none',
              backgroundColor: mobileTab === 'SCHEDULE' ? '#f97316' : 'transparent',
              color: '#ffffff',
              fontWeight: 700,
              fontSize: '13px',
              cursor: 'pointer',
              transition: 'background-color 0.2s',
            }}
          >
            📅 Lịch tuần 6 ca
          </button>
        </div>
      )}

      {/* Main Content Layout */}
      {/* Desktop (≥1024px): 2-Column All-in-One Grid */}
      {/* Mobile (<1024px): Single Column displaying active tab */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isMobile ? '1fr' : '1.15fr 1fr',
          gap: '24px',
          alignItems: 'start',
        }}
      >
        {/* Column 1: Weekly Shift Grid */}
        {(!isMobile || mobileTab === 'SCHEDULE') && (
          <div style={{ minWidth: 0 }}>
            <WeeklyShiftGrid
              shifts={shifts as ShiftScheduleItem[]}
              onRegisterShift={onRegisterShift}
              onCancelShift={onCancelShift}
              onCopyLastWeek={onCopyLastWeek}
              currentDateStr={currentDateStr}
              onRequestAbsenceTicket={(shift) => setAbsenceDrawerShift(shift)}
              onOpenRoster={(shift) => setRosterDrawerShift(shift)}
            />
          </div>
        )}

        {/* Column 2: Current Shift & QR Panel (Role Adaptive) */}
        {(!isMobile || mobileTab === 'ATTENDANCE') && (
          <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* If user is Team Lead / Mentor: Mode Switcher */}
            {isLead && (
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  backgroundColor: '#111827',
                  padding: '8px 16px',
                  borderRadius: '10px',
                  border: '1px solid #1f2937',
                }}
              >
                <span style={{ fontSize: '13px', fontWeight: 600, color: '#9ca3af' }}>
                  Chế độ hiển thị:
                </span>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    type="button"
                    onClick={() => setLeadMode('LEAD_PANEL')}
                    style={{
                      padding: '4px 12px',
                      borderRadius: '6px',
                      border: 'none',
                      backgroundColor: leadMode === 'LEAD_PANEL' ? '#f97316' : '#1f2937',
                      color: '#ffffff',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    👑 Bảng Trưởng Ca
                  </button>
                  <button
                    type="button"
                    onClick={() => setLeadMode('MY_QR')}
                    style={{
                      padding: '4px 12px',
                      borderRadius: '6px',
                      border: 'none',
                      backgroundColor: leadMode === 'MY_QR' ? '#38bdf8' : '#1f2937',
                      color: '#ffffff',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                    title="Dùng khi Mentor mở phiên họp và Lead cần quét QR nhận EXP"
                  >
                    📷 Quét QR của tôi
                  </button>
                </div>
              </div>
            )}

            {/* Render Lead Panel or Member Scanner based on role & mode */}
            {isLead && leadMode === 'LEAD_PANEL' ? (
              <LeadQrGeneratorView
                shiftNumber={1}
                records={attendanceRecords}
                unattendedMembers={unattendedList}
                onDelegateShift={() => setIsDelegateModalOpen(true)}
                onManualOldShiftCheckIn={() => setIsOldShiftDrawerOpen(true)}
                onManualCheckIn={handleLeadManualCheckIn}
                onApproveTicket={handleApproveTicket}
              />
            ) : (
              <MemberQrScannerView
                onScanSuccess={async (otp, lat, lng) => {
                  if (otp === '111111') {
                    return { success: false, message: 'Mã QR đã hết hạn chu kỳ 10s.' };
                  }
                  // Normal check in success
                  if (onManualCheckInRecord) {
                    onManualCheckInRecord(currentUser.email, false);
                  }
                  return { success: true, expAwarded: 10 };
                }}
                onRequestAbsence={() => {
                  // Find nearest registered shift today or use default
                  const todayShift = shifts.find((s) => s.isRegistered) || shifts[0];
                  if (todayShift) {
                    setAbsenceDrawerShift(todayShift as ShiftScheduleItem);
                  }
                }}
              />
            )}
          </div>
        )}
      </div>

      {/* Slide Drawer 1: Absence Ticket Drawer (Khi ca < 2h hoặc ca triệu tập) */}
      <Drawer
        open={Boolean(absenceDrawerShift)}
        onClose={() => setAbsenceDrawerShift(null)}
        title={
          absenceDrawerShift
            ? `Đơn Xin Nghỉ / Đi Muộn - Ca ${absenceDrawerShift.shiftNumber}`
            : 'Đơn Xin Nghỉ'
        }
      >
        {absenceDrawerShift && (
          <form onSubmit={handleSubmitAbsenceTicket} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ backgroundColor: '#1f2937', padding: '12px', borderRadius: '8px', fontSize: '13px' }}>
              <div style={{ color: '#9ca3af', marginBottom: 4 }}>Thông tin ca trực:</div>
              <div style={{ fontWeight: 700, color: '#ffffff' }}>
                Ca {absenceDrawerShift.shiftNumber} ({absenceDrawerShift.startTime} – {absenceDrawerShift.endTime})
              </div>
              <div style={{ color: '#f59e0b', fontSize: '12px', marginTop: 4 }}>
                Ngày: {absenceDrawerShift.workDate}
                {absenceDrawerShift.isAssigned && ' · [Ca triệu tập bắt buộc]'}
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#d1d5db', marginBottom: 6 }}>
                Lý do xin nghỉ / đi muộn:
              </label>
              <select
                value={absenceReason}
                onChange={(e) => setAbsenceReason(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  backgroundColor: '#1f2937',
                  border: '1px solid #374151',
                  borderRadius: '6px',
                  color: '#ffffff',
                  fontSize: '13px'
                }}
              >
                <option value="Trùng lịch thi/học">Trùng lịch thi / học trên trường</option>
                <option value="Ốm đau đột xuất">Ốm đau / lý do sức khỏe</option>
                <option value="Việc gia đình">Việc gia đình đột xuất</option>
                <option value="Đi muộn 15-30p">Xin phép đi muộn 15 - 30 phút</option>
                <option value="Khác">Lý do khác</option>
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#d1d5db', marginBottom: 6 }}>
                Ghi chú chi tiết:
              </label>
              <textarea
                rows={3}
                placeholder="Nhập lý do cụ thể gửi Trưởng ca..."
                value={absenceNote}
                onChange={(e) => setAbsenceNote(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  backgroundColor: '#1f2937',
                  border: '1px solid #374151',
                  borderRadius: '6px',
                  color: '#ffffff',
                  fontSize: '13px',
                  resize: 'vertical',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '12px' }}>
              <Button type="button" variant="secondary" onClick={() => setAbsenceDrawerShift(null)}>
                Hủy
              </Button>
              <Button type="submit" variant="primary">
                Gửi Đơn Xin Nghỉ
              </Button>
            </div>
          </form>
        )}
      </Drawer>

      {/* Slide Drawer 2: Shift Roster Drawer (Xem danh sách thành viên cùng trực) */}
      <Drawer
        open={Boolean(rosterDrawerShift)}
        onClose={() => setRosterDrawerShift(null)}
        title={rosterDrawerShift ? `Danh Sách Thành Viên - Ca ${rosterDrawerShift.shiftNumber}` : 'Danh Sách Ca'}
      >
        {rosterDrawerShift && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ fontSize: '13px', color: '#9ca3af' }}>
              Ngày: <strong>{rosterDrawerShift.workDate}</strong> · Thời gian: <strong>{rosterDrawerShift.startTime} - {rosterDrawerShift.endTime}</strong>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {[
                { name: 'Lê Hoàng Long', role: 'Team Lead', status: 'Đã điểm danh', isLead: true },
                { name: 'Trần Văn An', role: 'Member', status: 'Chưa vào ca' },
                { name: 'Nguyễn Thị Bình', role: 'Member', status: 'Đã điểm danh' },
              ].map((m, idx) => (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    backgroundColor: '#1f2937',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    fontSize: '13px',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, color: '#ffffff' }}>
                      {m.name} {m.isLead && <span style={{ color: '#f59e0b', fontSize: 11 }}>👑 Trưởng ca</span>}
                    </div>
                    <div style={{ fontSize: '11px', color: '#9ca3af' }}>{m.role}</div>
                  </div>
                  <span style={{ fontSize: '11px', color: m.status === 'Đã điểm danh' ? '#10b981' : '#f59e0b' }}>
                    {m.status}
                  </span>
                </div>
              ))}
            </div>

            {isLead && (
              <div style={{ borderTop: '1px solid #374151', paddingTop: '16px', marginTop: '8px' }}>
                <Button
                  variant="secondary"
                  style={{ width: '100%' }}
                  onClick={() => {
                    toast.info(`Mở danh bạ để triệu tập thêm thành viên vào Ca ${rosterDrawerShift.shiftNumber}`);
                  }}
                >
                  + Triệu tập thêm thành viên vào ca
                </Button>
              </div>
            )}
          </div>
        )}
      </Drawer>

      {/* Slide Drawer 3: Manual Old Shift Check-in */}
      <Drawer
        open={isOldShiftDrawerOpen}
        onClose={() => setIsOldShiftDrawerOpen(false)}
        title="Điểm Danh Bù Ca Cũ"
      >
        <form onSubmit={handleSubmitOldShift} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#d1d5db', marginBottom: 6 }}>
              Ngày ca cũ:
            </label>
            <input
              type="date"
              value={oldShiftDate}
              onChange={(e) => setOldShiftDate(e.target.value)}
              style={{
                width: '100%',
                padding: '8px 12px',
                backgroundColor: '#1f2937',
                border: '1px solid #374151',
                borderRadius: '6px',
                color: '#ffffff',
                fontSize: '13px',
                boxSizing: 'border-box'
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#d1d5db', marginBottom: 6 }}>
              Số ca (1 - 6):
            </label>
            <select
              value={oldShiftNum}
              onChange={(e) => setOldShiftNum(Number(e.target.value))}
              style={{
                width: '100%',
                padding: '8px 12px',
                backgroundColor: '#1f2937',
                border: '1px solid #374151',
                borderRadius: '6px',
                color: '#ffffff',
                fontSize: '13px'
              }}
            >
              {[1, 2, 3, 4, 5, 6].map((num) => (
                <option key={num} value={num}>
                  Ca {num}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#d1d5db', marginBottom: 6 }}>
              Email / MSSV thành viên cần bù:
            </label>
            <input
              type="text"
              placeholder="vd: longlh@fpt.edu.vn"
              value={oldShiftEmail}
              onChange={(e) => setOldShiftEmail(e.target.value)}
              style={{
                width: '100%',
                padding: '8px 12px',
                backgroundColor: '#1f2937',
                border: '1px solid #374151',
                borderRadius: '6px',
                color: '#ffffff',
                fontSize: '13px',
                boxSizing: 'border-box'
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#d1d5db', marginBottom: 6 }}>
              Lý do điểm danh bù (bắt buộc):
            </label>
            <textarea
              rows={3}
              placeholder="vd: Camera hỏng, bạn đã có mặt thực tế từ 7h30..."
              value={oldShiftReason}
              onChange={(e) => setOldShiftReason(e.target.value)}
              style={{
                width: '100%',
                padding: '8px 12px',
                backgroundColor: '#1f2937',
                border: '1px solid #374151',
                borderRadius: '6px',
                color: '#ffffff',
                fontSize: '13px',
                resize: 'vertical',
                boxSizing: 'border-box'
              }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '12px' }}>
            <Button type="button" variant="secondary" onClick={() => setIsOldShiftDrawerOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="primary">
              Lưu Điểm Danh Bù
            </Button>
          </div>
        </form>
      </Drawer>

      {/* Delegate Shift Modal */}
      <DelegateShiftModal
        isOpen={isDelegateModalOpen}
        onClose={() => setIsDelegateModalOpen(false)}
        onConfirmDelegate={async (targetMemberEmail: string) => {
          onDelegateShiftConfirm?.(targetMemberEmail);
          toast.success(`Đã ủy quyền trực ca cho ${targetMemberEmail}.`);
          return true;
        }}
      />
    </div>
  );
};

export default AttendanceAndScheduleWorkspace;
