import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { FACTION_CATALOG } from '../../core/faction-catalog.ts';
import { getSkirmishCopy, roleZh, type SkirmishChoice } from '../../core/skirmish-copy.ts';
import {
  acceptCharge, chargeAt, closest, commandReroll, currentSquad, fightWith, foeActs, getSkirmishOutcome, getSkirmishScene, modelsOf,
  moveSquad, nextRound, rollNext, rollRest, shootAt, SKIRMISH_ROUNDS, squadOf, startSkirmish,
  type SkirmishSquad, type SkirmishState,
} from '../../core/skirmish.ts';
import { shoulderCamera, tableCamera } from '../../core/tabletop-view.ts';
import { getSkirmishUnits, SKIRMISH_MATCHES, type SkirmishMatch } from '../../data/skirmish-sides.ts';
import { nodeAt } from '../../data/skirmish-table.ts';
import { TabletopScene, type SceneRay } from '../common/TabletopScene.tsx';
import { accentOf, DiceRow, HealthBar, primaryClass, secondaryClass, useTapGuard } from './DemoParts.tsx';

const begin = (m: SkirmishMatch): SkirmishState => {
  const { me, foe } = getSkirmishUnits(m);
  return startSkirmish(me, foe);
};

function run(s: SkirmishState, { action: a }: SkirmishChoice): SkirmishState {
  switch (a.kind) {
    case 'move': return moveSquad(s, a.id, a.node);
    case 'shoot': return shootAt(s, a.id, a.target);
    case 'fight': return fightWith(s, a.id, a.target);
    case 'charge': return chargeAt(s, a.id, a.target);
    case 'roll': return rollNext(s);
    case 'rest': return rollRest(s);
    case 'reroll': return commandReroll(s);
    case 'accept': return acceptCharge(s);
    case 'foe': return foeActs(s);
    case 'next': return nextRound(s);
  }
}

const NUMBERS = ['1', '2', '3', '4', '5'];

/** 平常看整張桌子；擲骰時站到出手那一隊身後 */
const Battlefield: React.FC<{ state: SkirmishState; start: SkirmishState; choices: SkirmishChoice[] }> = ({ state, start, choices }) => {
  const scene = useMemo(() => getSkirmishScene(state), [state]);
  // 整張桌子往上移一點，下緣留給「看全局」按鈕
  const table = useMemo(() => {
    const { eye, look, fov } = tableCamera(getSkirmishScene(start), 43, 0);
    return { eye: [eye[0], eye[1] - 2.6, eye[2]] as const, look: [look[0], look[1] - 2.6, look[2]] as const, fov };
  }, [start]);
  const { attack } = state;
  const camera = useMemo(() => {
    if (!attack) return table;
    const team = (id: string) => scene.models.filter((m) => m.unit === id && !m.down);
    return shoulderCamera(team(attack.from), team(attack.to));
  }, [attack?.from, attack?.to, table]);
  const active = attack || state.charge ? undefined : currentSquad(state);
  const rays: SceneRay[] = choices.flatMap(({ action: a, best }) => {
    if ((a.kind !== 'shoot' && a.kind !== 'charge') || !a.target) return [];
    const { gap, from, to } = closest(squadOf(state, a.id), squadOf(state, a.target));
    return [{ from, to, tone: best ? 'ok' as const : 'plain' as const, labelZh: `${gap.toFixed(1)}"` }];
  });
  const spots = choices.flatMap(({ action: a, best }, i) =>
    a.kind === 'move' ? [{ at: a.node ? nodeAt('me', a.node) : squadOf(state, a.id).pos, label: NUMBERS[i], hot: best }] : []);
  const mine = state.squads.filter((q) => q.side === 'me').reduce((n, q) => n + modelsOf(q), 0);
  const theirs = state.squads.filter((q) => q.side === 'foe').reduce((n, q) => n + modelsOf(q), 0);
  return (
    <TabletopScene
      scene={scene}
      camera={camera}
      colors={{ me: accentOf(state.squads[0].factionId), foe: accentOf(state.squads.find((q) => q.side === 'foe')!.factionId) }}
      rays={rays}
      spots={spots}
      tags={state.squads.map((q) => ({
        unit: q.id,
        textZh: `${q.side === 'me' ? '你' : '對手'}・${q.role === 'shoot' ? '射擊' : '近戰'}`,
        below: q.side === 'me',
        hot: q.id === active?.id,
      }))}
      label={`戰場：你還有 ${mine} 個，對手還有 ${theirs} 個`}
      className="demo-field w-full rounded-xl border border-[var(--border-main)]"
    />
  );
};

