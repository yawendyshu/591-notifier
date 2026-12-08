'use strict';

const fs = require('fs');
const path = require('path');

const STORAGE_PATH = path.join(__dirname, '..', 'data', 'seen.json');
const MAX_STORED = 2000;  // 最多保留幾筆，避免檔案無限增大

function loadSeen() {
  try {
    if (!fs.existsSync(STORAGE_PATH)) return new Set();
    const raw = fs.readFileSync(STORAGE_PATH, 'utf-8');
    const arr = JSON.parse(raw);
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

function saveSeen(seen) {
  try {
    let arr = Array.from(seen);
    // 保留最新的 MAX_STORED 筆
    if (arr.length > MAX_STORED) {
      arr = arr.slice(arr.length - MAX_STORED);
    }
    fs.writeFileSync(STORAGE_PATH, JSON.stringify(arr, null, 2), 'utf-8');
  } catch (err) {
    console.error('儲存 seen.json 失敗:', err.message);
  }
}

function filterNewListings(listings, seen) {
  return listings.filter(item => !seen.has(item.id));
}

function markAsSeen(listings, seen) {
  for (const item of listings) {
    seen.add(item.id);
  }
}

module.exports = { loadSeen, saveSeen, filterNewListings, markAsSeen };
