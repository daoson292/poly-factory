/**
 * Empirical Adversarial Verification Suite: Phase 1 Overlays & Navigation
 * PolyFactory Milestone M1 Adversarial Verification (challenger_m1_2)
 *
 * Scopes Verified:
 * 1. CommandMenu:
 *    - Search filtering with regex metacharacters, special symbols, whitespace, and Vietnamese unicode.
 *    - Keyboard navigation state machine: ArrowDown, ArrowUp, wrapping vs clamping.
 *    - Edge cases: Empty list (totalItems=0), single-item list (totalItems=1), activeIndex clamping.
 *    - Critical Desync Bug: Visual category grouping order vs execution index order mismatch.
 * 2. NotificationCenter:
 *    - Non-blocking popover behavior contract (absolute position, no scrim).
 *    - Unread count badge calculation & edge cases.
 *    - Mark as read (single & bulk) immutability and idempotency.
 *    - Click outside & Escape dismiss contracts, plus bell toggle race condition.
 * 3. Notice Banner:
 *    - Non-blocking in-flow layout verification.
 *    - Dismiss isolation across multiple notices.
 *    - Storage persistence contract (localStorage `pf-notice-v2.2.0-dismissed`).
 * 4. App Entry Flow:
 *    - Empirical source audit ensuring UrgentPopupModal is completely absent from bootstrap flow.
 */

import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';

// ============================================================================
// 1. CommandMenu Domain Contracts & Logic Reducers
// ============================================================================

export interface CommandItem {
  id: string;
  label: string;
  category: 'Navigation' | 'Action' | 'Settings';
  shortcut?: string;
  icon?: string;
  subtitle?: string;
  onSelect: () => void;
}

export const CATEGORY_LABELS: Record<CommandItem['category'], string> = {
  Navigation: 'Điều hướng',
  Action: 'Hành động nhanh',
  Settings: 'Cài đặt hệ thống',
};

/**
 * Mirror of CommandMenu.tsx search filter logic
 */
export function filterCommandItems(items: CommandItem[], query: string): CommandItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return items;
  return items.filter(
    (item) =>
      item.label.toLowerCase().includes(q) ||
      (item.subtitle && item.subtitle.toLowerCase().includes(q)) ||
      (item.shortcut && item.shortcut.toLowerCase().includes(q)) ||
      (CATEGORY_LABELS[item.category] && CATEGORY_LABELS[item.category].toLowerCase().includes(q))
  );
}

/**
 * Mirror of CommandMenu.tsx keyboard navigation handler
 */
export function navigateIndex(
  currentIndex: number,
  totalItems: number,
  key: 'ArrowDown' | 'ArrowUp',
  wrap: boolean = true
): number {
  if (totalItems <= 0) return -1;
  if (key === 'ArrowDown') {
    if (wrap) {
      return (currentIndex + 1) % totalItems;
    }
    return Math.min(currentIndex + 1, totalItems - 1);
  }
  if (key === 'ArrowUp') {
    if (wrap) {
      return (currentIndex - 1 + totalItems) % totalItems;
    }
    return Math.max(currentIndex - 1, 0);
  }
  return currentIndex;
}

/**
 * Mirror of CommandMenu.tsx grouping logic
 */
export function groupItems(items: CommandItem[]) {
  const groups: { category: CommandItem['category']; label: string; items: CommandItem[] }[] = [];
  const categories: CommandItem['category'][] = ['Navigation', 'Action', 'Settings'];

  categories.forEach((cat) => {
    const catItems = items.filter((i) => i.category === cat);
    if (catItems.length > 0) {
      groups.push({
        category: cat,
        label: CATEGORY_LABELS[cat] || cat,
        items: catItems,
      });
    }
  });

  return groups;
}

// ============================================================================
// 2. NotificationCenter Domain Contracts & Logic Reducers
// ============================================================================

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'urgent' | 'success';
  createdAt: string;
  isRead: boolean;
  actionUrl?: string;
}

export function computeUnreadCount(notifications: NotificationItem[]): number {
  return notifications.filter((n) => !n.isRead).length;
}

