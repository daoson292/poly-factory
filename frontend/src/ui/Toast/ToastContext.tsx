import React, { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, XCircle, Info, Undo2, X } from 'lucide-react';
import { cx } from '@/ui/cx';
import styles from './Toast.module.css';

export type ToastType = 'success' | 'error' | 'info';

export interface ToastItem {
  id: string;
  type: ToastType;
  message: string;
  onUndo?: () => void;
  undoLabel?: string;
  duration?: number;
}

export interface ToastContextValue {
  show: (message: string, type?: ToastType, options?: { onUndo?: () => void; undoLabel?: string; duration?: number }) => void;
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const show = useCallback(
    (
      message: string,
      type: ToastType = 'info',
      options?: { onUndo?: () => void; undoLabel?: string; duration?: number }
    ) => {
      const id = `${Date.now()}-${Math.random()}`;
      const defaultDuration = options?.onUndo ? 8000 : 4000;
      const duration = options?.duration || defaultDuration;

      const newToast: ToastItem = {
        id,
        type,
        message,
        onUndo: options?.onUndo,
        undoLabel: options?.undoLabel || 'Hoàn tác',
        duration,
      };

      setToasts((prev) => [...prev.slice(-2), newToast]);

      setTimeout(() => {
        dismiss(id);
      }, duration);
    },
    [dismiss]
  );

  const success = useCallback((msg: string) => show(msg, 'success'), [show]);
  const error = useCallback((msg: string) => show(msg, 'error'), [show]);
  const info = useCallback((msg: string) => show(msg, 'info'), [show]);

  return (
    <ToastContext.Provider value={{ show, success, error, info }}>
      {children}
      <div className={styles.toastContainer} aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} role={t.type === 'error' ? 'alert' : 'status'} className={styles.toast}>
            <span
              className={cx(
                styles.icon,
                t.type === 'success' && styles.iconSuccess,
                t.type === 'error' && styles.iconError,
                t.type === 'info' && styles.iconInfo
              )}
            >
              {t.type === 'success' ? (
                <CheckCircle2 size={16} />
              ) : t.type === 'error' ? (
                <XCircle size={16} />
              ) : (
                <Info size={16} />
              )}
            </span>
            <span className={styles.message}>{t.message}</span>
            {t.onUndo && (
              <button
                type="button"
                className={styles.undoButton}
                onClick={() => {
                  t.onUndo?.();
                  dismiss(t.id);
                }}
              >
                <Undo2 size={13} style={{ display: 'inline', marginRight: 3, verticalAlign: 'middle' }} />
                {t.undoLabel}
              </button>
            )}
            <button
              type="button"
              className={styles.closeButton}
              onClick={() => dismiss(t.id)}
              aria-label="Đóng"
            >
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used within ToastProvider');
  return context;
}
