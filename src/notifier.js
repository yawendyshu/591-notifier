'use strict';

const nodemailer = require('nodemailer');

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

async function sendEmail(config, to, subject, html) {
  const transporter = nodemailer.createTransport({
    host: config.smtpHost,
    port: config.smtpPort,
    secure: config.smtpPort === 465,
    auth: { user: config.emailUser, pass: config.emailPass },
  });

  try {
    await transporter.sendMail({
      from: `"591 通知" <${config.emailUser}>`,
      to,
      subject,
      html,
    });
    return true;
  } catch (err) {
    console.error('Email 發送失敗:', err.message);
    return false;
  }
}

function row(label, value, style = '') {
  if (!value) return '';
  return `<tr><td style="padding:3px 8px 3px 0;color:#9ca3af;white-space:nowrap;">${label}</td><td style="${style}">${escapeHtml(value)}</td></tr>`;
}

function formatListingHtml(listing) {
  return `
    <div style="border:1px solid #e5e7eb;border-radius:10px;padding:16px;margin-bottom:16px;background:#fff;">
      <div style="font-size:17px;font-weight:700;color:#1a1a2e;margin-bottom:10px;">${escapeHtml(listing.title)}</div>
      <table style="font-size:14px;color:#374151;border-collapse:collapse;">
        ${row('租金', listing.price, 'color:#ef4444;font-weight:600;')}
        ${row('地址', listing.address)}
        ${row('坪數', listing.size)}
        ${row('樓層', listing.floor)}
      </table>
      <a href="${escapeHtml(listing.url)}" style="display:inline-block;margin-top:12px;padding:8px 16px;background:#6366f1;color:#fff;border-radius:6px;text-decoration:none;font-size:13px;font-weight:600;">查看物件 →</a>
    </div>`;
}

async function notifyNewListings(config, search, listings) {
  const total = listings.length;
  const html = `
    <div style="max-width:600px;margin:0 auto;font-family:sans-serif;background:#f9fafb;padding:24px;">
      <div style="background:#6366f1;color:#fff;border-radius:10px;padding:20px 24px;margin-bottom:20px;">
        <div style="font-size:20px;font-weight:700;">🏠 591 新物件通知</div>
        <div style="font-size:14px;opacity:0.85;margin-top:4px;">${escapeHtml(search.name)} · 發現 ${total} 筆新物件 · ${new Date().toLocaleString('zh-TW')}</div>
      </div>
      ${listings.map(formatListingHtml).join('')}
      <div style="text-align:center;font-size:12px;"><a href="${escapeHtml(search.url)}" style="color:#6366f1;">查看完整搜尋結果</a></div>
    </div>`;

  const ok = await sendEmail(config, search.email, `🏠 591 新物件（${search.name}）：${total} 筆`, html);
  if (ok) console.log(`  [${search.name}] ✓ 已寄出通知至 ${search.email}`);
  return ok;
}

// Goes only to the sender account, so restarting the tool doesn't email the other recipients.
async function sendStartupNotify(config) {
  const items = config.searches.map(s =>
    `<li><a href="${escapeHtml(s.url)}">${escapeHtml(s.name)}</a> → ${escapeHtml(s.email)}</li>`).join('');
  const html = `
    <div style="max-width:600px;margin:0 auto;font-family:sans-serif;padding:24px;">
      <div style="background:#10b981;color:#fff;border-radius:10px;padding:20px 24px;">
        <div style="font-size:18px;font-weight:700;">✅ 591 通知工具已啟動</div>
        <div style="font-size:14px;opacity:0.9;margin-top:8px;">排程：${escapeHtml(config.cronSchedule)}<br>時間：${new Date().toLocaleString('zh-TW')}</div>
      </div>
      <p style="font-size:14px;">監控中的搜尋：</p>
      <ul style="font-size:14px;">${items}</ul>
    </div>`;
  const ok = await sendEmail(config, config.emailUser, '✅ 591 通知工具已啟動', html);
  if (ok) console.log('啟動通知信已寄出（收到代表 Email 設定正確）');
}

module.exports = { notifyNewListings, sendStartupNotify };
