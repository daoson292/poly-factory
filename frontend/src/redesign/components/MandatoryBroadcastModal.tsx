import React, { useMemo, useState } from 'react';
import { AlertTriangle, Calendar, CheckCircle2, MapPin, User } from 'lucide-react';
import { useAppStore } from '../store/AppStoreContext';
import { getPendingMandatoryBroadcast, isBroadcastRelevantToUser } from '../store/training-and-notifications';
import { Badge, Button, cx } from './Primitives';
import ui from '../styles/ui.module.css';

const KIND_LABELS: Record<string, string> = {
  ROOM_CHANGE: 'Đổi phòng / Khẩn cấp',
  EVENT: 'Sự kiện quan trọng',
  TASK: 'Nhiệm vụ bắt buộc',
  REMINDER: 'Nhắc nhở quan trọng',
};

export const MandatoryBroadcastModal: React.FC = () => {
  const { broadcasts, currentUser, toggleBroadcastAck } = useAppStore();
  const [submitting, setSubmitting] = useState(false);

  const pending = useMemo(
    () => getPendingMandatoryBroadcast(broadcasts, currentUser),
    [broadcasts, currentUser],
  );

  const totalPendingMandatory = useMemo(() => {
    const userCreatedMs = currentUser.createdAtIso ? Date.parse(currentUser.createdAtIso) : NaN;
    const hasUserCreated = !Number.isNaN(userCreatedMs);
    return broadcasts.filter((bc) => {
      if (bc.requireAckModal !== true) return false;
      if (!isBroadcastRelevantToUser(bc, currentUser)) return false;
      if (bc.acknowledgedByIds.includes(currentUser.id)) return false;
      if (hasUserCreated) {
        if (!bc.createdAtIso) return false;
        const bcMs = Date.parse(bc.createdAtIso);
        if (Number.isNaN(bcMs) || bcMs < userCreatedMs) return false;
      }
      return true;
    }).length;
  }, [broadcasts, currentUser]);

  if (!pending) return null;

  const handleConfirm = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await toggleBroadcastAck(pending.id);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className={ui.backdrop}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="mandatory-bc-title"
      aria-describedby="mandatory-bc-body"
      style={{ zIndex: 120 }}
    >
      <div className={ui.dialog} style={{ maxWidth: 540 }}>
        <div
          className={ui.dialogHeader}
          style={{
            background: pending.kind === 'ROOM_CHANGE' ? 'var(--pf-danger-soft)' : 'var(--pf-warning-soft)',
            borderBottom: '1px solid var(--pf-border)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <AlertTriangle
              size={20}
              style={{
                flexShrink: 0,
                color: pending.kind === 'ROOM_CHANGE' ? 'var(--pf-danger)' : 'var(--pf-warning)',
              }}
              aria-hidden="true"
            />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--pf-text-secondary)' }}>
                Thông báo bắt buộc xác nhận
              </div>
              <h2 id="mandatory-bc-title" style={{ fontSize: 16, fontWeight: 600, color: 'var(--pf-text)', marginTop: 2 }}>
                {pending.title}
              </h2>
            </div>
          </div>
          {totalPendingMandatory > 1 ? (
            <Badge tone="danger">1/{totalPendingMandatory}</Badge>
          ) : null}
        </div>

        <div className={ui.dialogBody}>
          <div className={ui.stack}>
            <div className={ui.row} style={{ gap: 8, flexWrap: 'wrap' }}>
              <Badge tone={pending.kind === 'ROOM_CHANGE' ? 'danger' : 'warning'}>
                {KIND_LABELS[pending.kind] || 'Thông báo xưởng'}
              </Badge>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, color: 'var(--pf-text-muted)' }}>
                <User size={13} aria-hidden="true" />
                {pending.createdBy}
              </span>
              <span className="pf-mono" style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>
                {pending.createdAt}
              </span>
            </div>

            {pending.eventTimeOrDue || pending.location ? (
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 12,
                  padding: '10px 12px',
                  borderRadius: 8,
                  background: 'var(--pf-surface-subtle)',
                  border: '1px solid var(--pf-border)',
                  fontSize: 12,
                  color: 'var(--pf-text-secondary)',
                }}
              >
                {pending.eventTimeOrDue ? (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Calendar size={13} aria-hidden="true" />
                    <strong>Thời gian:</strong> {pending.eventTimeOrDue}
                  </span>
                ) : null}
                {pending.location ? (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <MapPin size={13} aria-hidden="true" />
                    <strong>Địa điểm:</strong> {pending.location}
                  </span>
                ) : null}
              </div>
            ) : null}

            <div
              id="mandatory-bc-body"
              style={{
                fontSize: 14,
                lineHeight: 1.65,
                color: 'var(--pf-text)',
                whiteSpace: 'pre-wrap',
                padding: '4px 2px',
              }}
            >
              {pending.content}
            </div>
          </div>
        </div>

        <div className={cx(ui.dialogFooter)} style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>
            Xác nhận để tiếp tục sử dụng không gian làm việc.
          </span>
          <Button variant="primary" loading={submitting} onClick={handleConfirm}>
            <CheckCircle2 size={15} />
            Tôi đã nắm thông tin
          </Button>
        </div>
      </div>
    </div>
  );
};
