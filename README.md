# 591 租屋通知工具

定時檢查 591 租屋網的搜尋結果，出現新物件時寄 Email 通知。

## 功能

- 搜尋條件直接用 591 網站的搜尋網址，網站上能篩選的條件都能用
- 可設定多組搜尋，每組寄給不同信箱（例如幫朋友一起找房）
- 只在出現新物件時寄信，同一個物件不會重複通知
- 用 cron 排程定時檢查（預設每 30 分鐘）
- 通知信為 HTML 格式，附租金、地址、坪數、樓層與物件連結

## 事前準備

- [Node.js](https://nodejs.org/) 18 以上
- Google Chrome 或 Microsoft Edge（Windows 內建 Edge 即可）
- 已開啟兩步驟驗證的 Gmail 帳號

## 安裝

```bash
git clone https://github.com/yawendyshu/591-notifier.git
cd 591-notifier
npm install
```

## 設定

### 1. 取得 591 搜尋網址

1. 到 [rent.591.com.tw](https://rent.591.com.tw/) 設好地區、區域、租金、類型等條件
2. 排序選「**最新**」，新物件才會排在前面
3. 複製瀏覽器網址列的網址

### 2. 取得 Gmail 應用程式密碼

Gmail 不能用登入密碼寄信，要另外建立應用程式密碼：

1. 到 [Google 帳戶 → 安全性](https://myaccount.google.com/security) 開啟「兩步驟驗證」
2. 到 [應用程式密碼](https://myaccount.google.com/apppasswords)，名稱隨意填（例如 `591通知`），按「建立」
3. 複製產生的 16 位密碼（只會顯示一次）

如果應用程式密碼頁面顯示「您的帳戶無法使用這項設定」，代表兩步驟驗證還沒開啟。

### 3. 建立 .env

用瀏覽器開啟 `setup.html`，填好欄位後按「下載 .env」，把檔案放到專案根目錄。

也可以手動建立：把 `.env.example` 複製成 `.env` 再修改。

```env
# 寄件設定：所有通知都從這個 Gmail 寄出
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
EMAIL_USER=your@gmail.com
EMAIL_PASS=xxxxxxxxxxxxxxxx              # 應用程式密碼

# 搜尋條件：可設定多組，編號 1、2、3…
SEARCH_1_NAME=我
SEARCH_1_URL="https://rent.591.com.tw/..."  # 步驟 1 複製的網址，保留雙引號
SEARCH_1_EMAIL=me@example.com              # 這組的新物件寄給誰
SEARCH_1_CRON=*/15 * * * *                 # 這組多久檢查一次

SEARCH_2_NAME=朋友
SEARCH_2_URL="https://rent.591.com.tw/..."
SEARCH_2_EMAIL=friend@example.com
SEARCH_2_CRON=0 * * * *

MAX_LISTINGS=30                          # 每次檢查搜尋結果的前幾筆
CRON_SCHEDULE=*/30 * * * *               # 沒填 SEARCH_N_CRON 的搜尋用這個頻率
# BROWSER_PATH=C:\...\chrome.exe         # 找不到 Chrome / Edge 時才需要
```

一個人想同時搜兩組條件（例如兩個不同區域），就新增一組搜尋、填同一個收件信箱。
收件人不需要自己的應用程式密碼，只有寄件的 Gmail 需要。

檔名必須是 `.env`。如果下載後變成 `.env.txt`，請改名。

常用排程：

| 設定值 | 說明 |
|---|---|
| `*/15 * * * *` | 每 15 分鐘 |
| `*/30 * * * *` | 每 30 分鐘 |
| `0 * * * *` | 每小時 |
| `0 9,13,18,22 * * *` | 每天 9、13、18、22 點 |

## 執行

```bash
npm start      # 持續執行，依排程檢查
npm run once   # 只檢查一次就結束，適合測試
```

`npm start` 啟動時會寄一封「已啟動」通知信到寄件信箱（不會寄給其他收件人），收到就代表 Email 設定正確。

## 運作方式

1. 在背景開啟 Chrome / Edge，依序載入每一組搜尋網址
2. 讀取頁面上的物件，與 `data/seen.json` 裡這組搜尋已記錄的物件比對
3. 有新物件就寄一封彙整信給這組的收件人，並記錄這些物件；沒有就等下一次排程

每組搜尋依自己的排程檢查。如果兩組剛好同時到時間，會排隊一組一組檢查。
每組搜尋分開記錄，同一個物件符合兩個人的條件時，兩個人都會收到通知。
新增一組搜尋，或修改某組的網址或收件信箱後，那一組第一次檢查只會記錄目前的物件，不會寄信，之後新上架的物件才會通知。
如果寄信失敗，物件不會被記錄，下次檢查會再寄一次。

## 目錄結構

```
591-notifier/
├── src/
│   ├── index.js       # 主程式與排程
│   ├── scraper.js     # 讀取 591 搜尋結果
│   ├── notifier.js    # 寄送 Email
│   └── storage.js     # 讀寫 seen.json
├── data/seen.json     # 已記錄的物件（自動產生）
├── setup.html         # 產生 .env 的設定頁面
└── .env.example       # 設定檔範例
```

## 常見問題

**沒收到信？**
- 確認 `EMAIL_PASS` 是應用程式密碼，不是 Gmail 登入密碼
- 第一次執行不會寄信，這是正常的
- 看看垃圾信件夾
- 執行 `npm run once`，看終端機有沒有錯誤訊息

**顯示「未取得任何物件」？**
- 用瀏覽器打開那組的 `SEARCH_N_URL`，確認網址正確且有搜尋結果
- 終端機會印出頁面標題，如果是驗證或錯誤頁面，代表 591 暫時擋下了請求，可以把檢查頻率調低

**想重新開始記錄？**
- 刪除 `data/seen.json`
