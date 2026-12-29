import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Eye,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  Moon,
  Search,
  Sparkles,
  Sun,
  Swords,
} from 'lucide-react';
import { evaluateRoster } from '../../core/builder-engine.ts';
import {
  FACTION_CATALOG,
  FACTION_GROUPS,
  type FactionGroupId,
} from '../../core/faction-catalog.ts';
import { getFactionConfig } from '../../core/faction-registry.ts';
import { useBackStep } from '../../core/use-back-step.ts';
import { matchesFactionSearch, STARTER_WORDS } from '../../core/faction-search.ts';
import { getDefaultPracticeOpponentId } from '../../core/ready-rosters.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import { GlossaryPage } from '../Glossary/GlossaryPage.tsx';
import { CommandEmblem, Embers, Skyline } from '../common/GrimArt.tsx';
import { GameInBrief } from './GameInBrief.tsx';
import { PracticeOpponentPicker } from '../common/PracticeOpponentPicker.tsx';
import { NewcomerLessons } from '../Learn/NewcomerLessons.tsx';
import { FactionQuiz, QUIZ_START, type QuizState } from './FactionQuiz.tsx';
import { OneMinuteDemo } from './OneMinuteDemo.tsx';
import { SkirmishDemo } from './SkirmishDemo.tsx';

const PHASE_LABEL_ZH: Record<string, string> = {
  command: '指揮階段',
  movement: '移動階段',
  shooting: '射擊階段',
  charge: '衝鋒階段',
  fight: '近戰階段',
};

/** Shown first in the list; the Ork tag only states that an official starter box exists. */
const BEGINNER_PICKS: Record<string, string> = {
  'space-marines': '新手推薦',
  orks: '有官方入門盒',
};

/** 從新手專區進去的畫面，返回時回新手專區 */
const BACK_TO_NEWCOMER: readonly GateIntent[] = ['one-minute', 'skirmish', 'quiz', 'pick-preset', 'lessons'];

const HOME_LOOKUP_KEY = 'home-rule-lookup';
const readHomeLookup = (): string | null => {
  try {
    return sessionStorage.getItem(HOME_LOOKUP_KEY);
  } catch {
    return null;
  }
};

const LIT_CARD =
  'gd-lit bg-[var(--faction-primary)] text-[var(--faction-on-primary)] shadow-md hover:brightness-105 active:scale-[0.99] transition cursor-pointer';
const PLAIN_CARD =
  'border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-main)] hover:border-[var(--faction-primary)] transition cursor-pointer';

type GateIntent = 'menu' | 'newcomer' | 'pick-owned' | 'pick-preset' | 'confirm-practice' | 'rule-lookup' | 'one-minute' | 'skirmish' | 'lessons' | 'quiz';

/** 首頁和新手專區共用的大按鈕：一句標題、一句說明 */
const HomeCard: React.FC<{
  testId: string;
  titleZh: string;
  noteZh: string;
  onClick: () => void;
  icon?: React.ComponentType<{ className?: string }>;
  /** 有先後順序時顯示的號碼 */
  step?: number;
  /** 最推薦的那一張 */
  lit?: boolean;
}> = ({ testId, titleZh, noteZh, onClick, icon: Icon, step, lit }) => (
  <button
    type="button"
    data-testid={testId}
    onClick={onClick}
    className={`w-full min-h-[84px] text-left rounded-2xl p-4 flex items-center gap-3 ${lit ? LIT_CARD : PLAIN_CARD}`}
  >
    {step && (
      <span
        className={`w-9 h-9 shrink-0 rounded-full border-2 flex items-center justify-center text-base font-black ${
          lit ? 'border-current' : 'border-[var(--faction-primary)] text-[var(--faction-text)]'
        }`}
      >
        {step}
      </span>
    )}
    {Icon && <Icon className={`w-6 h-6 shrink-0 ${lit ? '' : 'text-[var(--faction-text)]'}`} />}
    <span className="min-w-0 flex-1">
      <span className="block text-base font-black">{titleZh}</span>
      <span className={`block text-sm mt-1 leading-snug ${lit ? 'opacity-95' : 'text-[var(--text-muted)]'}`}>{noteZh}</span>
    </span>
    <ArrowRight className="w-5 h-5 shrink-0" />
  </button>
);

