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
  type DemoState,
} from '../../core/one-minute-demo.ts';
import { shoulderCamera, tableCamera } from '../../core/tabletop-view.ts';
import { getDemoScene } from '../../data/one-minute-table.ts';
import { TabletopScene } from '../common/TabletopScene.tsx';
import { accentOf, DiceRow, HealthBar, primaryClass, secondaryClass, useTapGuard } from './DemoParts.tsx';
import { getOneMinuteSquads, ONE_MINUTE_SIDES, type OneMinuteSide } from '../../data/one-minute-sides.ts';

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

export const OneMinuteDemo: React.FC<{ onSkirmish: () => void; onTryPractice: (factionId: string) => void; onLearn: () => void }> = ({ onSkirmish, onTryPractice, onLearn }) => {
  const [side, setSide] = useState<OneMinuteSide | null>(null);
  const [state, setState] = useState<DemoState | null>(null);
  const act = useTapGuard();
  const topRef = useRef<HTMLDivElement>(null);
  const rollCount = useRef(0);

  // 每一步都從戰場開始看，新的骰子不會落在畫面外
  useEffect(() => {
    topRef.current?.closest('[data-testid=onboarding-gate]')?.scrollTo({ top: 0 });
  }, [state]);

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
    <button type="button" data-testid="one-minute-practice" onClick={() => onTryPractice(side.id)} className={secondaryClass}>
      有桌子和朋友？用{state.me.factionZh}打一局
    </button>
  );
  const skirmish = (
    <button type="button" data-testid="one-minute-skirmish" onClick={onSkirmish} className={won ? primaryClass : secondaryClass}>
      再來一場大的：2 隊打 2 隊 <ArrowRight className="w-4 h-4 shrink-0" />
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
        <HealthBar testId="one-minute-hp-me" label={`你：${state.me.factionZh}`} color={accentOf(state.me.factionId)} models={state.me.models} each={state.me.wounds} left={state.myWounds} alive={myModels(state)} />
        <HealthBar testId="one-minute-hp-foe" label={`對手：${state.foe.factionZh}`} color={accentOf(state.foe.factionId)} models={state.foe.models} each={state.foe.wounds} left={state.foeWounds} alive={foeModels(state)} />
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
            {won ? again : skirmish}
            <button type="button" data-testid="one-minute-switch" onClick={() => act(() => { setSide(null); setState(null); })} className={secondaryClass}>
              換一隊
            </button>
          </div>
          {practice}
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
        {done && (won ? skirmish : again)}
      </div>
    </div>
  );
};