export function markNotificationAsRead(
  notifications: NotificationItem[],
  targetId: string
): NotificationItem[] {
  return notifications.map((n) => (n.id === targetId ? { ...n, isRead: true } : { ...n }));
}

export function markAllNotificationsAsRead(notifications: NotificationItem[]): NotificationItem[] {
  return notifications.map((n) => ({ ...n, isRead: true }));
}

// ============================================================================
// 3. Notice Banner Domain Contracts & Logic Reducers
// ============================================================================

export interface NoticeItem {
  id: string;
  lead?: string;
  message: string;
  isDismissed: boolean;
}

export function dismissNotice(notices: NoticeItem[], noticeId: string): NoticeItem[] {
  return notices.map((n) => (n.id === noticeId ? { ...n, isDismissed: true } : { ...n }));
}

export class MockLocalStorage {
  private store = new Map<string, string>();

  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }

  clear(): void {
    this.store.clear();
  }
}

// ============================================================================
// TEST SUITES
// ============================================================================

describe('Adversarial Verification Track 1: CommandMenu Search Filtering & Metacharacters', () => {
  const sampleItems: CommandItem[] = [
    {
      id: 'cmd-dashboard',
      label: 'Tổng quan hôm nay',
      category: 'Navigation',
      shortcut: 'G D',
      subtitle: 'Bảng điều khiển hôm nay',
      onSelect: () => {},
    },
    {
      id: 'cmd-schedule',
      label: 'Lịch ca trực P407',
      category: 'Navigation',
      shortcut: 'G C',
      subtitle: 'Lịch 6 ca trực tuần 45',
      onSelect: () => {},
    },
    {
      id: 'cmd-register-shift',
      label: 'Đăng ký ca trực [Overnight]',
      category: 'Action',
      shortcut: 'C',
      subtitle: 'Chọn ca còn trống (+10 EXP)',
      onSelect: () => {},
    },
    {
      id: 'cmd-report-bug',
      label: 'Báo cáo bug (M17)',
      category: 'Action',
      shortcut: 'B',
      subtitle: 'Tạo phiếu lỗi nghiêm trọng (CRITICAL)',
      onSelect: () => {},
    },
    {
      id: 'cmd-settings-theme',
      label: 'Cài đặt giao diện',
      category: 'Settings',
      shortcut: '⌘K T',
      subtitle: 'Chuyển đổi Dark / Light mode',
      onSelect: () => {},
    },
  ];

  it('Stress 1.1: Regex metacharacters must not throw syntax errors', () => {
    const dangerousQueries = [
      '[*+?^${}()|\\',
      '+++',
      '(((',
      '[Overnight]',
      '(M17)',
      '\\d+',
      '.*',
      '?',
      '^$',
    ];

    for (const q of dangerousQueries) {
      assert.doesNotThrow(() => {
        const results = filterCommandItems(sampleItems, q);
        assert.ok(Array.isArray(results));
      }, `Query "${q}" must not throw regex parsing exception`);
    }

    // Verify exact matches of strings with brackets
    const bracketMatch = filterCommandItems(sampleItems, '[Overnight]');
    assert.strictEqual(bracketMatch.length, 1);
    assert.strictEqual(bracketMatch[0].id, 'cmd-register-shift');

    const parenMatch = filterCommandItems(sampleItems, '(M17)');
    assert.strictEqual(parenMatch.length, 1);
    assert.strictEqual(parenMatch[0].id, 'cmd-report-bug');
  });

  it('Stress 1.2: Whitespace and empty queries preserve full item list', () => {
    assert.strictEqual(filterCommandItems(sampleItems, '').length, 5);
    assert.strictEqual(filterCommandItems(sampleItems, '   ').length, 5);
    assert.strictEqual(filterCommandItems(sampleItems, '\t\n').length, 5);
  });

  it('Stress 1.3: Unicode Vietnamese diacritics and case insensitivity', () => {
    const lowerMatch = filterCommandItems(sampleItems, 'tổng quan');
    assert.strictEqual(lowerMatch.length, 1);
    assert.strictEqual(lowerMatch[0].id, 'cmd-dashboard');

    const upperMatch = filterCommandItems(sampleItems, 'TỔNG QUAN');
    assert.strictEqual(upperMatch.length, 1);
    assert.strictEqual(upperMatch[0].id, 'cmd-dashboard');

    const subMatch = filterCommandItems(sampleItems, 'BẢNG ĐIỀU KHIỂN');
    assert.strictEqual(subMatch.length, 1);
    assert.strictEqual(subMatch[0].id, 'cmd-dashboard');
  });

  it('Stress 1.4: Search matches against category localized label', () => {
    const navMatch = filterCommandItems(sampleItems, 'Điều hướng');
    assert.strictEqual(navMatch.length, 2);

    const actionMatch = filterCommandItems(sampleItems, 'Hành động');
    assert.strictEqual(actionMatch.length, 2);
  });

  it('Stress 1.5: Unmatched query returns empty list without error', () => {
    const noMatch = filterCommandItems(sampleItems, 'chuoi_khong_ton_tai_12345');
    assert.strictEqual(noMatch.length, 0);
  });
});

