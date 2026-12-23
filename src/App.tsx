import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  ChevronDown,
  Moon,
  RotateCcw,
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
import { GlossaryPage } from './components/Glossary/GlossaryPage.tsx';
import { MetaPage } from './components/Meta/MetaPage.tsx';
import { ReportPage } from './components/Report/ReportPage.tsx';
import { ToolsPage } from './components/Tools/ToolsPage.tsx';
import {
  FactionPickerModal,
  FactionTriggerButton,
} from './components/common/FactionPickerModal.tsx';
import { FactionFxOverlay } from './components/common/FactionFxOverlay.tsx';
import { GlobalToast } from './components/common/GlobalToast.tsx';
import { LegalFooterBar } from './components/common/LegalFooterBar.tsx';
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
  { id: 'meta', label: '環境／參考軍表', mobileLabel: '參考軍表', icon: BarChart3 },
  { id: 'glossary', label: '規則詞典', mobileLabel: '規則詞典', icon: BookOpen },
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
      fill="var(--faction-soft)"
      stroke="var(--faction-primary)"
      strokeWidth="1.35"
      strokeOpacity="0.72"
    />
    <path
      d="M16 5.5L24.5 9.2V16.5C24.5 21.3 20.9 25 16 26.8C11.1 25 7.5 21.3 7.5 16.5V9.2L16 5.5Z"
      stroke="var(--faction-primary)"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <circle cx="16" cy="15.5" r="3" fill="var(--faction-secondary)" />
    <path
      d="M16 9.5V11.5M16 19.5V21.5M10 15.5H12M20 15.5H22"
      stroke="var(--faction-primary)"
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
    noviceMode,
    setNoviceMode,
    activeTab,
    setActiveTab,
    activeFactionId,
    battle,
    factionFxEnabled,
    toggleFactionFx,
    activeFx,
    matchHistory,
    showToast,
  } = useAppStore();

  const [factionPickerOpen, setFactionPickerOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [confirmFactoryResetOpen, setConfirmFactoryResetOpen] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);

  const handleFactoryReset = () => {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const k = window.localStorage.key(i);
        if (k && (k.includes('tau-tactical-command') || k.includes('40k-command'))) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach((k) => window.localStorage.removeItem(k));
    } catch {
      // Ignore storage access errors in restricted contexts
    }
    setConfirmFactoryResetOpen(false);
    setMoreMenuOpen(false);
    window.location.reload();
  };

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0B0D11' : '#F4F3EE');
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
  }, [visualFactionId]);

  // Redirect persisted legacy 'tutorial' -> 'builder' and merged 'score' -> 'battle'
  useEffect(() => {
    if (activeTab === 'tutorial') {
      setActiveTab('builder');
    } else if (activeTab === 'score') {
      setActiveTab('battle');
    }
  }, [activeTab, setActiveTab]);

  // Close More Tools dropdown on outside click or Escape
  useEffect(() => {
    if (!moreMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setMoreMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreMenuOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [moreMenuOpen]);

  const currentTab: AppNavTab =
    activeTab === 'tutorial' ? 'builder' : activeTab === 'score' ? 'battle' : activeTab;
  const activeFaction = getFactionConfig(activeFactionId);
  const isMoreTabActive = currentTab === 'tools' || currentTab === 'report';

  const handleSwitchMode = (nextNovice: boolean) => {
    if (nextNovice === noviceMode) return;
    setNoviceMode(nextNovice);
    showToast(
      nextNovice
        ? '已切換為「新手精簡」模式：隱藏進階干擾項，聚焦組軍與實戰流程'
        : '已切換為「完整進階」模式：顯示 10→11 版差異、逐模型微調與完整計分矩陣',
      'info'
    );
  };

  const isShaking = Boolean(factionFxEnabled && activeFx?.primitive === 'impact-shake');

  return (
    <div
      key={isShaking ? `shake-${activeFx!.id}` : 'app-shell'}
      className={`min-h-screen flex flex-col pb-24 lg:pb-6 ${isShaking ? 'fx-screen-shake' : ''}`}
    >
      {/* Global Floating Toast (outside main layout flow -> zero layout shift) */}
      <GlobalToast />
      {/* Non-blocking Pure CSS Faction Ritual FX Overlay */}
      <FactionFxOverlay />

      {/* Streamlined Faction Picker Modal */}
      <FactionPickerModal
        isOpen={factionPickerOpen}
        onClose={() => setFactionPickerOpen(false)}
      />

      {/* Factory Reset Confirmation Modal */}
      {confirmFactoryResetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="factory-reset-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-rose-500/50 bg-[var(--bg-surface)] p-5 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </span>
              <div className="space-y-1">
                <h2 id="factory-reset-title" className="text-base font-black text-[var(--text-main)]">
                  確定要恢復出廠預設嗎？
                </h2>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  此操作將清空瀏覽器本機儲存的自訂軍表、進行中的對戰進度與戰報紀錄，並重新載入最新 11 版預設範本（含星際戰士、鈦帝國、帝皇禁軍、歐克蠻人）與新手精簡模式。
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmFactoryResetOpen(false)}
                className="px-4 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] text-xs font-bold text-[var(--text-main)] hover:border-[var(--accent-cyan)] cursor-pointer transition"
              >
                取消保留
              </button>
              <button
                type="button"
                onClick={handleFactoryReset}
                className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition"
              >
                <RotateCcw className="w-3.5 h-3.5" /> 確認清空並重載
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sleek Single-Row Top Header */}
      <header className="sticky top-0 z-40 border-b border-[var(--border-main)] bg-[var(--bg-page)]/85 backdrop-blur-xl no-print">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
          {/* Brand + Faction Picker Trigger */}
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setActiveTab('builder')}
              className="flex items-center gap-2 min-w-0 cursor-pointer text-left shrink-0"
            >
              <CommandEmblem />
              <div className="min-w-0 hidden xs:block sm:block">
                <div className="flex items-center gap-1.5">
                  <span className="font-hud font-black text-sm sm:text-base tracking-tight text-[var(--text-main)] truncate">
                    40K對戰助手
                  </span>
                  <span className="px-1.5 py-0.5 rounded-md bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] font-mono-hud text-[10px] font-bold shrink-0">
                    11E
                  </span>
                </div>
                <div className="text-[11px] text-[var(--text-muted)] truncate leading-none mt-0.5 hidden md:block">
                  第 11 版建軍與對戰助手 · 非官方
                </div>
              </div>
            </button>

            <FactionTriggerButton
              factionId={activeFaction.id}
              fallbackNameZh={activeFaction.nameZh}
              onClick={() => setFactionPickerOpen(true)}
            />
          </div>

          {/* Streamlined Desktop Primary Navigation (4 Core Tabs) */}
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

          {/* Right Controls: More Tools Dropdown + Global Novice/Advanced Toggle + Font Size + Theme */}
          <div className="flex items-center gap-1.5 shrink-0">
            {/* More Tools Dropdown (Tools + Match Reports + Mobile Font Size) */}
            <div ref={moreMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setMoreMenuOpen((v) => !v)}
                aria-expanded={moreMenuOpen}
                aria-haspopup="menu"
                aria-label="開啟更多工具選單"
                className={`min-h-[36px] px-2.5 py-1 rounded-xl border text-xs font-bold inline-flex items-center gap-1 transition cursor-pointer ${
                  isMoreTabActive || moreMenuOpen
                    ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] text-[var(--accent-gold)]'
                    : 'border-[var(--border-main)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--border-strong)]'
                }`}
              >
                <Wrench className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">
                  {currentTab === 'tools'
                    ? '工具箱'
                    : currentTab === 'report'
                      ? '戰報'
                      : '更多工具'}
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
                  aria-label="更多輔助工具"
                  className="absolute right-0 mt-1.5 w-60 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-xl p-1.5 space-y-1 z-50"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setActiveTab('tools');
                      setMoreMenuOpen(false);
                    }}
                    className={`w-full px-3 py-2.5 rounded-xl text-left flex items-start gap-2.5 transition cursor-pointer ${
                      currentTab === 'tools'
                        ? 'bg-[var(--accent-gold-bg)] text-[var(--accent-gold)]'
                        : 'hover:bg-[var(--bg-surface-2)] text-[var(--text-main)]'
                    }`}
                  >
                    <Wrench className="w-4 h-4 mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-black">工具箱</div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        擲骰門檻速查 · D6 擲骰 · 比賽棋鐘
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
                        ? 'bg-[var(--accent-gold-bg)] text-[var(--accent-gold)]'
                        : 'hover:bg-[var(--bg-surface-2)] text-[var(--text-main)]'
                    }`}
                  >
                    <Trophy className="w-4 h-4 mt-0.5 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-black flex items-center justify-between gap-2">
                        <span>戰報紀錄</span>
                        {matchHistory.length > 0 && (
                          <span className="px-1.5 py-0.5 rounded-md bg-[var(--bg-inset)] font-mono-hud text-[10px] text-[var(--accent-cyan)]">
                            {matchHistory.length} 場
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        歷史對戰封存與戰後復盤建議
                      </div>
                    </div>
                  </button>

                  {/* Font size quick picker inside menu for smaller screens */}
                  <div className="xl:hidden pt-1.5 mt-1 border-t border-[var(--border-main)] px-2 pb-1 space-y-1.5">
                    <div className="text-[10px] font-bold text-[var(--text-muted)]">字體大小</div>
                    <div className="grid grid-cols-3 gap-1 bg-[var(--bg-inset)] p-0.5 rounded-lg">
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
                          className={`py-1 rounded-md text-[11px] font-bold cursor-pointer transition ${
                            fontSize === fs
                              ? 'bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)]'
                              : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Faction Ritual FX Toggle (persisted in localStorage) */}
                  <div className="pt-1.5 mt-1 border-t border-[var(--border-main)]">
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
                      className="w-full px-3 py-2 rounded-xl text-left flex items-center justify-between gap-2 hover:bg-[var(--bg-surface-2)] text-[var(--text-main)] transition cursor-pointer"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <Sparkles className="w-4 h-4 mt-0.5 shrink-0 text-[var(--faction-text)]" />
                        <div className="min-w-0">
                          <div className="text-xs font-black">陣營特效</div>
                          <div className="text-[11px] text-[var(--text-muted)]">
                            實戰儀式感微動畫（純 CSS）
                          </div>
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-black shrink-0 border ${
                          factionFxEnabled
                            ? 'bg-[var(--status-ok-bg)] border-[var(--status-ok-border)] text-[var(--status-ok-text)]'
                            : 'bg-[var(--bg-inset)] border-[var(--border-main)] text-[var(--text-muted)]'
                        }`}
                      >
                        {factionFxEnabled ? '開啟' : '關閉'}
                      </span>
                    </button>
                  </div>

                  {/* Factory Reset (Clear localStorage & restore default templates) */}
                  <div className="pt-1.5 mt-1 border-t border-[var(--border-main)]">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        setConfirmFactoryResetOpen(true);
                      }}
                      className="w-full px-3 py-2.5 rounded-xl text-left flex items-start gap-2.5 text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4 mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-black">恢復出廠預設（清空本機紀錄）</div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          清除本機快取並載入最新 11E 預設範本
                        </div>
                      </div>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Global Novice / Advanced Mode Switch (persisted in localStorage) */}
            <div
              role="group"
              aria-label="介面模式切換"
              className="hidden md:flex items-center bg-[var(--bg-surface)] border border-[var(--border-main)] rounded-xl p-0.5 text-[11px]"
              title="新手精簡模式會隱藏 10→11 版差異、逐模型微調與 100 分矩陣等進階資訊"
            >
              <button
                type="button"
                aria-pressed={noviceMode}
                onClick={() => handleSwitchMode(true)}
                className={`min-h-[32px] px-2 py-0.5 rounded-lg font-bold inline-flex items-center gap-1 cursor-pointer transition whitespace-nowrap ${
                  noviceMode
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                <Sparkles className="w-3 h-3 shrink-0" />
                新手精簡
              </button>
              <button
                type="button"
                aria-pressed={!noviceMode}
                onClick={() => handleSwitchMode(false)}
                className={`min-h-[32px] px-2 py-0.5 rounded-lg font-bold inline-flex items-center gap-1 cursor-pointer transition whitespace-nowrap ${
                  !noviceMode
                    ? 'bg-[var(--accent-gold-bg)] text-[var(--accent-gold)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                <SlidersHorizontal className="w-3 h-3 shrink-0" />
                完整進階
              </button>
            </div>

            {/* Compact Single-Tap Novice/Advanced Toggle for Mobile (< md) */}
            <button
              type="button"
              onClick={() => handleSwitchMode(!noviceMode)}
              aria-label={noviceMode ? '目前為新手精簡模式，點擊切至完整進階' : '目前為完整進階模式，點擊切至新手精簡'}
              className={`md:hidden min-h-[36px] px-2 py-1 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition ${
                noviceMode
                  ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-400'
                  : 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] text-[var(--accent-gold)]'
              }`}
            >
              {noviceMode ? (
                <>
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>新手</span>
                </>
              ) : (
                <>
                  <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                  <span>進階</span>
                </>
              )}
            </button>

            {/* Desktop Font Size Picker */}
            <div className="hidden xl:flex items-center bg-[var(--bg-surface)] border border-[var(--border-main)] rounded-xl p-0.5 text-xs">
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

            {/* Theme Switch */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? '切換為陶瓷淺色主題' : '切換為曜石暗黑主題'}
              className="min-h-[36px] px-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-main)] hover:border-[var(--accent-gold)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-4 h-4 text-[var(--accent-gold)]" />
                  <span className="hidden xl:inline">淺色</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4 text-[var(--accent-cyan)]" />
                  <span className="hidden xl:inline">暗黑</span>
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
        {currentTab === 'glossary' && <GlossaryPage />}
        {currentTab === 'tools' && <ToolsPage />}
        {currentTab === 'report' && <ReportPage />}
      </main>

      <LegalFooterBar
        activeTab={currentTab}
        rulesetVersion={SITE_RULESET_DISPLAY_VERSION}
        dataUpdatedAt={SITE_RULESET_UPDATED_AT}
      />

      {/* Mobile Floating Glassmorphic Bottom Navigation Dock (4 Core Tabs) */}
      <div
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 px-3 pb-2.5 pt-1 pointer-events-none no-print"
        style={{ paddingBottom: 'max(0.65rem, env(safe-area-inset-bottom))' }}
      >
        <nav
          aria-label="行動版底部導覽列"
          className="floating-dock rounded-2xl p-1 pointer-events-auto"
        >
          <div className="grid grid-cols-4 gap-0.5">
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
    </div>
  );
}

export default App;
