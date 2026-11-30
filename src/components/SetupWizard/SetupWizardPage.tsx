import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Compass,
  Play,
  Rocket,
  Shield,
  Square,
  Truck,
  Users,
  Zap,
} from 'lucide-react';
import { calculateReservesStatus } from '../../core/battle-engine.ts';
import { canUnitDeepStrike, getBattleSizeRules } from '../../core/builder-engine.ts';
import { getFactionConfig } from '../../core/faction-registry.ts';
import {
  ALL_OPPONENT_OPTIONS,
  CUSTOM_OPPONENT_VALUE,
  OPPONENT_FACTION_GROUPS,
} from '../../data/battle-presets.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import type { LiveUnitState } from '../../types/schema.ts';

export const SetupWizardPage: React.FC = () => {
  const { battle, roster, updateBattleWithUndo, completeSetupWizard, setActiveTab } = useAppStore();
  const [showOtherReserves, setShowOtherReserves] = useState(false);

  const factionConfig = useMemo(
    () => getFactionConfig(battle?.factionId ?? roster.factionId),
    [battle?.factionId, roster.factionId]
  );
  const faction = factionConfig.baseline;

  const isPresetOpponent = useMemo(() => {
    if (!battle) return true;
    return ALL_OPPONENT_OPTIONS.some((opt) => opt.value === battle.opponentFaction);
  }, [battle]);

  const [customMode, setCustomMode] = useState(!isPresetOpponent);

  if (!battle) {
    return (
      <div className="tac-card p-8 text-center space-y-3">
        <div className="text-base font-bold">尚未載入對戰軍表</div>
        <button
          type="button"
          onClick={() => setActiveTab('builder')}
          className="px-4 py-2 rounded-xl bg-[var(--accent-gold)] text-black font-black text-sm cursor-pointer"
        >
          返回軍表建構器
        </button>
      </div>
    );
  }

  const unitMap = new Map(faction.units.map((u) => [u.id, u]));
  const rosterUnitMap = new Map(roster.units.map((ru) => [ru.instanceId, ru]));
  const enhMap = new Map(factionConfig.enhancements.map((e) => [e.id, e]));
  const sizeRules = getBattleSizeRules(roster.battleSize);
  const reserves = calculateReservesStatus(battle.liveUnits, sizeRules.pointsLimit);

  // Only show Leader attachments that actually have valid targets in this roster
  const leadersWithTargets = battle.liveUnits
    .map((ldr) => {
      const ds = unitMap.get(ldr.unitId);
      const validTargets = battle.liveUnits.filter(
        (u) => ds?.leaderTargets?.includes(u.unitId) && u.instanceId !== ldr.instanceId
      );
      return { ldr, validTargets };
    })
    .filter((item) => item.validTargets.length > 0);

  const transports = battle.liveUnits.filter((u) => Boolean(unitMap.get(u.unitId)?.transportCapacity));
  const infantryEmbarkable = battle.liveUnits.filter((u) => {
    const ds = unitMap.get(u.unitId);
    return ds?.keywords.includes('INFANTRY') && !ds.keywords.includes('BATTLESUIT');
  });

  const deepStrikeUnits = battle.liveUnits.filter((lu) => canUnitDeepStrike(unitMap.get(lu.unitId)));
  const nonDeepStrikeUnits = battle.liveUnits.filter((lu) => !canUnitDeepStrike(unitMap.get(lu.unitId)));
  const hasAnyReservesAssigned = battle.liveUnits.some(
    (u) => u.deploymentStatus === 'strategic-reserves' || u.deploymentStatus === 'deep-strike'
  );

  // Detect 11th Edition Hidden / Detection Range relevant units generically
  const hiddenRelevantUnits = battle.liveUnits.filter((lu) => {
    const ds = unitMap.get(lu.unitId);
    if (!ds) return false;
    return (
      ds.keywords.includes('STEALTH') ||
      ds.keywords.includes('LONE OPERATIVE') ||
      Boolean(ds.preGameTags?.includes('Infiltrators')) ||
      Boolean(ds.preGameTags?.includes('Scouts'))
    );
  });
  const hiddenSetupExtraNote = factionConfig.phaseCoach?.getHiddenSetupNoteZh?.(
    battle.selectedDetachmentIds
  );

  // Extract Pre-Game checklist items (Infiltrators, Scouts, Redeploy enhancements)
  const preGameItems: { id: string; label: string; tag: string }[] = [];
  for (const lu of battle.liveUnits) {
    const ds = unitMap.get(lu.unitId);
    const ru = rosterUnitMap.get(lu.instanceId);
    const enh = ru?.enhancementId ? enhMap.get(ru.enhancementId) : undefined;
    if (ds?.preGameTags?.includes('Infiltrators')) {
      preGameItems.push({
        id: `infil-${lu.instanceId}`,
        label: `${lu.nameZh}：開局滲透部署（距敵軍與敵方部署區 > 9"）`,
        tag: '滲透',
      });
    }
    if (ds?.preGameTags?.includes('Scouts')) {
      preGameItems.push({
        id: `scout-${lu.instanceId}`,
        label: `${lu.nameZh}：第 1 回合開始前執行斥候移動`,
        tag: '斥候',
      });
    }
    if (enh?.triggersRedeploy) {
      preGameItems.push({
        id: `redeploy-${lu.instanceId}`,
        label: `${lu.nameZh}（${enh.nameZh ?? enh.nameEn}）：雙方部署後執行重部署`,
        tag: '重部署',
      });
    }
  }

  const hasStep2Options =
    leadersWithTargets.length > 0 ||
    (transports.length > 0 && infantryEmbarkable.length > 0) ||
    deepStrikeUnits.length > 0;

  const hasStep3Options = preGameItems.length > 0 || hiddenRelevantUnits.length > 0;

  const togglePreGame = (id: string) => {
    updateBattleWithUndo((b) => {
      const has = b.preGameCheckedIds.includes(id);
      return {
        ...b,
        preGameCheckedIds: has
          ? b.preGameCheckedIds.filter((x) => x !== id)
          : [...b.preGameCheckedIds, id],
      };
    });
  };

  const selectValue =
    customMode || !isPresetOpponent ? CUSTOM_OPPONENT_VALUE : battle.opponentFaction;

  const renderReserveCard = (lu: LiveUnitState, canDeepStrike: boolean) => (
    <div key={lu.instanceId} className="tac-inset p-2.5 space-y-1.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-bold truncate">{lu.nameZh}</span>
        <span className="font-mono-hud text-[var(--accent-emerald)] shrink-0">{lu.points}pts</span>
      </div>
      <div className={`grid gap-1 ${canDeepStrike ? 'grid-cols-3' : 'grid-cols-2'}`}>
        {(
          (canDeepStrike
            ? [
                ['board', '戰場部署'],
                ['strategic-reserves', '戰略預備'],
                ['deep-strike', '深打'],
              ]
            : [
                ['board', '戰場部署'],
                ['strategic-reserves', '戰略預備'],
              ]) as [LiveUnitState['deploymentStatus'], string][]
        ).map(([status, lbl]) => (
          <button
            key={status}
            type="button"
            onClick={() =>
              updateBattleWithUndo((b) => ({
                ...b,
                liveUnits: b.liveUnits.map((u) =>
                  u.instanceId === lu.instanceId ? { ...u, deploymentStatus: status } : u
                ),
              }))
            }
            className={`min-h-[36px] py-1 rounded-lg border text-xs font-bold cursor-pointer transition ${
              lu.deploymentStatus === status
                ? 'border-[var(--accent-cyan)] bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)]'
                : 'border-[var(--border-main)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="tac-card tac-card-accent p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-black tracking-tight">
            開局快速設定 · {battle.rosterName}
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            預設全員直接部署於戰場（採標準比賽規則）；若無特殊安排，可直接進入第 1 回合開打！
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={completeSetupWizard}
            className="touch-btn px-3.5 py-2 rounded-xl border border-[var(--accent-cyan)]/60 bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Zap className="w-4 h-4" /> 直接開打
          </button>
          <button
            type="button"
            onClick={completeSetupWizard}
            className="touch-btn px-4 py-2 rounded-xl bg-[var(--accent-gold)] text-black font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Play className="w-4 h-4" /> 完成部署進入第 1 回合
          </button>
        </div>
      </div>

      {/* Step 1: Opponent Faction (Grouped Dropdown + Custom) & Turn Order */}
      <section className="tac-card p-4 space-y-3">
        <div className="flex items-center gap-2 text-sm font-black text-[var(--accent-gold)]">
          <Compass className="w-4 h-4" /> 步驟 1：選擇對手陣營與先後攻
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="space-y-2">
            <label className="block">
              <span className="text-[var(--text-muted)] font-bold block mb-1">
                對手陣營（將自動連動射擊階段常見敵軍體質）
              </span>
              <select
                aria-label="選擇對手陣營"
                value={selectValue}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === CUSTOM_OPPONENT_VALUE) {
                    setCustomMode(true);
                    updateBattleWithUndo((b) => ({ ...b, opponentFaction: '' }));
                  } else {
                    setCustomMode(false);
                    updateBattleWithUndo((b) => ({ ...b, opponentFaction: val }));
                  }
                }}
                className="tac-input w-full px-3 py-2.5 text-sm font-bold"
              >
                {OPPONENT_FACTION_GROUPS.map((group) => (
                  <optgroup key={group.groupId} label={group.labelZh}>
                    {group.options.map((opt) => (
                      <option key={opt.id} value={opt.value}>
                        {opt.labelZh} ({opt.labelEn})
                      </option>
                    ))}
                  </optgroup>
                ))}
                <option value={CUSTOM_OPPONENT_VALUE}>其他（自訂陣營名稱）</option>
              </select>
            </label>

            {(customMode || !isPresetOpponent) && (
              <input
                type="text"
                aria-label="自訂對手陣營名稱"
                value={battle.opponentFaction}
                onChange={(e) =>
                  updateBattleWithUndo((b) => ({ ...b, opponentFaction: e.target.value }))
                }
                placeholder="請輸入自訂對手陣營名稱..."
                className="tac-input w-full px-3 py-2 text-sm"
              />
            )}
          </div>

          <div>
            <span className="text-[var(--text-muted)] font-bold block mb-1">先後手順序</span>
            <div className="grid grid-cols-2 gap-2">
              {[
                { val: true, lbl: '我方先攻' },
                { val: false, lbl: '對手先攻' },
              ].map((opt) => (
                <button
                  key={String(opt.val)}
                  type="button"
                  onClick={() =>
                    updateBattleWithUndo((b) => ({
                      ...b,
                      goingFirst: opt.val,
                      activeTurn: opt.val ? 'mine' : 'opponent',
                    }))
                  }
                  className={`min-h-[44px] rounded-xl border text-sm font-bold cursor-pointer transition ${
                    battle.goingFirst === opt.val
                      ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] text-[var(--accent-gold)]'
                      : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)]'
                  }`}
                >
                  {opt.lbl}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Step 2: Optional Deployment Setup (Only units with actual options!) */}
      {hasStep2Options && (
        <section className="tac-card p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 text-sm font-black text-[var(--accent-cyan)]">
                <Users className="w-4 h-4" /> 步驟 2：選配部署（僅顯示本軍表可用選項）
              </div>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                預設全部直接放上場；僅在需要附掛領袖、裝載運輸車或留深打時再調整，無特殊安排可直接進入第 1 回合。
              </p>
            </div>
            {hasAnyReservesAssigned && (
              <div className="flex flex-wrap gap-1.5 text-xs font-mono-hud">
                <span
                  className={`px-2 py-1 rounded-lg border ${
                    reserves.strategicExceeded
                      ? 'border-red-500 bg-red-500/15 text-red-400 font-bold'
                      : 'border-[var(--border-main)] bg-[var(--bg-inset)]'
                  }`}
                >
                  戰略預備 (25%): {reserves.strategicPoints}/{reserves.strategicCap}
                </span>
                <span
                  className={`px-2 py-1 rounded-lg border ${
                    reserves.totalExceeded
                      ? 'border-red-500 bg-red-500/15 text-red-400 font-bold'
                      : 'border-[var(--border-main)] bg-[var(--bg-inset)]'
                  }`}
                >
                  總預備隊 (50%): {reserves.totalReservesPoints}/{reserves.totalReservesCap}
                </span>
              </div>
            )}
          </div>

          {(reserves.strategicExceeded || reserves.totalExceeded) && (
            <div className="rounded-xl border border-red-500/60 bg-red-500/12 p-2.5 text-xs text-red-400 flex items-center gap-2 font-bold">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              預備隊分數超過上限（戰略預備 25% / 含深打總預備 50%）！請將部分單位改回戰場部署。
            </div>
          )}

          {/* Leader Attachments */}
          {leadersWithTargets.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold text-[var(--accent-gold)] flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5" /> 領袖附掛
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {leadersWithTargets.map(({ ldr, validTargets }) => (
                  <div
                    key={ldr.instanceId}
                    className="tac-inset p-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-bold">{ldr.nameZh}</span>
                    <select
                      value={ldr.attachedToInstanceId ?? ''}
                      onChange={(e) =>
                        updateBattleWithUndo((b) => ({
                          ...b,
                          liveUnits: b.liveUnits.map((u) =>
                            u.instanceId === ldr.instanceId
                              ? { ...u, attachedToInstanceId: e.target.value || undefined }
                              : u
                          ),
                        }))
                      }
                      className="tac-input px-2 py-1.5 text-xs"
                    >
                      <option value="">獨立行動（不附掛）</option>
                      {validTargets.map((bg) => (
                        <option key={bg.instanceId} value={bg.instanceId}>
                          → 附掛至：{bg.nameZh} ({bg.maxModels}模)
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Transport Embarking */}
          {transports.length > 0 && infantryEmbarkable.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold text-[var(--accent-cyan)] flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5" /> 運輸載具裝載（進移動階段可一鍵下車）
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {infantryEmbarkable.map((inf) => (
                  <div
                    key={inf.instanceId}
                    className="tac-inset p-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-bold">
                      {inf.nameZh} ({inf.maxModels}模)
                    </span>
                    <select
                      value={inf.embarkedInInstanceId ?? ''}
                      onChange={(e) =>
                        updateBattleWithUndo((b) => ({
                          ...b,
                          liveUnits: b.liveUnits.map((u) =>
                            u.instanceId === inf.instanceId
                              ? { ...u, embarkedInInstanceId: e.target.value || undefined }
                              : u
                          ),
                        }))
                      }
                      className="tac-input px-2 py-1.5 text-xs"
                    >
                      <option value="">徒步部署於戰場</option>
                      {transports.map((tr) => (
                        <option key={tr.instanceId} value={tr.instanceId}>
                          → 上車：{tr.nameZh} (載量 {unitMap.get(tr.unitId)?.transportCapacity})
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Deep Strike Units (Only Deep Strike-capable units shown by default) */}
          {deepStrikeUnits.length > 0 && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-[var(--accent-gold)] flex items-center gap-1.5">
                  <Rocket className="w-3.5 h-3.5" /> 可深打單位（Deep Strike）
                </div>
                {nonDeepStrikeUnits.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowOtherReserves((v) => !v)}
                    className="text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] inline-flex items-center gap-1 cursor-pointer font-semibold"
                  >
                    {showOtherReserves ? '收合其他單位' : `其他單位設戰略預備 (${nonDeepStrikeUnits.length})`}
                    {showOtherReserves ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {deepStrikeUnits.map((lu) => renderReserveCard(lu, true))}
              </div>

              {showOtherReserves && nonDeepStrikeUnits.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-2 border-t border-[var(--border-main)]">
                  {nonDeepStrikeUnits.map((lu) => renderReserveCard(lu, false))}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Step 3: Pre-Game Actions (Only rendered if roster has pre-game/hidden units) */}
      {hasStep3Options && (
        <section className="tac-card p-4 space-y-3">
          <div className="text-sm font-black text-[var(--accent-gold)]">
            步驟 3：開局前動作（僅列出本軍表具備之能力）
          </div>

          {hiddenRelevantUnits.length > 0 && (
            <div className="rounded-xl border border-[var(--status-info-border)] bg-[var(--status-info-bg)] p-3 text-xs leading-relaxed">
              <span className="font-black text-[var(--status-info-text)]">潛行單位提醒：</span>
              {hiddenRelevantUnits.map((u) => u.nameZh).join('、')} 在地形內未開火時保有 15&quot; 偵測距離
              {hiddenSetupExtraNote ?? '。'}
            </div>
          )}

          {preGameItems.length > 0 && (
            <div className="space-y-2">
              {preGameItems.map((item) => {
                const checked = battle.preGameCheckedIds.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => togglePreGame(item.id)}
                    className={`w-full touch-btn p-3 rounded-xl border text-left flex items-center gap-3 text-xs transition cursor-pointer ${
                      checked
                        ? 'border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] text-[var(--status-ok-text)] line-through'
                        : 'border-[var(--border-main)] bg-[var(--bg-inset)]'
                    }`}
                  >
                    {checked ? (
                      <CheckSquare className="w-5 h-5 shrink-0" />
                    ) : (
                      <Square className="w-5 h-5 shrink-0" />
                    )}
                    <span className="px-2 py-0.5 rounded-md bg-[var(--accent-cyan-bg)] font-bold text-[var(--accent-cyan)] shrink-0">
                      {item.tag}
                    </span>
                    <span className="font-semibold">{item.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