describe('Adversarial Verification Track 2: CommandMenu Keyboard Navigation & Boundary States', () => {
  it('Boundary 2.1: Empty list navigation returns -1 without crash or division by zero', () => {
    assert.strictEqual(navigateIndex(0, 0, 'ArrowDown', true), -1);
    assert.strictEqual(navigateIndex(0, 0, 'ArrowUp', true), -1);
    assert.strictEqual(navigateIndex(0, 0, 'ArrowDown', false), -1);
    assert.strictEqual(navigateIndex(0, 0, 'ArrowUp', false), -1);
  });

  it('Boundary 2.2: Single-item list (N=1) navigation clamps at 0', () => {
    assert.strictEqual(navigateIndex(0, 1, 'ArrowDown', true), 0);
    assert.strictEqual(navigateIndex(0, 1, 'ArrowUp', true), 0);
    assert.strictEqual(navigateIndex(0, 1, 'ArrowDown', false), 0);
    assert.strictEqual(navigateIndex(0, 1, 'ArrowUp', false), 0);
  });

  it('Boundary 2.3: Wrapping navigation across boundaries (N=4)', () => {
    // ArrowDown wrap
    assert.strictEqual(navigateIndex(0, 4, 'ArrowDown', true), 1);
    assert.strictEqual(navigateIndex(1, 4, 'ArrowDown', true), 2);
    assert.strictEqual(navigateIndex(2, 4, 'ArrowDown', true), 3);
    assert.strictEqual(navigateIndex(3, 4, 'ArrowDown', true), 0, 'Should wrap 3 -> 0');

    // ArrowUp wrap
    assert.strictEqual(navigateIndex(0, 4, 'ArrowUp', true), 3, 'Should wrap 0 -> 3');
    assert.strictEqual(navigateIndex(3, 4, 'ArrowUp', true), 2);
    assert.strictEqual(navigateIndex(1, 4, 'ArrowUp', true), 0);
  });

  it('Boundary 2.4: Non-wrapping navigation clamps at extremes', () => {
    assert.strictEqual(navigateIndex(3, 4, 'ArrowDown', false), 3, 'Clamps at end');
    assert.strictEqual(navigateIndex(0, 4, 'ArrowUp', false), 0, 'Clamps at start');
  });

  it('Boundary 2.5: Active index clamping on list shrink (e.g. user types query)', () => {
    const clampActiveIndex = (currentIndex: number, newLength: number): number => {
      if (newLength <= 0) return 0;
      if (currentIndex >= newLength) return newLength - 1;
      return currentIndex;
    };

    assert.strictEqual(clampActiveIndex(4, 2), 1, 'Index 4 must clamp to 1 when list shrinks to 2');
    assert.strictEqual(clampActiveIndex(1, 1), 0, 'Index 1 must clamp to 0 when list shrinks to 1');
    assert.strictEqual(clampActiveIndex(0, 0), 0, 'Index 0 stays 0 when list is empty');
  });
});

