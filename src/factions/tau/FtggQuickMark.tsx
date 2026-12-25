import React, { useState } from 'react';
import { Target, X } from 'lucide-react';
import { getFactionById } from '../../core/faction-registry.ts';
import { isLedUnitAlive } from '../../core/formation-engine.ts';
import { getOpponentLiveUnits } from '../../core/quick-targets.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import { evaluateObserverCandidates } from './ftgg-engine.ts';

const GENERIC_TARGETS = ['敵方步兵', '敵方菁英', '敵方載具', '敵方角色'];
const selectClass =
  'w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm font-bold text-[var(--text-main)]';

/** Guided mode: mark a target before anyone shoots, so the dice card can apply FTGG by itself. */
export const FtggQuickMark: React.FC = () => {
  const { battle, roster, addFtggSpot, removeFtggSpot, showToast } = useAppStore();
  const [observerId, setObserverId] = useState('');
  const [targetId, setTargetId] = useState('');
  if (!battle || battle.factionId !== 'tau') return null;

  const view = battle.viewingPlayer ?? 'A';
  const observers = evaluateObserverCandidates(
    battle,
    battle.players?.[view]?.rosterSnapshot ?? roster,
    getFactionById('tau')
  ).filter((c) => c.eligible);
  const spots = battle.ftgg.spottedTargets;
  const oppLiveUnits = getOpponentLiveUnits(battle);
  const oppUnits = oppLiveUnits.length > 0 ? oppLiveUnits : undefined;
  // Each enemy unit can be marked once per phase
  const targets = oppUnits
    ? oppUnits
        .filter(
          (u) =>
            u.currentModels > 0 &&
            u.deploymentStatus !== 'destroyed' &&
            !isLedUnitAlive(u, oppUnits) &&
            !spots.some((s) => s.enemyInstanceId === u.instanceId)
        )
        .map((u) => ({ id: u.instanceId, name: u.nameZh }))
    : GENERIC_TARGETS.filter((name) => !spots.some((s) => s.enemyName === name)).map((name) => ({ id: name, name }));

  const observer = observers.find((c) => c.unit.instanceId === observerId);
  const target = targets.find((t) => t.id === targetId);

  const mark = () => {
    if (!observer || !target) return;
    addFtggSpot(observer.unit.instanceId, target.name, observer.hasMarkerlight, {
      observerDisplayNameZh: observer.displayNameZh,
      grantsRerollOnes: observer.isStealthForwardObserver,
      isPathfinderSelfUpload: observer.isPathfinderTargetUploaded,
      enemyInstanceId: oppUnits ? target.id : undefined,
    });
    setObserverId('');
    setTargetId('');
    showToast(`已標記「${target.name}」，其他隊打它更容易命中`, 'success');
  };

  return (
    <section
      data-testid="ftgg-quick-mark"
      className="rounded-xl border border-[var(--faction-primary)]/60 bg-[var(--bg-inset)] p-3 space-y-2.5"
    >
      <div className="text-sm font-black inline-flex items-center gap-1.5">
        <Target className="w-4 h-4 text-[var(--faction-text)]" />
        先標記，再開火（FTGG）
      </div>
      <p className="text-xs leading-relaxed">
        選 1 隊標記看得見的敵人，其他隊打它時命中容易 1 點；有標記光還能無視掩體。標記的隊伍自己還是可以射擊，但沒有這個加成（探路者例外）。
      </p>
      {spots.map((s) => (
        <div key={s.id} className="flex items-center justify-between gap-2 text-xs font-bold" data-testid="ftgg-spot">
          <span className="min-w-0">
            ✓ {s.observerNameZh} → {s.enemyName}
            {s.hasMarkerlight ? '（無視掩體）' : ''}
          </span>
          <button
            type="button"
            aria-label={`取消標記 ${s.enemyName}`}
            onClick={() => removeFtggSpot(s.id)}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0 cursor-pointer text-[var(--text-muted)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
      {observers.length > 0 && targets.length > 0 ? (
        <div className="space-y-2">
          <select
            aria-label="誰來標記"
            value={observer ? observerId : ''}
            onChange={(e) => setObserverId(e.target.value)}
            className={selectClass}
          >
            <option value="">誰來標記？</option>
            {observers.map((c) => (
              <option key={c.unit.instanceId} value={c.unit.instanceId}>
                {c.displayNameZh}
                {c.hasMarkerlight ? '（有標記光）' : ''}
              </option>
            ))}
          </select>
          <select
            aria-label="標記誰"
            value={target ? targetId : ''}
            onChange={(e) => setTargetId(e.target.value)}
            className={selectClass}
          >
            <option value="">標記誰？</option>
            {targets.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            data-testid="ftgg-mark-btn"
            disabled={!observer || !target}
            onClick={mark}
            className="w-full min-h-[44px] rounded-xl border border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--faction-text)] text-sm font-black cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            標記
          </button>
        </div>
      ) : (
        <p className="text-xs text-[var(--text-muted)]">沒有可以標記的隊伍或目標了，直接開火吧。</p>
      )}
    </section>
  );
};
