import React, { useState } from 'react';
import { AvatarWithFrame } from './AvatarWithFrame';
import styles from './WardrobeCustomizerView.module.css';
import { Lock } from 'lucide-react';

export interface CosmeticItem {
  id: string;
  name: string;
  type: 'AVATAR_FRAME_STATIC' | 'AVATAR_FRAME_GIF' | 'PROFILE_BANNER' | 'NAME_COLOR';
  rarity: 'COMMON' | 'RARE' | 'EPIC' | 'LEGENDARY';
  filePath: string;
  requiredLevel: number;
  isUnlocked: boolean;
  isEquipped: boolean;
}

interface WardrobeCustomizerViewProps {
  userLevel: number;
  userName: string;
  inventory: CosmeticItem[];
  onEquipCosmetic: (cosmeticId: string) => Promise<void>;
  onUnequipCosmetic: (cosmeticId: string) => Promise<void>;
}

export const WardrobeCustomizerView: React.FC<WardrobeCustomizerViewProps> = ({
  userLevel,
  userName,
  inventory,
  onEquipCosmetic,
  onUnequipCosmetic
}) => {
  const [activeTab, setActiveTab] = useState<'FRAME' | 'BANNER' | 'COLOR'>('FRAME');

  const equippedFrame = inventory.find(i => (i.type === 'AVATAR_FRAME_STATIC' || i.type === 'AVATAR_FRAME_GIF') && i.isEquipped);
  const equippedBanner = inventory.find(i => i.type === 'PROFILE_BANNER' && i.isEquipped);
  const equippedColor = inventory.find(i => i.type === 'NAME_COLOR' && i.isEquipped);

  const filteredItems = inventory.filter(i => {
    if (activeTab === 'FRAME') return i.type === 'AVATAR_FRAME_STATIC' || i.type === 'AVATAR_FRAME_GIF';
    if (activeTab === 'BANNER') return i.type === 'PROFILE_BANNER';
    return i.type === 'NAME_COLOR';
  });

  const getRarityColor = (r: string) => {
    switch (r) {
      case 'LEGENDARY':
        return 'var(--pf-medal-gold)';
      case 'EPIC':
        return 'var(--pf-violet)';
      case 'RARE':
        return 'var(--pf-info)';
      default:
        return 'var(--pf-text-muted)';
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.titleArea}>
        <h3>Tủ Đồ & Trang Trí Hồ Sơ Cá Nhân (Wardrobe)</h3>
        <p>
          Trang bị khung avatar tĩnh & GIF, hình nền bìa và màu tên đặc trưng mở khóa theo cấp độ.
        </p>
      </div>

      {/* Live Preview Box */}
      <div
        className={styles.previewBox}
        style={{
          backgroundImage: equippedBanner ? `url(${equippedBanner.filePath})` : 'none'
        }}
      >
        <div className={styles.previewContent}>
          <AvatarWithFrame
            name={userName}
            frameUrl={equippedFrame?.filePath}
            size={80}
          />
          <div>
            <div style={{ fontSize: '18px', fontWeight: 'bold', color: equippedColor ? equippedColor.filePath : 'var(--pf-text)' }}>
              {userName}
            </div>
            <div style={{ fontSize: '12px', color: 'var(--pf-text-secondary)', marginTop: '4px' }}>
              Level {userLevel} • PolyFactory Workshop
            </div>
          </div>
        </div>
      </div>

      {/* Category Tabs */}
      <div className={styles.tabsRow}>
        <button
          onClick={() => setActiveTab('FRAME')}
          className={`${styles.tabBtn} ${activeTab === 'FRAME' ? styles.tabBtnActive : ''}`}
        >
          Khung Avatar
        </button>
        <button
          onClick={() => setActiveTab('BANNER')}
          className={`${styles.tabBtn} ${activeTab === 'BANNER' ? styles.tabBtnActive : ''}`}
        >
          Khung Bìa
        </button>
        <button
          onClick={() => setActiveTab('COLOR')}
          className={`${styles.tabBtn} ${activeTab === 'COLOR' ? styles.tabBtnActive : ''}`}
        >
          Màu Tên
        </button>
      </div>

      {/* Inventory Grid */}
      <div className={styles.grid}>
        {filteredItems.map((item) => {
          const isLocked = !item.isUnlocked && userLevel < item.requiredLevel;

          return (
            <div
              key={item.id}
              className={`${styles.itemCard} ${item.isEquipped ? styles.itemCardEquipped : ''}`}
              style={{
                borderColor: item.isEquipped ? 'var(--pf-success)' : getRarityColor(item.rarity)
              }}
            >
              <div>
                <div className={styles.itemTop}>
                  <span className={styles.itemName}>{item.name}</span>
                  <span className={styles.rarity} style={{ color: getRarityColor(item.rarity) }}>
                    {item.rarity}
                  </span>
                </div>
                <div className={styles.itemReq}>
                  {item.requiredLevel > 0 ? `Yêu cầu: Level ${item.requiredLevel}` : 'Vật phẩm mặc định'}
                </div>
              </div>

              <div className={styles.itemAction}>
                {isLocked ? (
                  <button disabled className={styles.btnLock}>
                    <Lock size={12} strokeWidth={1.8} />
                    <span>Mở khóa ở Lv.{item.requiredLevel}</span>
                  </button>
                ) : item.isEquipped ? (
                  <button
                    onClick={() => onUnequipCosmetic(item.id)}
                    className={styles.btnUnequip}
                  >
                    Tháo Ra
                  </button>
                ) : (
                  <button
                    onClick={() => onEquipCosmetic(item.id)}
                    className={styles.btnEquip}
                  >
                    Trang Bị
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
