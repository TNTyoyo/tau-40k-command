import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, Eye, Shapes, X } from 'lucide-react';
import { answerLesson, loadLessonProgress, saveLessonProgress } from '../../core/lesson-progress.ts';
import { getModelSight } from '../../core/tabletop.ts';
import { eyeCamera, tableCamera } from '../../core/tabletop-view.ts';
import { LESSON_GROUPS, LESSONS, TERRAIN_KINDS, TERRAIN_SAMPLES, type Lesson, type LessonGroupId } from '../../data/newcomer-lessons.ts';
import { TabletopScene, type SceneRay } from '../common/TabletopScene.tsx';

const primaryClass =
  'w-full min-h-[52px] rounded-2xl gd-lit gd-cta bg-[var(--faction-primary)] text-[var(--faction-on-primary)] text-base font-black inline-flex items-center justify-center gap-1.5 cursor-pointer';
const plainClass =
  'w-full min-h-[52px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-left text-base font-bold text-[var(--text-main)] cursor-pointer hover:border-[var(--faction-primary)] transition';

const sideCamera = (l: Lesson) => tableCamera(l.scene!, 38, l.yaw ?? (l.group === 'sight' ? -80 : -58));

function sightRays(l: Lesson): SceneRay[] {
  const from = l.scene!.models.find((m) => m.id === l.shooter)!;
  return l.scene!.models.filter((m) => m.unit === l.target).map((to) => {
    const s = getModelSight(l.scene!, from, to, l.sight);
    return { from: [from.x, from.y], to: [to.x, to.y], tone: !s.visible ? 'bad' : s.fully ? 'ok' : 'part' };
  });
}

const LessonPicture: React.FC<{ lesson: Lesson; revealed: boolean }> = ({ lesson: l, revealed }) => {
  const [view, setView] = useState(l.view ?? 'table');
  useEffect(() => {
    if (revealed && l.revealView) setView(l.revealView);
  }, [revealed, l]);
  const cameras = useMemo(() => {
    const from = l.scene!.models.find((m) => m.id === l.shooter);
    return {
      table: sideCamera(l),
      eye: from ? eyeCamera(from, l.scene!.models.filter((m) => m.unit === l.target)) : null,
    };
  }, [l]);
  const eye = view === 'eye' && cameras.eye;
  const rays: SceneRay[] = eye ? [] : [
    ...(l.lines ?? []),
    ...(revealed && l.shooter && !l.lines ? sightRays(l) : []),
  ];
  return (
    <figure className="lesson-figure">
      <TabletopScene
        scene={l.scene!}
        camera={eye || cameras.table}
        hideId={eye ? l.shooter : undefined}
        orbit={!eye}
        rays={rays}
        tags={eye ? [] : [{ unit: 'mine', textZh: '你' }, { unit: 'pal', textZh: '你的另一隊', below: true }, { unit: 'target', textZh: '對手' }]}
        label={`${l.titleZh}：${eye ? '從你的模型看出去' : '從桌邊看'}`}
        className="w-full rounded-xl border border-[var(--border-main)]"
      />
      {cameras.eye && (
        <button
          type="button"
          data-testid="lesson-view"
          onClick={() => setView(eye ? 'table' : 'eye')}
          className="lesson-view min-h-[44px] px-3 rounded-lg text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Eye className="w-4 h-4 shrink-0" /> {eye ? '換成桌邊看' : '換成模型的眼睛看'}
        </button>
      )}
    </figure>
  );
};

const TerrainIntro: React.FC<{ onBack: () => void; backZh: string }> = ({ onBack, backZh }) => (
  <div className="space-y-3" data-testid="lesson-terrain">
    <h1 className="text-xl font-black">三種地形差在哪？</h1>
    <p className="text-sm leading-relaxed text-[var(--text-muted)]">
      開打前和對手講好每塊地形是哪一種、範圍到哪裡。後面的規則都看這個。
    </p>
    {TERRAIN_KINDS.map((t) => (
      <div key={t.kind} className="lesson-terrain rounded-xl border border-[var(--border-main)] bg-[var(--bg-surface)] overflow-hidden">
        <TabletopScene scene={TERRAIN_SAMPLES[t.kind]} camera={tableCamera(TERRAIN_SAMPLES[t.kind], 26, 22)} label={`${t.nameZh}的樣子`} className="w-full" />
        <div className="p-3 text-sm leading-relaxed">
          <h2 className="text-base font-black">{t.nameZh}</h2>
          <p className="text-[var(--text-muted)]">{t.examplesZh}</p>
          <p className="mt-1.5"><b>視線：</b>{t.seeZh}</p>
          <p><b>移動：</b>{t.moveZh}</p>
        </div>
      </div>
    ))}
    <button type="button" data-testid="lesson-terrain-back" onClick={onBack} className={primaryClass}>
      {backZh}
    </button>
  </div>
);

