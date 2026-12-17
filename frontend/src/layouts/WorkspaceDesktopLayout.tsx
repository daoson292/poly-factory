import React from 'react';
import { UserProfile } from '../types';
import { AppShell } from './AppShell';

export interface WorkspaceDesktopLayoutProps {
  currentUser: UserProfile;
  activeMenu: string;
  onNavigate: (menuKey: string) => void;
  onOpenAdmin?: () => void;
  roomName?: string;
  roomStatus?: string;
  children: React.ReactNode;
}

export const WorkspaceDesktopLayout: React.FC<WorkspaceDesktopLayoutProps> = ({
  currentUser,
  activeMenu,
  onNavigate,
  onOpenAdmin,
  roomName = 'Xưởng P407',
  roomStatus = 'OPEN',
  children,
}) => {
  return (
    <AppShell
      currentUser={currentUser}
      activeKey={activeMenu}
      onNavigate={onNavigate}
      onOpenAdmin={onOpenAdmin}
      roomName={roomName}
      roomStatus={roomStatus}
    >
      {children}
    </AppShell>
  );
};
