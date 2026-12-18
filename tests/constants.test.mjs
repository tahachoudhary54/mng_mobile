import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import * as api from '../src/config/api.js';
import { DOCUMENT_CATEGORIES, DOCUMENT_STATUSES, DOCUMENT_SORT_OPTIONS } from '../src/constants/documentsConfig.js';
import { NOTIFICATION_FILTERS, REMINDER_DAY_OPTIONS } from '../src/constants/notificationsConfig.js';
import { ASSET_CATEGORIES } from '../src/constants/assetsConfig.js';
import { SUGGESTED_QUESTIONS } from '../src/constants/assistantConfig.js';
import { INVOICE_FILTERS } from '../src/constants/billingConfig.js';
import { QUICK_ACCESS_ITEMS, EXPLORE_MODULES, ONBOARDING_STEPS } from '../src/constants/dashboardConfig.js';
import { ONBOARDING_SLIDES } from '../src/constants/onboardingData.js';

describe('api endpoints config', () => {
  test('all endpoint paths start with /api/ and have no trailing slash', () => {
    for (const [groupName, group] of Object.entries(api)) {
      if (!groupName.endsWith('_ENDPOINTS')) continue;
      for (const [key, value] of Object.entries(group)) {
        const paths = typeof value === 'function' ? [value('id1')] : [value];
        for (const p of paths) {
          assert.match(p, /^\/api\//, `${groupName}.${key}`);
          assert.ok(!p.endsWith('/'), `${groupName}.${key} has trailing slash`);
        }
      }
    }
  });

  test('API base URL and timeout are set', () => {
    assert.equal(api.API_BASE_URL, 'https://api.mngwell.xyz');
    assert.equal(api.REQUEST_TIMEOUT_MS, 15000);
  });

  test('parameterized endpoints include the id', () => {
    assert.equal(api.DOCUMENT_ENDPOINTS.DELETE('abc'), '/api/documents/abc');
    assert.equal(api.ADMIN_ENDPOINTS.USER_DETAILS('u9'), '/api/admin/users/u9');
    assert.equal(api.WARRANTY_CLAIM_ENDPOINTS.UPDATE('c2'), '/api/warranty-claims/c2');
    assert.equal(api.DOCUMENT_ENDPOINTS.REMOVE_LINK('a', 'b'), '/api/documents/a/links/b');
  });
});

describe('ui constants', () => {
  test('document categories and statuses include All and expected values', () => {
    assert.equal(DOCUMENT_CATEGORIES[0], 'All');
    assert.deepEqual(DOCUMENT_CATEGORIES, ['All', 'Identity', 'Vehicle', 'Insurance', 'Warranties', 'Financial', 'Other']);
    assert.deepEqual(DOCUMENT_STATUSES, ['All', 'Active', 'Expiring Soon', 'Expired', 'Archived']);
    assert.deepEqual(DOCUMENT_SORT_OPTIONS.map((o) => o.id), ['recent', 'expiry', 'name']);
  });

  test('notification, asset, billing, assistant and onboarding constants are well formed', () => {
    assert.deepEqual(NOTIFICATION_FILTERS, ['All', 'Unread', 'Reminders', 'Family', 'Updates']);
    assert.deepEqual(REMINDER_DAY_OPTIONS.map((o) => o.days), [30, 7, 2]);
    assert.equal(ASSET_CATEGORIES[0], 'All');
    assert.deepEqual(INVOICE_FILTERS, ['All', 'Paid', 'Pending', 'Failed']);
    assert.ok(SUGGESTED_QUESTIONS.length >= 4);
    assert.equal(ONBOARDING_STEPS.length, 3);
    assert.equal(ONBOARDING_SLIDES.length, 4);
    for (const slide of ONBOARDING_SLIDES) {
      assert.ok(slide.id && slide.title && slide.description && slide.image);
    }
    for (const item of QUICK_ACCESS_ITEMS) {
      assert.ok(item.id && item.title && item.targetTab);
    }
    for (const item of EXPLORE_MODULES) {
      assert.ok(item.id && item.title && item.cta && item.targetTab);
    }
  });

  test('quick access tabs are valid tabs or home stack routes', () => {
    const validTargets = new Set(['Documents', 'Smart Helper', 'Notifications', 'RenewalGuidance', 'MyAssets', 'Home', 'Profile']);
    for (const item of [...QUICK_ACCESS_ITEMS, ...EXPLORE_MODULES]) {
      assert.ok(validTargets.has(item.targetTab), `${item.id} -> ${item.targetTab}`);
    }
  });
});
