import { UserRole } from './types';

export function formatNumberVi(value: number): string {
  return value.toLocaleString('vi-VN');
}

export function formatPercentVi(value: number): string {
  return `${value.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`;
}

export function stripVietnameseAccents(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

export function getRoleLabelVi(role: UserRole): string {
  switch (role) {
    case 'TRAINEE':
      return 'Thực tập sinh';
    case 'MEMBER':
      return 'Thành viên';
    case 'TEAM_LEAD':
      return 'Trưởng ca';
    case 'LAB_MANAGER':
      return 'Chủ nhiệm xưởng';
    case 'DEVELOPER':
      return 'Kỹ sư vận hành';
  }
}

export function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'PF';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