export const OnboardingGate: React.FC = () => {
  const {
    hasCompletedOnboarding,
    onboardingOpen,
    completeOnboarding,
    closeOnboardingHome,
    startOwnedModelsBuilder,
    startPracticeFromPreset,
    setActiveFactionId,
    setActiveTab,
    theme,
    toggleTheme,
    activeFactionId,
    battle,
    battlesByFaction,
    rostersByFaction,
  } = useAppStore();

  const [intent, setIntent] = useState<GateIntent>(() => (readHomeLookup() === null ? 'menu' : 'rule-lookup'));
  const lookupQuery = useAppStore((s) => s.glossarySearchQuery);
  // A reload in the middle of a rule question comes back to the same question
  useEffect(() => {
    const saved = readHomeLookup();
    if (saved) useAppStore.getState().setGlossarySearchQuery(saved);
  }, []);
  useEffect(() => {
    try {
      if (intent === 'rule-lookup') sessionStorage.setItem(HOME_LOOKUP_KEY, lookupQuery);
      else sessionStorage.removeItem(HOME_LOOKUP_KEY);
    } catch {
      // Private mode: the search is simply not kept
    }
  }, [intent, lookupQuery]);
  const [groupFilter, setGroupFilter] = useState<'all' | FactionGroupId>('all');
  const [search, setSearch] = useState('');
  const [practice, setPractice] = useState({ mine: 'tau', opponent: 'space-marines' });
  const [quiz, setQuiz] = useState<QuizState>(QUIZ_START);
  /** 練習確認頁按返回，要回到剛才選陣營的地方 */
  const [practiceFrom, setPracticeFrom] = useState<GateIntent>('pick-preset');
  const askPractice = (factionId: string, from: GateIntent) => {
    setPractice({ mine: factionId, opponent: getDefaultPracticeOpponentId(factionId) });
    setPracticeFrom(from);
    setIntent('confirm-practice');
  };
  const startQuiz = () => {
    setQuiz(QUIZ_START);
    setIntent('quiz');
  };

  // The overlay is one scroll container; each screen should start at its top
  const gateRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (gateRef.current) gateRef.current.scrollTop = 0;
  }, [intent]);

  // Detect any real (non-practice) saved battle to show Option 3 conditionally
  const resumableBattle = useMemo(() => {
    if (battle && !battle.isPracticePresetBattle && battle.setupCompleted) {
      return battle;
    }
    for (const candidate of Object.values(battlesByFaction)) {
      if (candidate && !candidate.isPracticePresetBattle && candidate.setupCompleted) {
        return candidate;
      }
    }
    return null;
  }, [battle, battlesByFaction]);

  const savedRosterCount = Object.keys(rostersByFaction).length;
  // 第一次來、什麼都還沒存的人，最上面先給不用準備東西的體驗
  const isFirstVisit = !hasCompletedOnboarding && savedRosterCount === 0 && !resumableBattle;

  const filteredFactions = useMemo(() => {
    const matches = FACTION_CATALOG.filter((f) => {
      if (f.status !== 'ready') return false;
      if (groupFilter !== 'all' && f.group !== groupFilter) return false;
      return matchesFactionSearch(f, search);
    });
    const rank = (id: string) => (BEGINNER_PICKS[id] ? Object.keys(BEGINNER_PICKS).indexOf(id) : 99);
    return [...matches].sort((a, b) => rank(a.id) - rank(b.id));
  }, [groupFilter, search]);

  const isGateOpen = !hasCompletedOnboarding || onboardingOpen;
  const goBack = () =>
    setIntent(intent === 'confirm-practice' ? practiceFrom : BACK_TO_NEWCOMER.includes(intent) ? 'newcomer' : 'menu');
  useBackStep(isGateOpen && intent !== 'menu', () => {
    // 測驗做到一半，返回鍵先回上一題
    if (intent === 'quiz' && quiz.step > 0) setQuiz({ ...quiz, step: quiz.step - 1 });
    else goBack();
  });

  if (!isGateOpen) {
    return null;
  }

  const handleResume = () => {
    if (!resumableBattle) return;
    const fid = resumableBattle.hostFactionId ?? resumableBattle.factionId;
    setActiveFactionId(fid);
    setActiveTab('battle');
    completeOnboarding();
  };

  const handlePickFaction = (factionId: string) => {
    if (intent === 'pick-owned') {
      startOwnedModelsBuilder(factionId);
    } else if (intent === 'pick-preset') {
      askPractice(factionId, 'pick-preset');
      return;
    }
    setIntent('menu');
    setSearch('');
  };

  const resumableMeta = resumableBattle
    ? (() => {
        const fid = resumableBattle.hostFactionId ?? resumableBattle.factionId;
        const cfg = getFactionConfig(fid);
        const phaseZh = PHASE_LABEL_ZH[resumableBattle.phase] ?? resumableBattle.phase;
        return `${cfg.nameZh} · 第 ${resumableBattle.round} 輪・${phaseZh}`;
      })()
    : '';

  return (
    <div
      ref={gateRef}
      role="dialog"
      aria-modal="true"
      aria-label="新手首頁分流"
      data-testid="onboarding-gate"
      data-lesson-scroll
      className="fixed inset-0 z-50 flex flex-col bg-[var(--bg-page)] text-[var(--text-main)] overflow-y-auto overscroll-contain"
    >
      {intent === 'menu' && (
        <div aria-hidden="true" className="gd-vista">
          <Skyline />
          <Embers />
        </div>
      )}

      {/* Slim Header */}
      <header className="gd-header sticky top-0 z-10 flex items-center justify-between px-4 h-[calc(4rem+var(--safe-top))] pt-[var(--safe-top)] border-b border-[var(--border-main)] bg-[var(--bg-surface)] shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          {intent !== 'menu' ? (
            <button
              type="button"
              onClick={goBack}
              className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] flex items-center justify-center text-[var(--text-main)] hover:border-[var(--faction-primary)] cursor-pointer transition"
              aria-label={BACK_TO_NEWCOMER.includes(intent) ? '返回新手專區' : intent === 'confirm-practice' ? '返回上一頁' : '返回首頁'}
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          ) : (
            <CommandEmblem className="w-9 h-9 shrink-0" />
          )}
          <div className="min-w-0">
            <div className="text-sm font-black truncate">
              {intent === 'menu'
                ? '40K 新手對戰助手'
                : intent === 'newcomer'
                  ? '新手專區'
                : intent === 'pick-owned'
                  ? '選你要組的陣營'
                  : intent === 'confirm-practice'
                    ? '確認練習對手'
                    : intent === 'rule-lookup'
                      ? '查一條規則'
                      : intent === 'one-minute'
                        ? '1 分鐘體驗'
                        : intent === 'skirmish'
                          ? '小遭遇戰'
                        : intent === 'lessons'
                          ? '看圖猜規則'
                          : intent === 'quiz'
                            ? '找你的陣營'
                          : '選要練習的陣營'}
            </div>
            <div className="text-xs text-[var(--text-muted)] truncate">
              11E · MFM v1.7 · 離線可用
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label="切換暗黑或羊皮紙主題"
          className="min-h-[44px] px-3 rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] text-xs font-bold text-[var(--text-main)] inline-flex items-center gap-1.5 cursor-pointer hover:border-[var(--faction-primary)] transition shrink-0"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="w-4 h-4 text-[var(--faction-text)]" />
              <span>亮色</span>
            </>
          ) : (
            <>
              <Moon className="w-4 h-4 text-[var(--faction-text)]" />
              <span>暗黑</span>
            </>
          )}
        </button>
      </header>

      {/* Main Content */}
      <main
        className={`relative flex-1 w-full mx-auto px-5 flex flex-col justify-between gap-6 ${
          intent === 'menu' || intent === 'newcomer' || intent === 'one-minute' || intent === 'skirmish' || intent === 'lessons' || intent === 'quiz' ? 'py-4' : 'py-6'
        } ${intent === 'rule-lookup' ? 'max-w-3xl' : intent === 'one-minute' || intent === 'skirmish' ? 'demo-main' : intent === 'lessons' ? 'lesson-main' : 'max-w-lg'}`}
      >
        {intent === 'menu' ? (
          <>
            <div className="space-y-4">
              <div className="space-y-2">
                <h1 className="text-2xl font-black tracking-tight text-[var(--text-main)]">
                  你現在想做什麼？
                </h1>
                <div aria-hidden="true" className="gd-rule" />
              </div>
              {isFirstVisit && <GameInBrief />}

              <div className="space-y-3.5">
                {resumableBattle && (
                  <HomeCard
                    lit
                    testId="onboarding-resume-battle"
                    icon={Compass}
                    titleZh="繼續上次對戰"
                    noteZh={resumableMeta}
                    onClick={handleResume}
                  />
                )}
                <HomeCard
                  lit={isFirstVisit}
                  testId="onboarding-newcomer"
                  icon={Sparkles}
                  titleZh="我是新手，帶我入門"
                  noteZh="先玩 1 分鐘、找適合的陣營、打練習局。不用先有模型。"
                  onClick={() => setIntent('newcomer')}
                />
                <HomeCard
                  lit={!isFirstVisit && !resumableBattle}
                  testId="onboarding-owned-models"
                  icon={Swords}
                  titleZh="組軍隊，開始對戰"
                  noteZh="勾選手上的模型，自動算分。也可以直接用配好的軍隊。"
                  onClick={() => setIntent('pick-owned')}
                />
                <HomeCard
                  testId="onboarding-rule-lookup"
                  icon={BookOpen}
                  titleZh="查一條規則"
                  noteZh="看不懂遊戲裡的詞？打字搜尋。"
                  onClick={() => setIntent('rule-lookup')}
                />
              </div>
            </div>

            <div className="pt-4 space-y-2 text-center">
              <button
                type="button"
                data-testid="onboarding-skip-veteran"
                onClick={() => {
                  if (onboardingOpen && hasCompletedOnboarding) {
                    closeOnboardingHome();
                  } else {
                    completeOnboarding();
                  }
                }}
                className="min-h-[44px] w-full rounded-xl text-sm font-semibold text-[var(--text-muted)] hover:text-[var(--text-main)] underline underline-offset-4 cursor-pointer transition"
              >
                {onboardingOpen && hasCompletedOnboarding
                  ? '返回目前畫面 →'
                  : '熟手直接進入完整介面 →'}
              </button>
              <p className="text-xs text-[var(--text-muted)]">
                {savedRosterCount > 0
                  ? `已偵測到 ${savedRosterCount} 份本機陣營軍表，所有選項皆不會覆蓋`
                  : '進去之後想回到這裡，按左上角的盾牌「首頁」'}
              </p>
            </div>
          </>
        ) : intent === 'newcomer' ? (
          <div className="space-y-4" data-testid="onboarding-newcomer-zone">
            {/* 第一次來的人在首頁剛看過 */}
            {!isFirstVisit && <GameInBrief />}
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">照順序來就好，想跳過也可以。</p>
            <div className="space-y-3">
              <HomeCard
                lit={isFirstVisit}
                testId="onboarding-one-minute"
                step={1}
                titleZh="先玩 1 分鐘"
                noteZh="不用模型，不用懂規則，手機幫你擲骰子。"
                onClick={() => setIntent('one-minute')}
              />
              <HomeCard
                testId="onboarding-skirmish"
                step={2}
                titleZh="打一場小遭遇戰"
                noteZh="2 隊打 2 隊，會走位、開槍和近戰。對手由手機操作。"
                onClick={() => setIntent('skirmish')}
              />
              <HomeCard
                testId="onboarding-quiz"
                step={3}
                titleZh="找到適合你的陣營"
                noteZh="6 題小測驗，從 29 個陣營裡挑出你的。"
                onClick={startQuiz}
              />
              <HomeCard
                testId="onboarding-preset-practice"
                step={4}
                titleZh="打一場練習局"
                noteZh="軍隊和對手都配好了，沒有模型就用紙片或瓶蓋代替。"
                onClick={() => setIntent('pick-preset')}
              />
            </div>
            <div className="space-y-3 pt-1">
              <HomeCard
                testId="onboarding-lessons"
                icon={Eye}
                titleZh="看圖猜規則"
                noteZh="老手也常錯，你能猜對幾題？"
                onClick={() => setIntent('lessons')}
              />
              <details
                data-testid="onboarding-what-to-bring"
                className="rounded-2xl border border-[var(--border-main)] px-4 text-sm"
              >
                <summary className="min-h-[48px] py-3.5 font-bold cursor-pointer">第一次開打要準備什麼？</summary>
                <ul className="pb-3 space-y-1 leading-relaxed text-[var(--text-muted)]">
                  <li>• 兩個人，各一支軍隊。還沒買模型，可以先用紙片或瓶蓋代替。</li>
                  <li>• 六面骰：一把，10 到 20 顆比較順手。</li>
                  <li>• 有「英吋」刻度的捲尺，移動和射程都用它量。</li>
                  <li>• 一張桌子，加上幾個書本或盒子當地形。</li>
                  <li>• 這支手機：記分數、血量，也會告訴你每一步做什麼。</li>
                </ul>
                <p className="pb-3 leading-relaxed text-[var(--text-muted)]">
                  雙方輪流行動，各動一次算 1 輪，打完 5 輪後任務分數高的人獲勝。
                </p>
              </details>
            </div>
          </div>
        ) : intent === 'rule-lookup' ? (
          <GlossaryPage lookupOnly />
        ) : intent === 'lessons' ? (
          <NewcomerLessons />
        ) : intent === 'one-minute' ? (
          <OneMinuteDemo
            onSkirmish={() => setIntent('skirmish')}
            onLearn={() => setIntent('lessons')}
            onTryPractice={(factionId) => askPractice(factionId, 'pick-preset')}
          />
        ) : intent === 'skirmish' ? (
          <SkirmishDemo onTryPractice={(factionId) => askPractice(factionId, 'pick-preset')} onQuiz={startQuiz} />
        ) : intent === 'quiz' ? (
          <FactionQuiz
            state={quiz}
            onChange={setQuiz}
            onTry={(factionId) => askPractice(factionId, 'quiz')}
            onBuild={(factionId) => {
              startOwnedModelsBuilder(factionId);
              setIntent('menu');
            }}
          />
        ) : intent === 'confirm-practice' ? (
          <div className="space-y-4" data-testid="onboarding-confirm-practice">
            <div className="gd-plate rounded-2xl border border-[var(--border-main)] bg-[var(--bg-surface)] p-4 space-y-3">
              <div>
                <div className="text-xs text-[var(--text-muted)]">我方</div>
                <div className="text-lg font-black">{getFactionConfig(practice.mine).nameZh}</div>
              </div>
              <div className="flex items-center justify-between gap-3 pt-3 border-t border-[var(--border-main)]">
                <div className="min-w-0">
                  <div className="text-xs text-[var(--text-muted)]">對手</div>
                  <div className="text-lg font-black" data-testid="practice-opponent-name">
                    {getFactionConfig(practice.opponent).nameZh}
                  </div>
                </div>
                <PracticeOpponentPicker
                  opponentId={practice.opponent}
                  onPick={(opponent) => setPractice((p) => ({ ...p, opponent }))}
                />
              </div>
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                朋友桌上擺的是別的軍隊？換成同一個陣營，擲骰時就能選到對的目標。開打後也能再換。
              </p>
            </div>
            <button
              type="button"
              data-testid="onboarding-start-practice"
              onClick={() => {
                startPracticeFromPreset(practice.mine, practice.opponent);
                setIntent('menu');
                setSearch('');
              }}
              className="w-full min-h-[52px] rounded-2xl gd-lit gd-cta bg-[var(--faction-primary)] text-[var(--faction-on-primary)] text-base font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              開始練習 <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="gd-plate rounded-2xl border border-[var(--border-main)] bg-[var(--bg-surface)] p-3.5 text-sm text-[var(--text-muted)] leading-relaxed">
              {intent === 'pick-owned'
                ? '選好陣營後，會進入「勾選手上模型」清單；若該陣營已有存檔軍表會直接保留。'
                : '選一個陣營，對手和軍表都幫你準備好。不知道選誰，就選星際戰士。'}
            </div>

            {intent === 'pick-preset' && (
              <button
                type="button"
                data-testid="pick-preset-quiz"
                onClick={startQuiz}
                className="w-full min-h-[48px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] px-4 text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-[var(--faction-text)] shrink-0" /> 不知道選誰？做 6 題小測驗
              </button>
            )}

            {/* Search */}
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="想玩什麼？打「機器人」「法師」也行"
                className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-sm text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--faction-primary)]"
              />
            </div>

            {/* Alliance Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setGroupFilter('all')}
                className={`min-h-[44px] px-3 rounded-xl text-xs font-bold shrink-0 cursor-pointer border transition ${
                  groupFilter === 'all'
                    ? 'gd-lit bg-[var(--faction-primary)] text-[var(--faction-on-primary)] border-transparent'
                    : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-main)]'
                }`}
              >
                全部 29
              </button>
              {FACTION_GROUPS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setGroupFilter(g.id)}
                  className={`min-h-[44px] px-3 rounded-xl text-xs font-bold shrink-0 cursor-pointer border transition ${
                    groupFilter === g.id
                      ? 'gd-lit bg-[var(--faction-primary)] text-[var(--faction-on-primary)] border-transparent'
                      : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-main)]'
                  }`}
                >
                  {g.nameZh}
                </button>
              ))}
            </div>

            {/* Faction Cards */}
            <div className="space-y-2">
              {filteredFactions.map((f) => {
                const isSaved = Boolean(rostersByFaction[f.id]);
                const savedPts = isSaved
                  ? (() => {
                      const cfg = getFactionConfig(f.id);
                      return evaluateRoster(rostersByFaction[f.id], cfg.baseline, cfg.validators)
                        .totalPoints;
                    })()
                  : null;
                return (
                  <button
                    key={f.id}
                    type="button"
                    data-testid={`onboarding-faction-${f.id}`}
                    onClick={() => handlePickFaction(f.id)}
                    style={{ borderLeftColor: f.accentColor, borderLeftWidth: 4 }}
                    className={`w-full min-h-[60px] rounded-xl border bg-[var(--bg-surface)] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer hover:border-[var(--faction-primary)] transition ${
                      f.id === activeFactionId
                        ? 'border-[var(--faction-primary)]/70'
                        : 'border-[var(--border-main)]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-black text-[var(--text-main)]">
                          {f.nameZh}
                        </span>
                        {BEGINNER_PICKS[f.id] && (
                          <span className="px-2 py-0.5 rounded-full bg-[var(--faction-soft)] text-[var(--faction-text)] text-xs font-bold">
                            {BEGINNER_PICKS[f.id]}
                          </span>
                        )}
                        <span className="text-xs text-[var(--text-muted)] font-mono-hud truncate">
                          {f.nameEn}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                        <span className="text-xs text-[var(--text-muted)]">{f.playstyleTagZh}</span>
                        {isSaved && (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-500">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            已存 {savedPts} 分
                          </span>
                        )}
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                  </button>
                );
              })}
              {filteredFactions.length === 0 && (
                <div data-testid="onboarding-faction-empty" className="py-6 space-y-3 text-center text-sm text-[var(--text-muted)]">
                  <p>找不到「{search}」。點一個你有興趣的看看：</p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {STARTER_WORDS.map((word) => (
                      <button
                        key={word}
                        type="button"
                        onClick={() => {
                          setGroupFilter('all');
                          setSearch(word);
                        }}
                        className="min-h-[44px] px-3 rounded-xl border border-[var(--border-strong)] font-bold text-[var(--text-main)] cursor-pointer"
                      >
                        {word}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
