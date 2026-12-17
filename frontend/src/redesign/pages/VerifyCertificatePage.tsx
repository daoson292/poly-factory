import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Copy, Printer, Search, XCircle } from 'lucide-react';
import { useRouter } from '../router/RouterContext';
import { useAppStore } from '../store/AppStoreContext';
import { CertificateRecord } from '../store/types';
import { Badge, Button, cx } from '../components/Primitives';
import ui from '../styles/ui.module.css';

export const VerifyCertificatePage: React.FC<{ initialCode?: string }> = ({ initialCode }) => {
  const { navigate } = useRouter();
  const { certificates, verifyCertificateByCode, isAuthenticated, notify } = useAppStore();
  const [inputCode, setInputCode] = useState(initialCode || 'PF-CERT-2026-0001');
  const [activeCode, setActiveCode] = useState(initialCode || 'PF-CERT-2026-0001');
  const [fetchedRecord, setFetchedRecord] = useState<CertificateRecord | null>(null);

  useEffect(() => {
    let cancelled = false;
    verifyCertificateByCode(activeCode).then((res) => {
      if (!cancelled) setFetchedRecord(res);
    });
    return () => {
      cancelled = true;
    };
  }, [activeCode, verifyCertificateByCode]);

  const record =
    fetchedRecord || certificates.find((c) => c.code.toLowerCase() === activeCode.trim().toLowerCase());

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputCode.trim();
    if (!trimmed) return;
    setActiveCode(trimmed);
    navigate(`/verify/${encodeURIComponent(trimmed)}`, { replace: true });
  };

  const handleCopy = () => {
    const link = `${window.location.origin}/verify/${activeCode}`;
    navigator.clipboard?.writeText(link).catch(() => {});
    notify('Đã sao chép đường link xác minh chứng chỉ.');
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--pf-bg)', paddingBottom: 48 }}>
      {/* Minimal public header */}
      <header
        data-no-print="true"
        style={{
          background: 'var(--pf-surface)',
          borderBottom: '1px solid var(--pf-border)',
          padding: '12px 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div className={ui.row}>
          <span
            style={{
              width: 30,
              height: 30,
              borderRadius: 7,
              background: 'var(--pf-primary)',
              color: 'var(--pf-on-primary)',
              fontWeight: 700,
              fontSize: 12,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            PF
          </span>
          <strong style={{ fontSize: 14 }}>PolyFactory · Xác minh Chứng chỉ số</strong>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => navigate(isAuthenticated ? '/today' : '/login')}
        >
          {isAuthenticated ? '← Về không gian làm việc' : 'Đăng nhập hệ thống'}
        </Button>
      </header>

      <div style={{ maxWidth: 720, margin: '32px auto 0', padding: '0 16px' }} className={ui.stack}>
        {/* Search bar */}
        <form onSubmit={handleSearch} className={ui.card} style={{ padding: 16 }} data-no-print="true">
          <div className={ui.row}>
            <input
              type="text"
              className={ui.input}
              style={{ flex: 1, minWidth: 200 }}
              placeholder="Nhập mã chứng chỉ (vd: PF-CERT-2026-0001)"
              value={inputCode}
              onChange={(e) => setInputCode(e.target.value)}
            />
            <Button type="submit" variant="primary">
              <Search size={15} /> Tra cứu
            </Button>
          </div>
        </form>

        {record ? (
          <article className={ui.card} style={{ padding: 28 }}>
            <div className={ui.rowBetween} style={{ marginBottom: 20 }}>
              <Badge tone="success">
                <CheckCircle2 size={14} /> Chứng chỉ hợp lệ · Đã xác thực bởi Xưởng P407
              </Badge>
              <span className="pf-mono" style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>
                {record.code}
              </span>
            </div>

            <div style={{ borderTop: '1px solid var(--pf-border)', borderBottom: '1px solid var(--pf-border)', padding: '24px 0', marginBottom: 20 }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: 'var(--pf-primary)', fontSize: 12, fontWeight: 600, marginBottom: 10 }}>
                <Award size={16} /> CHỨNG CHỈ HOÀN THÀNH DỰ ÁN THỰC CHIẾN
              </div>
              <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 6 }}>{record.recipientName}</h1>
              <div style={{ fontSize: 13, color: 'var(--pf-text-muted)', marginBottom: 18 }}>
                {record.recipientEmail}
              </div>

              <div className={ui.grid2}>
                <div>
                  <div style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>Dự án hoàn thành</div>
                  <div style={{ fontSize: 14, fontWeight: 600, marginTop: 2 }}>{record.projectName}</div>
                </div>
                <div>
                  <div style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>Vai trò chuyên môn</div>
                  <div style={{ fontSize: 14, fontWeight: 600, marginTop: 2 }}>{record.position}</div>
                </div>
                <div>
                  <div style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>Ngày cấp phát</div>
                  <div style={{ fontSize: 14, fontWeight: 500, marginTop: 2 }} className="pf-mono">
                    {record.issuedDate}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>Đơn vị xác nhận</div>
                  <div style={{ fontSize: 14, fontWeight: 500, marginTop: 2 }}>{record.approvedBy}</div>
                </div>
              </div>

              <div
                style={{
                  marginTop: 18,
                  padding: 12,
                  borderRadius: 8,
                  background: 'var(--pf-surface-subtle)',
                  fontSize: 13,
                  color: 'var(--pf-text-secondary)',
                }}
              >
                <strong>Tóm tắt đóng góp:</strong> {record.summary}
              </div>
            </div>

            <div className={ui.rowBetween} data-no-print="true">
              <span style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>
                Bản xác thực điện tử công khai không yêu cầu đăng nhập.
              </span>
              <div className={ui.row}>
                <Button variant="secondary" size="sm" onClick={handleCopy}>
                  <Copy size={14} /> Sao chép link
                </Button>
                <Button variant="primary" size="sm" onClick={() => window.print()}>
                  <Printer size={14} /> In / Lưu PDF
                </Button>
              </div>
            </div>
          </article>
        ) : (
          <div className={cx(ui.card, ui.emptyState)}>
            <div className={ui.emptyIcon} style={{ color: 'var(--pf-danger)', background: 'var(--pf-danger-soft)' }}>
              <XCircle size={22} />
            </div>
            <div style={{ fontSize: 15, fontWeight: 600 }}>Không tìm thấy chứng chỉ “{activeCode}”</div>
            <p style={{ fontSize: 13, color: 'var(--pf-text-muted)', maxWidth: 420 }}>
              Vui lòng kiểm tra lại ký tự trên mã chứng chỉ (ví dụ: <code>PF-CERT-2026-0001</code>) hoặc liên hệ Xưởng
              Phần mềm P407 để được hỗ trợ.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
