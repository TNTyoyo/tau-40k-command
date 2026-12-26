import React, { useState } from 'react';
import { BookOpen, Map as MapIcon, Shield, Users } from 'lucide-react';
import { getRelevantStratagems } from '../../core/battle-engine.ts';
import { getFactionConfig } from '../../core/faction-registry.ts';
import { RuleText } from '../../core/glossary-parser.tsx';
import { getSaveLabels } from '../../core/save-labels.ts';
import { getSideLabels } from '../../core/side-labels.ts';
import { filterTaughtStratagems, getTeachingStages } from '../../core/teaching-stages.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import type { ActiveBattleState, ArmyRoster, LiveUnitState } from '../../types/schema.ts';
import { LookupSheet, UnitInfoBody } from '../common/UnitInfoSheet.tsx';
import { OpponentUnitsDrawer } from './OpponentUnitsDrawer.tsx';
import { enhancementLineZh, getEnhancementView } from '../../core/enhancement-view.ts';
import { withStratagemBlocks } from '../../core/reaction-bar.ts';
import { UnitWoundPanel } from './UnitWoundPanel.tsx';

type LookupId = 'mine' | 'opponent' | 'stratagems';

const UnitList: React.FC<{ units: LiveUnitState[]; roster: ArmyRoster; factionId: string }> = ({
  units,
  roster,
  factionId,
}) => {
  const { baseline } = getFactionConfig(factionId);
  const datasheets = baseline.units;
  const saves = getSaveLabels(units, roster, factionId);
  return (
    <div className="space-y-2">
      {units.map((u) => {
        const ds = datasheets.find((d) => d.id === u.unitId);
        const dead = u.currentModels <= 0 || u.deploymentStatus === 'destroyed';
        const rosterUnit = roster.units.find((r) => r.instanceId === u.instanceId);
        const enhancement = getEnhancementView(baseline, ds, rosterUnit?.enhancementId ?? u.enhancementId);
        return (
          <details key={u.instanceId} className="rounded-xl border border-[var(--border-main)]">
            <summary className="min-h-[48px] px-3 py-2.5 flex items-center justify-between gap-2 cursor-pointer">
              <span className={`text-sm font-bold ${dead ? 'line-through opacity-60' : ''}`}>
                {u.nameZh}
                {!dead && saves[u.instanceId] && (
                  <span className="block text-xs font-normal text-[var(--text-muted)]">{saves[u.instanceId]}</span>
                )}
                {!dead && enhancement && (
                  <span
                    data-testid="unit-enhancement-line"
                    className={`block text-xs ${enhancement.chosen ? 'text-[var(--accent-gold)]' : 'font-normal text-[var(--text-muted)]'}`}
                  >
                    {enhancementLineZh(enhancement)}
                  </span>
                )}
                {!dead && u.isBattleShocked && <span className="block text-xs text-red-500">震懾中：OC 變成「-」，不能佔據點</span>}
              </span>
              <span className="text-xs text-[var(--text-muted)] text-right shrink-0">
                {dead
                  ? '已陣亡'
                  : u.maxModels > 1
                    ? `剩 ${u.currentModels}/${u.maxModels} 模`
                    : `剩 ${u.currentModelWounds}/${u.woundsPerModel} 血`}{' '}
                ▾
                {!dead && u.maxModels > 1 && u.woundsPerModel > 1 && u.currentModelWounds < u.woundsPerModel && (
                  <span className="block">受傷模型 {u.currentModelWounds}/{u.woundsPerModel} 血</span>
                )}
              </span>
            </summary>
            {ds && (
              <div className="p-3 border-t border-[var(--border-main)]">
                <UnitInfoBody
                  unit={ds}
                  rosterUnit={rosterUnit}
                  factionId={factionId}
                />
              </div>
            )}
          </details>
        );
      })}
    </div>
  );
};

const StratagemList: React.FC<{ battle: ActiveBattleState; factionId: string }> = ({ battle, factionId }) => {
  const castStratagem = useAppStore((s) => s.castStratagem);
  const showToast = useAppStore((s) => s.showToast);
  const { baseline } = getFactionConfig(factionId);
  const strats = withStratagemBlocks(battle, baseline, filterTaughtStratagems(battle, getRelevantStratagems(battle, baseline)));
  if (strats.length === 0) {
    return <p className="text-sm text-[var(--text-muted)]">這個階段沒有你能用的計謀。</p>;
  }
  return (
    <div className="space-y-2">
      {strats.map(({ strat: st, blockedZh }) => (
        <details key={st.id} className="rounded-xl border border-[var(--border-main)]">
          <summary className="min-h-[48px] px-3 py-2.5 flex items-center justify-between gap-2 cursor-pointer">
            <span className="text-sm font-bold">
              {st.nameZh ?? st.nameEn}
              <span className="block text-xs font-normal text-[var(--text-muted)]">{st.nameEn}</span>
              {blockedZh && (
                <span data-testid="stratagem-blocked" className="block text-xs text-[var(--status-warn-text)]">
                  現在不能用：{blockedZh}
                </span>
              )}
              <span data-testid="stratagem-effect" className="block pt-1 text-xs font-normal leading-relaxed line-clamp-2">
                {st.effectZh ?? st.effectEn}
              </span>
            </span>
            <span className="text-xs font-bold shrink-0">{st.cp} CP ▾</span>
          </summary>
          <div className="p-3 border-t border-[var(--border-main)] space-y-2 text-sm leading-relaxed">
            <p><b>何時：</b><RuleText text={st.whenZh ?? st.whenEn} /></p>
            <p><b>對誰：</b><RuleText text={st.targetZh ?? st.targetEn} /></p>
            <p><b>效果：</b><RuleText text={st.effectZh ?? st.effectEn} /></p>
            <button
              type="button"
              disabled={Boolean(blockedZh)}
              onClick={() => {
                const res = castStratagem(st);
                showToast(
                  res.ok ? `已使用「${st.nameZh ?? st.nameEn}」，花 ${st.cp} CP` : (res.error ?? '現在不能使用'),
                  res.ok ? 'success' : 'warn'
                );
              }}
              className="w-full min-h-[44px] rounded-xl border border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--faction-text)] font-black cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {blockedZh ?? `使用，花 ${st.cp} CP`}
            </button>
          </div>
        </details>
      ))}
    </div>
  );
};

