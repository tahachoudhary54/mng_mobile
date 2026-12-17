import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const NAV_DIR = path.join(ROOT, 'src/navigation');

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else if (full.endsWith('.js')) out.push(full);
  }
  return out;
}

const navigatorFiles = readdirSync(NAV_DIR).filter((f) => f.endsWith('.js')).map((f) => path.join(NAV_DIR, f));
const navigatorSource = Object.fromEntries(navigatorFiles.map((f) => [path.basename(f), readFileSync(f, 'utf8')]));

const allNavigatorText = Object.values(navigatorSource).join('\n');
const screenNames = new Set([...allNavigatorText.matchAll(/<(\w+)\.Screen\s+name="([^"]+)"\s+component=\{(\w+)\}/g)].map((m) => m[2]));

describe('navigator wiring', () => {
  test('all navigator screen imports resolve to files with a default export', () => {
    for (const [name, src] of Object.entries(navigatorSource)) {
      const imports = [...src.matchAll(/import\s+(\w+)\s+from\s+'(\.[^']+)'/g)];
      for (const [, symbol, rel] of imports) {
        const target = path.resolve(NAV_DIR, `${rel}.js`);
        assert.ok(existsSync(target), `${name}: missing import ${rel}`);
        const content = readFileSync(target, 'utf8');
        assert.match(content, /export default /, `${name}: ${rel} has no default export`);
      }
    }
  });

  test('all navigator Screen components are imported', () => {
    for (const [name, src] of Object.entries(navigatorSource)) {
      const imported = new Set([
        ...[...src.matchAll(/import\s+(\w+)\s+from/g)].map((m) => m[1]),
        ...[...src.matchAll(/function\s+(\w+)\s*\(/g)].map((m) => m[1]),
      ]);
      for (const m of src.matchAll(/<(\w+)\.Screen\s+name="([^"]+)"\s+component=\{(\w+)\}/g)) {
        assert.ok(imported.has(m[3]), `${name}: component ${m[3]} for screen ${m[2]} is not imported`);
      }
    }
  });

  test('every navigate/replace target used in screens exists in a navigator', () => {
    const knownTabs = new Set(['Home', 'Documents', 'Smart Helper', 'Notifications', 'Profile', 'Overview', 'Users', 'Invoices', 'Support', 'Settings']);
    const files = walk(path.join(ROOT, 'src/screens'));
    const missing = [];
    for (const file of files) {
      const src = readFileSync(file, 'utf8');
      for (const m of src.matchAll(/(?:navigation|nav)\.(?:navigate|replace|push)\('([^']+)'/g)) {
        const target = m[1];
        if (!screenNames.has(target) && !knownTabs.has(target)) {
          missing.push(`${path.relative(ROOT, file)} -> ${target}`);
        }
      }
    }
    assert.deepEqual(missing, []);
  });

  test('RootNavigator routes unauthenticated, admin and normal users', () => {
    const root = navigatorSource['RootNavigator.js'];
    assert.match(root, /!isAuthenticated/);
    assert.match(root, /AuthNavigator/);
    assert.match(root, /user\?\.role === 'admin'\s*\?\s*\(\s*<AdminNavigator/);
    assert.match(root, /<MainNavigator/);
    assert.match(root, /hasCompletedOnboarding \? 'Login' : 'Onboarding'/);
  });

  test('expected flow screens are registered', () => {
    const expected = [
      // Auth flow
      'Onboarding', 'Login', 'Signup', 'VerifyEmail',
      // Main tabs
      'Home', 'Documents', 'Smart Helper', 'Notifications', 'Profile',
      // Documents flow
      'DocumentsList', 'Folders', 'FolderContents', 'DocumentDetails',
      'DocumentUpload', 'OcrReview', 'RecordGraph', 'WarrantyClaim',
      // Profile flow
      'ProfileMain', 'EditProfile', 'ChangePassword', 'Support',
      'Plans', 'PlanDetails', 'BillingHistory', 'InvoiceDetails',
      // Notifications flow
      'NotificationsList', 'Reminders', 'ReminderDetails',
      // Home flow
      'DashboardHome', 'RenewalGuidance', 'GuidanceDetails', 'MyAssets', 'AssetDetails',
    ];
    for (const name of expected) {
      assert.ok(screenNames.has(name), `missing route: ${name}`);
    }
  });

  test('admin routes are all registered and referenced screens exist', () => {
    const adminNames = [...navigatorSource['AdminNavigator.js'].matchAll(/name="([^"]+)"\s+component=\{(\w+)\}/g)].map((m) => m[1]);
    assert.ok(adminNames.length >= 25, `expected admin screens, got ${adminNames.length}`);
    for (const name of ['AdminHome', 'AdminUsers', 'AdminInvoices', 'AdminPlans', 'AdminGuides', 'AdminAnnouncements', 'AdminWhatsApp', 'AdminSupport', 'AdminSettings', 'AdminActivityLogs']) {
      assert.ok(adminNames.includes(name), `missing admin route ${name}`);
    }
  });
});

describe('localization dictionary integrity', () => {
  test('hi and mr dictionaries have the same keys', () => {
    const src = readFileSync(path.join(ROOT, 'src/context/LanguageContext.js'), 'utf8');
    const hiBlock = src.match(/hi:\s*\{([\s\S]*?)\n\s*\},\n\s*mr:/)[1];
    const mrBlock = src.match(/mr:\s*\{([\s\S]*?)\n\s*\},\n\};/)[1];
    const keys = (block) => new Set([...block.matchAll(/(?:^|,|\s)(['"]?)([\w &’'.-]+)\1:\s*'/g)].map((m) => m[2]));
    const hiKeys = keys(hiBlock);
    const mrKeys = keys(mrBlock);
    // Use a simpler parser on top-level lines for reliability
    const lineKeys = (block) =>
      new Set(
        block
          .split('\n')
          .flatMap((line) => [...line.matchAll(/'([^']+)':/g)].map((m) => m[1]))
      );
    const h = lineKeys(hiBlock);
    const m = lineKeys(mrBlock);
    assert.ok(hiKeys.size > 0 && mrKeys.size > 0);
    const onlyHi = [...h].filter((k) => !m.has(k));
    const onlyMr = [...m].filter((k) => !h.has(k));
    assert.deepEqual(onlyHi, [], 'keys only in hi');
    assert.deepEqual(onlyMr, [], 'keys only in mr');
  });
});