/** 題目用到地形名稱時，才給看三種地形的入口 */
const mentionsTerrain = (l: Lesson) => /開闊|輕型|密集/.test([...(l.factsZh ?? []), l.whyZh].join());

export const NewcomerLessons: React.FC<{ startGroup?: LessonGroupId; startLesson?: string }> = ({ startGroup, startLesson }) => {
  const [group, setGroup] = useState<LessonGroupId | null>(startGroup ?? null);
  const lessons = LESSONS.filter((l) => l.group === group);
  const [index, setIndex] = useState(() => Math.max(0, LESSONS.filter((l) => l.group === startGroup).findIndex((l) => l.id === startLesson)));
  const [picked, setPicked] = useState<string | null>(null);
  // 查規則時點「地形」進來，先看三種地形
  const [showTerrain, setShowTerrain] = useState(startGroup === 'sight' && !startLesson);
  const [progress, setProgress] = useState(loadLessonProgress);
  const countOf = (id: LessonGroupId) => LESSONS.filter((l) => l.group === id).length;
  const isDone = (id: LessonGroupId) => (progress[id]?.at ?? 0) >= countOf(id);
  const topRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    topRef.current?.closest('[data-lesson-scroll]')?.scrollTo({ top: 0 });
  }, [group, index, showTerrain]);

  const open = (id: LessonGroupId) => {
    setGroup(id);
    setIndex(isDone(id) ? 0 : (progress[id]?.at ?? 0));
    setPicked(null);
  };

  if (showTerrain) {
    return (
      <div ref={topRef}>
        <TerrainIntro onBack={() => setShowTerrain(false)} backZh={group ? '回到題目' : '回題目清單'} />
      </div>
    );
  }

  if (!group) {
    return (
      <div ref={topRef} className="space-y-3.5" data-testid="lesson-menu">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-black">老手也常錯，你能猜對幾題？</h1>
          <p className="text-sm leading-relaxed text-[var(--text-muted)]">
            看圖用猜的就好，不用先懂規則。猜完馬上告訴你答案和原因。
          </p>
        </div>
        {LESSON_GROUPS.map((g) => (
          <button key={g.id} type="button" data-testid={`lesson-group-${g.id}`} onClick={() => open(g.id)} className={`${plainClass} min-h-[76px] !rounded-2xl`}>
            <span className="flex items-center justify-between gap-2 font-black">
              {g.titleZh}
              {isDone(g.id) ? <Check className="w-5 h-5 shrink-0 text-[var(--faction-text)]" aria-label="做完了" /> : <ArrowRight className="w-4 h-4 shrink-0 text-[var(--text-muted)]" />}
            </span>
            <span className="block text-sm mt-0.5 font-normal leading-snug text-[var(--text-muted)]">
              {countOf(g.id)} 題 · {g.introZh}
            </span>
            {progress[g.id] && (
              <span data-testid={`lesson-progress-${g.id}`} className="block text-sm mt-1 font-bold text-[var(--faction-text)]">
                {isDone(g.id)
                  ? `做完了，猜對 ${progress[g.id].right.length} 題`
                  : `從第 ${progress[g.id].at + 1} 題繼續，目前猜對 ${progress[g.id].right.length} 題`}
              </span>
            )}
          </button>
        ))}
        <button type="button" data-testid="lesson-terrain-open" onClick={() => setShowTerrain(true)} className="min-h-[44px] text-sm font-bold underline underline-offset-4 inline-flex items-center gap-1.5 cursor-pointer">
          <Shapes className="w-4 h-4 shrink-0" /> 三種地形差在哪？
        </button>
      </div>
    );
  }

  const title = LESSON_GROUPS.find((g) => g.id === group)!.titleZh;

  if (index >= lessons.length) {
    const next = LESSON_GROUPS.find((g) => g.id !== group && !isDone(g.id));
    return (
      <div ref={topRef} className="space-y-4" data-testid="lesson-summary">
        <div className="space-y-1">
          <h1 className="text-xl font-black">你猜對 {progress[group]?.right.length ?? 0} 題，共 {lessons.length} 題</h1>
          <p className="text-sm text-[var(--text-muted)]">「{title}」帶走這幾句：</p>
        </div>
        <ul className="gd-plate rounded-xl border border-[var(--border-main)] bg-[var(--bg-surface)] p-4 space-y-2.5 text-base leading-relaxed">
          {lessons.map((l) => <li key={l.id}>• {l.rememberZh}</li>)}
        </ul>
        {next && (
          <button type="button" data-testid="lesson-next-group" onClick={() => open(next.id)} className={primaryClass}>
            接著看：{next.titleZh} <ArrowRight className="w-5 h-5 shrink-0" />
          </button>
        )}
        <button type="button" data-testid="lesson-to-menu" onClick={() => setGroup(null)} className={`${plainClass} !text-center`}>
          回到題目清單
        </button>
      </div>
    );
  }

  const l = lessons[index];
  const right = picked === l.answer;
  const label = (id: string) => l.choices.find((c) => c.id === id)!.labelZh;
  const pick = (id: string) => {
    const next = answerLesson(progress, group, index, l.id, id === l.answer);
    setPicked(id);
    setProgress(next);
    saveLessonProgress(next);
  };
  const goNext = () => {
    setPicked(null);
    setIndex(index + 1);
  };
  return (
    <div ref={topRef} className="lesson-play" data-testid="lesson-play" data-lesson={l.id}>
      <div className="lesson-head">
        <div className="flex items-center justify-between gap-2 text-sm text-[var(--text-muted)]">
          <button type="button" data-testid="lesson-to-menu" onClick={() => setGroup(null)} className="min-h-[44px] pr-3 font-bold underline underline-offset-4 cursor-pointer">
            題目清單
          </button>
          <span>第 {index + 1} 題，共 {lessons.length} 題</span>
        </div>
        <h1 className="text-xl font-black">{l.titleZh}</h1>
      </div>
      {l.scene && <LessonPicture key={l.id} lesson={l} revealed={picked !== null} />}
      <div className="lesson-body space-y-3">
        {l.factsZh && (
          <ul className="text-base leading-relaxed space-y-0.5">
            {l.factsZh.map((f) => <li key={f}>• {f}</li>)}
          </ul>
        )}
        {mentionsTerrain(l) && (
          <button type="button" data-testid="lesson-terrain-open" onClick={() => setShowTerrain(true)} className="min-h-[44px] text-sm font-bold underline underline-offset-4 inline-flex items-center gap-1.5 cursor-pointer text-[var(--text-muted)]">
            <Shapes className="w-4 h-4 shrink-0" /> 三種地形差在哪？
          </button>
        )}
        {picked === null ? (
          <>
            <p className="text-base font-black leading-relaxed">{l.askZh}</p>
            {l.choices.map((c) => (
              <button key={c.id} type="button" data-testid={`lesson-choice-${c.id}`} onClick={() => pick(c.id)} className={plainClass}>
                {c.labelZh}
              </button>
            ))}
          </>
        ) : (
          <>
            <div aria-live="polite" data-testid="lesson-answer" data-right={right} className="gd-plate rounded-xl border border-[var(--border-main)] bg-[var(--bg-surface)] p-3.5 space-y-1.5">
              <p className="flex items-start gap-1.5 text-base font-black text-[var(--faction-text)]">
                {right ? <Check className="w-5 h-5 mt-0.5 shrink-0" /> : <X className="w-5 h-5 mt-0.5 shrink-0" />}
                {right ? `答對了：${label(l.answer)}` : `很多人也這樣想。答案是：${label(l.answer)}`}
              </p>
              <p className="text-base leading-relaxed">{l.whyZh}</p>
              <p className="text-base font-black leading-relaxed">記一句：{l.rememberZh}</p>
              <p className="text-xs text-[var(--text-muted)]">官方核心規則 {l.rule}</p>
            </div>
            <button type="button" data-testid="lesson-next" onClick={goNext} className={primaryClass}>
              {index + 1 < lessons.length ? '下一題' : '看重點整理'} <ArrowRight className="w-5 h-5 shrink-0" />
            </button>
          </>
        )}
      </div>
    </div>
  );
};
