import assert from 'node:assert/strict';
import test from 'node:test';

const mem = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
  },
});

const { useAppStore } = await import('../src/store/useAppStore.ts');
const { calculateScoreTotals } = await import('../src/core/battle-engine.ts');
const { createSampleDebriefReport, generatePostMatchDebrief, pickLeadAdvice } = await import('../src/core/debrief-engine.ts');
const { shortSideName, summarizeReport } = await import('../src/core/report-summary.ts');
const store = () => useAppStore.getState();

type Points = [number, number, number, number];
const none: Points = [0, 0, 0, 0];

/** Final score is the plain sum unless a test overrides it */
function report(points: Points[], extra: object = {}) {
  const roundScores = [0, 1, 2, 3, 4].map((i) => {
    const [myPrimary, mySecondary, oppPrimary, oppSecondary] = points[i] ?? none;
    return { round: i + 1, myPrimary, mySecondary, oppPrimary, oppSecondary };
  });
  const myTotalVp = roundScores.reduce((n, r) => n + r.myPrimary + r.mySecondary, 0);
  const oppTotalVp = roundScores.reduce((n, r) => n + r.oppPrimary + r.oppSecondary, 0);
  return {
    ...createSampleDebriefReport(),
    id: 'rep-1',
    isSample: false,
    rosterName: '測試軍表',
    myTotalVp,
    oppTotalVp,
    result: myTotalVp > oppTotalVp ? ('WIN' as const) : myTotalVp < oppTotalVp ? ('LOSS' as const) : ('DRAW' as const),
    roundScores,
    keyLogs: [],
    completedRounds: 5,
    ...extra,
  };
}

function startGame() {
  store().startPracticeFromPreset('tau', 'space-marines');
  useAppStore.setState((s) => ({
    battle: { ...s.battle!, isPracticePresetBattle: false, simplifiedGame: false },
    battleUndoStack: [],
    matchHistory: [],
  }));
}

test('對手名稱只留陣營，同陣營對戰用 A、B 分開', () => {
  assert.equal(shortSideName('星際戰士 · 1,000 分新手入門編制'), '星際戰士');
  assert.equal(shortSideName('星際戰士 (Space Marines)'), '星際戰士');
  assert.equal(shortSideName('阿哲'), '阿哲');
  const mirror = summarizeReport(report([[5, 0, 0, 0]], { opponentFaction: '鈦帝國 · 我的軍表' }));
  assert.deepEqual([mirror.mineZh, mirror.opponentZh], ['鈦帝國 A', '鈦帝國 B']);
});

test('一句話說明怎麼贏的：一路領先、最後才超前、同分、沒分數', () => {
  const story = (...points: Points[]) => summarizeReport(report(points)).storyZh;
  assert.equal(story([5, 0, 0, 0], [5, 0, 5, 0], [5, 0, 5, 0], [5, 0, 5, 0], [5, 0, 5, 0]), '鈦帝國多 5 分。從第 1 回合起一路領先。');
  assert.equal(story([5, 0, 0, 0], [0, 0, 5, 0], [0, 0, 5, 0], none, none), '星際戰士多 5 分。從第 3 回合起一路領先。');
  assert.equal(story([5, 0, 0, 0], none, none, none, [0, 0, 10, 0]), '星際戰士多 5 分。到第 5 回合才超前。');
  assert.equal(story([5, 0, 5, 0]), '鈦帝國和星際戰士同分。');
  assert.equal(story(none), '雙方都還沒拿到分數。');
});

test('勝負靠上限或塗裝分決定時，不亂說哪一回合領先', () => {
  const s = summarizeReport(
    report([[5, 0, 10, 0]], {
      myTotalVp: 15,
      oppTotalVp: 10,
      result: 'WIN',
      scoreCaps: { primary: 45, secondary: 45, myPainted: true, oppPainted: false },
    })
  );
  assert.equal(s.storyZh, '鈦帝國多 5 分。');
  assert.deepEqual(s.scoreRows.at(-1), { labelZh: '塗裝加分', mine: 10, opponent: 0 });
});

