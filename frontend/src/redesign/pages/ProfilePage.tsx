import React, { useState } from 'react';
import { Award, CheckCircle2, Flame, FlaskConical, FolderKanban, LogOut, Shield, Smartphone } from 'lucide-react';
import { useRouter } from '../router/RouterContext';
import { useAppStore } from '../store/AppStoreContext';
import { POSITION_LABELS } from '../store/initialData';
import { formatPercentVi, getRoleLabelVi } from '../store/level';
import { AchievementRecord, PositionKey } from '../store/types';
import { Avatar, Badge, Button, Dialog, EmptyState, Tabs, cx } from '../components/Primitives';
import ui from '../styles/ui.module.css';

function achievementIcon(cat: AchievementRecord['category']) {
  if (cat === 'PROJECT') return <FolderKanban size={16} />;
  if (cat === 'TESTING') return <FlaskConical size={16} />;
  if (cat === 'LEADERSHIP') return <Shield size={16} />;
  return <Award size={16} />;
}

export const ProfilePage: React.FC = () => {
  const { navigate, searchParams, setQueryParam } = useRouter();
  const {
    currentUser,
    certificates,
    updateOwnProfile,
    updateNotificationPrefs,
    createZaloLinkCode,
    markZaloLinked,
    logoutAllDevices,
    notify,
  } = useAppStore();

  const rawTab = searchParams.get('tab') || 'overview';
  const activeTab = rawTab === 'achievements' || rawTab === 'zalo' ? rawTab : 'overview';

  // Editable Profile & Skill Tags
  const [fullName, setFullName] = useState(currentUser.fullName);
  const [github, setGithub] = useState(currentUser.githubUsername || '');
  const [positions, setPositions] = useState<PositionKey[]>(currentUser.positions);
  const [isAvailable, setIsAvailable] = useState(currentUser.isAvailable);
  const [profileErr, setProfileErr] = useState<string | null>(null);

  const [zaloCode, setZaloCode] = useState<string | null>(null);
  const [logoutAllOpen, setLogoutAllOpen] = useState(false);

  const [emailOn, setEmailOn] = useState(currentUser.notificationPrefs?.emailAlertEnabled ?? true);

  const myCerts = certificates.filter((c) => c.recipientEmail === currentUser.email);

  const togglePosition = (pos: PositionKey) => {
    setPositions((prev) => (prev.includes(pos) ? prev.filter((p) => p !== pos) : [...prev, pos]));
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      setProfileErr('Họ tên không được để trống.');
      return;
    }
    if (github.trim() && !/^[a-zA-Z0-9-]+$/.test(github.trim())) {
      setProfileErr('GitHub Username chỉ được chứa chữ cái, chữ số và dấu gạch ngang (-).');
      return;
    }
    if (positions.length === 0) {
      setProfileErr('Vui lòng chọn ít nhất 1 thẻ chuyên môn.');
      return;
    }
    setProfileErr(null);
    updateOwnProfile({
      fullName: fullName.trim(),
      githubUsername: github.trim(),
      positions,
      isAvailable,
    });
  };

  const generateZaloCode = async () => {
    const code = await createZaloLinkCode();
    if (code) setZaloCode(code);
  };

  return (
    <div style={{ maxWidth: 920, margin: '0 auto' }} className={ui.stack}>
      <div className={ui.pageHead}>
        <div>
          <h1 className={ui.pageTitle}>Hồ sơ cá nhân</h1>
          <p className={ui.pageSub}>
            Thẻ chuyên môn để tìm kiếm nhân sự, lịch sử thành tựu đóng góp dự án và kết nối Zalo Mini App.
          </p>
        </div>
      </div>

      {/* Clean Identity Card (Zero EXP, Zero Cosmetic) */}
      <section className={ui.card} style={{ padding: 22 }}>
        <div className={ui.rowBetween}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
            <Avatar name={currentUser.fullName} size="lg" />
            <div style={{ minWidth: 0 }}>
              <div className={ui.row} style={{ gap: 8 }}>
                <h2 style={{ fontSize: 18, fontWeight: 600 }}>{currentUser.fullName}</h2>
                <Badge tone="primary">{getRoleLabelVi(currentUser.role)}</Badge>
              </div>
              <div style={{ fontSize: 13, color: 'var(--pf-text-muted)', marginTop: 2 }}>
                {currentUser.email} · {currentUser.teamName}
              </div>
              <div className={ui.row} style={{ gap: 6, marginTop: 8 }}>
                {currentUser.positions.map((p) => (
                  <Badge key={p} tone={p === 'QA_QC' ? 'warning' : 'neutral'}>
                    {POSITION_LABELS[p]}
                  </Badge>
                ))}
              </div>
            </div>
          </div>

          <div className={ui.row}>
            <Badge tone="warning">
              <Flame size={13} /> Chuỗi {currentUser.streakWeeks} tuần
            </Badge>
            <Badge tone="success">Chuyên cần {formatPercentVi(currentUser.attendanceRate)}</Badge>
            <Badge tone="neutral">{currentUser.achievements.length} thành tựu</Badge>
          </div>
        </div>
      </section>

      <Tabs
        ariaLabel="Phân mục hồ sơ cá nhân"
        activeId={activeTab}
        onChange={(id) => setQueryParam('tab', id)}
        tabs={[
          { id: 'overview', label: 'Thông tin & Thẻ chuyên môn' },
          { id: 'achievements', label: 'Thành tựu & Đóng góp dự án', count: currentUser.achievements.length },
          { id: 'zalo', label: 'Zalo Mini App & Kênh thông báo' },
        ]}
      />

      {/* Tab 1: Overview & Skill Tags */}
      {activeTab === 'overview' ? (
        <div role="tabpanel" className={ui.stack}>
          <section className={ui.card}>
            <div className={ui.cardHeader}>
              <div className={ui.cardTitle}>Chỉnh sửa thông tin & Thẻ tìm kiếm nhân sự</div>
            </div>
            <form
              onSubmit={handleSaveProfile}
              className={ui.cardBody}
              style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
            >
              <div className={ui.grid2}>
                <div className={ui.field}>
                  <label htmlFor="pf-name" className={ui.label}>
                    Họ và tên hiển thị
                  </label>
                  <input
                    id="pf-name"
                    className={ui.input}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
                <div className={ui.field}>
                  <label htmlFor="pf-gh" className={ui.label}>
                    GitHub Username
                  </label>
                  <input
                    id="pf-gh"
                    className={ui.input}
                    placeholder="vd: sondao-fpt"
                    value={github}
                    onChange={(e) => setGithub(e.target.value)}
                  />
                  <span className={ui.helper}>Dùng để ghi nhận Commit và Pull Request trong từng dự án xưởng.</span>
                </div>
              </div>

              <div className={ui.field}>
                <div className={ui.rowBetween}>
                  <span className={ui.label}>Thẻ chuyên môn hiển thị ở Danh bạ nhân sự (có thể chọn tất cả)</span>
                  <button
                    type="button"
                    onClick={() =>
                      setPositions((prev) => {
                        const allKeys = Object.keys(POSITION_LABELS) as PositionKey[];
                        return prev.length === allKeys.length ? [prev[0] || 'FULLSTACK'] : allKeys;
                      })
                    }
                    style={{ fontSize: 12, fontWeight: 500, color: 'var(--pf-primary)' }}
                  >
                    {positions.length === Object.keys(POSITION_LABELS).length ? 'Thu gọn còn 1 thẻ' : 'Chọn tất cả'}
                  </button>
                </div>
                <div className={ui.row} style={{ gap: 8 }}>
                  {(Object.keys(POSITION_LABELS) as PositionKey[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      className={cx(ui.chip, positions.includes(key) && ui.chipActive)}
                      onClick={() => togglePosition(key)}
                    >
                      {POSITION_LABELS[key]}
                    </button>
                  ))}
                </div>
              </div>

              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={isAvailable}
                  onChange={(e) => setIsAvailable(e.target.checked)}
                />
                Hiển thị trạng thái “Sẵn sàng tham gia dự án mới” khi Trưởng nhóm lọc nhân sự
              </label>

              {profileErr ? <div className={ui.fieldError}>{profileErr}</div> : null}

              <div>
                <Button type="submit" variant="primary">
                  Lưu thay đổi hồ sơ
                </Button>
              </div>
            </form>
          </section>

          <section className={ui.card} style={{ padding: 18 }}>
            <div className={ui.rowBetween}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 600 }}>Bảo mật phiên đăng nhập</div>
                <div style={{ fontSize: 12, color: 'var(--pf-text-muted)', marginTop: 2 }}>
                  Thu hồi toàn bộ phiên đăng nhập trên các trình duyệt và điện thoại khác.
                </div>
              </div>
              <Button variant="dangerSoft" size="sm" onClick={() => setLogoutAllOpen(true)}>
                <LogOut size={14} /> Đăng xuất tất cả thiết bị
              </Button>
            </div>
          </section>
        </div>
      ) : null}

      {/* Tab 2: Achievements & Project Contributions */}
      {activeTab === 'achievements' ? (
        <div role="tabpanel" className={ui.stack}>
          {/* Real contribution summary */}
          <div className={ui.grid4}>
            <div className={ui.card} style={{ padding: 16 }}>
              <div style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>Dự án hoàn thành</div>
              <div className="pf-mono" style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>
                {currentUser.stats?.completedProjectsCount ?? 0}
              </div>
            </div>
            <div className={ui.card} style={{ padding: 16 }}>
              <div style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>Pull Request đã gộp</div>
              <div className="pf-mono" style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>
                {currentUser.stats?.mergedPrCount ?? 0}
              </div>
            </div>
            <div className={ui.card} style={{ padding: 16 }}>
              <div style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>Lỗi đã sửa (Dev)</div>
              <div className="pf-mono" style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>
                {currentUser.stats?.bugsFixedCount ?? 0}
              </div>
            </div>
            <div className={ui.card} style={{ padding: 16 }}>
              <div style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>Lỗi đã xác minh (QA)</div>
              <div className="pf-mono" style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>
                {currentUser.stats?.bugsVerifiedCount ?? 0}
              </div>
            </div>
          </div>

          {/* Achievement Cards */}
          <section className={ui.card}>
            <div className={ui.cardHeader}>
              <div className={ui.cardTitle}>
                <Award size={16} style={{ color: 'var(--pf-primary)' }} /> Thẻ thành tựu đóng góp
              </div>
            </div>

            {currentUser.achievements.length === 0 ? (
              <EmptyState
                icon={<Award size={20} />}
                title="Chưa có thẻ thành tựu nào"
                description="Khi bạn hoàn thành dự án qua Cổng nghiệm thu hoặc có đóng góp kiểm thử nổi bật, thẻ thành tựu sẽ hiển thị tại đây."
              />
            ) : (
              <div className={ui.cardBodyCompact}>
                <div className={ui.grid2}>
                  {currentUser.achievements.map((ach) => (
                    <div
                      key={ach.id}
                      style={{
                        padding: 16,
                        borderRadius: 10,
                        border: '1px solid var(--pf-border)',
                        background: 'var(--pf-surface-subtle)',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: 10,
                      }}
                    >
                      <div>
                        <div className={ui.rowBetween} style={{ marginBottom: 8 }}>
                          <span
                            style={{
                              width: 30,
                              height: 30,
                              borderRadius: 8,
                              background: 'var(--pf-primary-soft)',
                              color: 'var(--pf-primary)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            {achievementIcon(ach.category)}
                          </span>
                          {ach.projectCode ? <Badge tone="primary">{ach.projectCode}</Badge> : null}
                        </div>
                        <div style={{ fontSize: 14, fontWeight: 600 }}>{ach.title}</div>
                        <p style={{ fontSize: 12, color: 'var(--pf-text-secondary)', marginTop: 4 }}>{ach.detail}</p>
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--pf-text-faint)' }}>
                        Ghi nhận ngày {ach.issuedDate}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Certificates */}
          <section className={ui.card}>
            <div className={ui.cardHeader}>
              <div className={ui.cardTitle}>Chứng chỉ dự án số</div>
            </div>
            {myCerts.length === 0 ? (
              <EmptyState
                icon={<Award size={20} />}
                title="Chưa có chứng chỉ dự án nào"
                description="Chứng chỉ được cấp tự động khi dự án bạn tham gia vượt qua Cổng nghiệm thu."
              />
            ) : (
              <div className={ui.dividerList}>
                {myCerts.map((c) => (
                  <div key={c.code} className={ui.cardBodyCompact}>
                    <div className={ui.rowBetween}>
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 600 }}>{c.projectName}</div>
                        <div style={{ fontSize: 12, color: 'var(--pf-text-muted)', marginTop: 2 }}>
                          {c.position} · Cấp ngày {c.issuedDate} · <span className="pf-mono">{c.code}</span>
                        </div>
                      </div>
                      <Button variant="secondary" size="sm" onClick={() => navigate(`/verify/${c.code}`)}>
                        Xem trang xác minh
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}

      {/* Tab 3: Zalo Mini App & Free Multi-Channel Notifications */}
      {activeTab === 'zalo' ? (
        <div role="tabpanel" className={ui.stack}>
          <section className={ui.card}>
            <div className={ui.cardBody} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                <div
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 10,
                    background: 'var(--pf-primary-soft)',
                    color: 'var(--pf-primary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Smartphone size={20} />
                </div>
                <div>
                  <h2 style={{ fontSize: 15, fontWeight: 600 }}>
                    Zalo Mini App — Điểm danh QR &amp; Xem nhanh lịch, phòng, nhiệm vụ
                  </h2>
                  <p style={{ fontSize: 13, color: 'var(--pf-text-secondary)', marginTop: 4 }}>
                    Mở Zalo Mini App là thấy ngay trạng thái phòng P407 (hoặc phòng chuyển tạm / đóng cửa), sự kiện, nhiệm vụ, lịch trực và quét mã QR bằng camera gốc kèm định vị GPS.
                  </p>
                </div>
              </div>

              {currentUser.zaloLinked ? (
                <div className={cx(ui.notice, ui.noticeSuccess)}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <CheckCircle2 size={16} />
                    <span>
                      Đã liên kết thành công tài khoản Zalo Mini App (ngày liên kết: {currentUser.zaloLinkedAt || 'Hôm nay'}).
                    </span>
                  </span>
                </div>
              ) : zaloCode ? (
                <div
                  style={{
                    padding: 18,
                    borderRadius: 10,
                    background: 'var(--pf-surface-subtle)',
                    border: '1px solid var(--pf-border)',
                  }}
                  className={ui.stackSm}
                >
                  <div style={{ fontSize: 13, fontWeight: 600 }}>
                    Bước 1: Mở PolyFactory trên Zalo Mini App và nhập mã sau
                  </div>
                  <div
                    className="pf-mono"
                    style={{ fontSize: 26, fontWeight: 700, letterSpacing: '0.06em', color: 'var(--pf-primary)' }}
                  >
                    {zaloCode}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>
                    Mã có hiệu lực trong 5 phút. Sau khi xác nhận trên điện thoại, bấm nút bên dưới để đồng bộ.
                  </div>
                  <div className={ui.row} style={{ marginTop: 6 }}>
                    <Button variant="primary" size="sm" onClick={markZaloLinked}>
                      Kiểm tra &amp; hoàn tất kết nối
                    </Button>
                    <Button variant="secondary" size="sm" onClick={generateZaloCode}>
                      Tạo mã khác
                    </Button>
                  </div>
                </div>
              ) : (
                <div>
                  <Button variant="primary" onClick={generateZaloCode}>
                    Tạo mã liên kết Zalo Mini App
                  </Button>
                </div>
              )}
            </div>
          </section>

          <section className={ui.card}>
            <div className={ui.cardHeader}>
              <div className={ui.cardTitle}>Kênh nhận thông báo từ Web &amp; Email</div>
              <Badge tone="primary">Realtime + Email chọn lọc</Badge>
            </div>
            <div className={ui.cardBody} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ fontSize: 13, color: 'var(--pf-text-secondary)' }}>
                <strong>WebSocket Realtime trên Web:</strong> Luôn bật để cập nhật tức thời đổi phòng, đóng cửa, chuông thông báo và mã QR 15s. (PWA Web Push trên điện thoại sẽ mở rộng ở Giai đoạn 2.)
              </div>

              <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={emailOn}
                  onChange={(e) => setEmailOn(e.target.checked)}
                  style={{ marginTop: 3 }}
                />
                <div>
                  <strong>Email tự động có chọn lọc ({currentUser.email})</strong>
                  <div style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>
                    Chỉ gửi khi Quản lý bật cờ gửi email cho thông báo quan trọng hoặc giao việc đích danh, tránh spam.
                  </div>
                </div>
              </label>

              <div>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => updateNotificationPrefs({ emailAlertEnabled: emailOn })}
                >
                  Lưu cấu hình kênh thông báo
                </Button>
              </div>
            </div>
          </section>
        </div>
      ) : null}

      <Dialog
        open={logoutAllOpen}
        onClose={() => setLogoutAllOpen(false)}
        title="Đăng xuất khỏi tất cả thiết bị?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setLogoutAllOpen(false)}>
              Hủy
            </Button>
            <Button
              variant="danger"
              onClick={async () => {
                setLogoutAllOpen(false);
                await logoutAllDevices();
                navigate('/login');
              }}
            >
              Đăng xuất tất cả
            </Button>
          </>
        }
      >
        <p style={{ fontSize: 13, color: 'var(--pf-text-secondary)' }}>
          Hệ thống sẽ thu hồi toàn bộ phiên đăng nhập hiện tại và yêu cầu đăng nhập lại trên mọi thiết bị.
        </p>
      </Dialog>
    </div>
  );
};
