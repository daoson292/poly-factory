import React from 'react';
import { ChevronDown } from 'lucide-react';
import { cx } from '@/ui/cx';
import styles from './Select.module.css';

export type SelectSize = 'sm' | 'md' | 'lg';

export interface SelectProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'size'> {
  size?: SelectSize;
  invalid?: boolean;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { size = 'md', invalid, className, disabled, children, ...rest },
  ref
) {
  return (
    <div className={styles.selectWrapper}>
      <select
        ref={ref}
        disabled={disabled}
        aria-invalid={invalid ? 'true' : undefined}
        className={cx(styles.select, styles[size], invalid && styles.invalid, className)}
        {...rest}
      >
        {children}
      </select>
      <span className={styles.chevron} aria-hidden="true">
        <ChevronDown size={16} />
      </span>
    </div>
  );
});

export default Select;
