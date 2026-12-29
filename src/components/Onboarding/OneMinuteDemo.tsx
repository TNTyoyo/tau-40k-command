import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { FACTION_CATALOG } from '../../core/faction-catalog.ts';
import { getDemoCopy } from '../../core/one-minute-copy.ts';
import {
  advanceDemo,
  chooseSpot,
  foeModels,
  getDemoOutcome,
  moveUp,
  myModels,
  startDemo,
  type DemoRoll,
  type DemoState,
} from '../../core/one-minute-demo.ts';
import { shoulderCamera, tableCamera } from '../../core/tabletop-view.ts';
import { getDemoScene } from '../../data/one-minute-table.ts';
import { TabletopScene } from '../common/TabletopScene.tsx';
import { getOneMinuteSquads, ONE_MINUTE_SIDES, type OneMinuteSide } from '../../data/one-minute-sides.ts';

const accentOf = (factionId: string) =>
  FACTION_CATALOG.find((f) => f.id === factionId)?.accentColor ?? 'var(--faction-primary)';

/** 決定去哪、看結果時坐在桌邊看；開槍時站到那一隊身後看過去 */
const Battlefield: React.FC<{ state: DemoState }> = ({ state }) => {
  const scene = useMemo(() => getDemoScene(state), [state]);
  const mine = myModels(state);
  const theirs = foeModels(state);
  const camera = useMemo(() => {
    const full = getDemoScene({ ...state, myWounds: state.me.models * state.me.wounds, foeWounds: state.foe.models * state.foe.wounds });
    const team = (t: 'me' | 'foe') => full.models.filter((m) => m.team === t);
    if (state.step === 'hit' || state.step === 'wound' || state.step === 'save') return shoulderCamera(team('me'), team('foe'));
    if (state.step === 'my-save') return shoulderCamera(team('foe'), team('me'));
    return tableCamera(full, 33, -12);
  }, [state]);
  const fallen = state.fallen?.models ?? 0;
  const left = state.fallen?.side === 'me' ? mine : theirs;
  return (
    <TabletopScene
      scene={scene}
      camera={camera}
      colors={{ me: accentOf(state.me.factionId), foe: accentOf(state.foe.factionId) }}
      falling={Array.from({ length: fallen }, (_, i) => `${state.fallen!.side}${left + i}`)}
      tags={[{ unit: 'foe', textZh: '對手', below: state.step === 'my-save' }, { unit: 'me', textZh: '你', below: state.step !== 'my-save' }]}
      label={`戰場：你還有 ${mine} 個，對手還有 ${theirs} 個`}
      className="demo-field w-full rounded-xl border border-[var(--border-main)]"
    />
  );
};

/** 一格是一個人，格子裡剩多少顏色就是他剩多少血 */
const HealthBar: React.FC<{ who: 'me' | 'foe'; label: string; color: string; models: number; each: number; left: number; alive: number }> = ({ who, label, color, models, each, left, alive }) => (
  <div className="demo-hp" data-testid={`one-minute-hp-${who}`} data-left={left}>
    <div className="flex items-baseline justify-between gap-2">
      <span className="min-w-0 truncate">{label}</span>
      <span className="shrink-0">剩 {alive} 個</span>
    </div>
    <div role="img" aria-label={`${label}：剩 ${alive} 個，血量 ${left}／${models * each}`} className="demo-hp-bar">
      {Array.from({ length: models }, (_, i) => (
        <i key={i}>
          <b style={{ width: `${(Math.max(0, Math.min(each, left - i * each)) / each) * 100}%`, background: color }} />
        </i>
      ))}
    </div>
    <span className="block text-xs font-semibold text-[var(--text-muted)]">血量 {left}／{models * each}</span>
  </div>
);

const PIPS: Record<number, [number, number][]> = {
  1: [[12, 12]],
  2: [[7, 7], [17, 17]],
  3: [[6.5, 6.5], [12, 12], [17.5, 17.5]],
  4: [[7, 7], [17, 7], [7, 17], [17, 17]],
  5: [[7, 7], [17, 7], [12, 12], [7, 17], [17, 17]],
  6: [[7, 6], [17, 6], [7, 12], [17, 12], [7, 18], [17, 18]],
};

