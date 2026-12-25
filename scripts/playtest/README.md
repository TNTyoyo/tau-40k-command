# 三人實測模擬

用真的瀏覽器操作線上網站，模擬一局 1000 分對戰：

- **新手小安**（鈦帝國）：全程照引導畫面走
- **新手阿哲**（星際戰士）：第 2 回合起改用熟手清單
- **觀賽老手**：每回合把兩支手機和桌上的真實狀況（回合、比分、CP、血量）對一次，另開手機檢查離線、練習局、擲骰卡與交棒

```bash
node --experimental-strip-types scripts/playtest/run.ts --seed=11 --out=playtest-results
# 測本機版本：--url=http://localhost:4173/tau-40k-command/
```

需要 Node 22.6 以上與 Playwright（含 Chromium），一局約 70 秒。輸出 `report.md`、`result.json` 與截圖。種子只固定桌面模擬的骰子；先手與次要任務由 App 隨機抽，所以每次比分仍會不同。

## 限制

- 桌面由 `tabletop.ts` 模擬：移動與戰術很簡單，計謀與大多數單位技能沒有模擬，所以勝負不代表陣營強弱。
- 「畫面有沒有回答新手的疑問」是用關鍵字判斷，只能當線索，不能取代真人測試。
- 桌上的得分依 App 內的任務文字計算，沒有對照官方任務卡。

與 `scripts/simulate-3persona-playtest.py` 的差別：那支是單手機的介面流程檢查；這支有兩支手機、擲骰、傷亡和逐回合核對。
