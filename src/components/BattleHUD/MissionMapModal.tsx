import React, { useEffect } from 'react';
import { Map as MapIcon, Sparkles, Swords, X } from 'lucide-react';
import {
  BATTLEFIELD_LAYOUTS_11E,
  FORCE_DISPOSITION_MAP,
  MISSION_FAQ_V1_7_NOTES,
  PRIMARY_MISSION_BY_ID,
  TWIST_CARDS_11E,
} from '../../data/mission-deck-11e.ts';
import type { ActiveBattleState } from '../../types/schema.ts';
import { BattlefieldLayoutSvg } from '../SetupWizard/BattlefieldLayoutSvg.tsx';

interface MissionMapModalProps {
  isOpen: boolean;
  onClose: () => void;
  battle: ActiveBattleState;
}

export const MissionMapModal: React.FC<MissionMapModalProps> = ({
  isOpen,
  onClose,
  battle,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const setup = battle.missionSetup;
  const slotA = battle.players?.A;
  const slotB = battle.players?.B;

  const dispA = setup ? FORCE_DISPOSITION_MAP[setup.dispositionA] : null;
  const dispB = setup ? FORCE_DISPOSITION_MAP[setup.dispositionB] : null;

  const rawMissionA = setup ? PRIMARY_MISSION_BY_ID[setup.primaryMissionIdA] : null;
  const rawMissionB = setup ? PRIMARY_MISSION_BY_ID[setup.primaryMissionIdB] : null;
  const twist = setup?.twistEnabled && setup.twistId
    ? TWIST_CARDS_11E.find((t) => t.id === setup.twistId) ?? null
    : null;

  const mirroredMission =
    twist?.specialEffect === 'mirror-primary' && setup?.mirroredMissionId
      ? PRIMARY_MISSION_BY_ID[setup.mirroredMissionId] ?? null
      : null;

  const effectiveMissionA =
    mirroredMission ??
    (twist?.specialEffect === 'swap-primaries' ? rawMissionB : rawMissionA);
  const effectiveMissionB =
    mirroredMission ??
    (twist?.specialEffect === 'swap-primaries' ? rawMissionA : rawMissionB);

  const layoutSpec = setup ? BATTLEFIELD_LAYOUTS_11E[setup.layout] : null;
  const labelA = slotA ? `玩家 A（${slotA.factionNameZh}）` : '玩家 A（我方）';
  const labelB = slotB ? `玩家 B（${slotB.factionNameZh}）` : `玩家 B（${battle.opponentFaction}）`;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="本場任務與地圖速查"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-page)] flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[var(--border-main)] bg-[var(--bg-surface)] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <MapIcon className="w-4 h-4 text-[var(--accent-gold)] shrink-0" />
            <h2 className="text-sm sm:text-base font-black text-[var(--text-main)] truncate">
              本場任務與地圖速查 · 11E Chapter Approved 2026-27
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉任務與地圖速查"
            className="w-9 h-9 rounded-lg border border-[var(--border-main)] bg-[var(--bg-inset)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {!setup ? (
            <div className="tac-card p-5 text-center space-y-2">
              <div className="text-sm font-black text-[var(--text-main)]">
                目前為快速開打模式（尚未套用 11E 開戰精靈任務）
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                任務包：{battle.missionPack} · 方針：{battle.forceDisposition}
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                若要使用完整 11 版部隊方針配對、主要任務卡與 Layout A/B/C 地圖，請於建軍頁點擊「開始對戰精靈」。
              </p>
            </div>
          ) : (
            <>
              {/* Top Match Meta Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                <div className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-surface)] p-3">
                  <div className="text-[11px] text-[var(--text-muted)]">攻守方</div>
                  <div className="font-black text-[var(--text-main)] mt-0.5">
                    進攻：{setup.attacker === 'A' ? labelA : labelB}
                  </div>
                  <div className="text-[11px] text-[var(--accent-cyan)]">
                    防守（先部署）：{setup.defender === 'A' ? labelA : labelB}
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-surface)] p-3">
                  <div className="text-[11px] text-[var(--text-muted)]">先後手順序</div>
                  <div className="font-black text-[var(--accent-gold)] mt-0.5 flex items-center gap-1">
                    <Swords className="w-3.5 h-3.5" />
                    先手：{setup.firstTurn === 'A' ? labelA : labelB}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    11E 規則：擲骰勝者必為先手
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-surface)] p-3">
                  <div className="text-[11px] text-[var(--text-muted)]">VP 上限規則 (11E)</div>
                  <div className="font-black text-[var(--text-main)] mt-0.5">
                    主線 45 · 次要 45 · 塗裝 10
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    單回合主線/次要上限各 15 VP
                  </div>
                </div>
              </div>

              {/* Active Twist Banner */}
              {twist && (
                <div className="rounded-xl border border-purple-400/50 bg-purple-500/12 p-3 text-xs space-y-1">
                  <div className="font-black text-purple-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    戰局異變 (Twist)：{twist.nameZh} ({twist.nameEn})
                  </div>
                  <div className="text-[var(--text-main)]">{twist.effectZh}</div>
                </div>
              )}

              {/* Both Players' Asymmetric Primary Missions */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {[
                  { label: labelA, disp: dispA, mission: effectiveMissionA, secMode: slotA?.secondaryMode ?? battle.secondaryMode ?? 'tactical' },
                  { label: labelB, disp: dispB, mission: effectiveMissionB, secMode: slotB?.secondaryMode ?? 'tactical' },
                ].map((side, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-surface)] p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs font-black text-[var(--text-main)]">
                        {side.label}
                      </span>
                      {side.disp && (
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${side.disp.badgeClass}`}
                        >
                          {side.disp.nameZh}
                        </span>
                      )}
                    </div>
                    {side.mission && (
                      <>
                        <div>
                          <div className="text-sm font-black text-[var(--accent-gold)]">
                            {side.mission.nameZh}{' '}
                            <span className="text-xs font-mono-hud text-[var(--text-muted)]">
                              ({side.mission.nameEn})
                            </span>
                          </div>
                          <p className="text-xs text-[var(--text-muted)] mt-0.5">
                            {side.mission.summaryZh}
                          </p>
                        </div>
                        <ul className="space-y-1 text-xs text-[var(--text-main)] list-disc pl-4">
                          {side.mission.scoringBulletsZh.map((b, bi) => (
                            <li key={bi}>{b}</li>
                          ))}
                        </ul>
                        {side.mission.actionZh && (
                          <div className="rounded-lg bg-[var(--bg-inset)] border border-[var(--border-main)] px-2.5 py-1.5 text-[11px] text-[var(--accent-cyan)]">
                            {side.mission.actionZh}
                          </div>
                        )}
                      </>
                    )}
                    <div className="text-[11px] text-[var(--text-muted)] pt-1 border-t border-[var(--border-main)]">
                      次要任務模式：
                      <b className="text-[var(--text-main)]">
                        {side.secMode === 'fixed' ? '固定 (Fixed)' : '戰術 (Tactical)'}
                      </b>
                    </div>
                  </div>
                ))}
              </div>

              {/* Battlefield Layout Diagram */}
              {layoutSpec && (
                <div className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-surface)] p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-black text-[var(--text-main)]">
                      {layoutSpec.nameZh}
                    </div>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      {layoutSpec.deploymentStyleZh}
                    </span>
                  </div>
                  <BattlefieldLayoutSvg
                    layout={setup.layout}
                    attackerLabel={`進攻方（${setup.attacker === 'A' ? '玩家 A' : '玩家 B'}）`}
                    defenderLabel={`防守方（${setup.defender === 'A' ? '玩家 A' : '玩家 B'}）`}
                  />
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {layoutSpec.summaryZh}（細部賽事地形尺寸請對照官方 Warhammer 40,000 App 對應配置）
                  </p>
                  <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-[11px] space-y-1">
                    <div className="font-black text-amber-300">v1.7 任務牌組 FAQ 備忘</div>
                    <ul className="list-disc pl-4 space-y-0.5 text-[var(--text-main)]">
                      {MISSION_FAQ_V1_7_NOTES.map((note, idx) => (
                        <li key={idx}>{note}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
