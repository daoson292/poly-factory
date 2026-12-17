import React, { useState } from 'react';

interface MemberQrScannerViewProps {
  onScanSuccess: (otpCode: string, lat: number, lng: number) => Promise<{ success: boolean; expAwarded?: number; message?: string }>;
  onRequestAbsence?: () => void;
}

export const MemberQrScannerView: React.FC<MemberQrScannerViewProps> = ({
  onScanSuccess,
  onRequestAbsence,
}) => {
  const [manualCode, setManualCode] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [lastFailedToken, setLastFailedToken] = useState<string | null>(null);
  const [resultMsg, setResultMsg] = useState<{ type: 'SUCCESS' | 'ERROR'; text: string } | null>(null);
  const [isCelebrating, setIsCelebrating] = useState(false);

  const handleSimulateScan = async (codeToUse: string) => {
    // 2. Chặn gửi lặp lại nếu mã token này vừa bị lỗi hết hạn
    if (codeToUse === lastFailedToken) {
      setResultMsg({
        type: 'ERROR',
        text: 'Mã QR này đã hết hạn. Đang đợi mã QR mới từ màn hình Trưởng ca...',
      });
      return;
    }

    setIsScanning(true);
    setResultMsg(null);

    // Mock geolocation: P407 is around 21.0381, 105.7468
    const lat = 21.0381;
    const lng = 105.7468;

    try {
      const res = await onScanSuccess(codeToUse, lat, lng);
      if (res.success) {
        // Haptic feedback
        if (typeof navigator !== 'undefined' && navigator.vibrate) {
          navigator.vibrate(200);
        }
        setIsCelebrating(true);
        setLastFailedToken(null);
        setResultMsg({
          type: 'SUCCESS',
          text: `🎉 Điểm danh thành công! Nhận được +${res.expAwarded || 10} EXP.`,
        });

        // Tự động tắt thông báo sau 2.5s để Zero-Click
        setTimeout(() => {
          setIsCelebrating(false);
          setResultMsg(null);
        }, 2500);
      } else {
        // Lưu lại token lỗi để không gửi trùng lặp
        setLastFailedToken(codeToUse);
        setResultMsg({
          type: 'ERROR',
          text: res.message || 'Mã QR đã hết hạn chu kỳ 10s. Giữ camera để quét mã tiếp theo...',
        });

        // Banner tự tắt sau 3s, camera vẫn giữ nguyên
        setTimeout(() => {
          setResultMsg((prev) => (prev?.type === 'ERROR' ? null : prev));
        }, 3000);
      }
    } catch (err: any) {
      setLastFailedToken(codeToUse);
      setResultMsg({
        type: 'ERROR',
        text: 'Lỗi kết nối khi quét mã điểm danh. Camera vẫn đang đợi...',
      });
      setTimeout(() => {
        setResultMsg((prev) => (prev?.type === 'ERROR' ? null : prev));
      }, 3000);
    } finally {
      setIsScanning(false);
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualCode.trim().length === 6) {
      handleSimulateScan(manualCode.trim());
      setManualCode('');
    }
  };

  return (
    <div style={{ backgroundColor: '#111827', borderRadius: '12px', border: '1px solid #1f2937', padding: '20px', textAlign: 'center' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
        <h3 style={{ margin: 0, fontSize: '17px', color: '#ffffff', fontWeight: 700 }}>Quét Mã QR Điểm Danh</h3>
        {onRequestAbsence && (
          <button
            type="button"
            onClick={onRequestAbsence}
            style={{
              padding: '4px 10px',
              fontSize: '12px',
              backgroundColor: '#1f2937',
              color: '#f59e0b',
              border: '1px solid #d97706',
              borderRadius: '6px',
              cursor: 'pointer',
              fontWeight: 600
            }}
          >
            📋 Xin nghỉ / Đi muộn
          </button>
        )}
      </div>

      <p style={{ margin: '0 0 16px 0', fontSize: '12px', color: '#9ca3af' }}>
        Thiết bị khóa 1 máy/ca · Bán kính GPS 150m · Camera quét liên tục Zero-Click
      </p>

      {/* Camera Preview Frame with continuous scanning & border reaction */}
      <div style={{
        width: '100%',
        maxWidth: '280px',
        height: '240px',
        margin: '0 auto 16px auto',
        backgroundColor: '#030712',
        border: isCelebrating
          ? '3px solid #10b981'
          : lastFailedToken
          ? '2px solid #ef4444'
          : '2px dashed #f97316',
        borderRadius: '16px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        transition: 'border-color 0.3s ease',
        overflow: 'hidden'
      }}>
        {isCelebrating && (
          <div style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: 'rgba(16, 185, 129, 0.25)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexDirection: 'column',
            color: '#34d399',
            fontWeight: 800,
            fontSize: '22px',
            animation: 'pulse 1s infinite'
          }}>
            <span>+10 EXP</span>
            <span style={{ fontSize: '14px', marginTop: 4 }}>Thành Công!</span>
          </div>
        )}

        <span style={{ fontSize: '42px', marginBottom: '6px' }}>📷</span>
        <span style={{ fontSize: '12px', color: '#9ca3af' }}>Camera Đang Mở Liên Tục</span>
        
        <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
          <button
            type="button"
            onClick={() => handleSimulateScan('842910')}
            disabled={isScanning}
            style={{
              padding: '6px 12px',
              backgroundColor: '#f97316',
              color: '#ffffff',
              border: 'none',
              borderRadius: '6px',
              fontSize: '11px',
              fontWeight: 'bold',
              cursor: 'pointer'
            }}
          >
            {isScanning ? 'Đang xác thực...' : 'Quét Mã Hợp Lệ'}
          </button>
          <button
            type="button"
            onClick={() => handleSimulateScan('111111')}
            disabled={isScanning}
            style={{
              padding: '6px 10px',
              backgroundColor: '#374151',
              color: '#d1d5db',
              border: 'none',
              borderRadius: '6px',
              fontSize: '11px',
              cursor: 'pointer'
            }}
            title="Thử nghiệm quét trúng mã hết hạn để kiểm tra Continuous Scan"
          >
            Quét Mã Hết Hạn
          </button>
        </div>
      </div>

      {resultMsg && (
        <div style={{
          backgroundColor: resultMsg.type === 'SUCCESS' ? '#064e3b' : '#451a1a',
          border: `1px solid ${resultMsg.type === 'SUCCESS' ? '#059669' : '#ef4444'}`,
          borderRadius: '8px',
          padding: '10px 14px',
          color: resultMsg.type === 'SUCCESS' ? '#6ee7b7' : '#fca5a5',
          fontSize: '12px',
          marginBottom: '16px',
          transition: 'all 0.3s ease'
        }}>
          {resultMsg.text}
        </div>
      )}

      {/* Manual Code Input fallback */}
      <div style={{ borderTop: '1px solid #1f2937', paddingTop: '14px', marginTop: '10px' }}>
        <div style={{ fontSize: '11px', color: '#9ca3af', marginBottom: '8px' }}>
          Hoặc nhập mã TOTP 6 số từ màn hình Trưởng ca:
        </div>
        <form onSubmit={handleManualSubmit} style={{ display: 'flex', justifyContent: 'center', gap: '8px', maxWidth: '280px', margin: '0 auto' }}>
          <input
            type="text"
            maxLength={6}
            placeholder="842910"
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            style={{
              width: '120px',
              padding: '6px 10px',
              backgroundColor: '#1f2937',
              border: '1px solid #374151',
              borderRadius: '6px',
              color: '#ffffff',
              fontSize: '14px',
              textAlign: 'center',
              letterSpacing: '2px',
              fontWeight: 'bold'
            }}
          />
          <button
            type="submit"
            style={{
              padding: '6px 12px',
              backgroundColor: '#374151',
              color: '#ffffff',
              border: 'none',
              borderRadius: '6px',
              fontSize: '12px',
              cursor: 'pointer'
            }}
          >
            Xác nhận
          </button>
        </form>
      </div>
    </div>
  );
};

export default MemberQrScannerView;
