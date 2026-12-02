# 回城離鄉

哈瑪星 → 美麗島 → 高雄車站 → 屏東車站 → 屏東轉運站 → 復興新村（返程相反）的手機通勤 App。
用 Safari 開啟後「加入主畫面」即可，像 App 一樣全螢幕開啟，離線也能看上次同步的班次。

## 它算什麼

- **去程**：以每一班高雄開往屏東的台鐵為基準，往回推算「最晚幾點出門」，往後接上屏東轉運站的下一班 8202 / 8203 / 8208。
- **返程**：以每一班復興新村發車的公車為基準，往後接台鐵與捷運，算出抵達哈瑪星的時間。
- 出發時間不同、抵達時間相同的組合，只保留最晚出門的那一個。
- 步行與轉乘分鐘數在「設定」裡調整，存在手機上。

## 第一次設定（只要一次）

1. 到 <https://tdx.transportdata.tw/> 註冊會員，在「會員中心 → 資料服務」取得 **Client Id** 與 **Client Secret**。
2. GitHub repo → **Settings → Secrets and variables → Actions → New repository secret**，新增：
   - `TDX_CLIENT_ID`
   - `TDX_CLIENT_SECRET`
3. GitHub repo → **Settings → Pages → Build and deployment → Source** 選 **GitHub Actions**。
4. **Actions → 同步時刻表並部署 → Run workflow**。

之後每天台北時間 03:17 會自動抓新的時刻表並重新部署。金鑰只存在 GitHub Secrets，不會出現在網頁上。

網址：`https://er46831486-hub.github.io/publictransp/`

## 檔案

| 路徑 | 用途 |
| --- | --- |
| `index.html`, `css/`, `js/app.js` | 介面 |
| `js/planner.js` | 行程計算（純函式） |
| `js/route.js` | 路線、站點代碼、預設轉乘分鐘 |
| `scripts/sync.mjs` | 從 TDX 抓台鐵、高雄捷運、屏東客運時刻表，輸出 `data/timetable.json` |
| `sw.js`, `manifest.webmanifest`, `icons/` | 加入主畫面與離線；icon 設計過程見 `docs/icon/` |
| `PRODUCT.md`, `DESIGN.md` | 產品定位與設計系統（Figma 設計語言：黑白框架、粉彩色塊、膠囊按鈕） |
| `tests/` | 用**假資料**測試計算邏輯：`node tests/make-fixture.mjs && node tests/planner.test.mjs` |

本機預覽假資料：`python3 -m http.server` 後開 `http://localhost:8000/?data=tests/fixture.json`（需先產生 fixture）。

資料來源：交通部 TDX 運輸資料流通服務。實際發車以現場公告為準。
