import React, { useEffect } from 'react';
import {
  BarChart3,
  BookOpen,
  ClipboardList,
  GraduationCap,
  Moon,
  Shield,
  Sun,
  Swords,
  Trophy,
  Wrench,
} from 'lucide-react';
import { BattleHudPage } from './components/BattleHUD/BattleHudPage.tsx';
import { BuilderPage } from './components/Builder/BuilderPage.tsx';
import { GlossaryPage } from './components/Glossary/GlossaryPage.tsx';
import { MetaPage } from './components/Meta/MetaPage.tsx';
import { ReportPage } from './components/Report/ReportPage.tsx';
import { ScoreboardPage } from './components/Scoreboard/ScoreboardPage.tsx';
import { ToolsPage } from './components/Tools/ToolsPage.tsx';
import { TutorialPage } from './components/Tutorial/TutorialPage.tsx';
import { LegalFooterBar } from './components/common/LegalFooterBar.tsx';
import { getFactionById } from './core/faction-registry.ts';
import { TUTORIAL_STAGES } from './data/tutorial-missions.ts';
import { registerTauUiPlugin } from './factions/tau/index.ts';
import { useAppStore, type AppNavTab, type FontSizeMode } from './store/useAppStore.ts';

registerTauUiPlugin();

const DESKTOP_NAV: {
  id: AppNavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'tutorial', label: '新手教學', icon: GraduationCap },
  { id: 'builder', label: '軍表建構', icon: Shield },
  { id: 'battle', label: '實戰 HUD', icon: Swords },
  { id: 'meta', label: '勝率/軍表', icon: BarChart3 },
  { id: 'score', label: '計分矩陣', icon: ClipboardList },
  { id: 'glossary', label: '規則詞典', icon: BookOpen },
  { id: 'tools', label: '工具箱', icon: Wrench },
];

const MOBILE_BOTTOM_NAV: {
  id: AppNavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'tutorial', label: '教學', icon: GraduationCap },
  { id: 'builder', label: '建軍', icon: Shield },
  { id: 'battle', label: '實戰', icon: Swords },
  { id: 'meta', label: '環境', icon: BarChart3 },
  { id: 'tools', label: '工具', icon: Wrench },
];

