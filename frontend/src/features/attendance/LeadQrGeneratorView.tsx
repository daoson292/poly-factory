import React, { useState, useEffect, useMemo } from 'react';
import QRCode from 'qrcode';
import { AttendanceRecord } from '../../types';

export interface UnattendedMember {
  id: string;
  fullName: string;
  email: string;
  avatarUrl?: string;
  hasPendingTicket?: boolean;
  ticketReason?: string;
}

export interface LeadQrGeneratorViewProps {
  shiftNumber: number;
  records: AttendanceRecord[];
  unattendedMembers?: UnattendedMember[];
  onDelegateShift: () => void;
  onManualOldShiftCheckIn?: () => void;
  onManualCheckIn: (userEmail: string, isWalkIn?: boolean) => void;
  onApproveTicket?: (memberId: string) => void;
}

export const LeadQrGeneratorView: React.FC<LeadQrGeneratorViewProps> = ({
  shiftNumber,
  records,
  unattendedMembers = [
    { id: 'u1', fullName: 'Trần Văn An', email: 'antv@fpt.edu.vn', hasPendingTicket: true, ticketReason: 'Trùng lịch học GDQP' },
    { id: 'u2', fullName: 'Nguyễn Thị Bình', email: 'binhnt@fpt.edu.vn', hasPendingTicket: false },
    { id: 'u3', fullName: 'Đỗ Minh Cường', email: 'cuongdm@fpt.edu.vn', hasPendingTicket: false },
  ],
  onDelegateShift,
  onManualOldShiftCheckIn,
  onManualCheckIn,
  onApproveTicket,
}) => {
  const [cycleSeconds, setCycleSeconds] = useState<10 | 20 | 30>(20);
  const [timeLeft, setTimeLeft] = useState<number>(20);
  const [currentOtpCode, setCurrentOtpCode] = useState<string>('842910');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  useEffect(() => {
    // Generate actual 2D scannable QR Code image
    const payload = JSON.stringify({
      app: 'PolyFactory',
      shift: shiftNumber,
      code: currentOtpCode,
      exp: 10,
      ts: Date.now(),
    });

    QRCode.toDataURL(payload, {
      width: 220,
      margin: 1,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => setQrDataUrl(url))
      .catch((err) => console.error('Failed to generate QR code', err));
  }, [shiftNumber, currentOtpCode]);

  // Realtime Log Tabs & Search
  const [logTab, setLogTab] = useState<'ATTENDED' | 'UNATTENDED'>('ATTENDED');
  const [searchQuery, setSearchQuery] = useState('');
  const [showWalkInInput, setShowWalkInInput] = useState(false);
  const [walkInEmail, setWalkInEmail] = useState('');

  useEffect(() => {
    setTimeLeft(cycleSeconds);
    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setCurrentOtpCode(Math.floor(100000 + Math.random() * 900000).toString());
          return cycleSeconds;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [cycleSeconds]);

  const progressPercent = (timeLeft / cycleSeconds) * 100;

  // Filtered lists
  const filteredRecords = useMemo(() => {
    if (!searchQuery.trim()) return records;
    const q = searchQuery.toLowerCase();
    return records.filter(
      (r) => r.userName.toLowerCase().includes(q) || r.userEmail.toLowerCase().includes(q)
    );
  }, [records, searchQuery]);

  const filteredUnattended = useMemo(() => {
    if (!searchQuery.trim()) return unattendedMembers;
    const q = searchQuery.toLowerCase();
    return unattendedMembers.filter(
      (u) => u.fullName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
    );
  }, [unattendedMembers, searchQuery]);

  const handleAddWalkIn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!walkInEmail.trim()) return;
    onManualCheckIn(walkInEmail.trim(), true);
    setWalkInEmail('');
    setShowWalkInInput(false);
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px' }}>
      {/* QR Display Panel */}
      <div style={{ backgroundColor: '#111827', border: '1px solid #1f2937', borderRadius: '12px', padding: '24px', textAlign: 'center' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '8px' }}>
          <span style={{ fontSize: '15px', fontWeight: 'bold', color: '#f97316' }}>MÃ QR ĐIỂM DANH CA {shiftNumber}</span>
          <div style={{ display: 'flex', gap: '8px' }}>
            {onManualOldShiftCheckIn && (
              <button
                type="button"
                onClick={onManualOldShiftCheckIn}
                style={{ padding: '6px 12px', fontSize: '12px', backgroundColor: '#1f2937', color: '#38bdf8', border: '1px solid #0284c7', borderRadius: '6px', cursor: 'pointer', fontWeight: 600 }}
              >
                📝 Bù ca cũ
              </button>
            )}
            <button
              type="button"
              onClick={onDelegateShift}
              style={{ padding: '6px 12px', fontSize: '12px', backgroundColor: '#374151', color: '#fbbf24', border: '1px solid #d97706', borderRadius: '6px', cursor: 'pointer', fontWeight: 600 }}
            >
              🤝 Ủy quyền trực
            </button>
          </div>
        </div>

        {/* Cycle selector */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', marginBottom: '16px' }}>
          {[10, 20, 30].map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => setCycleSeconds(sec as 10 | 20 | 30)}
              style={{
                padding: '4px 10px',
                borderRadius: '6px',
                border: 'none',
                backgroundColor: cycleSeconds === sec ? '#f97316' : '#1e293b',
                color: '#ffffff',
                fontSize: '12px',
                cursor: 'pointer'
              }}
            >
              Chu kỳ {sec}s
            </button>
          ))}
        </div>

        {/* QR Code Canvas Box */}
        <div style={{
          width: '240px',
          height: '240px',
          margin: '0 auto',
          backgroundColor: '#ffffff',
          borderRadius: '12px',
          padding: '12px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 4px 14px rgba(0,0,0,0.4)'
        }}>
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`Mã QR Điểm Danh Ca ${shiftNumber}`}
              style={{
                width: '185px',
                height: '185px',
                display: 'block',
                borderRadius: '6px'
              }}
            />
          ) : (
            <div style={{
              width: '185px',
              height: '185px',
              backgroundColor: '#f3f4f6',
              borderRadius: '6px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#6b7280',
              fontSize: '12px'
            }}>
              Đang tạo mã QR...
            </div>
          )}
          <div style={{ color: '#0f172a', fontSize: '12px', marginTop: '4px', fontWeight: 'bold' }}>
            MÃ TOTP: <span style={{ color: '#ea580c', letterSpacing: '1px' }}>{currentOtpCode}</span>
          </div>
        </div>

        {/* Progress bar */}
        <div style={{ width: '240px', height: '6px', backgroundColor: '#374151', borderRadius: '3px', margin: '16px auto 8px auto', overflow: 'hidden' }}>
          <div style={{ width: `${progressPercent}%`, height: '100%', backgroundColor: '#f97316', transition: 'width 1s linear' }} />
        </div>
        <div style={{ fontSize: '12px', color: '#9ca3af' }}>Đổi mã sau: {timeLeft}s</div>
      </div>

      {/* Attendance Realtime Log Panel with 2 Tabs & Inline Actions */}
      <div style={{ backgroundColor: '#111827', border: '1px solid #1f2937', borderRadius: '12px', padding: '24px', display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 'bold', color: '#ffffff' }}>
            Điểm Danh Realtime
          </h3>
          <button
            type="button"
            onClick={() => setShowWalkInInput(!showWalkInInput)}
            style={{
              padding: '4px 10px',
              fontSize: '11px',
              fontWeight: 600,
              backgroundColor: '#065f46',
              color: '#34d399',
              border: '1px solid #059669',
              borderRadius: '6px',
              cursor: 'pointer'
            }}
          >
            + Thêm Walk-in
          </button>
        </div>

        {/* Quick Search */}
        <div style={{ marginBottom: '12px' }}>
          <input
            type="text"
            placeholder="🔍 Tìm nhanh Tên / MSSV / Email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              padding: '8px 12px',
              backgroundColor: '#1f2937',
              border: '1px solid #374151',
              borderRadius: '6px',
              color: '#ffffff',
              fontSize: '12px',
              boxSizing: 'border-box'
            }}
          />
        </div>

        {/* Inline Walk-in Form */}
        {showWalkInInput && (
          <form onSubmit={handleAddWalkIn} style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
            <input
              type="text"
              placeholder="Email hoặc Tên thành viên ngoài lịch..."
              value={walkInEmail}
              onChange={(e) => setWalkInEmail(e.target.value)}
              style={{
                flex: 1,
                padding: '6px 10px',
                backgroundColor: '#0f172a',
                border: '1px solid #059669',
                borderRadius: '6px',
                color: '#ffffff',
                fontSize: '12px'
              }}
              autoFocus
            />
            <button
              type="submit"
              style={{
                padding: '6px 12px',
                backgroundColor: '#10b981',
                color: '#ffffff',
                border: 'none',
                borderRadius: '6px',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              Vào ca
            </button>
          </form>
        )}

        {/* 2 Tabs: Đã vào ca / Chưa vào ca */}
        <div style={{ display: 'flex', gap: '8px', borderBottom: '1px solid #374151', paddingBottom: '8px', marginBottom: '12px' }}>
          <button
            type="button"
            onClick={() => setLogTab('ATTENDED')}
            style={{
              padding: '6px 14px',
              borderRadius: '6px',
              border: 'none',
              backgroundColor: logTab === 'ATTENDED' ? '#f97316' : '#1f2937',
              color: '#ffffff',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            Đã vào ca ({records.length})
          </button>
          <button
            type="button"
            onClick={() => setLogTab('UNATTENDED')}
            style={{
              padding: '6px 14px',
              borderRadius: '6px',
              border: 'none',
              backgroundColor: logTab === 'UNATTENDED' ? '#ef4444' : '#1f2937',
              color: '#ffffff',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            Chưa vào ca ({unattendedMembers.length})
          </button>
        </div>

        {/* Tab Content */}
        <div style={{ flex: 1, maxHeight: '300px', overflowY: 'auto' }}>
          {logTab === 'ATTENDED' ? (
            filteredRecords.length === 0 ? (
              <div style={{ textAlign: 'center', color: '#6b7280', padding: '30px 0', fontSize: '13px' }}>
                Chưa có thành viên quét mã trong ca này.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {filteredRecords.map((rec) => (
                  <div
                    key={rec.id}
                    style={{
                      backgroundColor: '#1f2937',
                      padding: '10px 14px',
                      borderRadius: '8px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: '13px'
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: '600', color: '#ffffff' }}>{rec.userName}</div>
                      <div style={{ fontSize: '11px', color: '#9ca3af' }}>{rec.userEmail} • {rec.checkInTime}</div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      {rec.isWalkIn && <span style={{ fontSize: '10px', backgroundColor: '#374151', color: '#d1d5db', padding: '2px 6px', borderRadius: '4px' }}>WALK-IN</span>}
                      {rec.isGpsValid ? (
                        <span title={`Hợp lệ (${rec.distanceMeters}m)`} style={{ color: '#10b981', fontSize: '16px' }}>🟢</span>
                      ) : (
                        <span title={`Ngoài bán kính (${rec.distanceMeters}m)`} style={{ color: '#ef4444', fontSize: '16px' }}>🔴</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : (
            filteredUnattended.length === 0 ? (
              <div style={{ textAlign: 'center', color: '#10b981', padding: '30px 0', fontSize: '13px' }}>
                🎉 Tất cả thành viên trong ca đã có mặt đầy đủ!
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {filteredUnattended.map((m) => (
                  <div
                    key={m.id}
                    style={{
                      backgroundColor: '#1f2937',
                      padding: '10px 14px',
                      borderRadius: '8px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: '13px'
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: '600', color: '#ffffff' }}>{m.fullName}</div>
                      <div style={{ fontSize: '11px', color: '#9ca3af' }}>
                        {m.email}
                        {m.hasPendingTicket && (
                          <span style={{ marginLeft: 6, color: '#f59e0b', fontWeight: 600 }}>
                            • [Đơn: {m.ticketReason}]
                          </span>
                        )}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      {m.hasPendingTicket && (
                        <button
                          type="button"
                          onClick={() => onApproveTicket?.(m.id)}
                          style={{
                            padding: '4px 8px',
                            fontSize: '11px',
                            backgroundColor: '#0284c7',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '4px',
                            fontWeight: 600,
                            cursor: 'pointer'
                          }}
                        >
                          Duyệt đơn
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onManualCheckIn(m.email, false)}
                        style={{
                          padding: '4px 8px',
                          fontSize: '11px',
                          backgroundColor: '#10b981',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: '4px',
                          fontWeight: 600,
                          cursor: 'pointer'
                        }}
                        title="Tích có mặt tại chỗ (không tính EXP sự kiện)"
                      >
                        Tích có mặt (+0 EXP)
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
};

export default LeadQrGeneratorView;
