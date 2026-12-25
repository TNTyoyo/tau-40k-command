import React, { useMemo } from 'react';
import { Plus } from 'lucide-react';
import { getAvailableEnhancements, type RosterSummary } from '../../core/builder-engine.ts';
import { getRosterUnitLabels } from '../../core/roster-attachments.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import type { FactionBaselineData, ForceDispositionId, RosterUnit } from '../../types/schema.ts';
import { DetachmentSection } from './DetachmentSection.tsx';
import { UnitConfigCard } from './UnitConfigCard.tsx';

/** Step 2: one closed card per selected unit; a character sits directly above the unit it leads. */
export const ConfigStep: React.FC<{
  faction: FactionBaselineData;
  summary: RosterSummary;
  dispositions: ForceDispositionId[];
  selectedDisposition?: ForceDispositionId;
  onAddUnits: () => void;
}> = ({ faction, summary, dispositions, selectedDisposition, onAddUnits }) => {
  const { roster } = useAppStore();
  const unitMap = useMemo(() => new Map(faction.units.map((u) => [u.id, u])), [faction.units]);
  const labels = useMemo(() => getRosterUnitLabels(roster, faction), [roster, faction]);
  const enhancements = useMemo(() => getAvailableEnhancements(roster, faction), [roster, faction]);

  const groups = useMemo(() => {
    const attached = roster.leaderAttachments ?? {};
    const ids = new Set(roster.units.map((u) => u.instanceId));
    const isLed = (u: RosterUnit) => ids.has(attached[u.instanceId] ?? '');
    return roster.units
      .filter((u) => !isLed(u))
      .map((u) => [...roster.units.filter((l) => attached[l.instanceId] === u.instanceId), u]);
  }, [roster.units, roster.leaderAttachments]);

  const renderCard = (ru: RosterUnit) => {
    const ds = unitMap.get(ru.unitId);
    return (
      ds && (
        <UnitConfigCard
          key={ru.instanceId}
          faction={faction}
          summary={summary}
          availableEnhancements={enhancements}
          rosterUnit={ru}
          datasheet={ds}
          labels={labels}
          onFindUnits={onAddUnits}
        />
      )
    );
  };

  return (
    <div className="space-y-3" data-testid="builder-config-step">
      <DetachmentSection
        faction={faction}
        summary={summary}
        dispositions={dispositions}
        selectedDisposition={selectedDisposition}
      />
      <p className="text-xs text-[var(--text-muted)] leading-relaxed">
        裝備都有預設，可以直接開戰。想改哪一隊，就點那一隊。
      </p>
      {groups.map((group) =>
        group.length === 1 ? (
          renderCard(group[0])
        ) : (
          <div
            key={group[group.length - 1].instanceId}
            data-testid="led-group"
            className="space-y-1.5 border-l-4 border-[var(--faction-primary)] pl-2 rounded-l-sm"
          >
            {group.map(renderCard)}
          </div>
        )
      )}
      <button
        type="button"
        data-testid="config-add-units"
        onClick={onAddUnits}
        className="w-full min-h-[48px] rounded-2xl border border-dashed border-[var(--border-strong)] text-sm font-bold text-[var(--text-muted)] inline-flex items-center justify-center gap-1.5 cursor-pointer"
      >
        <Plus className="w-4 h-4" /> 再加部隊
      </button>
    </div>
  );
};