export function App() {
  const {
    theme,
    toggleTheme,
    fontSize,
    setFontSize,
    activeTab,
    setActiveTab,
    matchHistory,
    completedTutorialIds,
  } = useAppStore();

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0B0E14' : '#F5F0E6');
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-font-size', fontSize);
  }, [fontSize]);

  const tutorialIncomplete = completedTutorialIds.length < TUTORIAL_STAGES.length;

  return (
    <div className="min-h-screen flex flex-col pb-20 md:pb-0">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 border-b border-[var(--border-main)] bg-[var(--bg-surface)]/95 backdrop-blur no-print">
        <div className="max-w-7xl mx-auto px-3 sm:px-5 h-15 flex items-center justify-between gap-2">
          {/* Brand */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded bg-[var(--accent-gold-bg)] border border-[var(--accent-gold)] flex items-center justify-center font-mono-hud font-black text-xs text-[var(--accent-gold)] shrink-0">
              T&apos;AU
            </div>
            <div className="min-w-0">
              <div className="font-hud font-black text-sm sm:text-base leading-tight truncate">
                T&apos;AU TACTICAL COMMAND
              </div>
              <div className="text-xs font-mono-hud text-[var(--accent-cyan)] truncate">
                40K 第11版・離線新手戰場教練
              </div>
            </div>
          </div>

          {/* Desktop Navigation */}
          <nav aria-label="主導覽列" className="hidden lg:flex items-center gap-1">
            {DESKTOP_NAV.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-bold border transition cursor-pointer ${
                  activeTab === id
                    ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] text-[var(--accent-gold)]'
                    : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setActiveTab('report')}
              className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-bold border transition cursor-pointer ${
                activeTab === 'report'
                  ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] text-[var(--accent-gold)]'
                  : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              <Trophy className="w-4 h-4" />
              戰報 ({matchHistory.length})
            </button>
          </nav>

          {/* Controls: Mobile Glossary/Report + Font Size + Dual Theme */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('score')}
              aria-label="開啟計分矩陣"
              className={`lg:hidden touch-btn px-2 rounded border text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                activeTab === 'score'
                  ? 'border-[var(--accent-gold)] text-[var(--accent-gold)]'
                  : 'border-[var(--border-main)] text-[var(--text-muted)]'
              }`}
            >
              <ClipboardList className="w-4 h-4" />
              <span className="hidden sm:inline">計分</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('glossary')}
              aria-label="開啟規則詞典"
              className={`lg:hidden touch-btn px-2 rounded border text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                activeTab === 'glossary'
                  ? 'border-[var(--accent-gold)] text-[var(--accent-gold)]'
                  : 'border-[var(--border-main)] text-[var(--text-muted)]'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span className="hidden sm:inline">詞典</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('report')}
              aria-label="開啟歷史戰報"
              className={`lg:hidden touch-btn px-2 rounded border text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                activeTab === 'report'
                  ? 'border-[var(--accent-gold)] text-[var(--accent-gold)]'
                  : 'border-[var(--border-main)] text-[var(--text-muted)]'
              }`}
            >
              <Trophy className="w-4 h-4" />
              <span className="hidden sm:inline">戰報</span>
            </button>

            <div className="hidden sm:flex items-center bg-[var(--bg-inset)] border border-[var(--border-main)] rounded p-0.5 text-xs">
              {(
                [
                  ['normal', '標準'],
                  ['large', '大'],
                  ['xlarge', '特大'],
                ] as [FontSizeMode, string][]
              ).map(([fs, lbl]) => (
                <button
                  key={fs}
                  type="button"
                  onClick={() => setFontSize(fs)}
                  aria-label={`切換字體大小：${lbl}`}
                  className={`min-h-[34px] px-2 py-0.5 rounded font-bold cursor-pointer ${
                    fontSize === fs
                      ? 'bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)]'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? '切換為文雅宣紙淺色主題' : '切換為暗黑哥德金主題'}
              className="touch-btn px-2.5 py-1.5 rounded border border-[var(--border-main)] bg-[var(--bg-inset)] hover:border-[var(--accent-gold)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-4 h-4 text-[var(--accent-gold)]" />
                  <span className="hidden sm:inline">宣紙淺色</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4 text-[var(--accent-cyan)]" />
                  <span className="hidden sm:inline">哥德暗黑</span>
                </>
              )}
            </button>
          </div>
        </div>
        {/* Prominent Unofficial Legal Notice Strip */}
        <div className="border-t border-[var(--border-main)] bg-amber-500/10 px-3 sm:px-5 py-1 text-[11px] text-amber-200/95 flex flex-wrap items-center justify-between gap-1">
          <span>非官方工具，與 Games Workshop 無關；規則與點數以官方 App 為準</span>
          <span className="font-mono-hud text-[var(--text-muted)]">
            {getFactionById('tau').ruleset_version ?? '11e'} · 更新 {getFactionById('tau').updatedAt ?? '2026-11-29'}
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-5 py-4 sm:py-5 space-y-4">
        {/* Friendly Beginner Coach Entry Banner (shown on Builder when tutorial incomplete) */}
        {activeTab === 'builder' && tutorialIncomplete && (
          <div className="rounded-lg border border-[var(--accent-cyan)]/60 bg-[var(--accent-cyan-bg)] p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm">
              <GraduationCap className="w-6 h-6 text-[var(--accent-cyan)] shrink-0" />
              <div>
                <div className="font-black text-[var(--accent-cyan)]">
                  第一次玩 40K 第 11 版或鈦帝國？
                </div>
                <div className="text-xs text-[var(--text-main)]">
                  5 關互動小教練（每關 3 分鐘，固定骰點）：射擊結算、FTGG 標記、魔鬼魚下車與完整第一回合！
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('tutorial')}
              className="touch-btn px-4 py-2 rounded bg-[var(--accent-cyan)] text-black font-black text-xs hover:brightness-110 transition cursor-pointer"
            >
              開始新手教學 ({completedTutorialIds.length}/{TUTORIAL_STAGES.length}) →
            </button>
          </div>
        )}

        {activeTab === 'tutorial' && <TutorialPage />}
        {activeTab === 'builder' && <BuilderPage />}
        {activeTab === 'battle' && <BattleHudPage />}
        {activeTab === 'meta' && <MetaPage />}
        {activeTab === 'score' && <ScoreboardPage />}
        {activeTab === 'glossary' && <GlossaryPage />}
        {activeTab === 'tools' && <ToolsPage />}
        {activeTab === 'report' && <ReportPage />}
      </main>

      <LegalFooterBar
        activeTab={activeTab}
        rulesetVersion={getFactionById('tau').ruleset_version ?? '11e'}
        dataUpdatedAt={getFactionById('tau').updatedAt ?? '2026-11-29'}
      />

      {/* Mobile Portrait Fixed Bottom Navigation Bar (all >= 48px touch targets) */}
      <nav
        aria-label="行動版底部導覽列"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[var(--border-main)] bg-[var(--bg-surface)]/98 backdrop-blur no-print"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="grid grid-cols-5">
          {MOBILE_BOTTOM_NAV.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`min-h-[52px] flex flex-col items-center justify-center py-2 text-xs font-bold transition cursor-pointer ${
                  active ? 'text-[var(--accent-gold)]' : 'text-[var(--text-muted)]'
                }`}
              >
                <Icon className="w-5 h-5 mb-0.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export default App;
