import React, { useEffect } from 'react';
import {
  BarChart3,
  BookOpen,
  ClipboardList,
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
import { GlobalToast } from './components/common/GlobalToast.tsx';
import { LegalFooterBar } from './components/common/LegalFooterBar.tsx';
import { getFactionConfig, listFactionConfigs } from './core/faction-registry.ts';
import { registerTauUiPlugin } from './factions/tau/index.ts';
import { useAppStore, type AppNavTab, type FontSizeMode } from './store/useAppStore.ts';

registerTauUiPlugin();

const DESKTOP_NAV: {
  id: AppNavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'builder', label: '軍表建構', icon: Shield },
  { id: 'battle', label: '實戰 HUD', icon: Swords },
  { id: 'score', label: '計分板', icon: ClipboardList },
  { id: 'meta', label: '環境/軍表', icon: BarChart3 },
  { id: 'glossary', label: '規則詞典', icon: BookOpen },
  { id: 'tools', label: '工具箱', icon: Wrench },
];

const MOBILE_BOTTOM_NAV: {
  id: AppNavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'builder', label: '建軍', icon: Shield },
  { id: 'battle', label: '實戰', icon: Swords },
  { id: 'score', label: '計分', icon: ClipboardList },
  { id: 'meta', label: '環境', icon: BarChart3 },
  { id: 'tools', label: '工具', icon: Wrench },
];

const CommandEmblem: React.FC = () => (
  <svg
    viewBox="0 0 32 32"
    fill="none"
    aria-hidden="true"
    className="w-8 h-8 shrink-0"
  >
    <rect
      x="1"
      y="1"
      width="30"
      height="30"
      rx="9"
      fill="var(--accent-gold-bg)"
      stroke="var(--accent-gold)"
      strokeWidth="1.25"
      strokeOpacity="0.65"
    />
    <path
      d="M16 5.5L24.5 9.2V16.5C24.5 21.3 20.9 25 16 26.8C11.1 25 7.5 21.3 7.5 16.5V9.2L16 5.5Z"
      stroke="var(--accent-gold)"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <circle cx="16" cy="15.5" r="3" fill="var(--accent-cyan)" />
    <path
      d="M16 9.5V11.5M16 19.5V21.5M10 15.5H12M20 15.5H22"
      stroke="var(--accent-gold)"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);

