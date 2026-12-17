import React, { useState } from 'react';
import { MapPin, Clock, CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';
import { cx } from '@/ui/cx';
import { Badge } from '@/ui/Badge';
import { Button } from '@/ui/Button';
import { Modal } from '@/ui/Modal';
import { RoomConfigState } from '../../types';
import styles from './RoomStatusBanner.module.css';

export interface RoomStatusBannerProps {
  roomState: RoomConfigState;
  canManageRoom?: boolean;
  onUpdateStatus?: (newStatus: 'OPEN' | 'MOVED' | 'CLOSED', note?: string) => void;
  className?: string;
}

export const RoomStatusBanner: React.FC<RoomStatusBannerProps> = ({
  roomState,
  canManageRoom = true,
  onUpdateStatus,
  className,
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [tempNote, setTempNote] = useState('');

  const getStatusBadge = () => {
    switch (roomState.status) {
      case 'OPEN':
        return (
          <Badge variant="success">
            <i className={styles.liveDot} aria-hidden="true" />
            Đang mở
          </Badge>
        );
      case 'MOVED':
        return (
          <Badge variant="warning">
            <i className={cx(styles.liveDot, styles.warning)} aria-hidden="true" />
            Tạm chuyển
          </Badge>
        );
      case 'CLOSED':
        return (
          <Badge variant="danger">
            <i className={cx(styles.liveDot, styles.danger)} aria-hidden="true" />
            Đang đóng
          </Badge>
        );
      default:
        return (
          <Badge variant="neutral">
            <i className={styles.liveDot} aria-hidden="true" />
            Chưa rõ
          </Badge>
        );
    }
  };

  const handleApplyStatus = (status: 'OPEN' | 'MOVED' | 'CLOSED', defaultNote?: string) => {
    onUpdateStatus?.(status, tempNote || defaultNote);
    setIsModalOpen(false);
    setTempNote('');
  };

  return (
    <section className={cx(styles.card, className)} aria-labelledby="roomTitle">
      <div className={styles.cardHead}>
        <h2 className={styles.cardTitle} id="roomTitle">
          <span className={styles.cardTitleIcon}>
            <MapPin size={16} strokeWidth={1.8} aria-hidden="true" />
          </span>
          Trạng thái xưởng
        </h2>
        {getStatusBadge()}
      </div>

      <div className={styles.roomBody}>
        <div className={styles.roomTop}>
          <div className={styles.roomName}>{roomState.currentRoom}</div>
          <Badge variant="neutral">Tầng 4</Badge>
        </div>

        <div className={styles.roomPlace}>FPT Polytechnic · Cơ sở chính</div>

        <div className={styles.roomNote}>
          {roomState.note ||
            (roomState.status === 'OPEN'
              ? 'Mở cửa đón các ca trực bình thường. Hệ thống điểm danh QR đã sẵn sàng.'
              : roomState.status === 'MOVED'
              ? 'Xưởng tạm chuyển sang phòng dự phòng. Vui lòng kiểm tra thông báo.'
              : 'Xưởng hiện đang đóng cửa do bảo trì thiết bị.')}
        </div>

        {roomState.revertAt && (
          <div className={styles.revertTime}>
            <Clock size={12} strokeWidth={1.8} style={{ marginRight: 4, verticalAlign: 'middle' }} />
            Tự động hoàn nguyên {roomState.currentRoom} lúc:{' '}
            {new Date(roomState.revertAt).toLocaleTimeString('vi-VN')}
          </div>
        )}

        <div className={styles.roomFoot}>
          <span>Cập nhật 2 phút trước</span>
          {canManageRoom && onUpdateStatus && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setIsModalOpen(true)}
            >
              Đổi phòng
            </Button>
          )}
        </div>
      </div>

      {isModalOpen && (
        <Modal
          open={true}
          onClose={() => setIsModalOpen(false)}
          size="sm"
        >
          <Modal.Header
            title="Cập nhật trạng thái phòng xưởng"
            description="Điều chỉnh trạng thái mở cửa, tạm dời hoặc đóng cửa phòng thực chiến."
            onClose={() => setIsModalOpen(false)}
          />
          <Modal.Body>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <Button
                variant="secondary"
                fullWidth
                onClick={() =>
                  handleApplyStatus(
                    'OPEN',
                    'Mở cửa đón các ca trực bình thường. Hệ thống điểm danh QR đã sẵn sàng.'
                  )
                }
              >
                <CheckCircle2 size={14} strokeWidth={1.8} style={{ marginRight: 6, verticalAlign: 'middle', color: 'var(--pf-success)' }} />
                Mở phòng {roomState.currentRoom} bình thường
              </Button>

              <Button
                variant="secondary"
                fullWidth
                onClick={() =>
                  handleApplyStatus(
                    'MOVED',
                    'Tạm dời sang P405 do bảo trì máy chiếu.'
                  )
                }
              >
                <AlertTriangle size={14} strokeWidth={1.8} style={{ marginRight: 6, verticalAlign: 'middle', color: 'var(--pf-warning)' }} />
                Tạm dời phòng (P405)
              </Button>

              <Button
                variant="danger-soft"
                fullWidth
                onClick={() =>
                  handleApplyStatus(
                    'CLOSED',
                    'Xưởng đóng cửa bảo trì đột xuất.'
                  )
                }
              >
                <XCircle size={14} strokeWidth={1.8} style={{ marginRight: 6, verticalAlign: 'middle', color: 'var(--pf-danger)' }} />
                Đóng cửa xưởng
              </Button>
            </div>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="ghost" onClick={() => setIsModalOpen(false)}>
              Hủy
            </Button>
          </Modal.Footer>
        </Modal>
      )}
    </section>
  );
};

export default RoomStatusBanner;
