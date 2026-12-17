import React, { useEffect, useRef } from 'react';
import { Check, Minus } from 'lucide-react';
import { cx } from '@/ui/cx';
import styles from './Checkbox.module.css';

export interface CheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  indeterminate?: boolean;
  label?: React.ReactNode;
}

export const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { checked, indeterminate, label, disabled, className, onChange, ...rest },
  ref
) {
  const innerRef = useRef<HTMLInputElement>(null);
  const resolvedRef = (ref || innerRef) as React.MutableRefObject<HTMLInputElement | null>;

  useEffect(() => {
    if (resolvedRef.current) {
      resolvedRef.current.indeterminate = Boolean(indeterminate);
    }
  }, [indeterminate, resolvedRef]);

  return (
    <label className={cx(styles.checkboxLabel, disabled && styles.disabled, className)}>
      <input
        ref={resolvedRef}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        className={styles.checkboxInput}
        {...rest}
      />
      <span
        className={cx(
          styles.box,
          checked && styles.checked,
          indeterminate && styles.indeterminate
        )}
        aria-hidden="true"
      >
        {indeterminate ? (
          <Minus size={12} strokeWidth={3} />
        ) : checked ? (
          <Check size={12} strokeWidth={3} />
        ) : null}
      </span>
      {label && <span>{label}</span>}
    </label>
  );
});

export default Checkbox;
