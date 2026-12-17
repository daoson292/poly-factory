import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import ui from '../styles/ui.module.css';
import { getInitials } from '../store/level';
import { ToastMessage } from '../store/types';

export function cx(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(' ');
}

/* ---------------- Button ---------------- */
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  ref?: React.Ref<HTMLButtonElement>;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'dangerSoft';
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  loading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  ref,
  variant = 'secondary',
  size = 'md',
  fullWidth,
  loading,
  disabled,
  className,
  children,
  type = 'button',
  ...rest
}) => {
  const variantClass =
    variant === 'primary'
      ? ui.btnPrimary
      : variant === 'ghost'
      ? ui.btnGhost
      : variant === 'danger'
      ? ui.btnDanger
      : variant === 'dangerSoft'
      ? ui.btnDangerSoft
      : ui.btnSecondary;

  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cx(
        ui.btn,
        variantClass,
        size === 'sm' && ui.btnSm,
        size === 'lg' && ui.btnLg,
        fullWidth && ui.btnFull,
        className
      )}
      {...rest}
    >
      {children}
    </button>
  );
};

/* ---------------- Badge ---------------- */
export const Badge: React.FC<{
  tone?: 'neutral' | 'primary' | 'success' | 'warning' | 'danger';
  dot?: boolean;
  children: React.ReactNode;
}> = ({ tone = 'neutral', dot, children }) => {
  const cls =
    tone === 'primary'
      ? ui.badgePrimary
      : tone === 'success'
      ? ui.badgeSuccess
      : tone === 'warning'
      ? ui.badgeWarning
      : tone === 'danger'
      ? ui.badgeDanger
      : ui.badgeNeutral;

  const dotColor =
    tone === 'primary'
      ? 'var(--pf-primary)'
      : tone === 'success'
      ? 'var(--pf-success)'
      : tone === 'warning'
      ? 'var(--pf-warning)'
      : tone === 'danger'
      ? 'var(--pf-danger)'
      : 'var(--pf-text-faint)';

  return (
    <span className={cx(ui.badge, cls)}>
      {dot ? <span className={ui.dot} style={{ background: dotColor }} aria-hidden="true" /> : null}
      {children}
    </span>
  );
};

/* ---------------- Avatar (Zero broken images) ---------------- */
export const Avatar: React.FC<{ name: string; size?: 'sm' | 'md' | 'lg' }> = ({ name, size = 'md' }) => (
  <span
    className={cx(ui.avatar, size === 'sm' ? ui.avatarSm : size === 'lg' ? ui.avatarLg : ui.avatarMd)}
    aria-hidden="true"
  >
    {getInitials(name)}
  </span>
);

/* ---------------- Accessible Tabs (Modern Web Guidance) ---------------- */
export interface TabDef {
  id: string;
  label: string;
  count?: number;
}

export const Tabs: React.FC<{
  tabs: TabDef[];
  activeId: string;
  onChange: (id: string) => void;
  ariaLabel: string;
}> = ({ tabs, activeId, onChange, ariaLabel }) => {
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const idx = tabs.findIndex((t) => t.id === activeId);
    if (idx < 0) return;
    e.preventDefault();
    const nextIdx = (idx + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    onChange(tabs[nextIdx].id);
  };

  return (
    <div className={ui.tablist} role="tablist" aria-label={ariaLabel} onKeyDown={handleKeyDown}>
      {tabs.map((tab) => {
        const selected = tab.id === activeId;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={selected}
            className={ui.tab}
            onClick={() => onChange(tab.id)}
          >
            <span>{tab.label}</span>
            {tab.count !== undefined ? <span className={ui.tabCount}>{tab.count}</span> : null}
          </button>
        );
      })}
    </div>
  );
};

/* ---------------- Dialog (Escape & focus management) ---------------- */
export const Dialog: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  size?: 'md' | 'lg';
  footer?: React.ReactNode;
  children: React.ReactNode;
}> = ({ open, onClose, title, size = 'md', footer, children }) => {
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className={ui.backdrop}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={cx(ui.dialog, size === 'lg' && ui.dialogLg)}>
        <div className={ui.dialogHeader}>
          <h2 style={{ fontSize: 16, fontWeight: 600 }}>{title}</h2>
          <Button ref={closeBtnRef} variant="ghost" size="sm" onClick={onClose} aria-label="Đóng hộp thoại">
            <X size={16} />
          </Button>
        </div>
        <div className={ui.dialogBody}>{children}</div>
        {footer ? <div className={ui.dialogFooter}>{footer}</div> : null}
      </div>
    </div>
  );
};

/* ---------------- Drawer ---------------- */
export const Drawer: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}> = ({ open, onClose, title, footer, children }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className={ui.drawerBackdrop}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={ui.drawerPanel}>
        <div className={ui.dialogHeader}>
          <h2 style={{ fontSize: 16, fontWeight: 600 }}>{title}</h2>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Đóng bảng chi tiết">
            <X size={16} />
          </Button>
        </div>
        <div className={ui.dialogBody} style={{ flex: 1 }}>
          {children}
        </div>
        {footer ? <div className={ui.dialogFooter}>{footer}</div> : null}
      </div>
    </div>
  );
};

/* ---------------- Empty State ---------------- */
export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className={ui.emptyState} role="status">
    <div className={ui.emptyIcon} aria-hidden="true">
      {icon}
    </div>
    <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--pf-text)' }}>{title}</div>
    <p style={{ fontSize: 13, color: 'var(--pf-text-muted)', maxWidth: 380 }}>{description}</p>
    {action ? <div style={{ marginTop: 6 }}>{action}</div> : null}
  </div>
);

/* ---------------- Toast Stack ---------------- */
export const ToastStack: React.FC<{
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;
  return (
    <div className={ui.toastStack} role="region" aria-live="polite" aria-label="Thông báo thao tác">
      {toasts.map((t) => (
        <div key={t.id} className={ui.toast}>
          <span style={{ flex: 1 }}>{t.text}</span>
          {t.onUndo ? (
            <button
              type="button"
              className={ui.toastUndo}
              onClick={() => {
                t.onUndo?.();
                onDismiss(t.id);
              }}
            >
              {t.undoLabel || 'Hoàn tác'}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => onDismiss(t.id)}
            aria-label="Đóng thông báo"
            style={{ color: 'rgba(255,255,255,0.7)', display: 'inline-flex' }}
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
};
