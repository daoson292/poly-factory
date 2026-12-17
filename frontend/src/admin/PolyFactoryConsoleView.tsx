import React, { useState, useEffect, useRef } from 'react';
import styles from './PolyFactoryConsoleView.module.css';
import {
  Terminal,
  Plus,
  AlertTriangle,
  XCircle,
  Trash2
} from 'lucide-react';

import { maskSensitiveCredentials } from './console-mask';
export { maskSensitiveCredentials };

interface LogLine {
  id: string;
  timestamp: string;
  level: 'INFO' | 'WARN' | 'ERROR';
  message: string;
}

interface PolyFactoryConsoleViewProps {
  initialLogs?: LogLine[];
}

export const PolyFactoryConsoleView: React.FC<PolyFactoryConsoleViewProps> = ({
  initialLogs = []
}) => {
  const [logs, setLogs] = useState<LogLine[]>(initialLogs);
  const terminalEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Scroll to bottom whenever new logs arrive
    terminalEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const addSimulatedLog = (level: 'INFO' | 'WARN' | 'ERROR', msg: string) => {
    setLogs((prev) => [
      ...prev,
      {
        id: `log_${Date.now()}_${Math.random()}`,
        timestamp: new Date().toLocaleTimeString(),
        level,
        message: maskSensitiveCredentials(msg)
      }
    ]);
  };

  const getLevelColor = (level: 'INFO' | 'WARN' | 'ERROR') => {
    switch (level) {
      case 'INFO':
        return 'var(--pf-success)';
      case 'WARN':
        return 'var(--pf-warning)';
      case 'ERROR':
        return 'var(--pf-danger)';
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleArea}>
          <Terminal size={18} strokeWidth={1.8} color="var(--pf-admin-cyan, #0e7490)" />
          <h3 className={styles.title}>
            POLYFACTORY CONSOLE (WS: /ws/console)
          </h3>
        </div>
        <div className={styles.btnGroup}>
          <button
            onClick={() => addSimulatedLog('INFO', '[TOTP] Session QR P407 rotated successfully. Bearer token=eyJhbGciOiJIUzI1NiJ9.sondao.sig')}
            className={`${styles.btnAction} ${styles.btnInfo}`}
          >
            <Plus size={12} strokeWidth={1.8} />
            <span>+ Info</span>
          </button>
          <button
            onClick={() => addSimulatedLog('WARN', '[GPS] Check-in distance 162m exceeds 150m threshold (secret_key=xyz987).')}
            className={`${styles.btnAction} ${styles.btnWarn}`}
          >
            <AlertTriangle size={12} strokeWidth={1.8} />
            <span>+ Warn</span>
          </button>
          <button
            onClick={() => addSimulatedLog('ERROR', '[AUTH] E-polyfactory-001: Email not in whitelist with password=MySecret123.')}
            className={`${styles.btnAction} ${styles.btnError}`}
          >
            <XCircle size={12} strokeWidth={1.8} />
            <span>+ Error</span>
          </button>
          <button
            onClick={() => setLogs([])}
            className={`${styles.btnAction} ${styles.btnClear}`}
          >
            <Trash2 size={12} strokeWidth={1.8} />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* Terminal Output Area */}
      <div className={styles.terminalBox}>
        {logs.length === 0 ? (
          <div className={styles.emptyText}>
            Connected to /ws/console. Listening for server events with credential masking enabled...
          </div>
        ) : (
          logs.map((log) => (
            <div key={log.id} className={styles.logRow}>
              <span className={styles.timestamp}>[{log.timestamp}]</span>
              <span className={styles.levelTag} style={{ color: getLevelColor(log.level) }}>
                [{log.level}]
              </span>
              <span className={styles.logMsg}>{maskSensitiveCredentials(log.message)}</span>
            </div>
          ))
        )}
        <div ref={terminalEndRef} />
      </div>
    </div>
  );
};