test('沒打到的回合標成沒打，打到一半的回合另外標示', () => {
  const early = summarizeReport(report([[0, 5, 0, 5], [5, 0, 0, 0], [5, 0, 0, 0]], { completedRounds: 2 }));
  assert.deepEqual(early.rounds.map((r) => r.played), [true, true, true, false, false]);
  assert.deepEqual(early.rounds.map((r) => r.partial), [false, false, true, false, false]);
  assert.equal(early.emptyRoundZh, '沒打');
  assert.equal(early.stoppedZh, '只打完 2 回合');
  assert.equal(summarizeReport(report([], { completedRounds: 0 })).stoppedZh, '第 1 回合還沒打完就存了');

  // A full game where the last rounds really scored nothing
  const full = summarizeReport(report([[5, 0, 0, 0]]));
  assert.ok(full.rounds.every((r) => r.played && !r.partial));
  assert.equal(full.stoppedZh, null);
});

test('分數上限用這場任務的上限，不寫死 50 和 40', () => {
  const points: Points[] = [[20, 0, 0, 20], [20, 0, 0, 20], [8, 0, 0, 3]];
  const s = summarizeReport(
    report(points, { myTotalVp: 45, oppTotalVp: 43, scoreCaps: { primary: 45, secondary: 45, myPainted: false, oppPainted: false } })
  );
  assert.deepEqual(s.notesZh, ['鈦帝國的主要任務拿到 48 分，上限 45，多的不計。']);
  assert.equal(s.scoreRows[0].mine, 45);
});

test('舊戰報沒有新欄位也看得懂，分數對不上時說明原因', () => {
  const old = createSampleDebriefReport();
  assert.equal(old.scoreCaps, undefined);
  const s = summarizeReport(old);
  assert.ok(s.isSample);
  assert.equal(s.stoppedZh, null);
  assert.deepEqual(s.rounds.map((r) => r.played), [true, true, true, true, false]);
  assert.equal(s.emptyRoundZh, '沒紀錄');

  const odd = summarizeReport(report([[5, 0, 0, 0]], { myTotalVp: 15, completedRounds: undefined }));
  assert.equal(odd.notesZh.length, 1);
});

test('戰鬥經過照時間排，拿掉只說換回合的紀錄', () => {
  const s = summarizeReport(
    report([[5, 0, 0, 0]], {
      keyLogs: ['[R2] 部隊「乙」於第 2 回合被消滅', '[R2] 進入第 2 回合 — 鈦帝國回合', '[R1] 第二件', '[R1] 第一件'],
    })
  );
  assert.deepEqual(s.events, [
    { round: 1, messages: ['第一件', '第二件'] },
    { round: 2, messages: ['部隊「乙」於第 2 回合被消滅'] },
  ]);
});

test('輸在主要任務時，第一條建議先講佔點；贏了就照原本順序', () => {
  const lead = (rec: ReturnType<typeof report>) => pickLeadAdvice(rec, generatePostMatchDebrief(rec))?.id;
  assert.equal(lead(report([[5, 0, 15, 0], [5, 0, 15, 0]])), 'score-low-primary');
  assert.match(lead(report([[5, 0, 0, 0], [5, 0, 0, 0]]))!, /^cp-zero/);
  // Nothing to say yet: the "not finished" note is all there is
  assert.equal(lead(report([], { completedRounds: 0 })), 'unfinished-game');
});

test('存戰報時記下上限、兩邊剩下的部隊和陣亡名單', () => {
  startGame();
  const lost = store().battle!.liveUnits[0];
  store().updateLiveUnit(lost.instanceId, { deploymentStatus: 'destroyed', currentModels: 0 });
  const battle = store().battle!;
  const totals = calculateScoreTotals(battle);
  const rec = store().archiveCurrentBattle()!;
  assert.deepEqual(rec.scoreCaps, {
    primary: totals.primaryCap,
    secondary: totals.secondaryCap,
    myPainted: Boolean(battle.myPaintedBonus),
    oppPainted: Boolean(battle.oppPaintedBonus),
  });
  assert.deepEqual(rec.fallen!.mine, [lost.nameZh]);
  assert.equal(rec.survivingUnitCount, rec.totalUnitCount - 1);
  assert.equal(rec.oppTotalUnitCount, battle.players!.B.liveUnits.length);
  assert.equal(rec.oppSurvivingUnitCount, rec.oppTotalUnitCount);
  // Both halves of the score still add up to what the report shows
  const rows = summarizeReport(rec).scoreRows;
  assert.equal(rows.reduce((n, r) => n + r.mine, 0), rec.myTotalVp);
  assert.equal(rows.reduce((n, r) => n + r.opponent, 0), rec.oppTotalVp);
});
