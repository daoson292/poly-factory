import React from 'react';
import { cx } from '@/ui/cx';
import styles from './Switch.module.css';

export interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label?: React.ReactNode;
  disabled?: boolean;
  className?: string;
  id?: string;
  name?: string;
}

export function Switch({
  checked,
  onCheckedChange,
  label,
  disabled,
  className,
  id,
  name,
}: SwitchProps) {
  const handleClick = () => {
    if (disabled) return;
    onCheckedChange(!checked);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      onCheckedChange(!checked);
    }
  };

  const switchButton = (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      id={id}
      name={name}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      className={cx(styles.switch, checked && styles.checked, disabled && styles.disabled)}
    >
      <span className={styles.thumb} aria-hidden="true" />
    </button>
  );

  if (!label) {
    return switchButton;
  }

  return (
    <label className={cx(styles.switchRow, disabled && styles.disabled, className)}>
      {switchButton}
      <span>{label}</span>
    </label>
  );
}

export default Switch;