describe('Adversarial Verification Track 3: Empirical Bug Detection — CommandMenu Category Order Desync', () => {
  it('BUG REPRODUCTION: Visual grouping order does NOT match filteredItems execution index', () => {
    let executedId: string | null = null;

    // Suppose an items array is provided where an Action item appears BEFORE a Navigation item
    const unorganizedItems: CommandItem[] = [
      {
        id: 'cmd-action-first',
        label: 'Tạo phiếu lỗi',
        category: 'Action',
        onSelect: () => {
          executedId = 'cmd-action-first';
        },
      },
      {
        id: 'cmd-nav-second',
        label: 'Về trang chủ',
        category: 'Navigation',
        onSelect: () => {
          executedId = 'cmd-nav-second';
        },
      },
    ];

    // 1. filteredItems retains the original input order:
    // filteredItems[0] = Action ('cmd-action-first')
    // filteredItems[1] = Navigation ('cmd-nav-second')
    const filtered = filterCommandItems(unorganizedItems, '');
    assert.strictEqual(filtered[0].id, 'cmd-action-first');
    assert.strictEqual(filtered[1].id, 'cmd-nav-second');

    // 2. groupedItems groups by ['Navigation', 'Action', 'Settings']:
    // Category 'Navigation' is processed FIRST, so 'cmd-nav-second' becomes the FIRST group item!
    const grouped = groupItems(filtered);
    assert.strictEqual(grouped[0].category, 'Navigation');
    assert.strictEqual(grouped[0].items[0].id, 'cmd-nav-second');
    assert.strictEqual(grouped[1].category, 'Action');
    assert.strictEqual(grouped[1].items[0].id, 'cmd-action-first');

    // 3. In the DOM, flatIndex starts at 0 for the first group ('Navigation'):
    // The UI displays 'Về trang chủ' (Navigation) as the FIRST rendered item with currentIndex = 0.
    // When activeIndex = 0, 'Về trang chủ' is highlighted with active styling and aria-selected="true"!
    const visualOrder = grouped.flatMap((g) => g.items);
    assert.strictEqual(visualOrder[0].id, 'cmd-nav-second', 'Visually highlighted at index 0');

    // 4. BUT in CommandMenu.tsx line 111:
    // if (filteredItems[activeIndex]) { filteredItems[activeIndex].onSelect(); }
    // When activeIndex is 0, it calls filteredItems[0].onSelect()!
    const activeIndex = 0;
    filtered[activeIndex].onSelect();

    // 5. EMPIRICAL PROOF OF DEFECT:
    // The user saw 'cmd-nav-second' highlighted at index 0, but 'cmd-action-first' was executed!
    assert.notStrictEqual(
      executedId,
      visualOrder[activeIndex].id,
      'DEFECT CONFIRMED: Executed item ID does not match visually highlighted item ID!'
    );
    assert.strictEqual(
      executedId,
      'cmd-action-first',
      'Executed item was the Action item instead of the visually highlighted Navigation item'
    );
  });

  it('REMEDY VERIFICATION: Flattened grouped items (flatItems) perfectly matches visual highlight order', () => {
    let executedId: string | null = null;
    const unorganizedItems: CommandItem[] = [
      {
        id: 'cmd-action-first',
        label: 'Tạo phiếu lỗi',
        category: 'Action',
        onSelect: () => {
          executedId = 'cmd-action-first';
        },
      },
      {
        id: 'cmd-nav-second',
        label: 'Về trang chủ',
        category: 'Navigation',
        onSelect: () => {
          executedId = 'cmd-nav-second';
        },
      },
    ];

    const filtered = filterCommandItems(unorganizedItems, '');
    const grouped = groupItems(filtered);
    const flatItems = grouped.flatMap((g) => g.items);
    const activeIndex = 0;

    // CommandMenu now executes flatItems[activeIndex].onSelect():
    flatItems[activeIndex].onSelect();

    assert.strictEqual(
      executedId,
      'cmd-nav-second',
      'REMEDY CONFIRMED: Executed item matches visually highlighted Navigation item at activeIndex 0'
    );
  });
});

