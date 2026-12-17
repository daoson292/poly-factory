import React from 'react';
import { MOBILE_BOTTOM_NAV_ITEMS } from './nav';
import { cx } from '@/ui/cx';
import styles from './AppShell.module.css';

export interface MobileNavProps {
  activeKey: string;
  onNavigate: (key: string) => void;
  onScanClick?: () => void;
}

export const MobileNav: React.FC<MobileNavProps> = ({
  activeKey,
  onNavigate,
  onScanClick,
}) => {
  return (
    <nav className={styles.mobileNav} aria-label="Điều hướng nhanh di động">
      {MOBILE_BOTTOM_NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = activeKey === item.key;

        if (item.isScanAction) {
          return (
            <button
              key={item.key}
              type="button"
              className={styles.mobileScanBtn}
              onClick={() => {
                if (onScanClick) {
                  onScanClick();
                } else {
                  onNavigate(item.key);
                }
              }}
              aria-label="Quét QR điểm danh"
            >
              <Icon size={22} strokeWidth={2.2} />
            </button>
          );
        }

        return (
          <button
            key={item.key}
            type="button"
            className={cx(styles.mobileNavItem, isActive && styles.mobileNavItemActive)}
            onClick={() => onNavigate(item.key)}
            aria-current={isActive ? 'page' : undefined}
          >
            <Icon size={18} />
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};
