'use strict';

const fs = require('fs');
const path = require('path');

const STORAGE_PATH = path.join(__dirname, '..', 'data', 'seen.json');
const MAX_STORED = 2000;

// Returns { [searchKey]: Set<listingId> }.
function loadSeen() {
  try {
    if (!fs.existsSync(STORAGE_PATH)) return {};
    const raw = JSON.parse(fs.readFileSync(STORAGE_PATH, 'utf-8'));
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    return Object.fromEntries(Object.entries(raw).map(([key, ids]) => [key, new Set(ids)]));
  } catch {
    return {};
  }
}

function saveSeen(seen) {
  const out = {};
  for (const [key, set] of Object.entries(seen)) {
    out[key] = Array.from(set).slice(-MAX_STORED);
  }
  fs.mkdirSync(path.dirname(STORAGE_PATH), { recursive: true });
  fs.writeFileSync(STORAGE_PATH, JSON.stringify(out, null, 2), 'utf-8');
}

function filterNewListings(listings, seenIds) {
  return listings.filter(item => !seenIds.has(item.id));
}

function markAsSeen(listings, seenIds) {
  for (const item of listings) seenIds.add(item.id);
}

module.exports = { loadSeen, saveSeen, filterNewListings, markAsSeen };
