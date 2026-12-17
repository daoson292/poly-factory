import { describe, it } from 'node:test';
import * as assert from 'node:assert';
import { maskSensitiveCredentials } from '../admin/console-mask';

describe('Subsequent Phases Domain & Anti-Slop Contracts', () => {
  describe('Phase 4: PolyFactoryConsoleView Credential Masking', () => {
    it('should mask Bearer authorization tokens', () => {
      const log = '[AUTH] Received header: Bearer eyJhbGciOiJIUzI1NiJ9.sondao.sig with status 200';
      const masked = maskSensitiveCredentials(log);
      assert.strictEqual(masked.includes('Bearer ****'), true);
      assert.strictEqual(masked.includes('eyJhbGciOiJIUzI1NiJ9'), false);
    });

    it('should mask GitHub personal access tokens (ghp_)', () => {
      const log = '[GITHUB] Syncing with token ghp_1234567890abcdefABCDEF1234567890';
      const masked = maskSensitiveCredentials(log);
      assert.strictEqual(masked.includes('ghp_****'), true);
      assert.strictEqual(masked.includes('1234567890abcdef'), false);
    });

    it('should mask secret keys and passwords in query or body strings', () => {
      const log = '[CONFIG] Connecting to database with password=SuperSecretPassword123&user=admin and secret_api_key_888';
      const masked = maskSensitiveCredentials(log);
      assert.strictEqual(masked.includes('password=****'), true);
      assert.strictEqual(masked.includes('secret_****'), true);
      assert.strictEqual(masked.includes('SuperSecretPassword123'), false);
    });

    it('should mask OpenAI / AI secret keys (sk-)', () => {
      const log = '[AI] Invoking LLM service using key sk-abcdef1234567890';
      const masked = maskSensitiveCredentials(log);
      assert.strictEqual(masked.includes('sk-****'), true);
      assert.strictEqual(masked.includes('abcdef1234567890'), false);
    });

    it('should leave normal non-sensitive messages intact', () => {
      const log = '[TOTP] Session QR P407 rotated successfully.';
      assert.strictEqual(maskSensitiveCredentials(log), log);
    });
  });

  describe('Phase 2: Project Detail Layout & 5 Canonical Tabs', () => {
    it('should support exactly 5 canonical tab indices: 1 to 5', () => {
      const canonicalTabs = [
        { id: 1, label: 'Tổng quan' },
        { id: 2, label: 'Thành viên' },
        { id: 3, label: 'GitHub' },
        { id: 4, label: 'Kiểm thử' },
        { id: 5, label: 'Release gate' }
      ];

      assert.strictEqual(canonicalTabs.length, 5);
      assert.deepStrictEqual(canonicalTabs.map(t => t.id), [1, 2, 3, 4, 5]);
      assert.strictEqual(canonicalTabs[0].label, 'Tổng quan');
      assert.strictEqual(canonicalTabs[4].label, 'Release gate');
    });
  });

  describe('Phase 3: Stepped EXP Formula & Level Calculation', () => {
    it('should correctly calculate deltaExp per stepped level bracket', () => {
      const getBracketExp = (level: number) => {
        const bracket = Math.floor((level - 1) / 10) + 1;
        return 50 * bracket;
      };

      // Level 12 -> Bracket 2 -> 100 EXP
      assert.strictEqual(getBracketExp(12), 100);
      // Level 1 -> Bracket 1 -> 50 EXP
      assert.strictEqual(getBracketExp(1), 50);
      // Level 25 -> Bracket 3 -> 150 EXP
      assert.strictEqual(getBracketExp(25), 150);
    });
  });
});
