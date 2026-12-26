import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  Check,
  Clock,
  Dices,
  Pause,
  RotateCcw,
  Swords,
} from 'lucide-react';
import { getFactionConfig } from '../../core/faction-registry.ts';
import { KeywordPill } from '../../core/glossary-parser.tsx';
import { calculateQuickAttack11e } from '../../core/math-engine.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import type { WeaponProfile } from '../../types/schema.ts';

type ToolSubTab = 'threshold' | 'dice' | 'clock';

const TARGET_PRESETS = [
  { id: 'inf', label: '步兵 T4 3+', t: 4, sv: 3, inv: undefined as number | undefined },
  { id: 'term', label: '菁英 T5 2+/4++', t: 5, sv: 2, inv: 4 as number | undefined },
  { id: 'ltank', label: '輕載具 T9 3+', t: 9, sv: 3, inv: undefined as number | undefined },
  { id: 'htank', label: '重戰車 T12 2+/5++', t: 12, sv: 2, inv: 5 as number | undefined },
];

export const ToolsPage: React.FC = () => {
  const { roster, calcSeed } = useAppStore();
  const factionConfig = useMemo(() => getFactionConfig(roster.factionId), [roster.factionId]);
  const faction = factionConfig.baseline;
  const [subTab, setSubTab] = useState<ToolSubTab>('threshold');

  const { rosterWeapons, otherWeapons, allWeapons } = useMemo(() => {
    const inRosterIds = new Set(roster.units.map((u) => u.unitId));
    const mine: { label: string; weapon: WeaponProfile }[] = [];
    const rest: { label: string; weapon: WeaponProfile }[] = [];

    for (const u of faction.units) {
      const target = inRosterIds.has(u.id) ? mine : rest;
      for (const w of [...u.rangedWeapons, ...u.meleeWeapons]) {
        target.push({
          label: `${u.nameZh ?? u.nameEn} · ${w.nameZh ?? w.nameEn}`,
          weapon: w,
        });
      }
    }
    return { rosterWeapons: mine, otherWeapons: rest, allWeapons: [...mine, ...rest] };
  }, [faction.units, roster.units]);

  // Simplified Threshold Calculator State (NO expected damage / expected kills)
  const fallbackWeapon: WeaponProfile = allWeapons[0]?.weapon ?? {
    id: 'generic-weapon',
    nameEn: 'Standard Weapon',
    nameZh: '標準武器',
    type: 'ranged',
    range: '24"',
    attacks: '2',
    skill: '3+',
    strength: 4,
    ap: -1,
    damage: '1',
    keywords: [],
  };
  const [selectedWeapon, setSelectedWeapon] = useState<WeaponProfile>(
    calcSeed?.weapon ?? fallbackWeapon
  );
  const [targetT, setTargetT] = useState(4);
  const [targetSv, setTargetSv] = useState(3);
  const [targetInvuln, setTargetInvuln] = useState<number | undefined>(undefined);
  const [hasCover, setHasCover] = useState(true);
  const [targetHasStealth, setTargetHasStealth] = useState(false);
  const [isGuided, setIsGuided] = useState(calcSeed?.isGuided ?? (factionConfig.id === 'tau'));
  const [obsMarkerlight, setObsMarkerlight] = useState(
    calcSeed?.observerHasMarkerlight ?? (factionConfig.id === 'tau')
  );
  const [moved3, setMoved3] = useState(false);

  const isMeleeWeapon = useMemo(
    () =>
      selectedWeapon.type === 'melee' ||
      selectedWeapon.range.trim().toLowerCase() === 'melee',
    [selectedWeapon]
  );
  const weaponHasHeavy = useMemo(
    () => selectedWeapon.keywords.some((k) => k.toUpperCase().startsWith('HEAVY')),
    [selectedWeapon]
  );
  const weaponHasIgnoresCover = useMemo(
    () => selectedWeapon.keywords.some((k) => k.toUpperCase() === 'IGNORES COVER'),
    [selectedWeapon]
  );
  const effectiveHasCover = !isMeleeWeapon && hasCover;
  const effectiveTargetHasStealth = !isMeleeWeapon && targetHasStealth;
  const hasIgnoresCoverSource = obsMarkerlight || weaponHasIgnoresCover;
  const ignoresCoverBlockedByStealth = effectiveTargetHasStealth && hasIgnoresCoverSource;
  const coverNegatedByMarkerlight =
    effectiveHasCover && hasIgnoresCoverSource && !effectiveTargetHasStealth;

  // When switching factions, reset calculator weapon to first weapon of the active faction
  useEffect(() => {
    if (allWeapons.length > 0 && !allWeapons.some((w) => w.weapon.id === selectedWeapon.id)) {
      setSelectedWeapon(allWeapons[0].weapon);
      setIsGuided(factionConfig.id === 'tau');
      setObsMarkerlight(factionConfig.id === 'tau');
    }
  }, [factionConfig.id, allWeapons, selectedWeapon.id]);

  useEffect(() => {
    if (calcSeed) {
      setSelectedWeapon(calcSeed.weapon);
      const hasHeavy = calcSeed.weapon.keywords.some((k) => k.toUpperCase().startsWith('HEAVY'));
      if (!hasHeavy) setMoved3(false);
      if (
        calcSeed.weapon.type === 'melee' ||
        calcSeed.weapon.range.trim().toLowerCase() === 'melee'
      ) {
        setHasCover(false);
        setTargetHasStealth(false);
      }
      if (typeof calcSeed.isGuided === 'boolean') setIsGuided(calcSeed.isGuided);
      if (typeof calcSeed.observerHasMarkerlight === 'boolean') {
        setObsMarkerlight(calcSeed.observerHasMarkerlight);
      }
      setSubTab('threshold');
    }
  }, [calcSeed]);

  useEffect(() => {
    if (isMeleeWeapon && (hasCover || targetHasStealth)) {
      if (hasCover) setHasCover(false);
      if (targetHasStealth) setTargetHasStealth(false);
    }
  }, [isMeleeWeapon, hasCover, targetHasStealth]);

  useEffect(() => {
    if (!weaponHasHeavy && moved3) {
      setMoved3(false);
    }
  }, [weaponHasHeavy, moved3]);

  const calcResult = useMemo(
    () =>
      calculateQuickAttack11e({
        weapon: selectedWeapon,
        weaponCount: 1,
        targetToughness: targetT,
        targetSave: targetSv,
        targetInvuln,
        targetWounds: 2,
        targetModels: 5,
        hasCover: effectiveHasCover,
        targetHasStealth: effectiveTargetHasStealth,
        isGuided,
        observerHasMarkerlight: obsMarkerlight,
        withinHalfRange: false,
        moved3OrLess: weaponHasHeavy && moved3,
        rerollHits: 'none',
        rerollWounds: 'none',
        extraKeywords: obsMarkerlight ? ['IGNORES COVER'] : undefined,
      }),
    [selectedWeapon, targetT, targetSv, targetInvuln, effectiveHasCover, effectiveTargetHasStealth, isGuided, obsMarkerlight, weaponHasHeavy, moved3]
  );

  // Multi-D6 Roller
  const [diceNum, setDiceNum] = useState(12);
  const [diceNeed, setDiceNeed] = useState(3);
  const [rolls, setRolls] = useState<number[]>([]);
  const rollMultiD6 = () =>
    setRolls(
      Array.from({ length: Math.min(60, Math.max(1, diceNum)) }, () => 1 + Math.floor(Math.random() * 6))
    );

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

  // 2-Player Chess Clock (supports 60 / 75 / 90 min presets + custom minutes)
  const [clockMinutes, setClockMinutes] = useState(90);
  const [customMinutesInput, setCustomMinutesInput] = useState('90');
  const [clockMySec, setClockMySec] = useState(90 * 60);
  const [clockOppSec, setClockOppSec] = useState(90 * 60);
  const [activeClock, setActiveClock] = useState<'none' | 'mine' | 'opp'>('none');

  const applyClockMinutes = (mins: number) => {
    const clamped = Math.min(240, Math.max(1, Math.round(mins)));
    setActiveClock('none');
    setClockMinutes(clamped);
    setCustomMinutesInput(String(clamped));
    setClockMySec(clamped * 60);
    setClockOppSec(clamped * 60);
  };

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

  const saveAfterAp = targetSv - selectedWeapon.ap;
  const usedInvuln = Boolean(targetInvuln && targetInvuln < saveAfterAp);

  return (
    <div className="space-y-4">
      {/* Clean Segmented Switcher */}
      <div className="tac-card p-1.5 grid grid-cols-3 gap-1">
        {(
          [
            ['threshold', '擲骰門檻速查', Calculator],
            ['dice', 'D6 擲骰 & 先手', Dices],
            ['clock', '比賽棋鐘', Clock],
          ] as const
        ).map(([id, label, Icon]) => {
          const active = subTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`min-h-[42px] rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                active
                  ? 'bg-[var(--accent-gold-bg)] text-[var(--accent-gold)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: Simplified Tabletop Threshold Calculator (NO Expected Damage) */}
      {subTab === 'threshold' && (
        <section className="tac-card tac-card-accent p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-black text-[var(--text-main)]">
                快速攻防門檻速查
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                選武器與目標防禦，立刻看命中、致傷與對方豁免要擲幾點（含 11 版掩體與命中增益）
              </p>
            </div>
            {calcSeed && (
              <span className="px-2.5 py-1 rounded-lg bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] text-xs font-bold">
                帶入：{calcSeed.unitNameZh}
              </span>
            )}
          </div>

          {/* 3 Hero Threshold Output Cards */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="tac-inset p-3.5 text-center space-y-1">
              <div className="text-[11px] font-bold text-[var(--text-muted)]">命中需要</div>
              <div className="text-3xl font-black font-mono-hud text-[var(--accent-cyan)] leading-none">
                {calcResult.effectiveSkill === 'AUTO' ? '自動' : calcResult.effectiveSkill}
              </div>
              <div className="text-[10px] font-mono-hud text-[var(--text-muted)]">
                原 {selectedWeapon.skill === 'N/A' ? '自動' : selectedWeapon.skill}
              </div>
            </div>

            <div className="tac-inset p-3.5 text-center space-y-1">
              <div className="text-[11px] font-bold text-[var(--text-muted)]">致傷需要</div>
              <div className="text-3xl font-black font-mono-hud text-[var(--accent-gold)] leading-none">
                {calcResult.woundNeeded}+
              </div>
              <div className="text-[10px] font-mono-hud text-[var(--text-muted)]">
                S{selectedWeapon.strength} vs T{targetT}
              </div>
            </div>

            <div className="tac-inset p-3.5 text-center space-y-1">
              <div className="text-[11px] font-bold text-[var(--text-muted)]">敵方豁免</div>
              <div className="text-3xl font-black font-mono-hud text-[var(--text-main)] leading-none">
                {calcResult.effectiveSave >= 7 ? '無' : `${calcResult.effectiveSave}+`}
              </div>
              <div className="text-[10px] font-mono-hud text-[var(--text-muted)]">
                {usedInvuln
                  ? `無敵豁免 ${targetInvuln}++`
                  : `Sv${targetSv}+ / AP${selectedWeapon.ap}`}
              </div>
            </div>
          </div>

          {/* Weapon Selector */}
          <div className="space-y-2">
            <label className="block">
              <span className="text-xs font-bold text-[var(--text-muted)] block mb-1.5">
                選擇武器
              </span>
              <select
                value={selectedWeapon.id}
                onChange={(e) => {
                  const hit = allWeapons.find((x) => x.weapon.id === e.target.value);
                  if (hit) setSelectedWeapon(hit.weapon);
                }}
                className="tac-input w-full px-3 py-2.5 text-xs font-bold"
              >
                {rosterWeapons.length > 0 && (
                  <optgroup label="★ 目前軍表武器">
                    {rosterWeapons.map((item) => (
                      <option key={`mine-${item.weapon.id}`} value={item.weapon.id}>
                        {item.label}（S{item.weapon.strength} / AP{item.weapon.ap} / 傷害 {item.weapon.damage}）
                      </option>
                    ))}
                  </optgroup>
                )}
                <optgroup label="全陣營武器庫">
                  {otherWeapons.map((item) => (
                    <option key={`all-${item.weapon.id}`} value={item.weapon.id}>
                      {item.label}（S{item.weapon.strength} / AP{item.weapon.ap} / 傷害 {item.weapon.damage}）
                    </option>
                  ))}
                </optgroup>
              </select>
            </label>

            {/* Selected Weapon Quick Spec + Clickable Chinese Keywords */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="px-2 py-0.5 rounded-lg bg-[var(--bg-inset)] border border-[var(--border-main)] font-mono-hud text-[var(--text-muted)]">
                射程 {selectedWeapon.range === 'Melee' ? '近戰' : selectedWeapon.range} · A {selectedWeapon.attacks} · D {selectedWeapon.damage}
              </span>
              {selectedWeapon.keywords.map((kw) => (
                <KeywordPill key={kw} label={kw} />
              ))}
            </div>
          </div>

          {/* Target Defense Quick Presets + 3 Inputs */}
          <div className="space-y-2.5 pt-2 border-t border-[var(--border-main)]">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="text-xs font-bold text-[var(--text-muted)]">目標防禦屬性</span>
              <div className="flex flex-wrap gap-1">
                {TARGET_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setTargetT(p.t);
                      setTargetSv(p.sv);
                      setTargetInvuln(p.inv);
                    }}
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                      targetT === p.t && targetSv === p.sv && targetInvuln === p.inv
                        ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] text-[var(--accent-gold)]'
                        : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs">
              <label className="block">
                <span className="text-[11px] text-[var(--text-muted)] block mb-1">韌性 T</span>
                <input
                  type="number"
                  min={1}
                  max={16}
                  value={targetT}
                  onChange={(e) => setTargetT(Math.max(1, Number(e.target.value) || 4))}
                  className="tac-input w-full px-3 py-2 font-mono-hud font-bold"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-[var(--text-muted)] block mb-1">護甲 Sv</span>
                <select
                  value={targetSv}
                  onChange={(e) => setTargetSv(Number(e.target.value))}
                  className="tac-input w-full px-2.5 py-2 font-mono-hud font-bold"
                >
                  {[2, 3, 4, 5, 6, 7].map((v) => (
                    <option key={v} value={v}>
                      {v === 7 ? '無' : `${v}+`}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-[11px] text-[var(--text-muted)] block mb-1">無敵豁免</span>
                <select
                  value={targetInvuln ?? ''}
                  onChange={(e) => setTargetInvuln(e.target.value ? Number(e.target.value) : undefined)}
                  className="tac-input w-full px-2.5 py-2 font-mono-hud font-bold"
                >
                  <option value="">無</option>
                  {[2, 3, 4, 5, 6].map((v) => (
                    <option key={v} value={v}>
                      {v}++
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {/* 5 Clean Toggle Chips (Solid+Check Active vs Hollow Inactive + Markerlight×Cover×Stealth v1.7 Rule 24.18) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {(
              [
                {
                  id: 'guided',
                  active: isGuided,
                  toggle: () => setIsGuided((v) => !v),
                  title: factionConfig.phaseCoach?.calculatorBonusLabelZh ?? '命中增益',
                  sub: factionConfig.phaseCoach?.calculatorBonusSubZh ?? 'BS 改善 1',
                  disabled: false,
                  negated: false,
                  negatedTone: 'positive' as const,
                  negatedNote: '',
                  span2: false,
                },
                {
                  id: 'markerlight',
                  active: obsMarkerlight,
                  toggle: () => setObsMarkerlight((v) => !v),
                  title: factionConfig.id === 'tau' ? '標記光（無視掩體）' : '無視掩體效果',
                  sub: ignoresCoverBlockedByStealth
                    ? 'v1.7：對隱匿目標無效'
                    : '無視敵方地形掩體',
                  disabled: false,
                  negated: ignoresCoverBlockedByStealth,
                  negatedTone: 'warning' as const,
                  negatedNote: ignoresCoverBlockedByStealth
                    ? '目標具 [隱匿]，[無視掩體] 無效'
                    : '',
                  span2: false,
                },
                {
                  id: 'cover',
                  active: effectiveHasCover,
                  toggle: () => !isMeleeWeapon && setHasCover((v) => !v),
                  title: '敵方有掩體',
                  sub: isMeleeWeapon ? '近戰攻擊不受掩體影響' : '11版 -1 BS',
                  disabled: isMeleeWeapon,
                  negated: coverNegatedByMarkerlight,
                  negatedTone: 'positive' as const,
                  negatedNote:
                    factionConfig.id === 'tau' && obsMarkerlight
                      ? '已由標記光無視掩體'
                      : weaponHasIgnoresCover
                        ? '武器自帶 [無視掩體]'
                        : '已由無視掩體效果抵銷',
                  span2: false,
                },
                {
                  id: 'stealth',
                  active: effectiveTargetHasStealth,
                  toggle: () => !isMeleeWeapon && setTargetHasStealth((v) => !v),
                  title: '敵方有隱匿 (Stealth · 12"外)',
                  sub: isMeleeWeapon
                    ? '近戰攻擊不受隱匿影響'
                    : '11E v1.7：遠程 BS -1，且令 [無視掩體] 無效',
                  disabled: isMeleeWeapon,
                  negated: false,
                  negatedTone: 'positive' as const,
                  negatedNote: '',
                  span2: false,
                },
                {
                  id: 'heavy',
                  active: weaponHasHeavy && moved3,
                  toggle: () => weaponHasHeavy && setMoved3((v) => !v),
                  title: '移動 ≤ 3"',
                  sub: weaponHasHeavy ? '重型 +1 命中' : '此武器無 [重型]',
                  disabled: !weaponHasHeavy,
                  negated: false,
                  negatedTone: 'positive' as const,
                  negatedNote: '',
                  span2: true,
                },
              ] as const
            ).map((chip) => {
              const isSolidActive = chip.active && !chip.disabled && !chip.negated;
              return (
                <button
                  key={chip.id}
                  type="button"
                  data-testid={`tools-chip-${chip.id}`}
                  disabled={chip.disabled}
                  aria-pressed={chip.active}
                  onClick={chip.toggle}
                  className={`${chip.span2 ? 'sm:col-span-2 ' : ''}text-left px-3 py-2.5 rounded-xl border transition flex items-start justify-between gap-2 ${
                    chip.disabled
                      ? 'border-dashed border-[var(--border-main)] bg-[var(--bg-inset)]/40 text-[var(--text-muted)] opacity-55 cursor-not-allowed'
                      : chip.negated
                        ? 'border-dashed border-[var(--border-strong)] bg-[var(--bg-inset)]/60 text-[var(--text-muted)] opacity-85 cursor-pointer'
                        : isSolidActive
                          ? 'border-[var(--accent-cyan)] bg-[var(--accent-cyan)] text-[var(--bg-page)] shadow-sm cursor-pointer'
                          : 'border-dashed border-[var(--border-strong)] bg-transparent text-[var(--text-muted)] hover:border-[var(--accent-cyan)]/60 hover:text-[var(--text-main)] cursor-pointer'
                  }`}
                >
                  <div className="min-w-0">
                    <div className={`font-black leading-snug ${chip.negated ? 'line-through' : ''}`}>
                      {chip.title}
                    </div>
                    <div
                      className={`text-[11px] mt-0.5 ${
                        isSolidActive
                          ? 'font-semibold'
                          : chip.negated
                            ? 'line-through opacity-65'
                            : 'opacity-75'
                      }`}
                    >
                      {chip.sub}
                    </div>
                    {chip.negated && chip.negatedNote && (
                      <div
                        className={`mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-black no-underline ${
                          chip.negatedTone === 'warning'
                            ? 'bg-amber-500/15 border border-amber-400/50 text-amber-300'
                            : 'bg-[var(--accent-cyan-bg)] border border-[var(--accent-cyan)]/40 text-[var(--accent-cyan)]'
                        }`}
                      >
                        {chip.negatedTone === 'warning' ? '⚠' : '✓'} {chip.negatedNote}
                      </div>
                    )}
                  </div>
                  <span
                    aria-hidden="true"
                    className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5 ${
                      isSolidActive
                        ? 'border-current/40 bg-black/15 text-[var(--bg-page)]'
                        : chip.negated
                          ? 'border-[var(--border-strong)] bg-transparent text-[var(--text-muted)]'
                          : 'border-[var(--border-strong)] bg-transparent text-transparent'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  </span>
                </button>
              );
            })}
          </div>

          {(ignoresCoverBlockedByStealth || calcResult.ignoresCoverNegatedByStealth) && (
            <div
              data-testid="tools-v17-stealth-ignores-cover-alert"
              className="rounded-xl border border-amber-400/60 bg-amber-500/14 px-3 py-2.5 text-xs text-amber-200 font-semibold flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div className="font-black text-amber-300">
                  v1.7 規則：目標具 [隱匿] 時，[無視掩體] 無效
                </div>
                <div className="text-[11px] opacity-90 leading-relaxed">
                  依核心規則 24.18，當具 [無視掩體 Ignores Cover] 的攻擊指定擁有「隱匿 (Stealth · 12&quot; 外)」的目標時，[無視掩體] 直接失效，目標仍維持 -1 BS 掩體減益。
                </div>
              </div>
            </div>
          )}

          {calcResult.hazardousRiskPerWeapon && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-400 font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{calcResult.hazardousRiskPerWeapon}</span>
            </div>
          )}
        </section>
      )}

      {/* TAB 2: Multi-D6 Roller & Initiative */}
      {subTab === 'dice' && (
        <div className="space-y-4">
          <section className="tac-card p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center gap-2 text-sm font-black text-[var(--text-main)]">
              <Dices className="w-4 h-4 text-[var(--accent-cyan)]" /> 多顆 D6 擲骰器
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <input
                type="number"
                min={1}
                max={60}
                value={diceNum}
                onChange={(e) => setDiceNum(Number(e.target.value) || 1)}
                className="tac-input w-16 px-2.5 py-2 font-mono-hud font-bold"
              />
              <span className="text-[var(--text-muted)]">顆 D6 · 門檻</span>
              <select
                value={diceNeed}
                onChange={(e) => setDiceNeed(Number(e.target.value))}
                className="tac-input px-2.5 py-2 font-mono-hud font-bold"
              >
                {[2, 3, 4, 5, 6].map((v) => (
                  <option key={v} value={v}>
                    {v}+
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={rollMultiD6}
                className="touch-btn px-5 py-2 rounded-xl bg-[var(--accent-gold)] text-[var(--bg-page)] font-black cursor-pointer"
              >
                擲骰
              </button>
              {rolls.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setRolls((prev) =>
                        prev.map((r) => (r === 1 ? 1 + Math.floor(Math.random() * 6) : r))
                      )
                    }
                    className="touch-btn px-3 py-1.5 rounded-xl border border-[var(--border-strong)] font-bold cursor-pointer"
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
                    className="touch-btn px-3 py-1.5 rounded-xl border border-[var(--border-strong)] font-bold cursor-pointer"
                  >
                    全重擲失敗
                  </button>
                </>
              )}
            </div>
            {rolls.length > 0 && (
              <>
                <div className="flex flex-wrap gap-4 text-xs font-mono-hud">
                  <span className="text-[var(--accent-emerald)] font-bold">
                    成功 ({diceNeed}+)：{rolls.filter((r) => r >= diceNeed).length}
                  </span>
                  <span className="text-[var(--accent-gold)] font-bold">
                    暴擊 (6)：{rolls.filter((r) => r === 6).length}
                  </span>
                  <span className="text-[var(--accent-danger)] font-bold">
                    1–2（危險）：{rolls.filter((r) => r <= 2).length}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {rolls.map((r, i) => (
                    <span
                      key={i}
                      className={`w-9 h-9 rounded-xl font-mono-hud font-black text-sm flex items-center justify-center border ${
                        r === 6
                          ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] text-[var(--accent-gold)]'
                          : r >= diceNeed
                            ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-400'
                            : r === 1
                              ? 'border-red-500/50 bg-red-500/15 text-red-400'
                              : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)]'
                      }`}
                    >
                      {r}
                    </span>
                  ))}
                </div>
              </>
            )}
          </section>

          <section className="tac-card p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-black text-[var(--text-main)]">
                <Swords className="w-4 h-4 text-[var(--accent-gold)]" /> 先手擲骰（平手自動重擲）
              </div>
              <button
                type="button"
                onClick={doInitRoll}
                className="touch-btn px-4 py-1.5 rounded-xl bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] font-bold text-xs cursor-pointer"
              >
                決定先手
              </button>
            </div>
            {initRoll && (
              <div className="tac-inset p-3 text-center font-mono-hud text-sm">
                我方 <b className="text-[var(--accent-gold)]">{initRoll.me}</b> vs 對手{' '}
                <b className="text-[var(--accent-cyan)]">{initRoll.opp}</b> —{' '}
                <span className="text-[var(--accent-emerald)] font-black">
                  {initRoll.me > initRoll.opp ? '我方先手' : '對手先手'}
                </span>
                {initRoll.rerolls > 0 && (
                  <span className="text-xs text-[var(--text-muted)] ml-1">
                    （平手重擲 {initRoll.rerolls} 次）
                  </span>
                )}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: 2-Player Tournament Chess Clock */}
      {subTab === 'clock' && (
        <section className="tac-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-black text-[var(--text-main)]">雙人比賽棋鐘</h2>
              <p className="text-xs text-[var(--text-muted)]">
                目前設定每人 {clockMinutes} 分鐘，點擊任一側立即換手計時
              </p>
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setActiveClock('none')}
                aria-label="暫停棋鐘"
                className="touch-btn px-3 rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] inline-flex items-center gap-1 text-xs font-bold cursor-pointer"
              >
                <Pause className="w-4 h-4" /> 暫停
              </button>
              <button
                type="button"
                onClick={() => applyClockMinutes(clockMinutes)}
                aria-label={`重設棋鐘為 ${clockMinutes} 分鐘`}
                className="touch-btn px-3 rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] inline-flex items-center gap-1 text-xs font-bold cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" /> 重設
              </button>
            </div>
          </div>

          {/* Time Presets (60 / 75 / 90 min) + Custom Minutes Input */}
          <div className="tac-inset p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-bold text-[var(--text-muted)] mr-1">賽制時間</span>
              {[60, 75, 90].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => applyClockMinutes(mins)}
                  className={`px-2.5 py-1.5 rounded-lg border font-mono-hud font-bold transition cursor-pointer ${
                    clockMinutes === mins
                      ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] text-[var(--accent-gold)]'
                      : 'border-[var(--border-main)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  {mins} 分
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const parsed = Number(customMinutesInput);
                if (Number.isFinite(parsed) && parsed >= 1) {
                  applyClockMinutes(parsed);
                }
              }}
              className="flex items-center gap-1.5"
            >
              <label htmlFor="chess-clock-custom-min" className="text-[var(--text-muted)] font-bold">
                自訂
              </label>
              <input
                id="chess-clock-custom-min"
                type="number"
                min={1}
                max={240}
                value={customMinutesInput}
                onChange={(e) => setCustomMinutesInput(e.target.value)}
                aria-label="自訂棋鐘分鐘數"
                className="tac-input w-16 px-2 py-1.5 text-center font-mono-hud font-bold"
              />
              <span className="text-[var(--text-muted)]">分</span>
              <button
                type="submit"
                className="px-2.5 py-1.5 rounded-lg border border-[var(--accent-cyan)]/60 bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] font-bold cursor-pointer"
              >
                套用
              </button>
            </form>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setActiveClock(activeClock === 'mine' ? 'opp' : 'mine')}
              className={`p-6 rounded-2xl border text-center cursor-pointer transition ${
                activeClock === 'mine'
                  ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)]'
                  : 'border-[var(--border-main)] bg-[var(--bg-inset)]'
              }`}
            >
              <div className="text-xs font-bold text-[var(--accent-gold)]">我方時間</div>
              <div className="text-4xl font-black font-mono-hud mt-2">{fmtClock(clockMySec)}</div>
              <div className="text-xs text-[var(--text-muted)] mt-2">
                {activeClock === 'mine' ? '● 計時中 — 點擊換對手' : '點擊開始計時'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveClock(activeClock === 'opp' ? 'mine' : 'opp')}
              className={`p-6 rounded-2xl border text-center cursor-pointer transition ${
                activeClock === 'opp'
                  ? 'border-[var(--accent-cyan)] bg-[var(--accent-cyan-bg)]'
                  : 'border-[var(--border-main)] bg-[var(--bg-inset)]'
              }`}
            >
              <div className="text-xs font-bold text-[var(--accent-cyan)]">對手時間</div>
              <div className="text-4xl font-black font-mono-hud mt-2">{fmtClock(clockOppSec)}</div>
              <div className="text-xs text-[var(--text-muted)] mt-2">
                {activeClock === 'opp' ? '● 計時中 — 點擊換我方' : '點擊開始計時'}
              </div>
            </button>
          </div>
        </section>
      )}
    </div>
  );
};
