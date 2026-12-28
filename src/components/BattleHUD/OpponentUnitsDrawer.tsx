import React, { useEffect, useMemo, useState } from 'react';
import { useBackStep } from '../../core/use-back-step.ts';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  Minus,
  Plus,
  RotateCcw,
  Shield,
  Skull,
  Upload,
  X,
} from 'lucide-react';
import { getFactionConfig } from '../../core/faction-registry.ts';
import { applyEnhancementStats, findEnhancement } from '../../core/enhancement-stats.ts';
import { getEnhancementView } from '../../core/enhancement-view.ts';
import { EnhancementNote } from '../common/EnhancementNote.tsx';
import { getOpponentLiveUnits, QUICK_TARGET_NAME_MAX, QUICK_TARGET_TEMPLATES, quickTargetSpec } from '../../core/quick-targets.ts';
import { decodeRosterShareCode } from '../../core/rosz-parser.ts';
import { nameImportedRoster } from '../../core/ready-rosters.ts';
import { resolveUnitLoadout } from '../../core/wargear-engine.ts';
import { FORCE_DISPOSITION_MAP } from '../../data/mission-deck-11e.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import type { ActiveBattleState, ArmyRoster } from '../../types/schema.ts';

interface OpponentUnitsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  battle: ActiveBattleState;
  onAdjustOpponentWounds: (instanceId: string, delta: number) => void;
  onAttachOpponentRoster: (roster: ArmyRoster) => void;
  onNotify: (msg: string, kind?: 'info' | 'success' | 'warn' | 'error') => void;
}

