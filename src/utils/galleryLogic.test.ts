import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_FILTERS,
  computeAccountStats,
  computeCategoryStats,
  computeLocationStats,
  computePeopleStats,
  filterMediaItems,
  formatDuration,
  formatPersianMonthYear,
  groupMediaByMonth,
  hasActiveFilters,
  toPersianDigits,
} from './galleryLogic';
import { SAMPLE_ACCOUNTS, SAMPLE_MEDIA_ITEMS, SAMPLE_PEOPLE } from '../data/sampleArchive';

test('toPersianDigits converts Latin digits accurately', () => {
  assert.equal(toPersianDigits('2026-12-29'), '۲۰۲۶-۱۲-۲۹');
  assert.equal(toPersianDigits(14), '۱۴');
});

test('formatPersianMonthYear formats month before year', () => {
  assert.equal(formatPersianMonthYear('2026-12-18T16:40:00Z'), 'آذر ۱۴۰۵');
});

test('formatDuration produces Persian MM:SS labels', () => {
  assert.equal(formatDuration(64), '۰۱:۰۴');
  assert.equal(formatDuration(38), '۰۰:۳۸');
  assert.equal(formatDuration(0), '۰۰:۰۰');
});

test('filterMediaItems filters across accounts, media type, face, location, category, and dates', () => {
  const all = filterMediaItems(SAMPLE_MEDIA_ITEMS, DEFAULT_FILTERS, SAMPLE_PEOPLE, SAMPLE_ACCOUNTS);
  assert.equal(all.length, SAMPLE_MEDIA_ITEMS.length);

  const onlyTravel = filterMediaItems(
    SAMPLE_MEDIA_ITEMS,
    { ...DEFAULT_FILTERS, selectedAccountIds: ['acc-travel'] },
    SAMPLE_PEOPLE,
    SAMPLE_ACCOUNTS,
  );
  assert.equal(onlyTravel.length, 4);
  assert.ok(onlyTravel.every((item) => item.accountId === 'acc-travel'));

  const onlyVideos = filterMediaItems(
    SAMPLE_MEDIA_ITEMS,
    { ...DEFAULT_FILTERS, mediaType: 'video' },
    SAMPLE_PEOPLE,
    SAMPLE_ACCOUNTS,
  );
  assert.equal(onlyVideos.length, 2);

  const withSaraAndAmir = filterMediaItems(
    SAMPLE_MEDIA_ITEMS,
    { ...DEFAULT_FILTERS, selectedPersonIds: ['p-sara', 'p-amir'] },
    SAMPLE_PEOPLE,
    SAMPLE_ACCOUNTS,
  );
  assert.equal(withSaraAndAmir.length, 2);

  const isfahanOnly = filterMediaItems(
    SAMPLE_MEDIA_ITEMS,
    { ...DEFAULT_FILTERS, selectedLocation: 'اصفهان' },
    SAMPLE_PEOPLE,
    SAMPLE_ACCOUNTS,
  );
  assert.equal(isfahanOnly.length, 3);

  const dec2026 = filterMediaItems(
    SAMPLE_MEDIA_ITEMS,
    { ...DEFAULT_FILTERS, dateFrom: '2026-12-01', dateTo: '2026-12-31' },
    SAMPLE_PEOPLE,
    SAMPLE_ACCOUNTS,
  );
  assert.equal(dec2026.length, 4);
});

test('filterMediaItems supports keyword search across person names, account names, and tags', () => {
  const byPerson = filterMediaItems(
    SAMPLE_MEDIA_ITEMS,
    { ...DEFAULT_FILTERS, searchQuery: 'سارا اصفهان' },
    SAMPLE_PEOPLE,
    SAMPLE_ACCOUNTS,
  );
  assert.equal(byPerson.length, 2);
});

test('hasActiveFilters accurately detects active filter states', () => {
  assert.equal(hasActiveFilters(DEFAULT_FILTERS), false);
  assert.equal(hasActiveFilters({ ...DEFAULT_FILTERS, favoritesOnly: true }), true);
  assert.equal(hasActiveFilters({ ...DEFAULT_FILTERS, selectedCategory: 'food' }), true);
});

test('groupMediaByMonth orders items newest first into grouped months', () => {
  const groups = groupMediaByMonth(SAMPLE_MEDIA_ITEMS);
  assert.ok(groups.length >= 3);
  const firstTimestamp = new Date(groups[0].items[0].createdAt).getTime();
  const lastGroup = groups[groups.length - 1];
  const lastTimestamp = new Date(lastGroup.items[lastGroup.items.length - 1].createdAt).getTime();
  assert.ok(firstTimestamp > lastTimestamp);
});

test('stats aggregations cover all 4 accounts, 4 people, locations, and categories', () => {
  const accStats = computeAccountStats(SAMPLE_MEDIA_ITEMS, SAMPLE_ACCOUNTS);
  assert.equal(accStats['acc-personal'].total, 3);
  assert.equal(accStats['acc-travel'].total, 4);
  assert.equal(accStats['acc-family'].total, 2);
  assert.equal(accStats['acc-work'].total, 3);

  const peopleStats = computePeopleStats(SAMPLE_MEDIA_ITEMS, SAMPLE_PEOPLE);
  assert.equal(peopleStats.length, 4);
  assert.ok(peopleStats.every((p) => p.count > 0));

  const locStats = computeLocationStats(SAMPLE_MEDIA_ITEMS);
  assert.ok(locStats.some((l) => l.city === 'اصفهان'));
  assert.ok(locStats.some((l) => l.city === 'تهران'));

  const catStats = computeCategoryStats(SAMPLE_MEDIA_ITEMS);
  assert.equal(catStats.length, 8);
});
