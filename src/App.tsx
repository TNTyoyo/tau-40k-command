import { version as siteVersion } from '../package.json';
import React, { useEffect, useRef, useState } from 'react';
import { useBackStep } from './core/use-back-step.ts';
import {
  AlertTriangle,
  BookOpen,
  Bug,
  ChevronDown,
  Compass,
  FileText,
  History,
  Moon,
  RotateCcw,
  Settings,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Swords,
  Trophy,
  Wrench,
} from 'lucide-react';
import { BattleHudPage } from './components/BattleHUD/BattleHudPage.tsx';
import { BuilderPage } from './components/Builder/BuilderPage.tsx';
import { RosterManageSheet } from './components/Builder/RosterManageSheet.tsx';
import { GlossaryPage } from './components/Glossary/GlossaryPage.tsx';
import { OnboardingGate } from './components/Onboarding/OnboardingGate.tsx';
import { ReportPage } from './components/Report/ReportPage.tsx';
import { ToolsPage } from './components/Tools/ToolsPage.tsx';
import {
  FactionPickerModal,
  FactionTriggerButton,
} from './components/common/FactionPickerModal.tsx';
import { FactionFxOverlay } from './components/common/FactionFxOverlay.tsx';
import { CommandEmblem } from './components/common/GrimArt.tsx';
import { GlobalToast } from './components/common/GlobalToast.tsx';
import { watchForNewVersion } from './core/new-version.ts';
import { describeReportContext } from './core/problem-report.ts';
import { ProblemReportSheet } from './components/common/ProblemReportSheet.tsx';
import { ChangelogSheet } from './components/common/ChangelogSheet.tsx';
import { LegalFooterBar } from './components/common/LegalFooterBar.tsx';
import { FACTION_CATALOG } from './core/faction-catalog.ts';
import { getFactionConfig } from './core/faction-registry.ts';
import {
  SITE_RULESET_DISPLAY_VERSION,
  SITE_RULESET_UPDATED_AT,
} from './data/ruleset-meta.ts';
import { registerAdeptaSororitasUiPlugin } from './factions/adepta-sororitas/index.ts';
import { registerAdmechUiPlugin } from './factions/adeptus-mechanicus/index.ts';
import { registerAeldariUiPlugin } from './factions/aeldari/index.ts';
import { registerAstraMilitarumUiPlugin } from './factions/astra-militarum/index.ts';
import { registerCdUiPlugin } from './factions/chaos-daemons/index.ts';
import { registerCkUiPlugin } from './factions/chaos-knights/index.ts';
import { registerCsmUiPlugin } from './factions/chaos-space-marines/index.ts';
import { registerCustodesUiPlugin } from './factions/custodes/index.ts';
import { registerDeathGuardUiPlugin } from './factions/death-guard/index.ts';
import { registerDrukhariUiPlugin } from './factions/drukhari/index.ts';
import { registerEcUiPlugin } from './factions/emperors-children/index.ts';
import { registerGscUiPlugin } from './factions/genestealer-cults/index.ts';
import { registerGreyKnightsUiPlugin } from './factions/grey-knights/index.ts';
import { registerIaUiPlugin } from './factions/imperial-agents/index.ts';
import { registerIkUiPlugin } from './factions/imperial-knights/index.ts';
import { registerVotannUiPlugin } from './factions/leagues-of-votann/index.ts';
import { registerNecronsUiPlugin } from './factions/necrons/index.ts';
import { registerOrksUiPlugin } from './factions/orks/index.ts';
import { registerSpaceMarinesUiPlugin } from './factions/space-marines/index.ts';
import { registerTauUiPlugin } from './factions/tau/index.ts';
import { registerThousandSonsUiPlugin } from './factions/thousand-sons/index.ts';
import { registerTyranidsUiPlugin } from './factions/tyranids/index.ts';
import { registerUmUiPlugin } from './factions/ultramarines/index.ts';
import { registerWorldEatersUiPlugin } from './factions/world-eaters/index.ts';
import { useAppStore, type AppNavTab, type FontSizeMode } from './store/useAppStore.ts';