const DiceRow: React.FC<{ roll: DemoRoll }> = ({ roll }) => (
  <div>
    <div className="flex items-baseline justify-between gap-2 text-sm">
      <span className="font-bold">
        {roll.labelZh}
        <span className="ml-1.5 text-xs font-semibold text-[var(--text-muted)]">{roll.need} 以上算過</span>
      </span>
      <span className="font-black text-[var(--faction-text)] shrink-0">過 {roll.successes} 顆</span>
    </div>
    <div aria-hidden="true" className="mt-1.5 flex flex-wrap gap-1">
      {roll.values.map((v, i) => (
        <svg key={i} viewBox="0 0 24 24" className="demo-die" data-miss={v < roll.need || undefined} style={{ animationDelay: `${(i % 7) * 25}ms` }}>
          <rect x="1" y="1" width="22" height="22" rx="4" />
          {PIPS[v].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="2.1" />)}
        </svg>
      ))}
    </div>
  </div>
);

const primaryClass =
  'w-full min-h-[52px] rounded-2xl gd-lit gd-cta bg-[var(--faction-primary)] text-[var(--faction-on-primary)] text-base font-black inline-flex items-center justify-center gap-1.5 cursor-pointer';
const secondaryClass =
  'min-h-[48px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm font-bold text-[var(--text-main)] inline-flex items-center justify-center gap-1.5 cursor-pointer hover:border-[var(--faction-primary)] transition';

/** 連點兩下時，第二下不會跳過剛擲出來的結果 */
const TAP_GAP_MS = 450;

