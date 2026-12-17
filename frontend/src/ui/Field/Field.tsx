import React, { useId } from 'react';
import { CircleAlert } from 'lucide-react';
import { cx } from '@/ui/cx';
import styles from './Field.module.css';

export interface FieldProps {
  label?: string;
  htmlFor?: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: React.ReactNode;
  className?: string;
}

export function Field({
  label,
  htmlFor,
  required,
  hint,
  error,
  children,
  className,
}: FieldProps) {
  const generatedId = useId();
  const id = htmlFor || generatedId;
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;

  return (
    <div className={cx(styles.field, className)}>
      {label && (
        <label htmlFor={id} className={styles.labelRow}>
          <span>{label}</span>
          {required && (
            <span className={styles.required} aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}

      <div className={styles.controlWrapper}>
        {React.isValidElement(children)
          ? React.cloneElement(children as React.ReactElement<any>, {
              id: (children.props as any).id || id,
              'aria-invalid': error ? 'true' : undefined,
              'aria-describedby': error
                ? errorId
                : hint
                ? hintId
                : (children.props as any)['aria-describedby'],
            })
          : children}
      </div>

      {error ? (
        <span id={errorId} role="alert" className={styles.error}>
          <CircleAlert size={12} className={styles.errorIcon} aria-hidden="true" />
          {error}
        </span>
      ) : hint ? (
        <span id={hintId} className={styles.hint}>
          {hint}
        </span>
      ) : null}
    </div>
  );
}

export default Field;