/** Look things up at any step of guided mode without leaving it. */
export const BattleLookupRow: React.FC<{
  battle: ActiveBattleState;
  roster: ArmyRoster;
  onOpenMap?: () => void;
}> = ({ battle, roster, onOpenMap }) => {
  const [open, setOpen] = useState<LookupId | null>(null);
  const adjustOpponentUnitWounds = useAppStore((s) => s.adjustOpponentUnitWounds);
  const adjustUnitWounds = useAppStore((s) => s.adjustUnitWounds);
  const attachOpponentRosterMidBattle = useAppStore((s) => s.attachOpponentRosterMidBattle);
  const showToast = useAppStore((s) => s.showToast);
  const close = () => setOpen(null);
  const side = getSideLabels(battle);
  const isSinglePhone = side.mine !== '我方';
  const oppSlot = battle.players?.[(battle.viewingPlayer ?? 'A') === 'A' ? 'B' : 'A'];

  const items: { id: string; label: string; icon: typeof Users; run: () => void }[] = [
    { id: 'mine', label: isSinglePhone ? side.mine : '我的部隊', icon: Users, run: () => setOpen('mine') },
    { id: 'opponent', label: side.opponent, icon: Shield, run: () => setOpen('opponent') },
    ...(onOpenMap ? [{ id: 'map', label: '地圖', icon: MapIcon, run: onOpenMap }] : []),
    ...(!getTeachingStages(battle).cp
      ? []
      : [{ id: 'stratagems', label: '計謀', icon: BookOpen, run: () => setOpen('stratagems') }]),
  ];

  return (
    <>
      <div className="flex gap-1.5" data-testid="guided-lookup-row">
        {items.map(({ id, label, icon: Icon, run }) => (
          <button
            key={id}
            type="button"
            data-testid={`guided-lookup-${id}`}
            onClick={run}
            className="flex-1 min-h-[44px] rounded-xl bg-[var(--bg-inset)] text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Icon className="w-3.5 h-3.5 text-[var(--faction-text)]" />
            {label}
          </button>
        ))}
      </div>

      {open === 'mine' && (
        <LookupSheet title={isSinglePhone ? `${side.mine}的部隊` : '我的部隊'} subtitle="點單位看數值、武器和能力" testId="lookup-mine" onClose={close}>
          <div className="space-y-2">
            {battle.liveUnits.length > 0 && (
              <UnitWoundPanel
                testId="lookup-my-wounds"
                title={`${side.mine}被打傷了，記錄扣血`}
                units={battle.liveUnits.filter((u) => !u.embarkedInInstanceId)}
                saves={getSaveLabels(battle.liveUnits, roster, battle.factionId)}
                onAdjust={adjustUnitWounds}
              />
            )}
            <UnitList units={battle.liveUnits} roster={roster} factionId={battle.factionId} />
          </div>
        </LookupSheet>
      )}
      {open === 'opponent' && oppSlot && (
        <LookupSheet
          title={`${side.opponent}的部隊`}
          subtitle={`${oppSlot.factionNameZh}・點單位看數值、武器和能力`}
          testId="lookup-opponent"
          onClose={close}
        >
          <div className="space-y-2">
            <UnitWoundPanel
              testId="lookup-opp-wounds"
              title={`記錄${side.opponent}扣血`}
              units={oppSlot.liveUnits.filter((u) => !u.embarkedInInstanceId)}
              saves={getSaveLabels(oppSlot.liveUnits, oppSlot.rosterSnapshot, oppSlot.factionId)}
              onAdjust={adjustOpponentUnitWounds}
            />
            <UnitList units={oppSlot.liveUnits} roster={oppSlot.rosterSnapshot} factionId={oppSlot.factionId} />
          </div>
        </LookupSheet>
      )}
      {!oppSlot && (
        <OpponentUnitsDrawer
          isOpen={open === 'opponent'}
          onClose={close}
          battle={battle}
          onAdjustOpponentWounds={adjustOpponentUnitWounds}
          onAttachOpponentRoster={attachOpponentRosterMidBattle}
          onNotify={showToast}
        />
      )}
      {open === 'stratagems' && (
        <LookupSheet
          title="這個階段的計謀"
          subtitle={`你有 ${battle.myCp} CP。同一單位一個階段只能受 1 次計謀影響。`}
          testId="lookup-stratagems"
          onClose={close}
        >
          <StratagemList battle={battle} factionId={battle.factionId} />
        </LookupSheet>
      )}
    </>
  );
};
