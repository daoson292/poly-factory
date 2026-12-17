import React from 'react';
import { cx } from '@/ui/cx';
import styles from './Skeleton.module.css';

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  width?: string | number;
  height?: string | number;
  circle?: boolean;
}

export function Skeleton({
  width,
  height,
  circle = false,
  className,
  style,
  ...rest
}: SkeletonProps) {
  const inlineStyle: React.CSSProperties = {
    width: typeof width === 'number' ? `${width}px` : width,
    height: typeof height === 'number' ? `${height}px` : height,
    ...style,
  };

  return (
    <div
      aria-hidden="true"
      className={cx(styles.skeleton, circle && styles.circle, className)}
      style={inlineStyle}
      {...rest}
    />
  );
}

export default Skeleton;
