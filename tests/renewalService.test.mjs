import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { fetchRenewalGuides, matchRelatedDocumentsForGuide } from '../src/services/renewalService.js';
import { jsonResponse, mockFetch } from './helpers.mjs';

let fetchMock;
afterEach(() => {
  fetchMock?.restore();
  fetchMock = null;
});

describe('fetchRenewalGuides', () => {
  test('normalizes guides with fields, links, steps and checklist', async () => {
    fetchMock = mockFetch({
      'GET /api/plans/renewal-guides': jsonResponse(200, {
        guides: [
          {
            slug: 'passport-renewal',
            title: 'Passport Renewal',
            category: 'Travel',
            authority: 'Passport Seva',
            steps: ['Fill form', { text: 'Book slot' }, { text: '' }, 42],
            requiredDocuments: ['Old passport', 'Address proof', ''],
            officialLinks: [{ label: 'Passport Portal', url: ' https://passport.gov.in ' }, { label: 'Bad' }],
            fees: '₹1500',
            processing: '7 days',
            lastUpdated: '2026-01-15T00:00:00Z',
          },
          {
            id: 'dl',
            title: 'Driving Licence Renewal',
            officialUrl: 'https://parivahan.gov.in',
            steps: ['Step one'],
          },
          {
            title: 'Insurance Guide',
            category: 'Insurance',
          },
        ],
      }),
    });

    const guides = await fetchRenewalGuides('tok');
    assert.equal(guides.length, 3);

    const g = guides[0];
    assert.equal(g.id, 'passport-renewal');
    assert.equal(g.category, 'Identity');
    assert.equal(g.documentType, 'Identity');
    assert.equal(g.steps.length, 2);
    assert.deepEqual(g.requiredDocuments, ['Old passport', 'Address proof']);
    assert.deepEqual(g.officialLinks, [{ label: 'Passport Portal', url: 'https://passport.gov.in' }]);
    assert.equal(g.prepSummary, '2 docs · 2 steps');
    assert.equal(g.lastUpdated, 'Jan 15, 2026');
    assert.match(g.disclaimer, /General preparation guidance only/);
    assert.equal(g.checklist.length, 2);
    assert.deepEqual(g.checklist[0], { id: 'passport-renewal-chk-0', label: 'Old passport', done: false });

    const dl = guides[1];
    // "licence" matches the Identity category first in normalizeGuideCategory.
    assert.equal(dl.category, 'Identity');
    assert.deepEqual(dl.officialLinks, [{ label: 'Official Portal', url: 'https://parivahan.gov.in' }]);
    assert.equal(dl.checklist.length, 1);
    assert.equal(dl.prepSummary, '1 steps');
    assert.equal(dl.description, 'General preparation steps for renewal.');

    const ins = guides[2];
    assert.equal(ins.category, 'Insurance');
    assert.deepEqual(ins.steps, []);
    assert.equal(ins.prepSummary, 'Preparation guide');
    assert.deepEqual(ins.checklist, []);
  });

  test('handles missing guides array', async () => {
    fetchMock = mockFetch({ 'GET /api/plans/renewal-guides': jsonResponse(200, {}) });
    assert.deepEqual(await fetchRenewalGuides('tok'), []);
  });
});

describe('matchRelatedDocumentsForGuide', () => {
  const docs = [
    { name: 'Passport', docType: 'Identity', category: 'Identity' },
    { name: 'Driving Licence', docType: 'Identity', category: 'Identity' },
    { name: 'Car PUC Certificate', docType: 'Vehicle', category: 'Vehicle' },
    { name: 'Health Insurance Policy', docType: 'Insurance', category: 'Insurance' },
    { name: 'Electricity Bill', docType: 'Financial', category: 'Financial' },
  ];

  test('returns empty for missing input or guide without keywords', () => {
    assert.deepEqual(matchRelatedDocumentsForGuide(null, docs), []);
    assert.deepEqual(matchRelatedDocumentsForGuide({ title: 'Passport' }, null), []);
    assert.deepEqual(matchRelatedDocumentsForGuide({ title: 'Recipe' }, docs), []);
  });

  test('matches documents by guide keywords', () => {
    assert.deepEqual(
      matchRelatedDocumentsForGuide({ slug: 'passport-renewal', title: 'Passport Renewal', category: 'Identity' }, docs).map((d) => d.name),
      ['Passport']
    );
    assert.deepEqual(
      matchRelatedDocumentsForGuide({ title: 'Driving Licence Renewal' }, docs).map((d) => d.name),
      ['Driving Licence']
    );
    assert.deepEqual(
      matchRelatedDocumentsForGuide({ title: 'PUC Renewal' }, docs).map((d) => d.name),
      ['Car PUC Certificate']
    );
    assert.deepEqual(
      matchRelatedDocumentsForGuide({ title: 'Insurance Renewal' }, docs).map((d) => d.name),
      ['Health Insurance Policy']
    );
    assert.deepEqual(
      matchRelatedDocumentsForGuide({ title: 'Vehicle RC Renewal' }, docs).map((d) => d.name),
      ['Car PUC Certificate']
    );
  });
});
