import React, { useState } from 'react';
import styles from './PolyPermsTreeEditor.module.css';
import { Network, Plus, Check, X } from 'lucide-react';

interface RoleNode {
  role: string;
  inheritsFrom?: string;
  nodes: string[];
}

interface PolyPermsTreeEditorProps {
  rolesHierarchy: RoleNode[];
  allPermissionNodes: string[];
  onToggleNode: (role: string, node: string, isAllowed: boolean) => Promise<void>;
}

export const PolyPermsTreeEditor: React.FC<PolyPermsTreeEditorProps> = ({
  rolesHierarchy,
  allPermissionNodes,
  onToggleNode
}) => {
  const [selectedRole, setSelectedRole] = useState<string>(rolesHierarchy[0]?.role || 'TRAINEE');
  const [customNodeInput, setCustomNodeInput] = useState('');

  const currentRoleConfig = rolesHierarchy.find(r => r.role === selectedRole) || rolesHierarchy[0];

  const handleAddCustomNode = async () => {
    if (!customNodeInput.trim()) return;
    const isNegative = customNodeInput.startsWith('-');
    const cleanNode = isNegative ? customNodeInput.substring(1) : customNodeInput;
    await onToggleNode(selectedRole, cleanNode, !isNegative);
    setCustomNodeInput('');
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Network size={20} strokeWidth={1.8} color="var(--pf-admin-cyan, #0e7490)" />
          <h3 className={styles.title}>
            Trình Chỉnh Sửa Cây Phân Quyền Động (PolyPerms Tree Editor)
          </h3>
        </div>
        <p className={styles.desc}>
          Mô hình kế thừa 5 cấp: DEFAULT &rarr; TRAINEE/MEMBER &rarr; TEAM_LEAD &rarr; MENTOR &rarr; DEVELOPER. Hỗ trợ cú pháp ghi đè ngoại lệ <code>-node</code>.
        </p>
      </div>

      {/* Role Tabs */}
      <div className={styles.tabsNav}>
        {rolesHierarchy.map((r) => (
          <button
            key={r.role}
            onClick={() => setSelectedRole(r.role)}
            className={`${styles.tabBtn} ${selectedRole === r.role ? styles.tabBtnActive : ''}`}
          >
            {r.role} {r.inheritsFrom ? `(kế thừa ${r.inheritsFrom})` : ''}
          </button>
        ))}
      </div>

      {/* Permission Nodes Matrix */}
      <div className={styles.matrixGrid}>
        {allPermissionNodes.map((node) => {
          const isGranted = currentRoleConfig?.nodes.includes(node);
          const isRevoked = currentRoleConfig?.nodes.includes(`-${node}`);

          let cardClass = styles.nodeDefault;
          if (isGranted) cardClass = styles.nodeGranted;
          if (isRevoked) cardClass = styles.nodeRevoked;

          return (
            <div key={node} className={`${styles.nodeCard} ${cardClass}`}>
              <span className={styles.nodeText}>{node}</span>
              <div className={styles.btnActionGroup}>
                <button
                  onClick={() => onToggleNode(selectedRole, node, true)}
                  className={`${styles.btnNode} ${isGranted ? styles.btnGrantActive : styles.btnGrantInactive}`}
                  title="Cho phép quyền"
                >
                  <Check size={11} strokeWidth={1.8} style={{ display: 'inline', marginRight: 2 }} />
                  Cho phép
                </button>
                <button
                  onClick={() => onToggleNode(selectedRole, node, false)}
                  className={`${styles.btnNode} ${isRevoked ? styles.btnRevokeActive : styles.btnRevokeInactive}`}
                  title="Ghi đè thu hồi quyền"
                >
                  <X size={11} strokeWidth={1.8} style={{ display: 'inline', marginRight: 2 }} />
                  Thu hồi
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Custom Node */}
      <div className={styles.customNodeSection}>
        <input
          type="text"
          placeholder="Thêm node tùy biến (ví dụ: attendance.override hoặc -shift.cancel)..."
          value={customNodeInput}
          onChange={(e) => setCustomNodeInput(e.target.value)}
          className={styles.customInput}
        />
        <button onClick={handleAddCustomNode} className={styles.addBtn}>
          <Plus size={14} strokeWidth={1.8} />
          <span>Ghi Đè Node</span>
        </button>
      </div>
    </div>
  );
};
