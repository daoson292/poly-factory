import React from 'react';
import {
  LayoutGrid,
  Calendar,
  Scan,
  Route,
  FolderGit2,
  CheckSquare,
  Users,
  Trophy,
  BarChart3,
  User,
  ShieldCheck,
} from 'lucide-react';

export interface NavItem {
  key: string;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  badge?: number | string;
  count?: number | string;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const WORKSPACE_NAV_GROUPS: NavGroup[] = [
  {
    label: 'Hôm nay',
    items: [
      { key: 'dashboard', label: 'Tổng quan', icon: LayoutGrid, badge: 3 },
      { key: 'schedule', label: 'Ca trực', icon: Calendar },
      { key: 'attendance', label: 'Điểm danh', icon: Scan },
    ],
  },
  {
    label: 'Phát triển',
    items: [
      { key: 'training', label: 'Lộ trình', icon: Route },
      { key: 'projects', label: 'Dự án', icon: FolderGit2, count: 4 },
      { key: 'testing', label: 'Kiểm thử', icon: CheckSquare, badge: 1 },
    ],
  },
  {
    label: 'Cộng đồng',
    items: [
      { key: 'directory', label: 'Danh bạ', icon: Users },
      { key: 'leaderboard', label: 'Bảng xếp hạng', icon: Trophy },
      { key: 'profile', label: 'Hồ sơ & EXP', icon: User },
    ],
  },
  {
    label: 'Phân tích',
    items: [
      { key: 'reports', label: 'Báo cáo', icon: BarChart3 },
    ],
  },
];

export const MOBILE_BOTTOM_NAV_ITEMS = [
  { key: 'dashboard', label: 'Tổng quan', icon: LayoutGrid },
  { key: 'schedule', label: 'Ca trực', icon: Calendar },
  { key: 'attendance', label: 'QR', icon: Scan, isScanAction: true },
  { key: 'projects', label: 'Dự án', icon: FolderGit2 },
  { key: 'profile', label: 'Hồ sơ', icon: User },
];