export const OneMinuteDemo: React.FC<{ onTryPractice: (factionId: string) => void; onLearn: () => void }> = ({ onTryPractice, onLearn }) => {
  const [side, setSide] = useState<OneMinuteSide | null>(null);
  const [state, setState] = useState<DemoState | null>(null);
  const lastTap = useRef(0);
  const topRef = useRef<HTMLDivElement>(null);
  const rollCount = useRef(0);

  // 每一步都從戰場開始看，新的骰子不會落在畫面外
  useEffect(() => {
    topRef.current?.closest('[data-testid=onboarding-gate]')?.scrollTo({ top: 0 });
  }, [state]);

  const act = (fn: () => void) => {
    const now = Date.now();
    if (now - lastTap.current < TAP_GAP_MS) return;
    lastTap.current = now;
    fn();
  };
  const begin = (next: OneMinuteSide) => {
    const { me, foe } = getOneMinuteSquads(next);
    setSide(next);
    setState(startDemo(me, foe));
  };

  if (!side || !state) {
    return (
      <div ref={topRef} className="space-y-4" data-testid="one-minute-pick">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-black">你想當誰？</h1>
          <p className="text-sm text-[var(--text-muted)] leading-relaxed">
            不用模型，也不用先懂規則，骰子由手機幫你擲。
          </p>
        </div>
        {ONE_MINUTE_SIDES.map((s) => (
          <button
            key={s.id}
            type="button"
            data-testid={`one-minute-side-${s.id}`}
            onClick={() => act(() => begin(s))}
            style={{ borderLeftColor: accentOf(s.id), borderLeftWidth: 4 }}
            className="w-full min-h-[88px] rounded-xl border border-[var(--border-main)] bg-[var(--bg-surface)] px-4 py-3 text-left cursor-pointer hover:border-[var(--faction-primary)] transition"
          >
            <span className="flex items-center justify-between gap-2">
              <span className="text-base font-black">{s.hookZh}</span>
              <ArrowRight className="w-4 h-4 shrink-0 text-[var(--text-muted)]" />
            </span>
            <span className="block text-sm mt-1 leading-snug text-[var(--text-muted)]">{s.introZh}</span>
            <span className="block text-xs mt-1.5 text-[var(--text-muted)]">
              {FACTION_CATALOG.find((f) => f.id === s.id)?.nameZh} · {s.me.models} 個打 {s.foe.models} 個
            </span>
          </button>
        ))}
      </div>
    );
  }

  const copy = getDemoCopy(state);
  const done = state.step === 'result';
  const won = done && getDemoOutcome(state).outcome === 'win';
  const go = (from: DemoState) => act(() => {
    rollCount.current += 1;
    setState(advanceDemo(from));
  });
  const practice = (
    <button type="button" data-testid="one-minute-practice" onClick={() => onTryPractice(side.id)} className={won ? primaryClass : secondaryClass}>
      用{state.me.factionZh}試玩完整的一局 <ArrowRight className="w-4 h-4 shrink-0" />
    </button>
  );
  const again = (
    <button type="button" data-testid="one-minute-again" onClick={() => act(() => begin(side))} className={won ? secondaryClass : primaryClass}>
      <RotateCcw className="w-4 h-4 shrink-0" /> 再打一次
    </button>
  );

  return (
    <div ref={topRef} className="demo-play flex-1" data-testid="one-minute-play" data-step={state.step}>
      <div className="demo-count grid grid-cols-2 gap-x-4 text-sm font-bold">
        <HealthBar who="me" label={`你：${state.me.factionZh}`} color={accentOf(state.me.factionId)} models={state.me.models} each={state.me.wounds} left={state.myWounds} alive={myModels(state)} />
        <HealthBar who="foe" label={`對手：${state.foe.factionZh}`} color={accentOf(state.foe.factionId)} models={state.foe.models} each={state.foe.wounds} left={state.foeWounds} alive={foeModels(state)} />
      </div>
      <Battlefield state={state} />

      <div aria-live="polite" className="demo-text gd-plate rounded-xl border border-[var(--border-main)] bg-[var(--bg-surface)] p-3.5 space-y-1.5" data-testid="one-minute-text">
        {copy.happenedZh && (
          <p className={`font-black text-[var(--faction-text)] ${done ? 'text-xl' : 'text-base'}`}>{copy.happenedZh}</p>
        )}
        <p className="text-base leading-relaxed">{copy.nowZh}</p>
        {copy.whyZh && <p className="text-sm leading-relaxed text-[var(--text-muted)]">{copy.whyZh}</p>}
        {done && (
          <p className="text-sm leading-relaxed text-[var(--text-muted)]">
            完整的一局有更多隊伍，還有衝鋒和近戰，打 5 輪，每輪都計分。需要一張桌子和骰子，沒有模型可以先用紙片代替。每個陣營還有自己的特殊能力，這裡先沒算。
          </p>
        )}
      </div>

      {state.rolls.length > 0 && (
        <div key={rollCount.current} className="demo-dice space-y-2.5" data-testid="one-minute-dice">
          {state.rolls.map((r) => <DiceRow key={r.labelZh} roll={r} />)}
        </div>
      )}

      {done && (
        <div className="demo-more space-y-2">
          <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2">
            {won ? again : practice}
            <button type="button" data-testid="one-minute-switch" onClick={() => act(() => { setSide(null); setState(null); })} className={secondaryClass}>
              換一隊
            </button>
          </div>
          <button type="button" data-testid="one-minute-learn" onClick={onLearn} className={secondaryClass}>
            老手也常錯的規則，你能猜對幾題？
          </button>
        </div>
      )}

      {/* 主要按鈕一直留在畫面底部，字放大也看得到下一步 */}
      <div className="demo-actions select-none space-y-2 sticky bottom-0">
        {state.step === 'place' && (
          <div className="grid grid-cols-2 gap-2">
            <button type="button" data-testid="one-minute-objective" onClick={() => act(() => setState(chooseSpot(state, 'objective')))} className={`${secondaryClass} flex-col !gap-0.5 py-2`}>
              <span className="text-base font-black">站上據點</span>
              <span className="text-xs font-semibold text-[var(--text-muted)]">搶分，但沒東西擋</span>
            </button>
            <button type="button" data-testid="one-minute-ruins" onClick={() => act(() => setState(chooseSpot(state, 'ruins')))} className={`${secondaryClass} flex-col !gap-0.5 py-2`}>
              <span className="text-base font-black">先躲廢墟</span>
              <span className="text-xs font-semibold text-[var(--text-muted)]">比較難被打中</span>
            </button>
          </div>
        )}
        {copy.buttonZh && (
          <button type="button" data-testid="one-minute-next" onClick={() => go(state)} className={primaryClass}>
            {copy.buttonZh} <ArrowRight className="w-5 h-5 shrink-0" />
          </button>
        )}
        {state.step === 'volley' && state.spot === 'ruins' && (
          <>
            <button type="button" data-testid="one-minute-move-up" onClick={() => go(moveUp(state))} className={primaryClass}>
              走上據點，再開槍 <ArrowRight className="w-5 h-5 shrink-0" />
            </button>
            <button type="button" data-testid="one-minute-stay" onClick={() => go(state)} className={secondaryClass}>
              留在廢墟開槍
            </button>
          </>
        )}
        {done && (won ? practice : again)}
      </div>
    </div>
  );
};
