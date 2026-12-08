# 591 租屋通知工具

自動掃描 591 租屋網，發現新物件時寄送 Email 通知。

---

## 功能

- 依地區、區域、物件類型、租金範圍、關鍵字篩選物件
- 只在出現「新物件」時才寄信，不重複通知
- 以 cron 排程定時掃描（預設每 30 分鐘）
- Email 通知為 HTML 格式，附物件連結

---

## 事前準備

- [Node.js](https://nodejs.org/) 18 以上
- 一個 Gmail 帳號（需開啟兩步驟驗證）

---

## 安裝

```bash
git clone <此專案網址>
cd 591-notifier
npm install
```

---

## 設定

### 方法一：用介面產生（推薦）

直接用瀏覽器開啟專案內的 `setup.html`，填寫各欄位後點「下載 .env」，把下載的檔案放到專案根目錄即可。

### 方法二：手動建立

複製範例檔案，再用文字編輯器修改：

```bash
cp .env.example .env
```

---

## Gmail 應用程式密碼設定

Gmail 不能直接用登入密碼寄信，需要建立「應用程式密碼」：

1. 前往 [Google 帳戶 → 安全性](https://myaccount.google.com/security)
2. 開啟「**兩步驟驗證**」（若未開啟）
3. 前往 [應用程式密碼](https://myaccount.google.com/apppasswords)
4. 名稱隨意填（例如 `591通知`），按「建立」
5. 複製產生的 16 位密碼，填入 `.env` 的 `EMAIL_PASS`

> 應用程式密碼只顯示一次，請立刻複製。

---

## .env 設定說明

```env
# ── Email（必填） ──────────────────────────
SMTP_HOST=smtp.gmail.com      # SMTP 伺服器，Gmail 不用改
SMTP_PORT=587                 # 587 (TLS) 或 465 (SSL)
EMAIL_USER=your@gmail.com     # 寄件 Gmail
EMAIL_PASS=xxxxxxxxxxxxxxxx   # 應用程式密碼（16 位）
EMAIL_TO=recv@example.com     # 收件信箱，留空則寄給自己

# ── 搜尋條件 ──────────────────────────────
REGION=台北市                  # 必填：台北市 / 新北市 / 桃園市…
SECTION=大安區                 # 選填：更精確的區域
HOUSE_TYPE=獨立套房            # 選填：整層住家 / 獨立套房 / 分租套房 / 雅房
RENT_MIN=10000                # 選填：最低租金（元/月）
RENT_MAX=25000                # 選填：最高租金（元/月）
KEYWORD=近捷運                 # 選填：關鍵字
MAX_LISTINGS=30               # 每次最多抓取筆數（預設 30）

# ── 排程 ──────────────────────────────────
CRON_SCHEDULE=*/30 * * * *   # cron 格式，預設每 30 分鐘
NOTIFY_ON_START=true          # 啟動時是否立即掃描通知
```

常用排程格式：

| 設定值 | 說明 |
|---|---|
| `*/15 * * * *` | 每 15 分鐘 |
| `*/30 * * * *` | 每 30 分鐘 |
| `0 * * * *` | 每 1 小時 |
| `0 9,13,18,22 * * *` | 每天 9:00 / 13:00 / 18:00 / 22:00 |

---

## 執行

**持續排程模式**（推薦，程式會一直跑）：

```bash
npm start
```

**單次執行**（測試用，跑完就結束）：

```bash
npm run once
```

---

## 運作原理

```
啟動 → 掃描 591 → 比對 data/seen.json（已看過的物件）
                        ↓
              有新物件 → 寄 Email + 更新 seen.json
              沒有新物件 → 靜默等待下次排程
```

- 第一次執行時，會把目前所有物件標為「已看」，不寄信，之後新上架的才會通知
- 已看過的物件 ID 存在 `data/seen.json`，最多保留 2000 筆

---

## 目錄結構

```
591-notifier/
├── src/
│   ├── index.js       # 主程式、排程
│   ├── scraper.js     # 591 爬蟲
│   ├── notifier.js    # Email 發送
│   └── storage.js     # seen.json 讀寫
├── data/
│   └── seen.json      # 已通知過的物件（自動產生）
├── setup.html         # 視覺化設定介面
├── .env               # 設定檔（自行建立）
└── .env.example       # 設定檔範例
```

---

## 常見問題

**Q：沒收到信？**
- 確認 `EMAIL_PASS` 填的是應用程式密碼（16 位），不是 Gmail 登入密碼
- 確認兩步驟驗證已開啟
- 執行 `npm run once` 看 console 有無錯誤訊息
- 檢查垃圾信件夾

**Q：想重置「已看過」的紀錄？**
- 刪除 `data/seen.json`，下次執行會重新建立

**Q：想更換通知信箱？**
- 修改 `.env` 的 `EMAIL_TO`，或重新跑 `setup.html`
