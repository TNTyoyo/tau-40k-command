# 封存：百人大賽模擬器

`tournament-simulator.tar.xz` 是 2026-12-26 模擬大賽用的程式，平常用不到，壓縮起來省空間。結果和經驗在 `team/LOG.md`。

要用時在專案根目錄解開，會還原成 `scripts/tournament/`，說明在裡面的 `README.md`：

```bash
tar -xJf scripts/archive/tournament-simulator.tar.xz -C scripts
```

- 只在開發時用，不會打包進網站。
- App 的按鈕文字或 `data-testid` 改過後，要先更新裡面的 `phone.ts`，否則會誤報「按不到」。先用 `one.ts` 跑一桌確認。
- 用完有改動就重新壓縮、覆蓋這個檔，再刪掉解開的資料夾。

注意：0.12 起，擲骰卡預估 0 顆時要先按「一顆都沒命中」，還有部隊沒射擊時按下一步會先提醒一次。重新使用這個模擬器前要先改這兩處，做法見 `scripts/playtest/run.ts`。
