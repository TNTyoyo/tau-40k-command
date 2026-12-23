import React from 'react';
import { getFactionArmyRuleWidgets } from '../../core/faction-registry.ts';
import type { PhaseId } from '../../types/schema.ts';

interface ArmyRuleWidgetSlotProps {
  factionId: string;
  phase: PhaseId;
  activeTurn: 'mine' | 'opponent';
}

/**
 * Pluggable slot for faction-specific Army Rule Widgets (e.g. T'au FTGG in Shooting,
 * Space Marines Combat Doctrines in Command, Orks Waaagh! in Command).
 * Wraps each widget in a Data-Slate frame tinted by the active faction theme tokens.
 */
export const ArmyRuleWidgetSlot: React.FC<ArmyRuleWidgetSlotProps> = ({
  factionId,
  phase,
  activeTurn,
}) => {
  const registrations = getFactionArmyRuleWidgets(factionId, phase, activeTurn);
  if (registrations.length === 0) return null;

  return (
    <>
      {registrations.map((reg) => {
        const Widget = reg.component;
        return (
          <div key={reg.id} className="dataslate-army-widget-shell dataslate-brackets rounded-2xl">
            <Widget />
          </div>
        );
      })}
    </>
  );
};