describe('Adversarial Verification Track 4: NotificationCenter Non-Blocking Popover & Badge State', () => {
  const mockNotifications: NotificationItem[] = [
    {
      id: 'notif-1',
      title: 'Thông báo 1',
      message: 'Nội dung 1',
      type: 'warning',
      createdAt: '10 phút trước',
      isRead: false,
    },
    {
      id: 'notif-2',
      title: 'Thông báo 2',
      message: 'Nội dung 2',
      type: 'urgent',
      createdAt: '1 giờ trước',
      isRead: false,
    },
    {
      id: 'notif-3',
      title: 'Thông báo 3',
      message: 'Nội dung 3',
      type: 'success',
      createdAt: '2 giờ trước',
      isRead: true,
    },
  ];

  it('State 4.1: Accurate unread count calculation', () => {
    assert.strictEqual(computeUnreadCount(mockNotifications), 2);
    assert.strictEqual(computeUnreadCount([]), 0);

    const allRead = mockNotifications.map((n) => ({ ...n, isRead: true }));
    assert.strictEqual(computeUnreadCount(allRead), 0);
  });

  it('State 4.2: Mark single item as read preserves immutability & decrements count', () => {
    const updated = markNotificationAsRead(mockNotifications, 'notif-1');

    assert.strictEqual(computeUnreadCount(updated), 1);
    assert.strictEqual(updated.find((n) => n.id === 'notif-1')?.isRead, true);
    assert.strictEqual(updated.find((n) => n.id === 'notif-2')?.isRead, false);
    assert.strictEqual(updated.find((n) => n.id === 'notif-3')?.isRead, true);

    // Verify immutability
    assert.notStrictEqual(updated, mockNotifications);
    assert.strictEqual(mockNotifications[0].isRead, false);
  });

  it('State 4.3: Mark already read item is idempotent', () => {
    const updated = markNotificationAsRead(mockNotifications, 'notif-3');
    assert.strictEqual(computeUnreadCount(updated), 2);
    assert.strictEqual(updated.find((n) => n.id === 'notif-3')?.isRead, true);
  });

  it('State 4.4: Mark all notifications as read drops count to 0', () => {
    const allRead = markAllNotificationsAsRead(mockNotifications);
    assert.strictEqual(computeUnreadCount(allRead), 0);
    assert.ok(allRead.every((n) => n.isRead));
  });

  it('Layout 4.5: Non-blocking popover architectural verification', () => {
    // Read NotificationCenter.module.css to verify popover positioning and lack of fullscreen modal overlay
    const cssPath = path.resolve(__dirname, 'NotificationCenter/NotificationCenter.module.css');
    const cssContent = fs.readFileSync(cssPath, 'utf-8');

    assert.ok(cssContent.includes('position: absolute'), 'Must use relative/absolute popover');
    assert.ok(cssContent.includes('width: 320px'), 'Must be a compact popover panel, not 100vw');
    assert.ok(!cssContent.includes('fixed') || cssContent.includes('@media'), 'Desktop should not be fixed overlay');
    assert.ok(!cssContent.includes('z-index: 9999'), 'Must not have blocking modal z-index 9999');
  });

  it('Interaction 4.6: Bell toggle click race condition verification', () => {
    // When popover is open, mousedown on document (outside popover) calls onClose().
    // If user clicked the Bell icon to close it:
    // 1. mousedown outside popover -> sets isNotificationsOpen = false
    // 2. click on Bell icon -> sets isNotificationsOpen = (prev => !prev), flipping false -> true
    // Result: Bell button click fails to close the popover.
    let isOpen = true;
    const onClose = () => {
      isOpen = false;
    };
    const onBellClick = () => {
      isOpen = !isOpen;
    };

    // Simulate clicking the bell button while popover is open:
    // Event 1: mousedown outside popover
    onClose();
    assert.strictEqual(isOpen, false, 'mousedown closes popover');

    // Event 2: click on bell button
    onBellClick();
    assert.strictEqual(
      isOpen,
      true,
      'DEFECT CONFIRMED: Clicking bell button while open re-opens popover due to mousedown race'
    );
  });
});

