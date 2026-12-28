import React, { useEffect } from 'react';
import { useBackStep } from '../../core/use-back-step.ts';
import { Calculator, X } from 'lucide-react';
import { formatKeywordZh, KeywordPill, RuleText } from '../../core/glossary-parser.tsx';
import { hasUnverifiedStats, UNVERIFIED_UNIT_NOTE_ZH } from '../../core/pending-data.ts';
import { resolveUnitLoadout } from '../../core/wargear-engine.ts';
import type { RosterUnit, UnitDatasheet, WeaponProfile } from '../../types/schema.ts';
import { applyEnhancementStats, findEnhancement } from '../../core/enhancement-stats.ts';
import { getEnhancementView } from '../../core/enhancement-view.ts';
import { getFactionConfig } from '../../core/faction-registry.ts';
import { EnhancementNote } from './EnhancementNote.tsx';
import { UnitStatNameplate } from './UnitStatNameplate.tsx';
import { WeaponNotes, WeaponStatRow } from './WeaponStatRow.tsx';

const TYPE_KEYWORDS = ['INFANTRY', 'MOUNTED', 'BEAST', 'BATTLESUIT', 'WALKER', 'MONSTER', 'VEHICLE', 'AIRCRAFT'];

/** One factual line built only from the datasheet: what it is, how far it shoots, how hard it melees. */
export function describeUnitZh(unit: UnitDatasheet, ranged: WeaponProfile[], melee: WeaponProfile[]): string {
  const upper = unit.keywords.map((k) => k.toUpperCase());
  const type = TYPE_KEYWORDS.find((k) => upper.includes(k));
  const reach = Math.max(0, ...ranged.map((w) => parseInt(w.range, 10) || 0));
  return [
    type ? formatKeywordZh(type) : '',
    reach > 0 ? `最遠可射 ${reach}"` : '沒有遠程武器',
    melee.length > 0 ? '能近戰' : '沒有近戰武器',
  ]
    .filter(Boolean)
    .join('・');
}

type CalculateWeapon = (weapon: WeaponProfile, count: number) => void;

const WeaponList: React.FC<{
  title: string;
  items: { weapon: WeaponProfile; count?: number }[];
  onCalculate?: CalculateWeapon;
}> = ({ title, items, onCalculate }) =>
  items.length === 0 ? null : (
    <div className="space-y-2">
      <div className="text-xs font-bold text-[var(--text-muted)]">{title}</div>
      {items.map(({ weapon, count }, i) => (
        <div key={`${weapon.id}-${i}`} className="space-y-1">
          <div className="flex flex-wrap items-center gap-1.5 text-sm font-bold">
            <span>
              {weapon.nameZh ?? weapon.nameEn}
              {count && count > 1 ? ` ×${count}` : ''}
            </span>
            {weapon.keywords.map((kw) => (
              <KeywordPill key={kw} label={kw} />
            ))}
            {onCalculate && (
              <button
                type="button"
                onClick={() => onCalculate(weapon, count ?? 1)}
                aria-label={`試算 ${weapon.nameZh ?? weapon.nameEn}`}
                className="ml-auto min-h-[44px] px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Calculator className="w-3.5 h-3.5" /> 試算
              </button>
            )}
          </div>
          <WeaponStatRow weapon={weapon} />
          <WeaponNotes weapon={weapon} />
        </div>
      ))}
    </div>
  );

