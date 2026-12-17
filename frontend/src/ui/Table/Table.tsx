import React from 'react';
import { cx } from '@/ui/cx';
import styles from './Table.module.css';

export interface TableProps extends React.TableHTMLAttributes<HTMLTableElement> {
  containerClassName?: string;
}

export function Table({ containerClassName, className, children, ...rest }: TableProps) {
  return (
    <div className={cx(styles.tableContainer, containerClassName)}>
      <table className={cx(styles.table, className)} {...rest}>
        {children}
      </table>
    </div>
  );
}

export function TableHeader({ className, children, ...rest }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return <thead className={className} {...rest}>{children}</thead>;
}

export function TableBody({ className, children, ...rest }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return <tbody className={className} {...rest}>{children}</tbody>;
}

export interface TableRowProps extends React.HTMLAttributes<HTMLTableRowElement> {
  selected?: boolean;
}

export function TableRow({ selected, className, children, ...rest }: TableRowProps) {
  return (
    <tr className={cx(styles.tr, selected && styles.selected, className)} {...rest}>
      {children}
    </tr>
  );
}

export interface TableHeadProps extends React.ThHTMLAttributes<HTMLTableCellElement> {
  numeric?: boolean;
}

export function TableHead({ numeric, className, children, ...rest }: TableHeadProps) {
  return (
    <th className={cx(styles.th, numeric && styles.numeric, className)} {...rest}>
      {children}
    </th>
  );
}

export interface TableCellProps extends React.TdHTMLAttributes<HTMLTableCellElement> {
  numeric?: boolean;
}

export function TableCell({ numeric, className, children, ...rest }: TableCellProps) {
  return (
    <td className={cx(styles.td, numeric && styles.numeric, className)} {...rest}>
      {children}
    </td>
  );
}

Table.Header = TableHeader;
Table.Body = TableBody;
Table.Row = TableRow;
Table.Head = TableHead;
Table.Cell = TableCell;

export default Table;
