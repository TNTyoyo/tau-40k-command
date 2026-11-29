# T'au Tactical Command — 戰鎚 40,000（第 11 版）鈦帝國新手戰場教練 PWA

- **線上網址**：https://tntyoyo.github.io/tau-40k-command/
- **產品定位**：專為**完全新手**打造的 40K 第 11 版「實戰教練」（不是冷冰冰的資料庫），繁體中文、手機直式優先、**100% 離線可用 PWA**（零後端、零外部字型依賴）。
- **底層架構**：嚴格分離「通用 11 版核心引擎 (`/src/core/`)」與「陣營外掛 (`/src/factions/tau/`)」，未來擴充其他種族只需新增陣營資料夾。

---

## 核心特色

1. **P1 新手互動教學模式（5 關固定情境小教練）**
   - 每關約 3 分鐘、**固定骰點**、答對才進下一關：
     1. 一次射擊結算（命中 → 致傷 → 豁免 ＋ 11 版掩體 `-1 BS`）
     2. 為了上上善道（FTGG）觀測與引導 ＋ `MARKERLIGHT` 無視掩體
     3. 魔鬼魚運輸艇突進下車 ＋ 攻堅小隊 30 發核彈連攜
     4. 第一個完整回合（指揮 → 移動 → 隱藏 15"/12" → 計謀鎖定 → 衝鋒／近戰）
     5. 結業實戰：一鍵開啟「新手教練模式」用自己的軍表打一局
2. **實戰 HUD「新手教練模式」**
   - 開啟時每個階段只顯示「**現在只要做這 1 件事**」與一顆大按鈕，部隊活卡／計謀／事件流皆可自由收合；熟手可一鍵切換完整雙欄戰術模式。
   - 實戰射擊面板僅顯示**實際配備的武器**（未配備選項收進「更多」），並內建 **11 版「隱藏 (Hidden)／偵測距離」提醒**。
3. **11 版進階軍表建構器（含完整 62 單位與裝備限制）**
   - 完整收錄第 11 版（MFM v1.4）**43 個標準單位 + 19 個傳奇 Legends 單位**、**7 大分遣隊**（含 DP 與互斥標籤檢核）、官方中文譯名。
   - 支援逐模型武器／硬點選擇與限制條件（全隊特殊武器上限、每 N 模限 M 把、滿編人數解鎖、單模唯一裝備與各單位專屬無人機上限）。
   - 支援 `.rosz` 匯入、分享碼、Markdown / TTS 匯出、A4 / 撲克單位卡列印。
4. **真正可安裝、可離線的 PWA**
   - 完整提供 `public/sw.js`、`public/manifest.json`、`icon-192.png`、`icon-512.png`、`apple-touch-icon.png` 與純系統繁中字型堆疊（無 Google Fonts 依賴）。

---

## 本機開發與測試

```bash
# 1. 安裝依賴
npm install

# 2. 啟動本機開發伺服器
npm run dev

# 3. 執行單元測試（建軍、武器限制、無人機、實戰、Mathhammer、教學、PWA 規則）
npm test

# 4. 嚴格型別檢查與正式建置
npm run typecheck
npm run build
```

---

## 部署至 GitHub Pages（`TNTyoyo/tau-40k-command`）

### 方式 A（推薦）：推送完整原始碼，由 GitHub Actions 自動建置部署
本專案已內建 [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)：
1. 將整個 `c:\40K` 原始碼推送至 `TNTyoyo/tau-40k-command` 的 `main` 分支（不含 `node_modules/`、`dist/`）。
2. 到 GitHub 倉庫的 **Settings → Pages**，將 **Source** 改為 **GitHub Actions**。
3. 之後每次 push 就會自動編譯並部署完整的 `dist/`（含 `index.html`、`sw.js`、`manifest.json`、`apple-touch-icon.png` 與切分資源）到 `https://tntyoyo.github.io/tau-40k-command/`！

### 方式 B：手動上傳單檔 PWA 產物包
若想直接透過 GitHub 網頁上傳，先執行：
```bash
npm run build:single
```
再將 `github-pages/` 資料夾內的 **7 個檔案**（`index.html`、`sw.js`、`manifest.json`、`icon.svg`、`icon-192.png`、`icon-512.png`、`apple-touch-icon.png`）一併拖曳上傳到倉庫根目錄即可完整支援離線安裝！
