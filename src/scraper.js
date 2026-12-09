'use strict';

const fs = require('fs');
const puppeteer = require('puppeteer-core');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const BROWSER_PATHS = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
];

function findBrowser() {
  if (process.env.BROWSER_PATH) return process.env.BROWSER_PATH;
  return BROWSER_PATHS.find(p => fs.existsSync(p)) || null;
}

// Runs inside the page. Groups every link to a listing page (rent.591.com.tw/<id>)
// with its surrounding card, so it keeps working when 591 renames CSS classes.
function collectListings() {
  const idOf = href => (href.match(/^https?:\/\/rent\.591\.com\.tw\/(\d{6,})(?:[/?#]|$)/) || [])[1];
  const byId = new Map();

  for (const a of document.querySelectorAll('a[href]')) {
    const id = idOf(a.href);
    if (!id) continue;

    let card = a;
    while (card.parentElement && card.parentElement !== document.body) {
      const ids = new Set();
      for (const x of card.parentElement.querySelectorAll('a[href]')) {
        const xid = idOf(x.href);
        if (xid) ids.add(xid);
      }
      if (ids.size > 1) break;
      card = card.parentElement;
    }

    const entry = byId.get(id) || { id, title: '', text: '' };
    const title = (a.getAttribute('title') || a.innerText || '').trim().split('\n')[0];
    if (title.length > entry.title.length) entry.title = title;
    if (card.innerText.length > entry.text.length) entry.text = card.innerText;
    byId.set(id, entry);
  }

  return [...byId.values()];
}

function parseCard({ id, title, text }) {
  const lines = text.split('\n').map(s => s.trim()).filter(Boolean);
  const price = text.match(/([\d,]+)\s*元\s*\/\s*月/);
  const size = text.match(/([\d.]+)\s*坪/);
  const floor = text.match(/(\d+F\s*\/\s*\d+F)/i);
  const address = lines.find(l => /[區鄉鎮市]-/.test(l) && l !== title) || '';

  return {
    id,
    title: title || lines[0] || '(無標題)',
    price: price ? `${price[1]} 元/月` : '',
    size: size ? `${size[1]} 坪` : '',
    floor: floor ? floor[1].replace(/\s/g, '') : '',
    address,
    url: `https://rent.591.com.tw/${id}`,
  };
}

async function launchBrowser() {
  const executablePath = findBrowser();
  if (!executablePath) {
    throw new Error('找不到 Chrome 或 Edge，請安裝 Chrome，或在 .env 設定 BROWSER_PATH');
  }
  return puppeteer.launch({
    executablePath,
    headless: true,
    args: ['--disable-blink-features=AutomationControlled'],
  });
}

async function fetchListings(browser, searchUrl, maxListings) {
  const page = await browser.newPage();
  try {
    await page.setUserAgent(UA);
    await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });

    await page.waitForFunction(
      () => [...document.querySelectorAll('a[href]')].some(a => /^https?:\/\/rent\.591\.com\.tw\/\d{6,}/.test(a.href)),
      { timeout: 20000 },
    ).catch(() => {});
    // The list renders in stages; give the remaining cards time to appear.
    await new Promise(r => setTimeout(r, 2000));

    const cards = await page.evaluate(collectListings);
    if (!cards.length) {
      console.log(`  頁面上找不到物件連結（頁面標題：${await page.title()}）`);
    }
    return cards.slice(0, maxListings).map(parseCard);
  } finally {
    await page.close();
  }
}

module.exports = { launchBrowser, fetchListings };
