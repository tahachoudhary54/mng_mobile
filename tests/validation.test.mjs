import { test, describe, mock } from 'node:test';
import assert from 'node:assert/strict';
import { isValidEmail, isValidIsoDate, createActionCooldown } from '../src/utils/validation.js';

describe('isValidEmail', () => {
  test('accepts normal emails', () => {
    assert.equal(isValidEmail('user@example.com'), true);
    assert.equal(isValidEmail('  USER@Example.COM '), true);
    assert.equal(isValidEmail('a.b+c@sub.example.co.in'), true);
  });

  test('rejects empty and malformed emails', () => {
    for (const value of ['', null, undefined, 'plain', 'a@b', 'a b@c.com', '@example.com', 'user@.com', 'user@example.']) {
      assert.equal(isValidEmail(value), false, `expected false for ${JSON.stringify(value)}`);
    }
  });

  test('rejects emails longer than 254 characters', () => {
    const long = `${'a'.repeat(250)}@b.com`;
    assert.equal(isValidEmail(long), false);
  });
});

describe('isValidIsoDate', () => {
  test('accepts valid YYYY-MM-DD dates', () => {
    for (const value of ['2026-01-01', '2024-02-29', '1999-12-31', ' 2026-06-15 ']) {
      assert.equal(isValidIsoDate(value), true, value);
    }
  });

  test('rejects invalid dates and formats', () => {
    for (const value of ['', null, '2026-1-1', '01-01-2026', '2026-02-30', '2025-02-29', '2026-13-01', '2026-00-10', '2026-04-31', 'abc']) {
      assert.equal(isValidIsoDate(value), false, String(value));
    }
  });
});

describe('createActionCooldown', () => {
  test('blocks repeated triggers inside the window, then allows again', () => {
    mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
    try {
      const canRun = createActionCooldown(2000);
      assert.equal(canRun(), true);
      mock.timers.tick(500);
      assert.equal(canRun(), false);
      mock.timers.tick(1500);
      assert.equal(canRun(), true);
      assert.equal(canRun(), false);
    } finally {
      mock.timers.reset();
    }
  });

  test('defaults to 2000ms', () => {
    mock.timers.enable({ apis: ['Date'], now: 5_000_000 });
    try {
      const canRun = createActionCooldown();
      assert.equal(canRun(), true);
      mock.timers.tick(1999);
      assert.equal(canRun(), false);
      mock.timers.tick(1);
      assert.equal(canRun(), true);
    } finally {
      mock.timers.reset();
    }
  });
});