registerTauUiPlugin();
registerCustodesUiPlugin();
registerOrksUiPlugin();
registerSpaceMarinesUiPlugin();
registerGreyKnightsUiPlugin();
registerCsmUiPlugin();
registerDeathGuardUiPlugin();
registerTyranidsUiPlugin();
registerNecronsUiPlugin();
registerAstraMilitarumUiPlugin();
registerAdeptaSororitasUiPlugin();
registerWorldEatersUiPlugin();
registerThousandSonsUiPlugin();
registerAeldariUiPlugin();
registerDrukhariUiPlugin();
registerGscUiPlugin();
registerVotannUiPlugin();
registerAdmechUiPlugin();
registerEcUiPlugin();
registerIkUiPlugin();
registerCkUiPlugin();
registerCdUiPlugin();
registerIaUiPlugin();
registerUmUiPlugin();

const PRIMARY_NAV: {
  id: AppNavTab;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'builder', label: '軍表建構', mobileLabel: '軍表建構', icon: Shield },
  { id: 'battle', label: '實戰中', mobileLabel: '實戰中', icon: Swords },
  { id: 'glossary', label: '規則詞典', mobileLabel: '規則詞典', icon: BookOpen },
];

export function App() {
  const {
    theme,
    toggleTheme,
    fontSize,
    setFontSize,
    noviceMode,
    switchUiMode,
    activeTab,
    setActiveTab,
    activeFactionId,
    battle,
    factionFxEnabled,
    toggleFactionFx,
    activeFx,
    matchHistory,
    showToast,
    openOnboardingHome,
    friendBuild,
    finishFriendBuild,
    hasCompletedOnboarding,
    onboardingOpen,
  } = useAppStore();
  const homeOpen = !hasCompletedOnboarding || onboardingOpen;

  // 沒有視窗開著時按手機返回鍵，先回首頁，不要直接離開網站
  useBackStep(!homeOpen, () => (friendBuild ? finishFriendBuild() : openOnboardingHome()), true);

  const [factionPickerOpen, setFactionPickerOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [rosterManageOpen, setRosterManageOpen] = useState(false);
  const [problemReportOpen, setProblemReportOpen] = useState(false);
  const [changelogOpen, setChangelogOpen] = useState(false);
  const [settingsMenuOpen, setSettingsMenuOpen] = useState(false);
  const [newVersion, setNewVersion] = useState(false);
  useEffect(() => watchForNewVersion(() => setNewVersion(true)), []);
  const [confirmFactoryResetOpen, setConfirmFactoryResetOpen] = useState(false);
  useBackStep(confirmFactoryResetOpen, () => setConfirmFactoryResetOpen(false));
  const moreMenuRef = useRef<HTMLDivElement | null>(null);
  const settingsMenuRef = useRef<HTMLDivElement | null>(null);

  const handleFactoryReset = () => {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const k = window.localStorage.key(i);
        if (k && (k.includes('tau-tactical-command') || k.includes('40k-command') || k.startsWith('tau40k_'))) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach((k) => window.localStorage.removeItem(k));
    } catch {
      // Ignore storage access errors in restricted contexts
    }
    setConfirmFactoryResetOpen(false);
    setMoreMenuOpen(false);
    setSettingsMenuOpen(false);
    window.location.reload();
  };

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0D0B09' : '#E6DAB9');
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-font-size', fontSize);
  }, [fontSize]);

  useEffect(() => {
    document.documentElement.setAttribute('data-fx', factionFxEnabled ? 'on' : 'off');
  }, [factionFxEnabled]);

  const visualFactionId =
    activeTab === 'battle' &&
    battle &&
    (battle.hostFactionId ?? battle.factionId) === activeFactionId
      ? battle.factionId
      : activeFactionId;

  useEffect(() => {
    document.documentElement.setAttribute('data-faction', visualFactionId);
    const group = FACTION_CATALOG.find((f) => f.id === visualFactionId)?.group;
    document.documentElement.setAttribute(
      'data-allegiance',
      group === 'chaos' || group === 'xenos' ? group : 'imperium'
    );
  }, [visualFactionId]);

  // Redirect persisted legacy 'tutorial' / 'meta' -> 'builder' and merged 'score' -> 'battle'
  useEffect(() => {
    if (activeTab === 'tutorial' || activeTab === 'meta') {
      setActiveTab('builder');
    } else if (activeTab === 'score') {
      setActiveTab('battle');
    }
  }, [activeTab, setActiveTab]);

  // Close header dropdowns on outside click or Escape
  useEffect(() => {
    if (!moreMenuOpen && !settingsMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setMoreMenuOpen(false);
      }
      if (settingsMenuRef.current && !settingsMenuRef.current.contains(e.target as Node)) {
        setSettingsMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMoreMenuOpen(false);
        setSettingsMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [moreMenuOpen, settingsMenuOpen]);

  const currentTab: AppNavTab =
    activeTab === 'tutorial' || activeTab === 'meta' ? 'builder' : activeTab === 'score' ? 'battle' : activeTab;

  // Always reset viewport to top when switching main tabs (e.g. unit weapon 試算 -> Tools)
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [currentTab]);

  const activeFaction = getFactionConfig(activeFactionId);
  const visualFaction = getFactionConfig(visualFactionId);
  const isMoreTabActive = currentTab === 'tools' || currentTab === 'report';

  const isShaking = Boolean(factionFxEnabled && activeFx?.primitive === 'impact-shake');

  return (
    <>
      {/* Global Floating Toast & Non-blocking Fixed FX Overlay (outside shake container -> exact viewport centering & zero remounts) */}
      <GlobalToast />
      <FactionFxOverlay />
      <OnboardingGate />

      {/* Streamlined Faction Picker Modal */}
      <FactionPickerModal
        isOpen={factionPickerOpen}
        onClose={() => setFactionPickerOpen(false)}
      />

      {rosterManageOpen && <RosterManageSheet onClose={() => setRosterManageOpen(false)} />}

      {changelogOpen && <ChangelogSheet siteVersion={siteVersion} onClose={() => setChangelogOpen(false)} />}

      {problemReportOpen && (
        <ProblemReportSheet
          onClose={() => setProblemReportOpen(false)}
          context={describeReportContext({
            page: currentTab,
            siteVersion,
            dataUpdatedAt: SITE_RULESET_UPDATED_AT,
            factionName: activeFaction.nameZh,
            battle,
            screenWidth: window.innerWidth,
          })}
        />
      )}

      {/* Factory Reset Confirmation Modal */}
      {confirmFactoryResetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="factory-reset-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md gd-plate rounded-2xl border border-rose-500/50 bg-[var(--bg-surface)] p-5 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </span>
              <div className="space-y-1">
                <h2 id="factory-reset-title" className="text-base font-black text-[var(--text-main)]">
                  確定要恢復出廠預設嗎？
                </h2>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  這會刪掉這台裝置上所有軍表、進行中的對戰和戰報，回到第一次打開的樣子，無法復原。
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmFactoryResetOpen(false)}
                className="px-4 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] text-xs font-bold text-[var(--text-main)] hover:border-[var(--faction-primary)] cursor-pointer transition"
              >
                取消保留
              </button>
              <button
                type="button"
                onClick={handleFactoryReset}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition"
              >
                <RotateCcw className="w-3.5 h-3.5" /> 確認清空並重載
              </button>
            </div>
          </div>
        </div>
      )}

      {/* The home screen replaces the app completely; nothing of the page below may show through or be read out */}
      <div className={`app-shell min-h-screen ${homeOpen ? 'hidden' : 'flex'} flex-col pb-32 lg:pb-6`}>
        {/* Clean De-cluttered Single-Row Top Header */}
        <header className="gd-header sticky top-0 z-40 pt-[var(--safe-top)] border-b border-[var(--border-main)] bg-[var(--bg-page)]/90 backdrop-blur-xl no-print">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
            {/* Brand + Faction Picker Trigger */}
            <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setActiveTab('builder')}
                className="flex items-center gap-2 min-w-0 cursor-pointer text-left shrink-0"
              >
                <CommandEmblem />
                <div className="min-w-0 hidden sm:block">
                  <div className="flex items-center gap-1.5">
                    <span className="font-hud font-black text-sm sm:text-base tracking-tight text-[var(--text-main)] truncate">
                      40K對戰助手
                    </span>
                    <span className="px-1.5 py-0.5 rounded-md bg-[var(--faction-soft)] text-[var(--faction-text)] font-mono-hud text-[10px] font-bold shrink-0">
                      11E
                    </span>
                  </div>
                </div>
              </button>

              <FactionTriggerButton
                factionId={visualFaction.id}
                fallbackNameZh={visualFaction.nameZh}
                onClick={() => setFactionPickerOpen(true)}
              />
            </div>

            {/* Streamlined Desktop Primary Navigation */}
            <nav
              aria-label="主導覽列"
              className="hidden lg:flex items-center gap-1 bg-[var(--bg-surface)] p-1 rounded-xl border border-[var(--border-main)]"
            >
              {PRIMARY_NAV.map(({ id, label, icon: Icon }) => {
                const active = currentTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    className={`relative min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap overflow-hidden ${
                      active
                        ? 'bg-[var(--faction-soft)] text-[var(--faction-text)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-2)]/60'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {label}
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-[var(--faction-primary)]"
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Right Controls: Tools/Reports + Unified Settings Popover */}
            <div className="flex items-center gap-1.5 shrink-0">
              {/* Tools / Match Reports Popover */}
              <div ref={moreMenuRef} className="relative">
                <button
                  type="button"
                  data-testid="header-tools-trigger"
                  onClick={() => {
                    setSettingsMenuOpen(false);
                    setMoreMenuOpen((v) => !v);
                  }}
                  aria-expanded={moreMenuOpen}
                  aria-haspopup="menu"
                  aria-label="開啟工具與戰報選單"
                  className={`min-h-[44px] px-2 sm:px-2.5 py-1 rounded-xl border text-xs font-bold inline-flex items-center gap-1 sm:gap-1.5 transition cursor-pointer ${
                    isMoreTabActive || moreMenuOpen
                      ? 'border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--faction-text)]'
                      : 'border-[var(--border-main)] bg-[var(--bg-surface)] text-[var(--text-main)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <Wrench className="w-3.5 h-3.5 shrink-0" />
                  <span className="sm:hidden">
                    {currentTab === 'report' ? '戰報' : '工具'}
                  </span>
                  <span className="hidden sm:inline">
                    {currentTab === 'tools'
                      ? '工具箱'
                      : currentTab === 'report'
                        ? '戰報'
                        : '工具／戰報'}
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                      moreMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {moreMenuOpen && (
                  <div
                    role="menu"
                    aria-label="工具與戰報"
                    className="absolute right-0 mt-1.5 w-60 gd-plate rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-xl p-1.5 space-y-1 z-50"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      data-testid="open-roster-manage"
                      onClick={() => {
                        setRosterManageOpen(true);
                        setMoreMenuOpen(false);
                      }}
                      className="w-full px-3 py-2.5 rounded-xl text-left flex items-start gap-2.5 transition cursor-pointer hover:bg-[var(--bg-surface-2)] text-[var(--text-main)]"
                    >
                      <FileText className="w-4 h-4 mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-black">軍表管理</div>
                        <div className="text-[11px] text-[var(--text-muted)]">改名 · 匯入 · 匯出 · 列印</div>
                      </div>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setActiveTab('tools');
                        setMoreMenuOpen(false);
                      }}
                      className={`w-full px-3 py-2.5 rounded-xl text-left flex items-start gap-2.5 transition cursor-pointer ${
                        currentTab === 'tools'
                          ? 'bg-[var(--faction-soft)] text-[var(--faction-text)]'
                          : 'hover:bg-[var(--bg-surface-2)] text-[var(--text-main)]'
                      }`}
                    >
                      <Wrench className="w-4 h-4 mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-black">工具箱</div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {noviceMode ? '擲骰 · 算要擲幾點' : '擲骰 · 算要擲幾點 · 比賽棋鐘'}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setActiveTab('report');
                        setMoreMenuOpen(false);
                      }}
                      className={`w-full px-3 py-2.5 rounded-xl text-left flex items-start gap-2.5 transition cursor-pointer ${
                        currentTab === 'report'
                          ? 'bg-[var(--faction-soft)] text-[var(--faction-text)]'
                          : 'hover:bg-[var(--bg-surface-2)] text-[var(--text-main)]'
                      }`}
                    >
                      <Trophy className="w-4 h-4 mt-0.5 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-black flex items-center justify-between gap-2">
                          <span>戰報紀錄</span>
                          {matchHistory.length > 0 && (
                            <span className="px-1.5 py-0.5 rounded-md bg-[var(--bg-inset)] font-mono-hud text-[11px] text-[var(--faction-text)]">
                              {matchHistory.length} 場
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          打過的對戰，下次先改哪一件
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      data-testid="menu-problem-report"
                      onClick={() => {
                        setProblemReportOpen(true);
                        setMoreMenuOpen(false);
                      }}
                      className="w-full px-3 py-2.5 rounded-xl text-left flex items-start gap-2.5 transition cursor-pointer hover:bg-[var(--bg-surface-2)] text-[var(--text-main)]"
                    >
                      <Bug className="w-4 h-4 mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-black">回報問題</div>
                        <div className="text-[11px] text-[var(--text-muted)]">選類型、寫一句話，不用註冊</div>
                      </div>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      data-testid="menu-changelog"
                      onClick={() => {
                        setChangelogOpen(true);
                        setMoreMenuOpen(false);
                      }}
                      className="w-full px-3 py-2.5 rounded-xl text-left flex items-start gap-2.5 transition cursor-pointer hover:bg-[var(--bg-surface-2)] text-[var(--text-main)]"
                    >
                      <History className="w-4 h-4 mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-black">更新紀錄</div>
                        <div className="text-[11px] text-[var(--text-muted)]">每一版改了什麼</div>
                      </div>
                    </button>
                  </div>
                )}
              </div>

              {/* Unified Display & Settings Popover */}
              <div ref={settingsMenuRef} className="relative">
                <button
                  type="button"
                  data-testid="settings-menu-btn"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    setSettingsMenuOpen((v) => !v);
                  }}
                  aria-expanded={settingsMenuOpen}
                  aria-haspopup="menu"
                  aria-label="開啟顯示與設定選單"
                  className={`min-h-[44px] min-w-[44px] justify-center px-2.5 py-1 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
                    settingsMenuOpen
                      ? 'border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--faction-text)]'
                      : 'border-[var(--border-main)] bg-[var(--bg-surface)] text-[var(--text-main)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <Settings className="w-4 h-4 shrink-0" />
                  <span className="hidden sm:inline">設定</span>
                </button>

                {settingsMenuOpen && (
                  <div
                    role="menu"
                    aria-label="顯示與設定"
                    className="absolute right-0 mt-1.5 w-72 max-w-[calc(100vw-1.5rem)] gd-plate rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl p-3 space-y-3 z-50"
                  >
                    <div className="flex items-center justify-between border-b border-[var(--border-main)] pb-2">
                      <span className="text-xs font-black text-[var(--text-main)] inline-flex items-center gap-1.5">
                        <Settings className="w-3.5 h-3.5 text-[var(--faction-text)]" />
                        顯示與設定
                      </span>
                      <span className="text-[11px] font-mono-hud text-[var(--text-muted)]">
                        自動儲存偏好
                      </span>
                    </div>

                    {/* 1. Interface Mode */}
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold text-[var(--text-muted)]">
                        要看多少資料
                      </div>
                      <div className="grid grid-cols-2 gap-1 bg-[var(--bg-inset)] p-1 rounded-xl border border-[var(--border-main)]">
                        <button
                          type="button"
                          aria-pressed={noviceMode}
                          onClick={() => switchUiMode(true)}
                          className={`min-h-[34px] rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition ${
                            noviceMode
                              ? 'gd-lit bg-[var(--faction-primary)] text-[var(--faction-on-primary)]'
                              : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                          }`}
                        >
                          <Sparkles className="w-3.5 h-3.5 shrink-0" />
                          少看進階資料
                        </button>
                        <button
                          type="button"
                          aria-pressed={!noviceMode}
                          onClick={() => switchUiMode(false)}
                          className={`min-h-[34px] rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition ${
                            !noviceMode
                              ? 'gd-lit bg-[var(--faction-primary)] text-[var(--faction-on-primary)]'
                              : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                          }`}
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                          全部顯示
                        </button>
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)] leading-snug">
                        「少看」會收起版本差異、傳奇單位、完整計分表和比賽棋鐘。對戰的「簡化模式」是另一件事，在開打前選。
                      </p>
                    </div>

                    {/* 2. Font Size */}
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold text-[var(--text-muted)]">
                        字級大小
                      </div>
                      <div className="grid grid-cols-3 gap-1 bg-[var(--bg-inset)] p-1 rounded-xl border border-[var(--border-main)]">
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
                            aria-pressed={fontSize === fs}
                            onClick={() => setFontSize(fs)}
                            className={`min-h-[34px] rounded-lg text-xs font-bold cursor-pointer transition ${
                              fontSize === fs
                                ? 'gd-lit bg-[var(--faction-primary)] text-[var(--faction-on-primary)]'
                                : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                            }`}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* 3. Theme */}
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold text-[var(--text-muted)]">
                        外觀主題
                      </div>
                      <div className="grid grid-cols-2 gap-1 bg-[var(--bg-inset)] p-1 rounded-xl border border-[var(--border-main)]">
                        <button
                          type="button"
                          aria-pressed={theme === 'dark'}
                          onClick={() => {
                            if (theme !== 'dark') toggleTheme();
                          }}
                          className={`min-h-[34px] rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition ${
                            theme === 'dark'
                              ? 'gd-lit bg-[var(--faction-primary)] text-[var(--faction-on-primary)]'
                              : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                          }`}
                        >
                          <Moon className="w-3.5 h-3.5 shrink-0" />
                          曜石暗黑
                        </button>
                        <button
                          type="button"
                          aria-pressed={theme === 'parchment'}
                          onClick={() => {
                            if (theme !== 'parchment') toggleTheme();
                          }}
                          className={`min-h-[34px] rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition ${
                            theme === 'parchment'
                              ? 'gd-lit bg-[var(--faction-primary)] text-[var(--faction-on-primary)]'
                              : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                          }`}
                        >
                          <Sun className="w-3.5 h-3.5 shrink-0" />
                          羊皮紙亮色
                        </button>
                      </div>
                    </div>

                    {/* 4. Return to Beginner Onboarding Home */}
                    <div className="pt-2 border-t border-[var(--border-main)]">
                      <button
                        type="button"
                        role="menuitem"
                        data-testid="open-onboarding-home"
                        onClick={() => {
                          setSettingsMenuOpen(false);
                          openOnboardingHome();
                        }}
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--faction-primary)]/40 bg-[var(--faction-soft)] text-left flex items-center gap-2 text-xs font-bold text-[var(--text-main)] hover:border-[var(--faction-primary)] cursor-pointer transition"
                      >
                        <Compass className="w-4 h-4 text-[var(--faction-text)] shrink-0" />
                        <span>返回新手首頁（重新選擇開始方式）</span>
                      </button>
                    </div>

                    {/* 5. Faction Ritual FX Toggle */}
                    <div className="pt-2 border-t border-[var(--border-main)]">
                      <button
                        type="button"
                        role="menuitemcheckbox"
                        aria-checked={factionFxEnabled}
                        data-testid="toggle-faction-fx"
                        onClick={() => {
                          const next = !factionFxEnabled;
                          toggleFactionFx();
                          showToast(
                            next
                              ? '已開啟「陣營專屬實戰特效」（自動尊重 reduced-motion）'
                              : '已關閉「陣營專屬實戰特效」',
                            'info'
                          );
                        }}
                        className="w-full px-2.5 py-2 rounded-xl text-left flex items-center justify-between gap-2 hover:bg-[var(--bg-surface-2)] text-[var(--text-main)] transition cursor-pointer"
                      >
                        <div className="flex items-start gap-2 min-w-0">
                          <Sparkles className="w-4 h-4 mt-0.5 shrink-0 text-[var(--faction-text)]" />
                          <div className="min-w-0">
                            <div className="text-xs font-black">陣營特效</div>
                            <div className="text-[11px] text-[var(--text-muted)]">
                              實戰儀式感微動畫（純 CSS）
                            </div>
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-black shrink-0 border ${
                            factionFxEnabled
                              ? 'bg-[var(--status-ok-bg)] border-[var(--status-ok-border)] text-[var(--status-ok-text)]'
                              : 'bg-[var(--bg-inset)] border-[var(--border-main)] text-[var(--text-muted)]'
                          }`}
                        >
                          {factionFxEnabled ? '開啟' : '關閉'}
                        </span>
                      </button>
                    </div>

                    {/* 5. Factory Reset */}
                    <div className="pt-2 border-t border-[var(--border-main)]">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setSettingsMenuOpen(false);
                          setConfirmFactoryResetOpen(true);
                        }}
                        className="w-full px-2.5 py-2 rounded-xl text-left flex items-start gap-2 text-red-400 hover:bg-red-500/10 transition cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4 mt-0.5 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-black">恢復出廠預設</div>
                          <div className="text-[11px] text-[var(--text-muted)]">
                            刪除所有軍表、對戰和戰報
                          </div>
                        </div>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Main Content (only <main> shakes on impact-shake, zero React key remounts) */}
        <main
          className={`flex-1 max-w-7xl w-full mx-auto px-3.5 sm:px-6 py-4 sm:py-6 space-y-4 ${
            isShaking ? 'fx-screen-shake' : ''
          }`}
        >
          {newVersion && (
            <button
              type="button"
              data-testid="new-version-reload"
              onClick={() => window.location.reload()}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--faction-primary)] bg-[var(--faction-soft)] text-sm font-bold text-left cursor-pointer"
            >
              網站有新版了。點這裡更新，軍表和對戰都會保留。
            </button>
          )}
          {currentTab === 'builder' && (
            <BuilderPage />
          )}
          {currentTab === 'battle' && <BattleHudPage />}
          {currentTab === 'glossary' && <GlossaryPage />}
          {currentTab === 'tools' && <ToolsPage />}
          {currentTab === 'report' && <ReportPage />}
        </main>

        <LegalFooterBar
          onReport={() => setProblemReportOpen(true)}
          onChangelog={() => setChangelogOpen(true)}
          siteVersion={siteVersion}
          rulesetVersion={SITE_RULESET_DISPLAY_VERSION}
          dataUpdatedAt={SITE_RULESET_UPDATED_AT}
        />
      </div>

      {/* Mobile Floating Glassmorphic Bottom Navigation Dock */}
      <div
        className={`${homeOpen ? 'hidden' : 'lg:hidden'} fixed bottom-0 inset-x-0 z-40 px-3 pb-2.5 pt-1 pointer-events-none no-print`}
        style={{ paddingBottom: 'max(0.65rem, env(safe-area-inset-bottom))' }}
      >
        <nav
          aria-label="行動版底部導覽列"
          className="floating-dock rounded-2xl p-1 pointer-events-auto"
        >
          <div className="grid grid-cols-3 gap-0.5">
            {PRIMARY_NAV.map(({ id, mobileLabel, icon: Icon }) => {
              const active = currentTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`relative min-h-[48px] rounded-xl flex flex-col items-center justify-center py-1.5 text-[11px] font-bold transition cursor-pointer overflow-hidden ${
                    active
                      ? 'bg-[var(--faction-soft)] text-[var(--faction-text)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-3 top-0 h-[2px] rounded-full bg-[var(--faction-primary)]"
                    />
                  )}
                  <Icon className={`w-4 h-4 mb-0.5 ${active ? 'scale-105' : ''}`} />
                  <span>{mobileLabel}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </>
  );
}

export default App;
