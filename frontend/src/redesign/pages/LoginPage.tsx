import React, { useState } from 'react';
import { AlertCircle, ArrowRight, CheckCircle2, ShieldCheck } from 'lucide-react';
import { useRouter } from '../router/RouterContext';
import { useAppStore } from '../store/AppStoreContext';
import { IS_DEV_MODE } from '../services/api';
import { PositionKey, UserRole } from '../store/types';
import { POSITION_LABELS } from '../store/initialData';
import { Button, cx } from '../components/Primitives';
import ui from '../styles/ui.module.css';

export const LoginPage: React.FC = () => {
  const { navigate } = useRouter();
  const { loginAsRole, loginPendingOnboarding } = useAppStore();
  const [email, setEmail] = useState('sondaopk@fpt.edu.vn');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const normalized = email.trim().toLowerCase();

    if (!normalized.endsWith('@fpt.edu.vn')) {
      setErrorMsg('Vui lòng sử dụng email đuôi @fpt.edu.vn đã được duyệt trong danh sách xưởng P407.');
      return;
    }

    if (!IS_DEV_MODE) {
      window.location.href = '/api/v1/auth/google';
      return;
    }

    setSubmitting(true);
    const ok = await loginAsRole('TEAM_LEAD', normalized);
    setSubmitting(false);
    if (!ok) {
      setErrorMsg(`Email ${normalized} chưa có trong Whitelist hoặc đã bị khóa trên máy chủ.`);
      return;
    }
    navigate('/today');
  };

  const quickEnter = async (role: UserRole) => {
    setErrorMsg(null);
    setSubmitting(true);
    const ok = await loginAsRole(role);
    setSubmitting(false);
    if (ok) navigate('/today');
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--pf-bg)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div className={ui.card} style={{ width: '100%', maxWidth: 440, padding: 32 }}>
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 10,
              background: 'var(--pf-primary)',
              color: 'var(--pf-on-primary)',
              fontWeight: 700,
              fontSize: 16,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 14,
            }}
          >
            PF
          </div>
          <h1 style={{ fontSize: 21, fontWeight: 600 }}>Đăng nhập PolyFactory</h1>
          <p style={{ fontSize: 13, color: 'var(--pf-text-muted)', marginTop: 6 }}>
            Cổng vận hành Xưởng Phần mềm P407 · FPT Polytechnic
          </p>
        </div>

        {errorMsg ? (
          <div className={cx(ui.notice, ui.noticeDanger)} style={{ marginBottom: 18 }} role="alert">
            <span style={{ display: 'inline-flex', alignItems: 'flex-start', gap: 8 }}>
              <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2, color: 'var(--pf-danger)' }} />
              <span>{errorMsg}</span>
            </span>
          </div>
        ) : null}

        <form onSubmit={handleLogin} className={ui.stack}>
          <div className={ui.field}>
            <label htmlFor="login-email" className={ui.label}>
              Email FPT Education (@fpt.edu.vn)
            </label>
            <input
              id="login-email"
              type="email"
              required
              className={cx(ui.input, Boolean(errorMsg) && ui.inputInvalid)}
              placeholder="vd: sondaopk@fpt.edu.vn"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <span className={ui.helper}>
              Thử nhanh: <code>sondaopk@fpt.edu.vn</code> (Trưởng ca), <code>tanbinh@fpt.edu.vn</code> (kích hoạt lần đầu),{' '}
              <code>ngoai@gmail.com</code> (từ chối Whitelist).
            </span>
          </div>

          <Button type="submit" variant="primary" size="lg" fullWidth loading={submitting}>
            <ShieldCheck size={17} />
            {submitting ? 'Đang xác thực...' : 'Đăng nhập với Google FPT Edu'}
          </Button>
        </form>

        {IS_DEV_MODE ? (
          <div style={{ marginTop: 20, paddingTop: 18, borderTop: '1px solid var(--pf-border)' }}>
            <div style={{ fontSize: 12, color: 'var(--pf-text-muted)', marginBottom: 10 }}>
              Hoặc đăng nhập nhanh môi trường local (Dev Login):
            </div>
            <div className={ui.row} style={{ gap: 6 }}>
              <Button size="sm" variant="secondary" onClick={() => quickEnter('TRAINEE')}>
                Thực tập sinh
              </Button>
              <Button size="sm" variant="secondary" onClick={() => quickEnter('MEMBER')}>
                Thành viên
              </Button>
              <Button size="sm" variant="secondary" onClick={() => quickEnter('TEAM_LEAD')}>
                Trưởng ca
              </Button>
              <Button size="sm" variant="secondary" onClick={() => quickEnter('LAB_MANAGER')}>
                Chủ nhiệm xưởng
              </Button>
              <Button size="sm" variant="secondary" onClick={() => quickEnter('DEVELOPER')}>
                Developer
              </Button>
            </div>
          </div>
        ) : null}

        <div style={{ marginTop: 20, textAlign: 'center' }}>
          <button
            type="button"
            onClick={() => navigate('/verify/PF-CERT-2026-0001')}
            style={{
              fontSize: 12,
              color: 'var(--pf-primary)',
              fontWeight: 500,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            Tra cứu & xác minh chứng chỉ dự án công khai <ArrowRight size={13} />
          </button>
        </div>
      </div>
    </div>
  );
};

