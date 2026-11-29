import React, { useMemo } from 'react';
import {
  AlertTriangle,
  CheckSquare,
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
import {
  canUnitDeepStrike,
  CORE_RULES,
  getActiveDetachments,
  getBattleSizeRules,
} from '../../core/builder-engine.ts';
import { getFactionById } from '../../core/faction-registry.ts';
import { formatDetachmentDisplay } from '../../data/tau-terminology.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import type { LiveUnitState } from '../../types/schema.ts';

export const SetupWizardPage: React.FC = () => {
  const { battle, roster, updateBattleWithUndo, completeSetupWizard, setActiveTab } = useAppStore();

  const faction = useMemo(
    () => getFactionById(battle?.factionId ?? roster.factionId),
    [battle?.factionId, roster.factionId]
  );

  if (!battle) {
    return (
      <div className="tac-card p-8 text-center space-y-3">
        <div className="text-base font-bold">尚未載入對戰軍表</div>
        <button
          type="button"
          onClick={() => setActiveTab('builder')}
          className="px-4 py-2 rounded bg-[var(--accent-gold)] text-black font-black text-sm cursor-pointer"
        >
          返回軍表建構器
        </button>
      </div>
    );
  }

  const unitMap = new Map(faction.units.map((u) => [u.id, u]));
  const activeDetachments = getActiveDetachments(roster, faction);
  const dispositions = [
    '標準均衡態勢 (Standard)',
    ...activeDetachments.flatMap((d) => d.unlockedDispositions),
  ];

  const sizeRules = getBattleSizeRules(roster.battleSize);
  const reserves = calculateReservesStatus(battle.liveUnits, sizeRules.pointsLimit);

  const transports = battle.liveUnits.filter((u) => Boolean(unitMap.get(u.unitId)?.transportCapacity));
  const leaders = battle.liveUnits.filter((u) => (unitMap.get(u.unitId)?.leaderTargets?.length ?? 0) > 0);
  const infantryEmbarkable = battle.liveUnits.filter((u) => {
    const ds = unitMap.get(u.unitId);
    return ds?.keywords.includes('INFANTRY') && !ds.keywords.includes('BATTLESUIT');
  });

  // Detect 11th Edition Hidden / Detection Range relevant units
  const hiddenRelevantUnits = battle.liveUnits.filter((lu) => {
    const ds = unitMap.get(lu.unitId);
    if (!ds) return false;
    return (
      lu.unitId === 'tau-stealth' ||
      lu.unitId === 'tau-pathfinders' ||
      lu.unitId === 'tau-ghostkeel' ||
      lu.unitId === 'tau-shadowsun' ||
      lu.unitId === 'tau-firesight' ||
      ds.keywords.includes('STEALTH')
    );
  });
  const hasAdvAcq = battle.selectedDetachmentIds.includes('tau-advanced-acquisition');

  // Extract Pre-Game checklist items (Infiltrators, Scouts, Redeploy enhancements)
  const preGameItems: { id: string; label: string; tag: string }[] = [];
  for (const lu of battle.liveUnits) {
    const ds = unitMap.get(lu.unitId);
    if (ds?.preGameTags?.includes('Infiltrators')) {
      preGameItems.push({
        id: `infil-${lu.instanceId}`,
        label: `${lu.nameZh}：開局滲透部署（距敵軍與敵方部署區 > 8"/9"）`,
        tag: 'Infiltrators',
      });
    }
    if (ds?.preGameTags?.includes('Scouts')) {
      preGameItems.push({
        id: `scout-${lu.instanceId}`,
        label: `${lu.nameZh}：第一回合開始前執行斥候移動`,
        tag: 'Scouts',
      });
    }
    if (lu.enhancementNameZh?.includes('實體圖像投影組件')) {
      preGameItems.push({
        id: `redeploy-${lu.instanceId}`,
        label: `${lu.nameZh}（${lu.enhancementNameZh}）：雙方部署後重部署至多 3 支鈦單位`,
        tag: 'Redeploy',
      });
    }
  }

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

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="tac-card tac-card-accent p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-mono-hud text-[var(--accent-cyan)]">
            MATCH SETUP WIZARD // 開局部署防漏精靈
          </div>
          <h2 className="text-xl font-black mt-0.5">
            {battle.rosterName} — 戰鬥編組宣告與開局檢查
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={completeSetupWizard}
            className="touch-btn px-4 py-2 rounded border border-[var(--accent-cyan)] bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Zap className="w-4 h-4" /> 快速模式（跳過）
          </button>
          <button
            type="button"
            onClick={completeSetupWizard}
            className="touch-btn px-4 py-2 rounded bg-[var(--accent-gold)] text-black font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Play className="w-4 h-4" /> 完成部署進入第 1 回合
          </button>
        </div>
      </div>

      {/* Step 1: Mission, Disposition & First Turn */}
      <section className="tac-card p-4 space-y-3">
        <div className="flex items-center gap-2 text-sm font-black text-[var(--accent-gold)]">
          <Compass className="w-4 h-4" /> 步驟 1：任務包、11 版部隊態勢與先後攻
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <label className="block">
            <span className="text-[var(--text-muted)] block mb-1">對手陣營</span>
            <input
              type="text"
              value={battle.opponentFaction}
              onChange={(e) =>
                updateBattleWithUndo((b) => ({ ...b, opponentFaction: e.target.value }))
              }
              className="tac-input w-full px-2.5 py-2 text-sm"
            />
          </label>
          <label className="block">
            <span className="text-[var(--text-muted)] block mb-1">任務包 Mission Pack</span>
            <select
              value={battle.missionPack}
              title={battle.missionPack}
              onChange={(e) =>
                updateBattleWithUndo((b) => ({ ...b, missionPack: e.target.value }))
              }
              className="tac-input w-full px-2.5 py-2 text-xs sm:text-sm"
            >
              {CORE_RULES.missionPacks.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-[var(--text-muted)] block mb-1">11 版部隊態勢 (Force Disposition)</span>
            <select
              value={battle.forceDisposition}
              onChange={(e) =>
                updateBattleWithUndo((b) => ({ ...b, forceDisposition: e.target.value }))
              }
              className="tac-input w-full px-2.5 py-2 text-sm"
            >
              {dispositions.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>
          <div>
            <span className="text-[var(--text-muted)] block mb-1">先後手順序</span>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { val: true, lbl: '我方先攻' },
                { val: false, lbl: '我方後攻' },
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
                  className={`touch-btn rounded border text-xs font-bold cursor-pointer ${
                    battle.goingFirst === opt.val
                      ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] text-[var(--accent-gold)]'
                      : 'border-[var(--border-main)] text-[var(--text-muted)]'
                  }`}
                >
                  {opt.lbl}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Step 2: Declare Battle Formations (Leader, Transport, Reserves 25%/50%) */}
      <section className="tac-card p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-black text-[var(--accent-cyan)]">
            <Users className="w-4 h-4" /> 步驟 2：戰鬥編組宣告（領袖附掛 / 運輸裝載 / 預備隊檢核）
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-mono-hud">
            <span
              className={`px-2 py-1 rounded border ${
                reserves.strategicExceeded
                  ? 'border-red-500 bg-red-500/15 text-red-400 font-bold'
                  : 'border-[var(--border-main)] bg-[var(--bg-inset)]'
              }`}
            >
              戰略預備隊 (25%): {reserves.strategicPoints}/{reserves.strategicCap} pts
            </span>
            <span
              className={`px-2 py-1 rounded border ${
                reserves.totalExceeded
                  ? 'border-red-500 bg-red-500/15 text-red-400 font-bold'
                  : 'border-[var(--border-main)] bg-[var(--bg-inset)]'
              }`}
            >
              總預備隊 (50%): {reserves.totalReservesPoints}/{reserves.totalReservesCap} pts
            </span>
          </div>
        </div>

        {(reserves.strategicExceeded || reserves.totalExceeded) && (
          <div className="rounded border border-red-500/60 bg-red-500/12 p-2.5 text-xs text-red-400 flex items-center gap-2 font-bold">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            預備隊分數超過 11 版上限（戰略預備隊 25% / 含深打總預備隊 50%）！請調整部署方式。
          </div>
        )}

        {/* Leader Attachments */}
        {leaders.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-bold text-[var(--accent-gold)] flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5" /> 角色領袖附掛（合體顯示於實戰活卡）
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {leaders.map((ldr) => {
                const ds = unitMap.get(ldr.unitId);
                const validTargets = battle.liveUnits.filter(
                  (u) => ds?.leaderTargets?.includes(u.unitId) && u.instanceId !== ldr.instanceId
                );
                return (
                  <div key={ldr.instanceId} className="tac-inset p-2.5 flex items-center justify-between gap-2 text-xs">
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
                );
              })}
            </div>
          </div>
        )}

        {/* Transport Embarking */}
        {transports.length > 0 && infantryEmbarkable.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-bold text-[var(--accent-cyan)] flex items-center gap-1.5">
              <Truck className="w-3.5 h-3.5" /> 運輸載具裝載（例：攻堅小隊進入魔鬼魚運輸艇）
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {infantryEmbarkable.map((inf) => (
                <div key={inf.instanceId} className="tac-inset p-2.5 flex items-center justify-between gap-2 text-xs">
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
                        → 裝載進：{tr.nameZh} (載量 {unitMap.get(tr.unitId)?.transportCapacity})
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Reserves / Deep Strike toggles */}
        <div className="space-y-2">
          <div className="text-xs font-bold text-[var(--text-muted)] flex items-center gap-1.5">
            <Rocket className="w-3.5 h-3.5" /> 指定預備隊 / 深打單位
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {battle.liveUnits.map((lu) => {
              const ds = unitMap.get(lu.unitId);
              const canDeepStrike = canUnitDeepStrike(ds);
              return (
                <div key={lu.instanceId} className="tac-inset p-2.5 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold truncate">{lu.nameZh}</span>
                    <span className="font-mono-hud text-[var(--accent-emerald)]">{lu.points}pts</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        ['board', '戰場部署'],
                        ['strategic-reserves', '戰略預備'],
                        ['deep-strike', '深打'],
                      ] as [LiveUnitState['deploymentStatus'], string][]
                    ).map(([status, lbl]) => (
                      <button
                        key={status}
                        type="button"
                        disabled={status === 'deep-strike' && !canDeepStrike}
                        onClick={() =>
                          updateBattleWithUndo((b) => ({
                            ...b,
                            liveUnits: b.liveUnits.map((u) =>
                              u.instanceId === lu.instanceId ? { ...u, deploymentStatus: status } : u
                            ),
                          }))
                        }
                        className={`py-1 rounded border text-xs font-bold disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer ${
                          lu.deploymentStatus === status
                            ? 'border-[var(--accent-cyan)] bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)]'
                            : 'border-[var(--border-main)] text-[var(--text-muted)]'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Step 3: Pre-Game Checklist + 11e Hidden / Detection Range Alert */}
      <section className="tac-card p-4 space-y-3">
        <div className="text-sm font-black text-[var(--accent-gold)]">
          步驟 3：開局前動作與第 11 版「隱藏 (Hidden)／偵測距離」提醒
        </div>

        {/* 11th Edition Hidden / Detection Range Reminder Card */}
        <div className="rounded-lg border border-[var(--accent-cyan)]/60 bg-[var(--accent-cyan-bg)] p-3.5 space-y-1.5 text-sm">
          <div className="font-black text-[var(--accent-cyan)]">
            👁 第 11 版「隱藏 (Hidden)」與偵測距離關鍵提醒
          </div>
          <p className="text-xs sm:text-sm leading-relaxed">
            步兵進入輕型／密集地形（Light／Dense）且尚未遠程開火時即處於 <b>隱藏（Hidden）</b> 狀態，敵方必須拉近至 <b>15&quot; 偵測距離</b>內才能看見（隔著密集地形臥倒 Gone to Ground 更縮減至 <b>12&quot;</b>）！
          </p>
          {hiddenRelevantUnits.length > 0 && (
            <div className="text-xs font-bold text-[var(--accent-gold)]">
              本軍表重點單位：{hiddenRelevantUnits.map((u) => u.nameZh).join('、')}
              {hasAdvAcq && `（已啟用${formatDetachmentDisplay('tau-advanced-acquisition')}：探路者與隱形戰鬥服射擊不破隱！）`}
            </div>
          )}
        </div>
        {preGameItems.length === 0 ? (
          <div className="text-xs text-[var(--text-muted)]">目前軍表沒有滲透、斥候或重部署單位。</div>
        ) : (
          <div className="space-y-2">
            {preGameItems.map((item) => {
              const checked = battle.preGameCheckedIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => togglePreGame(item.id)}
                  className={`w-full touch-btn p-3 rounded border text-left flex items-center gap-3 text-xs transition cursor-pointer ${
                    checked
                      ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-400 line-through'
                      : 'border-[var(--border-main)] bg-[var(--bg-inset)]'
                  }`}
                >
                  {checked ? <CheckSquare className="w-5 h-5 shrink-0" /> : <Square className="w-5 h-5 shrink-0" />}
                  <span className="px-1.5 py-0.5 rounded bg-black/25 font-mono-hud font-bold text-[var(--accent-cyan)]">
                    {item.tag}
                  </span>
                  <span className="font-semibold">{item.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