export const UnitInfoBody: React.FC<{
  unit: UnitDatasheet;
  rosterUnit?: RosterUnit;
  factionId: string;
  /** Sends a weapon to the damage calculator; only offered while building an army */
  onCalculate?: CalculateWeapon;
}> = ({ unit, rosterUnit, factionId, onCalculate }) => {
  const loadout = rosterUnit ? resolveUnitLoadout(unit, rosterUnit, factionId) : null;
  const ranged = loadout
    ? loadout.rangedWeapons.map((e) => ({ weapon: e.weapon, count: e.equippedCount }))
    : unit.rangedWeapons.map((weapon) => ({ weapon, count: undefined }));
  const melee = loadout
    ? loadout.meleeWeapons.map((e) => ({ weapon: e.weapon, count: e.equippedCount }))
    : unit.meleeWeapons.map((weapon) => ({ weapon, count: undefined }));
  const stats = applyEnhancementStats(
    {
      m: loadout?.effectiveMove ?? unit.stats.m,
      w: loadout?.effectiveWounds ?? unit.stats.w,
      invuln: loadout?.effectiveInvuln ?? unit.stats.invuln,
    },
    unit.stats,
    findEnhancement(getFactionConfig(factionId).baseline, rosterUnit?.enhancementId)
  );
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <p className="text-sm font-bold">
          {describeUnitZh(unit, ranged.map((e) => e.weapon), melee.map((e) => e.weapon))}
        </p>
        <UnitStatNameplate
          m={stats.m}
          t={stats.t}
          sv={stats.sv}
          invuln={stats.invuln}
          w={stats.w}
          ld={unit.stats.ld}
          oc={stats.oc}
          enhanced={stats.changed}
        />
        {stats.changed.length > 0 && (
          <p data-testid="unit-enhanced-stats" className="text-xs font-bold text-[var(--faction-text)]">
            表上的數字已經算進強化。
          </p>
        )}
        <p className="text-xs text-[var(--text-muted)]">看不懂的數字或虛線字，點一下就有說明。</p>
        {hasUnverifiedStats(unit) && (
          <p
            data-testid="unit-unverified-note"
            className="rounded-xl border border-amber-500/50 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed"
          >
            <b>資料待核對：</b>{UNVERIFIED_UNIT_NOTE_ZH}
          </p>
        )}
      </div>
      {rosterUnit && (
        <EnhancementNote view={getEnhancementView(getFactionConfig(factionId).baseline, unit, rosterUnit.enhancementId)} />
      )}
      <WeaponList title={rosterUnit ? '射擊武器' : '可選的射擊武器'} items={ranged} onCalculate={onCalculate} />
      <WeaponList title={rosterUnit ? '近戰武器' : '可選的近戰武器'} items={melee} onCalculate={onCalculate} />
      {unit.abilities.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs font-bold text-[var(--text-muted)]">能力</div>
          {unit.abilities.map((ab) => (
            <div key={ab.id} className="text-sm leading-relaxed">
              <b>{ab.nameZh ?? ab.nameEn}</b>：<RuleText text={ab.textZh ?? ab.textEn} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/** Full-height sheet shared by the read-only lookups. */
export const LookupSheet: React.FC<{
  title: string;
  subtitle?: string;
  testId: string;
  onClose: () => void;
  /** Stays visible below the scrolling part */
  footer?: React.ReactNode;
  children: React.ReactNode;
}> = ({ title, subtitle, testId, onClose, footer, children }) => {
  useBackStep(true, onClose);
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-testid={testId}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[88vh] flex flex-col rounded-t-2xl sm:gd-plate rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-main)] text-left"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 p-4 pb-3 border-b border-[var(--border-main)]">
          <div className="min-w-0">
            <h3 className="text-lg font-black leading-snug">{title}</h3>
            {subtitle && <div className="text-xs text-[var(--text-muted)]">{subtitle}</div>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`關閉${title}`}
            className="min-h-[44px] min-w-[44px] shrink-0 rounded-xl border border-[var(--border-strong)] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="overflow-y-auto p-4">{children}</div>
        {footer && <div className="shrink-0 border-t border-[var(--border-main)] p-3">{footer}</div>}
      </div>
    </div>
  );
};

export const UnitInfoSheet: React.FC<{
  unit: UnitDatasheet;
  rosterUnit?: RosterUnit;
  factionId: string;
  onClose: () => void;
  footer?: React.ReactNode;
}> = ({ unit, rosterUnit, factionId, onClose, footer }) => (
  <LookupSheet
    title={unit.nameZh ?? unit.nameEn}
    subtitle={unit.nameEn}
    testId="unit-info-sheet"
    onClose={onClose}
    footer={footer}
  >
    <UnitInfoBody unit={unit} rosterUnit={rosterUnit} factionId={factionId} />
  </LookupSheet>
);