export const OnboardingPage: React.FC = () => {
  const { navigate } = useRouter();
  const { currentUser, completeOnboarding } = useAppStore();
  const [fullName, setFullName] = useState(currentUser.fullName);
  const [selected, setSelected] = useState<PositionKey[]>(['FRONTEND']);
  const [error, setError] = useState<string | null>(null);

  const togglePos = (p: PositionKey) => {
    setSelected((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      setError('Vui lòng nhập họ và tên đầy đủ của bạn.');
      return;
    }
    if (selected.length === 0) {
      setError('Vui lòng chọn ít nhất 1 định hướng chuyên môn.');
      return;
    }
    await completeOnboarding(fullName, selected);
    navigate('/today');
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--pf-bg)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div className={ui.card} style={{ width: '100%', maxWidth: 520, padding: 32 }}>
        <div style={{ marginBottom: 20 }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 12,
              fontWeight: 500,
              color: 'var(--pf-primary)',
              marginBottom: 8,
            }}
          >
            <CheckCircle2 size={15} /> Kích hoạt tài khoản lần đầu
          </span>
          <h1 style={{ fontSize: 20, fontWeight: 600 }}>Chào mừng bạn gia nhập xưởng P407</h1>
          <p style={{ fontSize: 13, color: 'var(--pf-text-muted)', marginTop: 6 }}>
            Email xác thực: <strong>{currentUser.email}</strong>. Hoàn tất thông tin ngắn bên dưới để bắt đầu lộ trình
            nhập môn.
          </p>
        </div>

        <form onSubmit={handleSubmit} className={ui.stack}>
          <div className={ui.field}>
            <label htmlFor="onb-name" className={ui.label}>
              Họ và tên đầy đủ
            </label>
            <input
              id="onb-name"
              className={ui.input}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Ví dụ: Nguyễn Minh Quân"
            />
          </div>

          <div className={ui.field}>
            <span className={ui.label}>Định hướng chuyên môn (có thể chọn nhiều hoặc tất cả)</span>
            <div className={ui.row} style={{ gap: 8 }}>
              {(Object.keys(POSITION_LABELS) as PositionKey[]).map((key) => {
                const active = selected.includes(key);
                return (
                  <button
                    key={key}
                    type="button"
                    className={cx(ui.chip, active && ui.chipActive)}
                    onClick={() => togglePos(key)}
                  >
                    {POSITION_LABELS[key]}
                  </button>
                );
              })}
            </div>
          </div>

          {error ? <div className={ui.fieldError}>{error}</div> : null}

          <Button type="submit" variant="primary" size="lg" fullWidth>
            Hoàn tất và vào trang Hôm nay
          </Button>
        </form>
      </div>
    </div>
  );
};
