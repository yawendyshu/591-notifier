'use strict';

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const cron = require('node-cron');
const { launchBrowser, fetchListings } = require('./scraper');
const { notifyNewListings, sendStartupNotify } = require('./notifier');
const { loadSeen, saveSeen, filterNewListings, markAsSeen } = require('./storage');

const DEFAULT_CRON = process.env.CRON_SCHEDULE || '*/30 * * * *';

function loadSearches() {
  const searches = [];
  for (const [key, url] of Object.entries(process.env)) {
    const m = key.match(/^SEARCH_(\d+)_URL$/);
    if (!m) continue;
    const n = m[1];
    searches.push({
      n: Number(n),
      name: process.env[`SEARCH_${n}_NAME`] || `搜尋 ${n}`,
      url,
      email: process.env[`SEARCH_${n}_EMAIL`] || '',
      cron: process.env[`SEARCH_${n}_CRON`] || DEFAULT_CRON,
    });
  }
  return searches.sort((a, b) => a.n - b.n);
}

const CONFIG = {
  smtpHost:  process.env.SMTP_HOST  || 'smtp.gmail.com',
  smtpPort:  parseInt(process.env.SMTP_PORT || '587'),
  emailUser: process.env.EMAIL_USER || '',
  emailPass: process.env.EMAIL_PASS || '',

  searches:    loadSearches(),
  maxListings: parseInt(process.env.MAX_LISTINGS || '30'),
};

// Keyed by recipient + URL: changing either starts a fresh baseline for that search.
const searchKey = s => `${s.email}|${s.url}`;

function logConfig() {
  console.log('\n=== 591 租屋通知工具 ===');
  console.log(`寄件信箱：${CONFIG.emailUser || '未設定 ✗'}`);
  for (const s of CONFIG.searches) {
    console.log(`[${s.name}] → ${s.email}（排程：${s.cron}）`);
    console.log(`    ${s.url}`);
  }
  console.log('========================\n');
}

function validateConfig() {
  const errors = [];
  if (!CONFIG.emailUser || !CONFIG.emailPass) errors.push('請設定 EMAIL_USER 與 EMAIL_PASS');
  if (!CONFIG.searches.length) errors.push('請至少設定一組 SEARCH_1_URL 與 SEARCH_1_EMAIL');
  for (const s of CONFIG.searches) {
    if (!/^https:\/\/rent\.591\.com\.tw\//.test(s.url)) errors.push(`SEARCH_${s.n}_URL 不是 591 租屋網址`);
    if (!s.email) errors.push(`請設定 SEARCH_${s.n}_EMAIL`);
    if (!cron.validate(s.cron)) errors.push(`SEARCH_${s.n} 的排程格式不正確：${s.cron}`);
  }
  return errors;
}

async function checkSearch(browser, search, seen) {
  const key = searchKey(search);
  const listings = await fetchListings(browser, search.url, CONFIG.maxListings);
  if (!listings.length) {
    console.log(`  [${search.name}] 未取得任何物件`);
    return;
  }

  if (!seen[key]) {
    seen[key] = new Set(listings.map(l => l.id));
    console.log(`  [${search.name}] 首次執行：已記錄 ${listings.length} 筆，之後的新物件才會寄信`);
    return;
  }

  const fresh = filterNewListings(listings, seen[key]);
  console.log(`  [${search.name}] 取得 ${listings.length} 筆，新物件 ${fresh.length} 筆`);
  if (!fresh.length) return;

  // Only mark as seen once the email went out, so a failed send is retried next run.
  if (await notifyNewListings(CONFIG, search, fresh)) {
    markAsSeen(fresh, seen[key]);
  }
}

// Checks run one at a time so two searches never write seen.json concurrently.
let queue = Promise.resolve();
const pending = new Set();

function runSearch(search) {
  if (pending.has(search.n)) {
    console.log(`[${search.name}] 上一次檢查還沒結束，略過這次`);
    return queue;
  }
  pending.add(search.n);

  queue = queue.then(async () => {
    console.log(`[${new Date().toLocaleString('zh-TW')}] [${search.name}] 開始檢查...`);
    let browser;
    try {
      browser = await launchBrowser();
      const seen = loadSeen();
      await checkSearch(browser, search, seen);
      saveSeen(seen);
    } catch (err) {
      console.error(`  [${search.name}] 錯誤：${err.message}`);
    } finally {
      if (browser) await browser.close();
      pending.delete(search.n);
    }
    // Space out back-to-back checks so 591 isn't hit in a burst.
    await new Promise(r => setTimeout(r, 3000));
  });
  return queue;
}

function pruneRemovedSearches() {
  const keys = new Set(CONFIG.searches.map(searchKey));
  const seen = loadSeen();
  for (const key of Object.keys(seen)) {
    if (!keys.has(key)) delete seen[key];
  }
  saveSeen(seen);
}

async function main() {
  logConfig();

  const errors = validateConfig();
  if (errors.length) {
    errors.forEach(e => console.error(`錯誤：${e}`));
    process.exit(1);
  }

  pruneRemovedSearches();

  if (process.argv.includes('--once')) {
    CONFIG.searches.forEach(runSearch);
    await queue;
    return;
  }

  await sendStartupNotify(CONFIG);
  for (const search of CONFIG.searches) {
    runSearch(search);
    cron.schedule(search.cron, () => runSearch(search), { timezone: 'Asia/Taipei' });
  }
  console.log('\n排程已啟動，按 Ctrl+C 停止\n');
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
