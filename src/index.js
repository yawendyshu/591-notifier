'use strict';

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const cron = require('node-cron');
const { fetchListings } = require('./scraper');
const { notifyNewListings, sendStartupNotify } = require('./notifier');
const { loadSeen, saveSeen, filterNewListings, markAsSeen } = require('./storage');

const CONFIG = {
  // Email 設定
  smtpHost:  process.env.SMTP_HOST  || 'smtp.gmail.com',
  smtpPort:  parseInt(process.env.SMTP_PORT || '587'),
  emailUser: process.env.EMAIL_USER || '',
  emailPass: process.env.EMAIL_PASS || '',
  emailTo:   process.env.EMAIL_TO   || '',

  // 搜尋條件
  region:      process.env.REGION       || '台北市',
  rentMin:     process.env.RENT_MIN     ? parseInt(process.env.RENT_MIN)  : undefined,
  rentMax:     process.env.RENT_MAX     ? parseInt(process.env.RENT_MAX)  : undefined,
  houseType:   process.env.HOUSE_TYPE   || '',
  section:     process.env.SECTION      || '',
  keyword:     process.env.KEYWORD      || '',
  maxListings: parseInt(process.env.MAX_LISTINGS || '30'),

  // 排程
  cronSchedule:  process.env.CRON_SCHEDULE  || '*/30 * * * *',
  notifyOnStart: process.env.NOTIFY_ON_START !== 'false',
};

function logConfig() {
  console.log('\n=== 591 租屋通知工具 ===');
  console.log(`地區：${CONFIG.region}`);
  if (CONFIG.section)   console.log(`區域：${CONFIG.section}`);
  if (CONFIG.houseType) console.log(`類型：${CONFIG.houseType}`);
  if (CONFIG.rentMin || CONFIG.rentMax) {
    console.log(`租金：${CONFIG.rentMin || '不限'} ~ ${CONFIG.rentMax || '不限'} 元`);
  }
  if (CONFIG.keyword) console.log(`關鍵字：${CONFIG.keyword}`);
  console.log(`排程：${CONFIG.cronSchedule}`);
  console.log(`寄件信箱：${CONFIG.emailUser ? CONFIG.emailUser + ' ✓' : '未設定 ✗'}`);
  console.log(`收件信箱：${CONFIG.emailTo || CONFIG.emailUser || '未設定 ✗'}`);
  console.log('========================\n');
}

async function checkAndNotify() {
  const startTime = new Date();
  console.log(`[${startTime.toLocaleString('zh-TW')}] 開始掃描 591...`);

  try {
    const seen = loadSeen();
    const listings = await fetchListings(CONFIG);

    if (!listings.length) {
      console.log('  未取得任何物件（可能是網路問題或 API 限制）');
      return;
    }

    console.log(`  取得 ${listings.length} 筆物件`);

    const newListings = filterNewListings(listings, seen);
    console.log(`  新物件：${newListings.length} 筆`);

    if (newListings.length > 0) {
      await notifyNewListings(CONFIG, newListings);
      markAsSeen(newListings, seen);
      saveSeen(seen);
    } else {
      console.log('  沒有新物件，不發送通知');
    }

    if (seen.size === 0 || !CONFIG.notifyOnStart) {
      markAsSeen(listings, seen);
      saveSeen(seen);
    }
  } catch (err) {
    console.error('掃描時發生錯誤:', err.message);
  }
}

async function main() {
  logConfig();

  if (!CONFIG.emailUser || !CONFIG.emailPass) {
    console.error('錯誤：請在 .env 設定 EMAIL_USER 與 EMAIL_PASS');
    console.error('Gmail 請使用「應用程式密碼」：https://myaccount.google.com/apppasswords');
    process.exit(1);
  }

  const isOnce = process.argv.includes('--once');

  if (isOnce) {
    console.log('單次執行模式...\n');
    await checkAndNotify();
    console.log('\n執行完畢');
    return;
  }

  await checkAndNotify();

  if (!cron.validate(CONFIG.cronSchedule)) {
    console.error('錯誤：CRON_SCHEDULE 格式不正確:', CONFIG.cronSchedule);
    process.exit(1);
  }

  console.log(`\n排程已啟動，規則：${CONFIG.cronSchedule}`);
  console.log('按 Ctrl+C 停止\n');

  cron.schedule(CONFIG.cronSchedule, checkAndNotify, { timezone: 'Asia/Taipei' });

  await sendStartupNotify(CONFIG);
}

function parseInterval(schedule) {
  const m = schedule.match(/^\*\/(\d+) \* \* \* \*$/);
  if (m) return `${m[1]} 分鐘`;
  const h = schedule.match(/^0 \*\/(\d+) \* \* \*$/);
  if (h) return `${h[1]} 小時`;
  return schedule;
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