export function App() {
  const {
    theme,
    toggleTheme,
    fontSize,
    setFontSize,
    activeTab,
    setActiveTab,
    activeFactionId,
    setActiveFactionId,
    showToast,
    matchHistory,
  } = useAppStore();

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0B0D11' : '#F4F3EE');
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-font-size', fontSize);
  }, [fontSize]);

  // Redirect any persisted legacy 'tutorial' tab cleanly to 'builder'
  useEffect(() => {
    if (activeTab === 'tutorial') {
      setActiveTab('builder');
    }
  }, [activeTab, setActiveTab]);

  const currentTab: AppNavTab = activeTab === 'tutorial' ? 'builder' : activeTab;
  const availableFactions = listFactionConfigs();
  const activeFaction = getFactionConfig(activeFactionId);

  return (
    <div className="min-h-screen flex flex-col pb-24 lg:pb-6">
      {/* Global Floating Toast (outside main layout flow -> zero layout shift) */}
      <GlobalToast />

      {/* Sleek Single-Row Top Header */}
      <header className="sticky top-0 z-40 border-b border-[var(--border-main)] bg-[var(--bg-page)]/85 backdrop-blur-xl no-print">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 h-14 flex items-center justify-between gap-2">
          {/* Generic Brand + Faction Selector */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setActiveTab('builder')}
              className="flex items-center gap-2 min-w-0 cursor-pointer text-left shrink-0"
            >
              <CommandEmblem />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-hud font-black text-sm sm:text-base tracking-tight text-[var(--text-main)] truncate">
                    40K COMMAND
                  </span>
                  <span className="px-1.5 py-0.5 rounded-md bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] font-mono-hud text-[10px] font-bold shrink-0">
                    11E
                  </span>
                </div>
                <div className="text-[11px] text-[var(--text-muted)] truncate leading-none mt-0.5 hidden sm:block">
                  第 11 版戰術助手 · 非官方
                </div>
              </div>
            </button>

            {/* Faction Switcher (extensible entry point for multi-faction configs) */}
            <select
              aria-label="切換陣營"
              value={activeFaction.id}
              onChange={(e) => {
                const nextId = e.target.value;
                if (nextId === activeFaction.id) return;
                const nextCfg = getFactionConfig(nextId);
                setActiveFactionId(nextId);
                showToast(`已切換陣營：${nextCfg.nameZh} (${nextCfg.nameEn})`, 'info');
              }}
              className="tac-input px-2 py-1 text-xs font-bold text-[var(--accent-gold)] max-w-[148px] sm:max-w-[195px] cursor-pointer"
              title="切換操作陣營（預留多陣營擴充入口）"
            >
              {availableFactions.map((fac) => (
                <option key={fac.id} value={fac.id}>
                  {fac.nameZh} ({fac.nameEn})
                </option>
              ))}
            </select>
          </div>

          {/* Desktop Navigation */}
          <nav aria-label="主導覽列" className="hidden lg:flex items-center gap-1 bg-[var(--bg-surface)] p-1 rounded-xl border border-[var(--border-main)]">
            {DESKTOP_NAV.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  currentTab === id
                    ? 'bg-[var(--accent-gold-bg)] text-[var(--accent-gold)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-2)]/60'
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setActiveTab('report')}
              className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                currentTab === 'report'
                  ? 'bg-[var(--accent-gold-bg)] text-[var(--accent-gold)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-2)]/60'
              }`}
            >
              <Trophy className="w-4 h-4" />
              戰報{matchHistory.length > 0 ? ` (${matchHistory.length})` : ''}
            </button>
          </nav>

          {/* Right Quick Actions (Clean Ghost Controls) */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('glossary')}
              aria-label="開啟規則詞典"
              className={`lg:hidden touch-btn px-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                currentTab === 'glossary'
                  ? 'bg-[var(--accent-gold-bg)] text-[var(--accent-gold)]'
                  : 'text-[var(--text-muted)] hover:bg-[var(--bg-surface)]'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span className="hidden sm:inline">詞典</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('report')}
              aria-label="開啟歷史戰報"
              className={`lg:hidden touch-btn px-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                currentTab === 'report'
                  ? 'bg-[var(--accent-gold-bg)] text-[var(--accent-gold)]'
                  : 'text-[var(--text-muted)] hover:bg-[var(--bg-surface)]'
              }`}
            >
              <Trophy className="w-4 h-4" />
              <span className="hidden sm:inline">戰報</span>
            </button>

            <div className="hidden sm:flex items-center bg-[var(--bg-surface)] border border-[var(--border-main)] rounded-xl p-0.5 text-xs">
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
                  className={`min-h-[32px] px-2 py-0.5 rounded-lg font-bold cursor-pointer transition ${
                    fontSize === fs
                      ? 'bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? '切換為陶瓷淺色主題' : '切換為曜石暗黑主題'}
              className="touch-btn px-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-main)] hover:border-[var(--accent-gold)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-4 h-4 text-[var(--accent-gold)]" />
                  <span className="hidden sm:inline">陶瓷淺色</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4 text-[var(--accent-cyan)]" />
                  <span className="hidden sm:inline">曜石暗黑</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3.5 sm:px-6 py-4 sm:py-6 space-y-4">
        {currentTab === 'builder' && <BuilderPage />}
        {currentTab === 'battle' && <BattleHudPage />}
        {currentTab === 'meta' && <MetaPage />}
        {currentTab === 'score' && <ScoreboardPage />}
        {currentTab === 'glossary' && <GlossaryPage />}
        {currentTab === 'tools' && <ToolsPage />}
        {currentTab === 'report' && <ReportPage />}
      </main>

      <LegalFooterBar
        activeTab={currentTab}
        rulesetVersion={activeFaction.rulesetVersion}
        dataUpdatedAt={activeFaction.baseline.updatedAt ?? '2026-11-29'}
      />

      {/* Mobile Floating Glassmorphic Bottom Navigation Dock */}
      <div
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 px-3 pb-2.5 pt-1 pointer-events-none no-print"
        style={{ paddingBottom: 'max(0.65rem, env(safe-area-inset-bottom))' }}
      >
        <nav
          aria-label="行動版底部導覽列"
          className="floating-dock rounded-2xl p-1 pointer-events-auto"
        >
          <div className="grid grid-cols-5 gap-0.5">
            {MOBILE_BOTTOM_NAV.map(({ id, label, icon: Icon }) => {
              const active = currentTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center py-1.5 text-[11px] font-bold transition cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-gold-bg)] text-[var(--accent-gold)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  <Icon className={`w-4 h-4 mb-0.5 ${active ? 'scale-105' : ''}`} />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}

export default App;
