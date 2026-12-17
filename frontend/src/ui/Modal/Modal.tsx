import React, { useEffect, useId } from 'react';
import { X } from 'lucide-react';
import { cx } from '@/ui/cx';
import { IconButton } from '@/ui/Button';
import styles from './Modal.module.css';

export type ModalSize = 'sm' | 'md' | 'lg';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  size?: ModalSize;
  children: React.ReactNode;
  className?: string;
  closeOnOverlayClick?: boolean;
}

export function Modal({
  open,
  onClose,
  size = 'md',
  children,
  className,
  closeOnOverlayClick = true,
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className={styles.overlay}
      onClick={(e) => {
        if (closeOnOverlayClick && e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={cx(styles.modal, styles[size], className)}
      >
        {children}
      </div>
    </div>
  );
}

export interface ModalHeaderProps {
  title: React.ReactNode;
  description?: React.ReactNode;
  onClose?: () => void;
  className?: string;
}

export function ModalHeader({ title, description, onClose, className }: ModalHeaderProps) {
  const titleId = useId();

  return (
    <div className={cx(styles.header, className)}>
      <div className={styles.titleArea}>
        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>
        {description && <p className={styles.description}>{description}</p>}
      </div>
      {onClose && (
        <IconButton label="Đóng" onClick={onClose} size="sm">
          <X size={16} />
        </IconButton>
      )}
    </div>
  );
}

export function ModalBody({ className, children }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cx(styles.body, className)}>{children}</div>;
}

export function ModalFooter({ className, children }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cx(styles.footer, className)}>{children}</div>;
}

Modal.Header = ModalHeader;
Modal.Body = ModalBody;
Modal.Footer = ModalFooter;

export default Modal;
