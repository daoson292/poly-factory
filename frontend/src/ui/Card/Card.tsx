import React from 'react';
import { cx } from '@/ui/cx';
import styles from './Card.module.css';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
}

export function Card({ interactive, className, children, ...rest }: CardProps) {
  return (
    <div className={cx(styles.card, interactive && styles.interactive, className)} {...rest}>
      {children}
    </div>
  );
}

export interface CardHeaderProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  actions?: React.ReactNode;
  tight?: boolean;
  className?: string;
}

export function CardHeader({
  title,
  subtitle,
  icon,
  actions,
  tight = false,
  className,
}: CardHeaderProps) {
  return (
    <div className={cx(styles.cardHeader, tight && styles.tight, className)}>
      <div className={styles.cardTitleWrapper}>
        <div className={styles.titleRow}>
          {icon && <span className={styles.titleIcon}>{icon}</span>}
          <span>{title}</span>
        </div>
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
      </div>
      {actions && <div className={styles.tools}>{actions}</div>}
    </div>
  );
}

export interface CardBodyProps extends React.HTMLAttributes<HTMLDivElement> {}

export function CardBody({ className, children, ...rest }: CardBodyProps) {
  return (
    <div className={cx(styles.cardBody, className)} {...rest}>
      {children}
    </div>
  );
}

export interface CardFooterProps extends React.HTMLAttributes<HTMLDivElement> {}

export function CardFooter({ className, children, ...rest }: CardFooterProps) {
  return (
    <div className={cx(styles.cardFooter, className)} {...rest}>
      {children}
    </div>
  );
}

Card.Header = CardHeader;
Card.Body = CardBody;
Card.Footer = CardFooter;

export default Card;
