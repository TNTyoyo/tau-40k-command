import React, { useMemo, useState } from 'react';
import { Crosshair, Eye, Sparkles, Trash2 } from 'lucide-react';
import { getFactionById } from '../../core/faction-registry.ts';
import { synthesizeUnitWithDrones } from './drone-engine.ts';
import { useAppStore } from '../../store/useAppStore.ts';

/**
 * T'au Empire Exclusive Plugin: For the Greater Good (FTGG) Command Widget
 * Auto-expands during Shooting Phase to pair Observer -> Spotted Enemy Targets
 * and compute live Guided BS improvement + Markerlight [Ignores Cover] + Mont'ka / Kauyon buffs.
 */
export const FtggWidget: React.FC = () => {
  const { battle, roster, addFtggSpot, removeFtggSpot, clearFtggState } = useAppStore();
  const [selectedObserverId, setSelectedObserverId] = useState('');
  const [enemyName, setEnemyName] = useState('');

  const faction = useMemo(
    () => getFactionById(battle?.factionId ?? roster.factionId),
    [battle?.factionId, roster.factionId]
  );

  if (!battle || battle.factionId !== 'tau') return null;

  const unitMap = new Map(faction.units.map((u) => [u.id, u]));
  const rosterUnitMap = new Map(roster.units.map((ru) => [ru.instanceId, ru]));

  // Eligible observers: on board, not destroyed, not Battle-shocked, not Fortification
  const eligibleObservers = battle.liveUnits
    .filter(
      (lu) =>
        lu.deploymentStatus === 'board' &&
        !lu.isBattleShocked &&
        !lu.isFortification &&
        !lu.attachedToInstanceId
    )
    .map((lu) => {
      const ds = unitMap.get(lu.unitId);
      const ru = rosterUnitMap.get(lu.instanceId);
      const synth = ds ? synthesizeUnitWithDrones(ds, ru?.selectedDrones ?? []) : null;
      const hasMarkerlight = synth?.effectiveKeywords.includes('MARKERLIGHT') ?? false;
      const isStealth = lu.unitId === 'tau-stealth';
      const isPathfinder = lu.unitId === 'tau-pathfinders';
      return { lu, hasMarkerlight, isStealth, isPathfinder };
    })
    // Prioritize MARKERLIGHT & Stealth/Pathfinder observers
    .sort((a, b) => Number(b.hasMarkerlight) - Number(a.hasMarkerlight));

  const activeDetIds = battle.selectedDetachmentIds;
  const montkaActive = activeDetIds.includes('tau-montka') && battle.round <= 3;
  const kauyonActive = activeDetIds.includes('tau-kauyon') && battle.round >= 3;
  const hasEarlyKauyon = battle.liveUnits.some((u) => u.enhancementNameZh?.includes('考雍楷模')) && battle.round >= 2;

  const chosenObs = eligibleObservers.find((o) => o.lu.instanceId === selectedObserverId) ?? eligibleObservers[0];

  const handleAddSpot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chosenObs) return;
    addFtggSpot(
      chosenObs.lu.instanceId,
      enemyName.trim() || `標記目標 #${battle.ftgg.spottedTargets.length + 1}`,
      chosenObs.hasMarkerlight
    );
    setEnemyName('');
  };

  return (
    <div className="tac-card tac-card-accent p-4 space-y-3 border-[var(--accent-cyan)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-main)] pb-2">
        <div className="flex items-center gap-2">
          <Crosshair className="w-5 h-5 text-[var(--accent-cyan)]" />
          <div>
            <div className="font-hud text-sm font-black uppercase tracking-wider text-[var(--accent-cyan)]">
              為了上上善道 // FTGG 觀測指揮面板（第 {battle.round} 回合射擊階段）
            </div>
            <div className="text-xs text-[var(--text-muted)]">
              已自動排除戰鬥震懾與要塞單位；優先置頂標記光束 [MARKERLIGHT] 觀測者
            </div>
          </div>
        </div>
        {battle.ftgg.spottedTargets.length > 0 && (
          <button
            type="button"
            onClick={clearFtggState}
            className="text-xs px-2.5 py-1 rounded border border-[var(--border-main)] text-[var(--text-muted)] hover:text-red-400 cursor-pointer"
          >
            清除本階段標記
          </button>
        )}
      </div>

      {/* Active Detachment Round-Triggered Buff Badges */}
      <div className="flex flex-wrap gap-1.5 text-xs">
        <span className="px-2 py-0.5 rounded bg-[var(--accent-cyan-bg)] border border-[var(--accent-cyan)]/50 text-[var(--accent-cyan)] font-bold">
          基礎引導效果：BS 改善 1
        </span>
        {montkaActive && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--accent-gold-bg)] border border-[var(--accent-gold)] text-[var(--accent-gold)] font-bold">
            <Sparkles className="w-3 h-3" /> 蒙特卡 R1–3 生效：[突擊] ＋ 引導 [致命命中]
          </span>
        )}
        {kauyonActive && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--accent-gold-bg)] border border-[var(--accent-gold)] text-[var(--accent-gold)] font-bold">
            <Sparkles className="w-3 h-3" /> 考雍 R3–5 生效：[連擊 1] ＋ 引導無視所有 BS/命中修正！
          </span>
        )}
        {!kauyonActive && hasEarlyKauyon && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400 text-amber-300 font-bold">
            <Sparkles className="w-3 h-3" /> 考雍楷模 R2 提前啟動（所領單位耐心獵手生效）
          </span>
        )}
      </div>

      {/* Observer -> Spotted Form */}
      <form onSubmit={handleAddSpot} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
        <select
          value={chosenObs?.lu.instanceId ?? ''}
          onChange={(e) => setSelectedObserverId(e.target.value)}
          className="sm:col-span-5 tac-input px-2.5 py-2 text-xs font-bold"
        >
          {eligibleObservers.map(({ lu, hasMarkerlight, isStealth, isPathfinder }) => (
            <option key={lu.instanceId} value={lu.instanceId}>
              {hasMarkerlight ? '★ [MARKERLIGHT] ' : ''}
              {lu.nameZh}
              {isStealth ? ' (重擲命中/致傷1)' : isPathfinder ? ' (可標記2次)' : ''}
            </option>
          ))}
        </select>

        <input
          type="text"
          value={enemyName}
          onChange={(e) => setEnemyName(e.target.value)}
          placeholder="輸入敵方被標記目標（例：敵方無畏機甲）..."
          className="sm:col-span-5 tac-input px-3 py-2 text-xs"
        />

        <button
          type="submit"
          className="sm:col-span-2 touch-btn rounded bg-[var(--accent-cyan)] text-black font-black text-xs hover:brightness-110 transition cursor-pointer inline-flex items-center justify-center gap-1"
        >
          <Eye className="w-4 h-4" /> 標記目標
        </button>
      </form>

      {/* Active Spotted Targets */}
      {battle.ftgg.spottedTargets.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
          {battle.ftgg.spottedTargets.map((sp) => (
            <div
              key={sp.id}
              className="tac-inset p-2.5 flex items-center justify-between gap-2 border-[var(--accent-cyan)]/50"
            >
              <div className="min-w-0">
                <div className="text-xs font-black text-[var(--accent-gold)] truncate">
                  🎯 {sp.enemyName}
                </div>
                <div className="text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-1.5 mt-0.5">
                  <span>觀測者：{sp.observerNameZh}</span>
                  {sp.hasMarkerlight && (
                    <span className="px-1.5 py-0.5 rounded bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] font-bold text-xs">
                      [無視掩體]
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => removeFtggSpot(sp.id)}
                className="p-1.5 rounded text-[var(--text-muted)] hover:text-red-400 cursor-pointer"
                aria-label="移除標記"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
