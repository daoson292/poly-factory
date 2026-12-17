import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Search } from 'lucide-react';
import { cx } from '@/ui/cx';
import styles from './CommandMenu.module.css';

export interface CommandItem {
  id: string;
  label: string;
  category: 'Navigation' | 'Action' | 'Settings';
  shortcut?: string;
  icon?: React.ReactNode;
  subtitle?: string;
  onSelect: () => void;
}

export interface CommandMenuProps {
  isOpen: boolean;
  onClose: () => void;
  items: CommandItem[];
}

const CATEGORY_LABELS: Record<CommandItem['category'], string> = {
  Navigation: 'Điều hướng',
  Action: 'Hành động nhanh',
  Settings: 'Cài đặt hệ thống',
};

export const CommandMenu: React.FC<CommandMenuProps> = ({
  isOpen,
  onClose,
  items,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // Filter items matching query
  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        (item.subtitle && item.subtitle.toLowerCase().includes(q)) ||
        (item.shortcut && item.shortcut.toLowerCase().includes(q)) ||
        CATEGORY_LABELS[item.category].toLowerCase().includes(q)
    );
  }, [items, query]);

  // Group filtered items
  const groupedItems = useMemo(() => {
    const groups: { category: CommandItem['category']; label: string; items: CommandItem[] }[] = [];
    const categories: CommandItem['category'][] = ['Navigation', 'Action', 'Settings'];

    categories.forEach((cat) => {
      const catItems = filteredItems.filter((i) => i.category === cat);
      if (catItems.length > 0) {
        groups.push({
          category: cat,
          label: CATEGORY_LABELS[cat] || cat,
          items: catItems,
        });
      }
    });

    return groups;
  }, [filteredItems]);

  // Flattened list in exact category rendering order
  const flatItems = useMemo(() => {
    return groupedItems.flatMap((g) => g.items);
  }, [groupedItems]);

  // Reset index & focus input when modal opens
  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  // Keep active index in bounds
  useEffect(() => {
    if (activeIndex >= flatItems.length && flatItems.length > 0) {
      setActiveIndex(flatItems.length - 1);
    }
  }, [flatItems.length, activeIndex]);

  // Scroll active item into view
  useEffect(() => {
    if (itemRefs.current[activeIndex]) {
      itemRefs.current[activeIndex]?.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex]);

  // Keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (flatItems.length === 0) return;
      setActiveIndex((prev) => (prev + 1) % flatItems.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (flatItems.length === 0) return;
      setActiveIndex((prev) => (prev - 1 + flatItems.length) % flatItems.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (flatItems[activeIndex]) {
        flatItems[activeIndex].onSelect();
        onClose();
      }
    }
  };

  if (!isOpen) return null;

  let flatIndex = 0;

  return (
    <div
      className={styles.overlay}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      role="presentation"
    >
      <div
        className={styles.palette}
        role="dialog"
        aria-modal="true"
        aria-label="Bảng lệnh PolyFactory"
        onKeyDown={handleKeyDown}
      >
        <div className={styles.searchBar}>
          <Search size={16} className={styles.searchIcon} aria-hidden="true" strokeWidth={1.8} />
          <input
            ref={inputRef}
            type="text"
            className={styles.searchInput}
            placeholder="Tìm trang, hành động hoặc phím tắt…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            autoComplete="off"
            spellCheck={false}
            aria-autocomplete="list"
          />
          <kbd className={styles.escBadge}>ESC</kbd>
        </div>

        <div className={styles.body} role="listbox">
          {flatItems.length === 0 ? (
            <div className={styles.emptyState}>
              Không tìm thấy lệnh nào phù hợp với &ldquo;{query}&rdquo;.
            </div>
          ) : (
            groupedItems.map((group) => (
              <div key={group.category} role="group" aria-label={group.label}>
                <p className={styles.groupTitle}>{group.label}</p>
                {group.items.map((item) => {
                  const currentIndex = flatIndex;
                  const isActive = currentIndex === activeIndex;
                  flatIndex += 1;

                  return (
                    <button
                      key={item.id}
                      ref={(el) => {
                        itemRefs.current[currentIndex] = el;
                      }}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      className={cx(styles.item, isActive && styles.active)}
                      onClick={() => {
                        item.onSelect();
                        onClose();
                      }}
                      onMouseEnter={() => setActiveIndex(currentIndex)}
                    >
                      {item.icon && (
                        <span className={styles.itemIcon} aria-hidden="true">
                          {item.icon}
                        </span>
                      )}
                      <span className={styles.itemCopy}>
                        <span className={styles.itemTitle}>{item.label}</span>
                        {item.subtitle && (
                          <span className={styles.itemSub}>{item.subtitle}</span>
                        )}
                      </span>
                      {item.shortcut && (
                        <kbd className={styles.itemShortcut}>{item.shortcut}</kbd>
                      )}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <div className={styles.footer}>
          <span className={styles.footerHint}>
            <kbd className={styles.footerKbd}>↑</kbd>
            <kbd className={styles.footerKbd}>↓</kbd> di chuyển
          </span>
          <span className={styles.footerHint}>
            <kbd className={styles.footerKbd}>↵</kbd> chọn
          </span>
          <span className={styles.footerHint}>
            <kbd className={styles.footerKbd}>esc</kbd> đóng
          </span>
          <span className={styles.footerBrand}>PolyFactory Command</span>
        </div>
      </div>
    </div>
  );
};

export default CommandMenu;
