'use strict';

const nodemailer = require('nodemailer');

function createTransporter(config) {
  return nodemailer.createTransport({
    host: config.smtpHost,
    port: config.smtpPort,
    secure: config.smtpPort === 465,
    auth: {
      user: config.emailUser,
      pass: config.emailPass,
    },
  });
}

function formatListingHtml(listing, index, total) {
  return `
    <div style="border:1px solid #e5e7eb;border-radius:10px;padding:16px;margin-bottom:16px;font-family:sans-serif;">
      <div style="font-size:13px;color:#9ca3af;margin-bottom:6px;">物件 ${index} / ${total}</div>
      <div style="font-size:17px;font-weight:700;color:#1a1a2e;margin-bottom:10px;">${listing.title}</div>
      <table style="font-size:14px;color:#374151;border-collapse:collapse;width:100%;">
        ${listing.houseType ? `<tr><td style="padding:3px 8px 3px 0;color:#9ca3af;white-space:nowrap;">類型</td><td>${listing.houseType}</td></tr>` : ''}
        ${listing.region   ? `<tr><td style="padding:3px 8px 3px 0;color:#9ca3af;white-space:nowrap;">地區</td><td>${listing.region}</td></tr>` : ''}
        ${listing.address  ? `<tr><td style="padding:3px 8px 3px 0;color:#9ca3af;white-space:nowrap;">地址</td><td>${listing.address}</td></tr>` : ''}
        ${listing.price    ? `<tr><td style="padding:3px 8px 3px 0;color:#9ca3af;white-space:nowrap;">租金</td><td style="color:#ef4444;font-weight:600;">${listing.price}</td></tr>` : ''}
        ${listing.size     ? `<tr><td style="padding:3px 8px 3px 0;color:#9ca3af;white-space:nowrap;">坪數</td><td>${listing.size}</td></tr>` : ''}
        ${listing.floor    ? `<tr><td style="padding:3px 8px 3px 0;color:#9ca3af;white-space:nowrap;">樓層</td><td>${listing.floor}</td></tr>` : ''}
        ${listing.updatedAt? `<tr><td style="padding:3px 8px 3px 0;color:#9ca3af;white-space:nowrap;">更新</td><td>${listing.updatedAt}</td></tr>` : ''}
      </table>
      <a href="${listing.url}" style="display:inline-block;margin-top:12px;padding:8px 16px;background:#6366f1;color:#fff;border-radius:6px;text-decoration:none;font-size:13px;font-weight:600;">查看物件 →</a>
    </div>
  `;
}

async function sendEmail(config, subject, html) {
  if (!config.emailUser || !config.emailPass) {
    console.error('Email 設定不完整，無法發送通知');
    return false;
  }

  const transporter = createTransporter(config);

  try {
    await transporter.sendMail({
      from: `"591 通知" <${config.emailUser}>`,
      to: config.emailTo || config.emailUser,
      subject,
      html,
    });
    return true;
  } catch (err) {
    console.error('Email 發送失敗:', err.message);
    return false;
  }
}

async function notifyNewListings(config, listings) {
  if (!listings.length) return;

  const total = listings.length;
  console.log(`準備發送 ${total} 則新物件通知（Email）...`);

  const listingsHtml = listings.map((l, i) => formatListingHtml(l, i + 1, total)).join('');

  const html = `
    <div style="max-width:600px;margin:0 auto;font-family:sans-serif;background:#f9fafb;padding:24px;">
      <div style="background:#6366f1;color:#fff;border-radius:10px;padding:20px 24px;margin-bottom:20px;">
        <div style="font-size:20px;font-weight:700;">🏠 591 新物件通知</div>
        <div style="font-size:14px;opacity:0.85;margin-top:4px;">發現 ${total} 筆新物件 · ${new Date().toLocaleString('zh-TW')}</div>
      </div>
      ${listingsHtml}
      <div style="text-align:center;font-size:12px;color:#9ca3af;margin-top:16px;">由 591-notifier 自動發送</div>
    </div>
  `;

  const subject = `🏠 591 新物件通知：${total} 筆 (${new Date().toLocaleDateString('zh-TW')})`;
  const ok = await sendEmail(config, subject, html);

  if (ok) {
    console.log(`  ✓ Email 通知已發送至 ${config.emailTo || config.emailUser}`);
  }
}

async function sendStartupNotify(config) {
  const html = `
    <div style="max-width:600px;margin:0 auto;font-family:sans-serif;padding:24px;">
      <div style="background:#10b981;color:#fff;border-radius:10px;padding:20px 24px;">
        <div style="font-size:18px;font-weight:700;">✅ 591 通知工具已啟動</div>
        <div style="font-size:14px;opacity:0.85;margin-top:8px;">時間：${new Date().toLocaleString('zh-TW')}</div>
      </div>
    </div>
  `;
  await sendEmail(config, '✅ 591 通知工具已啟動', html);
}

module.exports = { sendEmail, notifyNewListings, sendStartupNotify };
