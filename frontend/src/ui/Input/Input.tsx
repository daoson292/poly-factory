import React from 'react';
import { cx } from '@/ui/cx';
import styles from './Input.module.css';

export interface InputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'> {
  size?: 'sm' | 'md' | 'lg';
  invalid?: boolean;
  prefixIcon?: React.ReactNode;
  suffix?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(function Input(
  { size = 'md', invalid = false, prefixIcon, suffix, className, disabled, readOnly, ...rest },
  ref
) {
  return (
    <div
      className={cx(
        styles.wrapper,
        disabled && styles.disabled,
        Boolean(prefixIcon) && styles.wrapperHasPrefix,
        Boolean(suffix) && styles.wrapperHasSuffix
      )}
    >
      {prefixIcon && <span className={styles.prefix}>{prefixIcon}</span>}
      <input
        ref={ref}
        disabled={disabled}
        readOnly={readOnly}
        aria-invalid={invalid ? 'true' : undefined}
        className={cx(
          styles.input,
          styles[size],
          invalid && styles.invalid,
          readOnly && styles.inputReadOnly,
          Boolean(prefixIcon) && styles.hasPrefix,
          Boolean(suffix) && styles.hasSuffix,
          className
        )}
        {...rest}
      />
      {suffix && <span className={styles.suffix}>{suffix}</span>}
    </div>
  );
});

export default Input;