export const OpponentUnitsDrawer: React.FC<OpponentUnitsDrawerProps> = ({
  isOpen,
  onClose,
  battle,
  onAdjustOpponentWounds,
  onAttachOpponentRoster,
  onNotify,
}) => {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [codeInput, setCodeInput] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [showImportBox, setShowImportBox] = useState(false);
  const { addQuickTarget, renameQuickTarget, removeQuickTarget } = useAppStore();

  const view: 'A' | 'B' = battle.viewingPlayer ?? 'A';
  const oppKey: 'A' | 'B' = view === 'A' ? 'B' : 'A';
  const oppSlot = battle.players?.[oppKey] ?? null;

  const oppConfig = useMemo(
    () => (oppSlot ? getFactionConfig(oppSlot.factionId) : null),
    [oppSlot]
  );

  useBackStep(isOpen, onClose);
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleImportCode = () => {
    setImportError(null);
    try {
      const parsed = nameImportedRoster(decodeRosterShareCode(codeInput));
      onAttachOpponentRoster(parsed);
      setCodeInput('');
      setShowImportBox(false);
      const cfg = getFactionConfig(parsed.factionId);
      onNotify(`已載入對手軍表：${cfg.nameZh}「${parsed.name}」（${parsed.units.length} 隊）`, 'success');
    } catch (err) {
      setImportError(err instanceof Error ? err.message : '軍表代碼解析失敗');
    }
  };

  const toggleExpand = (id: string) =>
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));

  const oppFaction = oppConfig?.baseline;
  const unitMap = oppFaction
    ? new Map(oppFaction.units.map((u) => [u.id, u]))
    : new Map();
  const rosterUnitMap = oppSlot
    ? new Map(oppSlot.rosterSnapshot.units.map((ru) => [ru.instanceId, ru]))
    : new Map();
  const oppDetachments = oppFaction && oppSlot
    ? oppFaction.detachments.filter((d) => oppSlot.selectedDetachmentIds.includes(d.id))
    : [];
  const oppDispMeta = oppSlot?.disposition ? FORCE_DISPOSITION_MAP[oppSlot.disposition] : null;
  const oppUnits = getOpponentLiveUnits(battle);
  const survivingCount = oppUnits.filter((u) => u.deploymentStatus !== 'destroyed').length;

  const importBox = (!oppSlot || showImportBox) && (
    <div className="tac-card p-3.5 space-y-2.5 border-[var(--accent-cyan)]/40">
      <div className="text-xs font-black text-[var(--accent-cyan)] flex items-center gap-1.5">
        <Upload className="w-3.5 h-3.5" />
        貼上對手軍表代碼（40K11E:...）
      </div>
      <p className="text-[11px] text-[var(--text-muted)]">
        請對手於「軍表建構」點擊「複製軍表代碼」傳給你，貼上後即可隨時查閱對手全軍 T / Sv / InSv / W 與武器數值並標記扣血。
      </p>
      <textarea
        value={codeInput}
        onChange={(e) => {
          setCodeInput(e.target.value);
          setImportError(null);
        }}
        rows={3}
        placeholder="貼上 40K11E:... 代碼"
        className="w-full tac-input p-2.5 text-xs font-mono-hud"
      />
      {importError && (
        <div className="text-xs text-red-400 font-bold">{importError}</div>
      )}
      <button
        type="button"
        onClick={handleImportCode}
        disabled={!codeInput.trim()}
        className="w-full min-h-[44px] rounded-xl bg-[var(--accent-cyan)] text-[var(--bg-page)] font-black text-xs disabled:opacity-40 cursor-pointer"
      >
        匯入對手軍表
      </button>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="對手部隊活卡"
      data-toast-below
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl h-full pt-[var(--safe-top)] bg-[var(--bg-page)] border-l border-[var(--border-strong)] flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-[var(--border-main)] bg-[var(--bg-surface)] flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Eye className="w-4 h-4 text-[var(--accent-cyan)] shrink-0" />
              <h2 className="text-sm font-black text-[var(--text-main)] truncate">
                對手部隊活卡（{oppKey === 'B' ? '玩家 B' : '玩家 A'}）
              </h2>
            </div>
            {oppSlot ? (
              <div className="text-xs text-[var(--text-muted)] break-words mt-0.5">
                {oppSlot.rosterName.startsWith(oppSlot.factionNameZh)
                  ? oppSlot.rosterName
                  : `${oppSlot.factionNameZh} · ${oppSlot.rosterName}`}{' '}
                · 存活{' '}
                <b className="text-[var(--text-main)] font-mono-hud">
                  {survivingCount}/{oppSlot.liveUnits.length}
                </b>{' '}
                隊
              </div>
            ) : (
              <div className="text-xs text-[var(--text-muted)] mt-0.5">
                {oppUnits.length > 0 ? `常見目標・存活 ${survivingCount}/${oppUnits.length} 隊` : '尚未載入對手軍表代碼'}
              </div>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {oppSlot && (
              <button
                type="button"
                onClick={() => setShowImportBox((v) => !v)}
                className="min-h-[44px] px-2.5 py-1 rounded-lg border border-[var(--border-main)] bg-[var(--bg-inset)] text-[11px] font-bold text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
              >
                更換代碼
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="關閉對手部隊活卡"
              className="w-[44px] h-[44px] shrink-0 rounded-lg border border-[var(--border-main)] bg-[var(--bg-inset)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {!oppSlot && oppUnits.length > 0 ? null : importBox}

          {/* Opponent Detachment & Disposition Summary */}
          {oppSlot && (
            <div className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-surface)] p-3 space-y-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="px-2 py-0.5 rounded-md bg-[var(--accent-gold-bg)] text-[var(--accent-gold)] text-[11px] font-black">
                  {oppSlot.factionNameZh}
                </span>
                {oppDispMeta && (
                  <span
                    className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${oppDispMeta.badgeClass}`}
                  >
                    方針：{oppDispMeta.nameZh} ({oppDispMeta.nameEn})
                  </span>
                )}
              </div>
              {oppDetachments.length > 0 && (
                <div className="space-y-1 pt-1">
                  {oppDetachments.map((d) => (
                    <div key={d.id} className="text-[11px] text-[var(--text-muted)]">
                      <b className="text-[var(--text-main)]">
                        {d.nameZh ?? d.nameEn}
                      </b>
                      （{d.dpCost} DP）：{d.ruleTextZh ?? d.ruleText}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Opponent Live Unit Cards */}
          {oppUnits.map((lu) => {
              const ds = unitMap.get(lu.unitId);
              const ru = rosterUnitMap.get(lu.instanceId);
              const loadout = ds && ru && oppSlot ? resolveUnitLoadout(ds, ru, oppSlot.factionId) : null;
              const stats = ds
                ? applyEnhancementStats(
                    { m: ds.stats.m, w: lu.woundsPerModel, invuln: loadout?.effectiveInvuln ?? ds.stats.invuln },
                    ds.stats,
                    oppFaction ? findEnhancement(oppFaction, lu.enhancementId) : undefined
                  )
                : null;
              const isDead = lu.deploymentStatus === 'destroyed';
              const isExpanded = Boolean(expandedIds[lu.instanceId]);
              const totalRemW = isDead
                ? 0
                : (lu.currentModels - 1) * lu.woundsPerModel + lu.currentModelWounds;

              return (
                <div
                  key={lu.instanceId}
                  className={`rounded-xl border p-3 transition space-y-2 ${
                    isDead
                      ? 'border-red-500/30 bg-red-500/5 opacity-60'
                      : 'border-[var(--border-main)] bg-[var(--bg-surface)]'
                  }`}
                >
                  {/* Top Row: Name + Model/Wound Tracker */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {lu.quickTarget ? (
                          <input
                            key={lu.nameZh}
                            aria-label={`改名：${lu.nameZh}`}
                            defaultValue={lu.nameZh}
                            maxLength={QUICK_TARGET_NAME_MAX}
                            onBlur={(e) => {
                              if (!e.target.value.trim()) e.target.value = lu.nameZh;
                              renameQuickTarget(lu.instanceId, e.target.value);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') e.currentTarget.blur();
                            }}
                            className={`w-full min-h-[44px] bg-transparent border-b border-dashed border-[var(--border-strong)] text-sm font-black ${
                              isDead ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-main)]'
                            }`}
                          />
                        ) : (
                          <span
                            className={`font-black text-sm ${
                              isDead ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-main)]'
                            }`}
                          >
                            {lu.nameZh}
                          </span>
                        )}
                        {lu.isWarlord && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[11px] font-black">
                            戰帥
                          </span>
                        )}
                        {lu.enhancementNameZh && (
                          <span className="px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 text-[11px] font-bold">
                            強化：{lu.enhancementNameZh}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] font-mono-hud">
                        {lu.nameEn && `${lu.nameEn} · `}模型 {lu.currentModels}/{lu.maxModels} · 總血 {totalRemW}/
                        {lu.totalMaxWounds}W
                      </div>
                    </div>

                    {/* Quick Wound Controls */}
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onAdjustOpponentWounds(lu.instanceId, -1)}
                        disabled={isDead}
                        aria-label={`${lu.nameZh} 扣 1 傷`}
                        className="w-[44px] h-[44px] rounded-lg border border-red-400/50 bg-red-500/15 text-red-300 hover:bg-red-500/25 disabled:opacity-35 flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onAdjustOpponentWounds(lu.instanceId, 1)}
                        aria-label={`${lu.nameZh} 回復 1 傷`}
                        className="w-[44px] h-[44px] rounded-lg border border-emerald-400/50 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      {!isDead ? (
                        <button
                          type="button"
                          onClick={() => onAdjustOpponentWounds(lu.instanceId, -totalRemW)}
                          aria-label={`標記 ${lu.nameZh} 陣亡`}
                          title="標記整隊陣亡"
                          className="w-[44px] h-[44px] rounded-lg border border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)] hover:text-red-400 hover:border-red-400/50 flex items-center justify-center cursor-pointer"
                        >
                          <Skull className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onAdjustOpponentWounds(lu.instanceId, lu.totalMaxWounds)}
                          aria-label={`復原 ${lu.nameZh}`}
                          title="復原至滿血"
                          className="w-[44px] h-[44px] rounded-lg border border-emerald-400/40 bg-emerald-500/10 text-emerald-300 flex items-center justify-center cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {lu.quickTarget && (
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold font-mono-hud">
                        T{lu.quickTarget.toughness}・Sv {lu.quickTarget.save}
                        {lu.quickTarget.invuln && `・InSv ${lu.quickTarget.invuln}`}・W{lu.woundsPerModel}
                      </span>
                      <button
                        type="button"
                        aria-label={`移除 ${lu.nameZh}`}
                        onClick={() => removeQuickTarget(lu.instanceId)}
                        className="min-h-[44px] px-2 text-[var(--text-muted)] underline underline-offset-4 cursor-pointer"
                      >
                        移除
                      </button>
                    </div>
                  )}

                  {/* Core Defensive Stats Bar (T / Sv / InSv / W) */}
                  {ds && stats && (
                    <div className="grid grid-cols-7 gap-1 text-center font-mono-hud text-[11px]">
                      {[
                        ['M', stats.m],
                        ['T', String(stats.t)],
                        ['Sv', stats.sv],
                        ['InSv', stats.invuln ?? '-'],
                        ['W', String(lu.woundsPerModel)],
                        ['Ld', ds.stats.ld],
                        ['OC', String(stats.oc)],
                      ].map(([lbl, val]) => (
                        <div
                          key={lbl}
                          className={`rounded-md py-1 border ${
                            lbl === 'T' || lbl === 'Sv' || lbl === 'InSv' || lbl === 'W'
                              ? 'border-[var(--accent-gold)]/35 bg-[var(--bg-inset)]'
                              : 'border-[var(--border-main)] bg-[var(--bg-inset)]/60'
                          }`}
                        >
                          <div className="text-[11px] text-[var(--text-muted)] leading-none">{lbl}</div>
                          <div className="font-black text-[var(--text-main)] mt-0.5">{val}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Expandable Weapons & Abilities */}
                  {ds && (
                    <div>
                      <button
                        type="button"
                        onClick={() => toggleExpand(lu.instanceId)}
                        className="w-full py-1 text-[11px] font-bold text-[var(--accent-cyan)] inline-flex items-center justify-between cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-1">
                          <Shield className="w-3 h-3" />
                          武器與單位技能（{(loadout?.rangedWeapons.length ?? ds.rangedWeapons.length) + (loadout?.meleeWeapons.length ?? ds.meleeWeapons.length)} 種武器）
                        </span>
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>

                      {isExpanded && (
                        <div className="mt-2 space-y-2 border-t border-[var(--border-main)] pt-2">
                          <EnhancementNote view={oppFaction ? getEnhancementView(oppFaction, ds, lu.enhancementId) : null} />
                          {/* Weapons Table */}
                          <div className="overflow-x-auto">
                            <table className="w-full text-[11px] font-mono-hud">
                              <thead>
                                <tr className="text-[var(--text-muted)] border-b border-[var(--border-main)]">
                                  <th className="text-left py-1 pr-2">武器</th>
                                  <th className="px-1">射程</th>
                                  <th className="px-1">A</th>
                                  <th className="px-1">BS/WS</th>
                                  <th className="px-1">S</th>
                                  <th className="px-1">AP</th>
                                  <th className="px-1">D</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[var(--border-main)]/50">
                                {[
                                  ...(loadout?.rangedWeapons ?? ds.rangedWeapons.map((w: any) => ({ weapon: w, count: 1 }))),
                                  ...(loadout?.meleeWeapons ?? ds.meleeWeapons.map((w: any) => ({ weapon: w, count: 1 }))),
                                ].map((entry: any, idx: number) => {
                                  const w = entry.weapon;
                                  const cnt = entry.count;
                                  return (
                                    <tr key={`${w.id}-${idx}`}>
                                      <td className="py-1 pr-2 text-left font-sans">
                                        <span className="font-bold text-[var(--text-main)]">
                                          {w.nameZh ?? w.nameEn}
                                        </span>
                                        {cnt > 1 && (
                                          <span className="ml-1 text-[11px] text-[var(--accent-gold)]">
                                            ×{cnt}
                                          </span>
                                        )}
                                        {w.keywords?.length > 0 && (
                                          <div className="text-[11px] text-[var(--accent-cyan)]">
                                            [{w.keywords.join(', ')}]
                                          </div>
                                        )}
                                      </td>
                                      <td className="text-center px-1">{w.range}</td>
                                      <td className="text-center px-1">{w.attacks}</td>
                                      <td className="text-center px-1">{w.skill}</td>
                                      <td className="text-center px-1">{w.strength}</td>
                                      <td className="text-center px-1">{w.ap}</td>
                                      <td className="text-center px-1">{w.damage}</td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>

                          {/* Abilities */}
                          {ds.abilities.length > 0 && (
                            <div className="space-y-1">
                              {ds.abilities.map((ab: any) => (
                                <div
                                  key={ab.id}
                                  className="text-[11px] rounded-lg bg-[var(--bg-inset)] px-2.5 py-1.5 text-[var(--text-muted)]"
                                >
                                  <b className="text-[var(--text-main)]">
                                    {ab.nameZh ?? ab.nameEn}：
                                  </b>
                                  {ab.textZh ?? ab.textEn}
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Keywords */}
                          <div className="text-[11px] font-mono-hud text-[var(--text-muted)]">
                            關鍵字：{ds.keywords.join(' · ')}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

          {!oppSlot && (
            <section data-testid="quick-targets" className="tac-card p-3.5 space-y-2.5">
              <h3 className="text-sm font-black">
                {oppUnits.length > 0 ? '再加一個常見目標' : '對手沒用本 App？3 秒加入常見目標'}
              </h3>
              <div className="grid grid-cols-2 gap-2">
                {QUICK_TARGET_TEMPLATES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    data-testid={`quick-target-${t.id}`}
                    onClick={() => addQuickTarget(t.id)}
                    className="min-h-[56px] px-2.5 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] text-left text-xs font-black cursor-pointer hover:border-[var(--faction-primary)] transition"
                  >
                    + {t.nameZh}
                    <span className="block text-[11px] font-bold text-[var(--text-muted)]">{quickTargetSpec(t)}</span>
                  </button>
                ))}
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                這是概略數值，不是任何陣營的官方資料。加入後可以改名、扣血，擲骰時也能選它當目標。
              </p>
            </section>
          )}
          {!oppSlot && oppUnits.length > 0 && importBox}
        </div>
      </div>
    </div>
  );
};