const Squads: React.FC<{ squads: SkirmishSquad[] }> = ({ squads }) => (
  <div className="demo-squads">
    {squads.map((q) => (
      <HealthBar
        key={q.id}
        testId={`skirmish-hp-${q.id}`}
        compact
        label={`${q.side === 'me' ? '你' : '對手'}・${roleZh(q)}`}
        color={accentOf(q.factionId)}
        models={q.models}
        each={q.woundsEach}
        left={q.wounds}
        alive={modelsOf(q)}
      />
    ))}
  </div>
);

export const SkirmishDemo: React.FC<{ onTryPractice: (factionId: string) => void; onQuiz: () => void }> = ({ onTryPractice, onQuiz }) => {
  const [match, setMatch] = useState<SkirmishMatch | null>(null);
  const [game, setGame] = useState<{ start: SkirmishState; now: SkirmishState; step: number } | null>(null);
  const act = useTapGuard();
  const topRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    topRef.current?.closest('[data-testid=onboarding-gate]')?.scrollTo({ top: 0 });
  }, [game]);
  const copy = useMemo(() => game && getSkirmishCopy(game.now), [game]);

  const play = (m: SkirmishMatch) => act(() => {
    const start = begin(m);
    setMatch(m);
    setGame({ start, now: start, step: 0 });
  });

  if (!match || !game || !copy) {
    return (
      <div ref={topRef} className="space-y-4" data-testid="skirmish-pick">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-black">選一支軍隊</h1>
          <p className="text-sm text-[var(--text-muted)] leading-relaxed">
            2 隊打 2 隊，打 {SKIRMISH_ROUNDS} 輪，搶 3 個據點。對手由手機操作，每一步都有建議，大約 5 到 10 分鐘。
          </p>
        </div>
        {SKIRMISH_MATCHES.map((m) => (
          <button
            key={m.id}
            type="button"
            data-testid={`skirmish-side-${m.id}`}
            onClick={() => play(m)}
            style={{ borderLeftColor: accentOf(m.id), borderLeftWidth: 4 }}
            className="w-full min-h-[88px] rounded-xl border border-[var(--border-main)] bg-[var(--bg-surface)] px-4 py-3 text-left cursor-pointer hover:border-[var(--faction-primary)] transition"
          >
            <span className="flex items-center justify-between gap-2">
              <span className="text-base font-black">{m.hookZh}</span>
              <ArrowRight className="w-4 h-4 shrink-0 text-[var(--text-muted)]" />
            </span>
            <span className="block text-sm mt-1 leading-snug text-[var(--text-muted)]">{m.introZh}</span>
            <span className="block text-xs mt-1.5 text-[var(--text-muted)]">
              {FACTION_CATALOG.find((f) => f.id === m.id)?.nameZh} 對 {FACTION_CATALOG.find((f) => f.id === m.foeId)?.nameZh}
            </span>
          </button>
        ))}
      </div>
    );
  }

  const { now } = game;
  const done = now.phase === 'over';
  const won = done && getSkirmishOutcome(now) === 'win';
  const choose = (c: SkirmishChoice) => act(() => setGame({ ...game, now: run(now, c), step: game.step + 1 }));
  const many = copy.choices.filter((c) => c.noteZh).length > 1;
  const quiz = (
    <button type="button" data-testid="skirmish-quiz" onClick={onQuiz} className={won ? primaryClass : secondaryClass}>
      找到適合你的陣營 <ArrowRight className="w-4 h-4 shrink-0" />
    </button>
  );

  return (
    <div ref={topRef} className="demo-box flex-1 flex flex-col">
    <div className="demo-play demo-long flex-1" data-testid="skirmish-play" data-phase={now.phase} data-turn={now.turn} data-round={now.round}>
      <div className="demo-count space-y-1.5 text-sm font-bold">
        <div className="demo-status flex items-center justify-between gap-2">
          <span data-testid="skirmish-round">第 {now.round}／{SKIRMISH_ROUNDS} 輪・{copy.stageZh}</span>
          <span data-testid="skirmish-score" className="font-black tabular-nums">你 {now.score.me}：{now.score.foe} 對手</span>
          <span data-testid="skirmish-cp" className="text-[var(--text-muted)]">指揮點 {now.cp}</span>
        </div>
        <div className="demo-armies text-xs">
          <Squads squads={now.squads.filter((q) => q.side === 'me')} />
          <Squads squads={now.squads.filter((q) => q.side === 'foe')} />
        </div>
      </div>
      <Battlefield state={now} start={game.start} choices={copy.choices} />

      <div aria-live="polite" data-testid="skirmish-text" className="demo-text gd-plate rounded-xl border border-[var(--border-main)] bg-[var(--bg-surface)] px-3.5 py-2.5 space-y-1">
        {copy.happenedZh && <p className={`font-black text-[var(--faction-text)] ${done ? 'text-xl' : 'text-sm'}`}>{copy.happenedZh}</p>}
        <p className="text-base leading-relaxed">{copy.nowZh}</p>
        {copy.adviceZh && <p data-testid="skirmish-advice" className="text-sm leading-relaxed text-[var(--text-muted)]"><b className="text-[var(--faction-text)]">建議：</b>{copy.adviceZh}</p>}
        {done && (
          <p className="text-sm leading-relaxed text-[var(--text-muted)]">
            真正的一局有更多隊伍、打 5 輪，計分也比較複雜。這裡先省略了手槍、撤退、突進、近戰後的重整，還有每個陣營的特殊能力。
          </p>
        )}
      </div>

      {now.rolls.length > 0 && !done && (
        <div key={game.step} className="demo-dice space-y-2" data-testid="skirmish-dice">
          {now.rolls.map((r, i) => <DiceRow key={i} roll={r} />)}
        </div>
      )}

      {done ? (
        <div className="demo-actions demo-end space-y-2">
          {won && quiz}
          <button type="button" data-testid="skirmish-again" onClick={() => play(match)} className={won ? secondaryClass : primaryClass}>
            <RotateCcw className="w-4 h-4 shrink-0" /> 再打一場
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" data-testid="skirmish-switch" onClick={() => act(() => { setMatch(null); setGame(null); })} className={secondaryClass}>
              換一支軍隊
            </button>
            <button type="button" data-testid="skirmish-practice" onClick={() => onTryPractice(match.id)} className={secondaryClass}>
              擺上桌打一局
            </button>
          </div>
          {!won && quiz}
        </div>
      ) : (
        <div className={`demo-actions select-none sticky bottom-0 ${many ? 'demo-many grid grid-cols-2 gap-2' : 'space-y-2'}`} data-testid="skirmish-choices">
          {copy.choices.map((c, i) => (
            <button
              key={`${game.step}-${i}`}
              type="button"
              data-testid={`skirmish-${c.action.kind}`}
              data-best={c.best || undefined}
              onClick={() => choose(c)}
              className={`${c.best ? primaryClass : secondaryClass} flex-col !gap-0.5 px-2 py-2 ${many && !c.noteZh ? 'col-span-2' : ''}`}
            >
              <span className={c.noteZh ? 'text-base font-black' : ''}>{c.action.kind === 'move' ? `${NUMBERS[i]}. ` : ''}{c.labelZh}</span>
              {c.noteZh && <span className={`demo-note text-xs font-semibold leading-snug ${c.best ? 'opacity-90' : 'text-[var(--text-muted)]'}`}>{c.noteZh}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
    </div>
  );
};
