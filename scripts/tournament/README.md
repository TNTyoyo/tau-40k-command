# 百人大賽模擬器

模擬 100 位選手打 5 輪瑞士制比賽。每桌都打完整 5 回合，雙方用真的瀏覽器操作 App。模擬結果不是真人意見。

## 檔案

| 檔案 | 作用 |
| --- | --- |
| `board.ts` | 44×60 吋桌面、官方 45 張地圖的地形、碰撞、視線、量距 |
| `army.ts`、`game.ts`、`missions.ts`、`setup.ts` | 軍隊、各階段規則、任務計分、部署 |
| `players.ts` | 100 位選手：陣營、經驗、手機大小、使用習慣 |
| `phone.ts`、`table.ts` | 選手怎麼按 App、什麼情況算痛點、每回合對帳 |
| `tournament.ts` | 賽程：配對、分梯次、中斷後續跑 |
| `headless.ts`、`one.ts` | 不開瀏覽器跑對局／只跑一桌 |
| `viewer.ts`、`viewer.html` | 把結果做成可播放的網頁 |

## 執行

先建置 App 並開本機伺服器（`npm run build`、`npm run preview`），再執行：

```bash
node --experimental-strip-types --no-warnings scripts/tournament/tournament.ts --url=<網址> --out=<結果資料夾> --from=1 --to=5 --par=4
```

```bash
node --experimental-strip-types --no-warnings scripts/tournament/viewer.ts --in=<結果資料夾> --out=<網頁資料夾> --old=<用舊版跑的輪數>
```

- 一桌約 2 分鐘，4 桌同時約每 30–40 秒完成一桌；一輪 50 桌約 30–50 分鐘。跑過的桌會跳過，中斷後可直接再執行。
- 只想快速看一桌：`one.ts <選手A> <選手B> <A|B|C> <種子> <資料夾> <0|1 共用手機>`，網址用環境變數 `URL_`。設 `DBG=1` 會印出每次按不到的原因。
- 比賽途中不要改 `src/`：每桌都會重新讀程式。先複製一份再跑。
- 改了 App 的按鈕文字或 `data-testid`，要一起改 `phone.ts`，否則會誤報「按不到」。

## 沒有模擬的部分

- 陣營、分遣隊的特殊能力（只有武器關鍵字、不知痛、無敵豁免、深打等核心規則）。
- 運輸載具搭載、立體樓層；橢圓底盤以圓形近似。
- 手機只抽戰術次要任務。
