import React, { useEffect, useMemo, useState } from 'react';
import { Calculator, Clock, Dices, Pause, Play, RotateCcw, Swords } from 'lucide-react';
import { getFactionById } from '../../core/faction-registry.ts';
import { calculateQuickAttack11e } from '../../core/math-engine.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import type { WeaponProfile } from '../../types/schema.ts';

export const ToolsPage: React.FC = () => {
  const { roster, calcSeed } = useAppStore();
  const faction = useMemo(() => getFactionById(roster.factionId), [roster.factionId]);

  const allWeapons: { label: string; weapon: WeaponProfile }[] = useMemo(
    () =>
      faction.units.flatMap((u) =>
        [...u.rangedWeapons, ...u.meleeWeapons].map((w) => ({
          label: `${u.nameZh ?? u.nameEn} · ${w.nameZh ?? w.nameEn}`,
          weapon: w,
        }))
      ),
    [faction.units]
  );

  // Quick Attack/Wound Calculator state
  const [selectedWeapon, setSelectedWeapon] = useState<WeaponProfile>(
    calcSeed?.weapon ?? allWeapons[0].weapon
  );
  const [weaponCount, setWeaponCount] = useState(calcSeed?.weaponCount ?? 3);
  const [targetT, setTargetT] = useState(4);
  const [targetSv, setTargetSv] = useState(3);
  const [targetInvuln, setTargetInvuln] = useState<number | undefined>(undefined);
  const [targetW, setTargetW] = useState(2);
  const [targetModels, setTargetModels] = useState(5);
  const [hasCover, setHasCover] = useState(true);
  const [isGuided, setIsGuided] = useState(calcSeed?.isGuided ?? true);
  const [obsMarkerlight, setObsMarkerlight] = useState(calcSeed?.observerHasMarkerlight ?? true);
  const [halfRange, setHalfRange] = useState(false);
  const [moved3, setMoved3] = useState(true);
  const [rrHits, setRrHits] = useState<'none' | 'ones' | 'all'>('none');
  const [rrWounds, setRrWounds] = useState<'none' | 'ones' | 'all'>('none');
  const [simRollSummary, setSimRollSummary] = useState<string | null>(null);

  useEffect(() => {
    if (calcSeed) {
      setSelectedWeapon(calcSeed.weapon);
      setWeaponCount(calcSeed.weaponCount);
      if (typeof calcSeed.isGuided === 'boolean') setIsGuided(calcSeed.isGuided);
      if (typeof calcSeed.observerHasMarkerlight === 'boolean') {
        setObsMarkerlight(calcSeed.observerHasMarkerlight);
      }
    }
  }, [calcSeed]);

  const calcResult = useMemo(
    () =>
      calculateQuickAttack11e({
        weapon: selectedWeapon,
        weaponCount,
        targetToughness: targetT,
        targetSave: targetSv,
        targetInvuln,
        targetWounds: targetW,
        targetModels,
        hasCover,
        isGuided,
        observerHasMarkerlight: obsMarkerlight,
        withinHalfRange: halfRange,
        moved3OrLess: moved3,
        rerollHits: rrHits,
        rerollWounds: rrWounds,
      }),
    [
      selectedWeapon,
      weaponCount,
      targetT,
      targetSv,
      targetInvuln,
      targetW,
      targetModels,
      hasCover,
      isGuided,
      obsMarkerlight,
      halfRange,
      moved3,
      rrHits,
      rrWounds,
    ]
  );

  const runQuickSimRoll = () => {
    const atk = Math.max(1, Math.round(calcResult.expectedAttacks));
    const bsNum = calcResult.effectiveSkill === 'AUTO' ? 1 : parseInt(calcResult.effectiveSkill, 10);
    let hits = 0;
    let wounds = 0;
    let unsaved = 0;
    for (let i = 0; i < atk; i++) {
      const h = bsNum === 1 ? 6 : 1 + Math.floor(Math.random() * 6);
      if (h >= bsNum) {
        hits++;
        const w = 1 + Math.floor(Math.random() * 6);
        if (w >= calcResult.woundNeeded) {
          wounds++;
          const sv = 1 + Math.floor(Math.random() * 6);
          if (calcResult.effectiveSave >= 7 || sv < calcResult.effectiveSave) unsaved++;
        }
      }
    }
    setSimRollSummary(`實擲 ${atk} 發 → 命中 ${hits} → 致傷 ${wounds} → 破甲未豁免 ${unsaved} 次`);
  };

  // Multi-D6 Roller
  const [diceNum, setDiceNum] = useState(12);
  const [diceNeed, setDiceNeed] = useState(3);
  const [rolls, setRolls] = useState<number[]>([]);
  const rollMultiD6 = () =>
    setRolls(Array.from({ length: Math.min(60, Math.max(1, diceNum)) }, () => 1 + Math.floor(Math.random() * 6)));

  // Initiative Roller
  const [initRoll, setInitRoll] = useState<{ me: number; opp: number; rerolls: number } | null>(null);
  const doInitRoll = () => {
    let rerolls = 0;
    let me = 0;
    let opp = 0;
    do {
      me = 1 + Math.floor(Math.random() * 6);
      opp = 1 + Math.floor(Math.random() * 6);
      if (me === opp) rerolls++;
    } while (me === opp && rerolls < 10);
    setInitRoll({ me, opp, rerolls });
  };

  // 2-Player Chess Clock (default 90 min each for 2000pt tournament)
  const [clockMySec, setClockMySec] = useState(90 * 60);
  const [clockOppSec, setClockOppSec] = useState(90 * 60);
  const [activeClock, setActiveClock] = useState<'none' | 'mine' | 'opp'>('none');

  useEffect(() => {
    if (activeClock === 'none') return;
    const id = setInterval(() => {
      if (activeClock === 'mine') setClockMySec((s) => Math.max(0, s - 1));
      else setClockOppSec((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [activeClock]);

  const fmtClock = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="space-y-5">
      {/* Quick Attack/Wound Calculator */}
      <section className="tac-card tac-card-accent p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-main)] pb-2">
          <div className="flex items-center gap-2 text-sm font-black text-[var(--accent-gold)]">
            <Calculator className="w-4 h-4" /> 快速攻防致傷計算機（11版 掩體 -1 BS ＋ FTGG 引導）
          </div>
          {calcSeed && (
            <span className="text-xs font-mono-hud text-[var(--accent-cyan)]">
              已帶入：{calcSeed.unitNameZh}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
          <label className="sm:col-span-3 block">
            <span className="text-[var(--text-muted)] block mb-1">選擇武器</span>
            <select
              value={selectedWeapon.id}
              onChange={(e) => {
                const hit = allWeapons.find((x) => x.weapon.id === e.target.value);
                if (hit) setSelectedWeapon(hit.weapon);
              }}
              className="tac-input w-full px-2.5 py-2 text-xs font-bold"
            >
              {allWeapons.map((item) => (
                <option key={item.weapon.id} value={item.weapon.id}>
                  {item.label} (A:{item.weapon.attacks} {item.weapon.skill} S:{item.weapon.strength} AP:{item.weapon.ap} D:{item.weapon.damage})
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-[var(--text-muted)] block mb-1">開火模型/把數</span>
            <input
              type="number"
              min={1}
              max={30}
              value={weaponCount}
              onChange={(e) => setWeaponCount(Math.max(1, Number(e.target.value) || 1))}
              className="tac-input w-full px-2.5 py-2 font-mono-hud font-bold"
            />
          </label>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 text-xs">
          <label className="block">
            <span className="text-[var(--text-muted)] block">敵方韌性 T</span>
            <input
              type="number"
              min={1}
              max={16}
              value={targetT}
              onChange={(e) => setTargetT(Number(e.target.value) || 4)}
              className="tac-input w-full px-2 py-1.5 font-mono-hud"
            />
          </label>
          <label className="block">
            <span className="text-[var(--text-muted)] block">護甲 Sv</span>
            <select
              value={targetSv}
              onChange={(e) => setTargetSv(Number(e.target.value))}
              className="tac-input w-full px-2 py-1.5 font-mono-hud"
            >
              {[2, 3, 4, 5, 6, 7].map((v) => (
                <option key={v} value={v}>{v === 7 ? '無' : `${v}+`}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-[var(--text-muted)] block">特保 Invuln</span>
            <select
              value={targetInvuln ?? ''}
              onChange={(e) => setTargetInvuln(e.target.value ? Number(e.target.value) : undefined)}
              className="tac-input w-full px-2 py-1.5 font-mono-hud"
            >
              <option value="">無</option>
              {[2, 3, 4, 5, 6].map((v) => (
                <option key={v} value={v}>{v}++</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-[var(--text-muted)] block">敵單模血 W</span>
            <input
              type="number"
              min={1}
              max={30}
              value={targetW}
              onChange={(e) => setTargetW(Math.max(1, Number(e.target.value) || 1))}
              className="tac-input w-full px-2 py-1.5 font-mono-hud"
            />
          </label>
          <label className="block">
            <span className="text-[var(--text-muted)] block">敵小隊人數</span>
            <input
              type="number"
              min={1}
              max={30}
              value={targetModels}
              onChange={(e) => setTargetModels(Math.max(1, Number(e.target.value) || 1))}
              className="tac-input w-full px-2 py-1.5 font-mono-hud"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={isGuided} onChange={(e) => setIsGuided(e.target.checked)} />
            FTGG 引導 (BS 改善 1)
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={obsMarkerlight}
              onChange={(e) => setObsMarkerlight(e.target.checked)}
            />
            觀測者具 MARKERLIGHT (無視掩體)
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={hasCover} onChange={(e) => setHasCover(e.target.checked)} />
            敵方在掩體 (-1 BS)
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={halfRange} onChange={(e) => setHalfRange(e.target.checked)} />
            半射程 (速射/熱熔)
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={moved3} onChange={(e) => setMoved3(e.target.checked)} />
            移動≤3&quot; (HEAVY)
          </label>
          <select
            value={rrHits}
            onChange={(e) => setRrHits(e.target.value as typeof rrHits)}
            className="tac-input px-2 py-1 text-xs"
          >
            <option value="none">命中重擲：無</option>
            <option value="ones">重擲命中 1 (隱形戰鬥服/指揮官影陽)</option>
            <option value="all">命中全重擲</option>
          </select>
          <select
            value={rrWounds}
            onChange={(e) => setRrWounds(e.target.value as typeof rrWounds)}
            className="tac-input px-2 py-1 text-xs"
          >
            <option value="none">致傷重擲：無</option>
            <option value="ones">重擲致傷 1 (隱形戰鬥服)</option>
            <option value="all">致傷全重擲 (攻堅小隊/危機陽鑄)</option>
          </select>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          <div className="tac-inset p-2.5 text-center">
            <div className="text-xs text-[var(--text-muted)]">有效命中 / 致傷</div>
            <div className="text-lg font-black font-mono-hud text-[var(--accent-cyan)]">
              {calcResult.effectiveSkill} / {calcResult.woundNeeded}+
            </div>
          </div>
          <div className="tac-inset p-2.5 text-center">
            <div className="text-xs text-[var(--text-muted)]">敵有效豁免</div>
            <div className="text-lg font-black font-mono-hud">
              {calcResult.effectiveSave >= 7 ? '無法豁免' : `${calcResult.effectiveSave}+`}
            </div>
          </div>
          <div className="tac-inset p-2.5 text-center">
            <div className="text-xs text-[var(--text-muted)]">期望命中 → 致傷</div>
            <div className="text-base font-black font-mono-hud">
              {calcResult.expectedHits} → {calcResult.expectedWounds}
            </div>
          </div>
          <div className="tac-inset p-2.5 text-center border-[var(--accent-gold)]">
            <div className="text-xs text-[var(--text-muted)]">期望總傷害</div>
            <div className="text-xl font-black font-mono-hud text-[var(--accent-gold)]">
              {calcResult.expectedDamage}
            </div>
          </div>
          <div className="tac-inset p-2.5 text-center col-span-2 sm:col-span-1">
            <div className="text-xs text-[var(--text-muted)]">期望擊殺數</div>
            <div className="text-xl font-black font-mono-hud text-[var(--accent-emerald)]">
              {calcResult.expectedKills}
            </div>
          </div>
        </div>

        {calcResult.hazardousRiskPerWeapon && (
          <div className="rounded border border-red-500/60 bg-red-500/10 px-3 py-1.5 text-xs text-red-400 font-bold">
            ⚠ {calcResult.hazardousRiskPerWeapon}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1">
            {calcResult.activeTags.map((t) => (
              <span
                key={t}
                className="text-xs font-mono-hud px-2 py-0.5 rounded bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)]"
              >
                {t}
              </span>
            ))}
          </div>
          <button
            type="button"
            onClick={runQuickSimRoll}
            className="touch-btn px-4 py-1.5 rounded bg-[var(--accent-gold)] text-black font-black text-xs cursor-pointer"
          >
            一鍵模擬擲骰
          </button>
        </div>

        {simRollSummary && (
          <div className="tac-inset px-3 py-2 text-xs font-mono-hud text-[var(--accent-emerald)] font-bold">
            🎲 {simRollSummary}
          </div>
        )}
      </section>

      {/* Multi-D6 Roller + Initiative + 2-Player Tournament Chess Clock */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Multi-D6 Roller */}
        <section className="tac-card p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-black text-[var(--accent-cyan)]">
            <Dices className="w-4 h-4" /> 多顆 D6 擲骰器（含重擲 1 / 全重擲失敗）
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="number"
              min={1}
              max={60}
              value={diceNum}
              onChange={(e) => setDiceNum(Number(e.target.value) || 1)}
              className="tac-input w-16 px-2 py-1.5 font-mono-hud font-bold"
            />
            <span>顆 D6，門檻</span>
            <select
              value={diceNeed}
              onChange={(e) => setDiceNeed(Number(e.target.value))}
              className="tac-input px-2 py-1.5 font-mono-hud"
            >
              {[2, 3, 4, 5, 6].map((v) => (
                <option key={v} value={v}>{v}+</option>
              ))}
            </select>
            <button
              type="button"
              onClick={rollMultiD6}
              className="touch-btn px-4 py-1.5 rounded bg-[var(--accent-gold)] text-black font-black cursor-pointer"
            >
              擲骰
            </button>
            {rolls.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setRolls((prev) => prev.map((r) => (r === 1 ? 1 + Math.floor(Math.random() * 6) : r)))
                  }
                  className="px-2.5 py-1.5 rounded border border-[var(--border-strong)] font-bold cursor-pointer"
                >
                  重擲 1
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setRolls((prev) =>
                      prev.map((r) => (r < diceNeed ? 1 + Math.floor(Math.random() * 6) : r))
                    )
                  }
                  className="px-2.5 py-1.5 rounded border border-[var(--border-strong)] font-bold cursor-pointer"
                >
                  全重擲失敗
                </button>
              </>
            )}
          </div>
          {rolls.length > 0 && (
            <>
              <div className="flex gap-4 text-xs font-mono-hud">
                <span className="text-[var(--accent-emerald)] font-bold">
                  成功 ({diceNeed}+)：{rolls.filter((r) => r >= diceNeed).length}
                </span>
                <span className="text-[var(--accent-gold)] font-bold">
                  暴擊 (6)：{rolls.filter((r) => r === 6).length}
                </span>
                <span className="text-red-400 font-bold">
                  1–2（危險觸發）：{rolls.filter((r) => r <= 2).length}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {rolls.map((r, i) => (
                  <span
                    key={i}
                    className={`w-8 h-8 rounded font-mono-hud font-black text-sm flex items-center justify-center border ${
                      r === 6
                        ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] text-[var(--accent-gold)]'
                        : r >= diceNeed
                          ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-400'
                          : r === 1
                            ? 'border-red-500/60 bg-red-500/15 text-red-400'
                            : 'border-[var(--border-main)] text-[var(--text-muted)]'
                    }`}
                  >
                    {r}
                  </span>
                ))}
              </div>
            </>
          )}
        </section>

        {/* Initiative + 2-Player Chess Clock */}
        <div className="space-y-4">
          <section className="tac-card p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-black text-[var(--accent-gold)]">
                <Swords className="w-4 h-4" /> 先攻擲骰（平手自動重擲）
              </div>
              <button
                type="button"
                onClick={doInitRoll}
                className="px-3.5 py-1.5 rounded border border-[var(--accent-cyan)] bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] font-bold text-xs cursor-pointer"
              >
                決定先手
              </button>
            </div>
            {initRoll && (
              <div className="tac-inset p-2.5 text-center font-mono-hud text-sm">
                我方 <b className="text-[var(--accent-gold)]">{initRoll.me}</b> vs 對手{' '}
                <b className="text-[var(--accent-cyan)]">{initRoll.opp}</b> —{' '}
                <span className="text-[var(--accent-emerald)] font-black">
                  {initRoll.me > initRoll.opp ? '我方先攻！' : '對手先攻！'}
                </span>
                {initRoll.rerolls > 0 && (
                  <span className="text-xs text-[var(--text-muted)] ml-1">
                    （平手重擲 {initRoll.rerolls} 次）
                  </span>
                )}
              </div>
            )}
          </section>

          <section className="tac-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-black text-[var(--accent-cyan)]">
                <Clock className="w-4 h-4" /> 雙人比賽棋鐘（預設 90 分鐘 / 人）
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveClock('none')}
                  aria-label="暫停棋鐘"
                  className="touch-btn px-2.5 rounded border border-[var(--border-main)] inline-flex items-center justify-center gap-1 text-xs font-bold cursor-pointer"
                  title="暫停棋鐘"
                >
                  <Pause className="w-4 h-4" /> 暫停
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveClock('none');
                    setClockMySec(90 * 60);
                    setClockOppSec(90 * 60);
                  }}
                  aria-label="重設棋鐘為 90 分鐘"
                  className="touch-btn px-2.5 rounded border border-[var(--border-main)] inline-flex items-center justify-center gap-1 text-xs font-bold cursor-pointer"
                  title="重設 90:00"
                >
                  <RotateCcw className="w-4 h-4" /> 重設
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setActiveClock(activeClock === 'mine' ? 'opp' : 'mine')}
                className={`p-3 rounded border text-center cursor-pointer transition ${
                  activeClock === 'mine'
                    ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)]'
                    : 'border-[var(--border-main)] bg-[var(--bg-inset)]'
                }`}
              >
                <div className="text-xs font-bold text-[var(--accent-gold)]">我方棋鐘</div>
                <div className="text-2xl font-black font-mono-hud mt-1">{fmtClock(clockMySec)}</div>
                <div className="text-xs text-[var(--text-muted)] mt-0.5">
                  {activeClock === 'mine' ? '● 計時中（點擊換對手）' : '點擊開始'}
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveClock(activeClock === 'opp' ? 'mine' : 'opp')}
                className={`p-3 rounded border text-center cursor-pointer transition ${
                  activeClock === 'opp'
                    ? 'border-[var(--accent-cyan)] bg-[var(--accent-cyan-bg)]'
                    : 'border-[var(--border-main)] bg-[var(--bg-inset)]'
                }`}
              >
                <div className="text-xs font-bold text-[var(--accent-cyan)]">對手棋鐘</div>
                <div className="text-2xl font-black font-mono-hud mt-1">{fmtClock(clockOppSec)}</div>
                <div className="text-xs text-[var(--text-muted)] mt-0.5">
                  {activeClock === 'opp' ? '● 計時中（點擊換我方）' : '點擊開始'}
                </div>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