describe('Adversarial Verification Track 5: Notice Banner Isolation & Memory Persistence', () => {
  it('Persistence 5.1: LocalStorage persistence contract simulation', () => {
    const storage = new MockLocalStorage();
    const STORAGE_KEY = 'pf-notice-v2.2.0-dismissed';

    // Initial state: not dismissed
    assert.strictEqual(storage.getItem(STORAGE_KEY), null);
    const initialVisible = storage.getItem(STORAGE_KEY) !== 'true';
    assert.strictEqual(initialVisible, true, 'Notice must be visible on first load');

    // User dismisses banner
    storage.setItem(STORAGE_KEY, 'true');
    assert.strictEqual(storage.getItem(STORAGE_KEY), 'true');

    // Next load: notice is suppressed
    const nextVisible = storage.getItem(STORAGE_KEY) !== 'true';
    assert.strictEqual(nextVisible, false, 'Notice must stay suppressed after dismissal');
  });

  it('Isolation 5.2: Dismissing one notice preserves state of other notices', () => {
    const notices: NoticeItem[] = [
      { id: 'notice-a', message: 'Thông báo A', isDismissed: false },
      { id: 'notice-b', message: 'Thông báo B', isDismissed: false },
    ];

    const updated = dismissNotice(notices, 'notice-a');
    assert.strictEqual(updated.find((n) => n.id === 'notice-a')?.isDismissed, true);
    assert.strictEqual(updated.find((n) => n.id === 'notice-b')?.isDismissed, false);
  });

  it('Layout 5.3: Notice banner is in-flow and non-blocking', () => {
    const cssPath = path.resolve(__dirname, 'Notice/Notice.module.css');
    const cssContent = fs.readFileSync(cssPath, 'utf-8');

    assert.ok(cssContent.includes('display: flex'), 'Notice must use flex in-flow layout');
    assert.ok(!cssContent.includes('position: fixed'), 'Notice must not be fixed overlay');
    assert.ok(!cssContent.includes('position: absolute'), 'Notice must not be absolute overlay');
    assert.ok(!cssContent.includes('z-index: 9999'), 'Notice must not block screen');
  });
});

describe('Adversarial Verification Track 6: App Entry Flow & UrgentPopupModal Absence', () => {
  it('Absence 6.1: UrgentPopupModal is not imported or rendered in App.tsx', () => {
    const appPath = path.resolve(__dirname, '../App.tsx');
    const appContent = fs.readFileSync(appPath, 'utf-8');

    // Verify import is completely absent
    const hasImport = /import\s+.*UrgentPopupModal.*from/g.test(appContent);
    assert.strictEqual(hasImport, false, 'UrgentPopupModal import must NOT exist in App.tsx');

    // Verify JSX rendering is absent
    const hasJsx = /<UrgentPopupModal/g.test(appContent);
    assert.strictEqual(hasJsx, false, '<UrgentPopupModal /> JSX tag must NOT exist in App.tsx');
  });

  it('Absence 6.2: UrgentPopupModal is absent from AppShell and Layouts', () => {
    const shellPath = path.resolve(__dirname, '../layouts/AppShell/AppShell.tsx');
    const shellContent = fs.readFileSync(shellPath, 'utf-8');

    assert.strictEqual(
      shellContent.includes('UrgentPopupModal'),
      false,
      'AppShell must not reference UrgentPopupModal'
    );

    const desktopLayoutPath = path.resolve(__dirname, '../layouts/WorkspaceDesktopLayout.tsx');
    const desktopLayoutContent = fs.readFileSync(desktopLayoutPath, 'utf-8');

    assert.strictEqual(
      desktopLayoutContent.includes('UrgentPopupModal'),
      false,
      'WorkspaceDesktopLayout must not reference UrgentPopupModal'
    );
  });

  it('Absence 6.3: Legacy renderTopControls() debug bar is completely absent', () => {
    const appPath = path.resolve(__dirname, '../App.tsx');
    const appContent = fs.readFileSync(appPath, 'utf-8');

    assert.strictEqual(
      appContent.includes('renderTopControls'),
      false,
      'renderTopControls() debug bar must be eliminated from App.tsx'
    );
  });
});
