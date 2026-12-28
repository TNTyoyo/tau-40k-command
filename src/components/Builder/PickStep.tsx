import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Info, Lock, Minus, Plus, Search } from 'lucide-react';
import { resizeRosterUnit, type AddUnitCheck } from '../../core/builder-engine.ts';
import { isLeaderDatasheet, isSupportCharacter } from '../../core/formation-engine.ts';
import { getFactionConfig } from '../../core/faction-registry.ts';
import { groupPickUnits, pickPage, type PickGroupId } from '../../core/pick-groups.ts';
import { hasUnverifiedStats } from '../../core/pending-data.ts';
import { getReadyRosterSize, type ReadyRosterSize } from '../../core/ready-rosters.ts';
import { describeUnitRoleZh } from '../../core/unit-role.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import type { FactionBaselineData, RosterUnit, UnitDatasheet } from '../../types/schema.ts';
import { ReferenceListsSection } from './ReferenceListsSection.tsx';
import { RosterManageSheet } from './RosterManageSheet.tsx';
import { LookupSheet, UnitInfoSheet } from '../common/UnitInfoSheet.tsx';

export type PickFilter = 'ALL' | 'CHARACTER' | 'BATTLELINE' | 'OTHER';

const FILTERS: { id: PickFilter; label: string }[] = [
  { id: 'ALL', label: '全部' },
  { id: 'CHARACTER', label: '角色' },
  { id: 'BATTLELINE', label: '戰線' },
  { id: 'OTHER', label: '其他／載具' },
];

const READY_SIZES: { size: ReadyRosterSize; labelZh: string; noteZh: string }[] = [
  { size: '500', labelZh: '500 分', noteZh: '入門練習' },
  { size: '1000', labelZh: '1,000 分', noteZh: '標準小局' },
  { size: '2000', labelZh: '2,000 分', noteZh: '正式大局' },
];

const isCharacter = (u: UnitDatasheet) => u.role === 'Character' || u.role === 'Epic Hero';

function matchesFilter(u: UnitDatasheet, filter: PickFilter): boolean {
  if (filter === 'CHARACTER') return isCharacter(u);
  if (filter === 'BATTLELINE') return u.role === 'Battleline';
  if (filter === 'OTHER') return !isCharacter(u) && u.role !== 'Battleline';
  return true;
}

/** "可帶：攻堅小隊、打擊小隊" — the units a character may join, shortened to fit one line. */
export function describeLeadTargetsZh(unit: UnitDatasheet, faction: FactionBaselineData): string {
  if (!isLeaderDatasheet(unit)) return '';
  const names = (unit.leaderTargets ?? [])
    .map((id) => faction.units.find((u) => u.id === id && !u.isLegends))
    .filter((u): u is UnitDatasheet => Boolean(u))
    .map((u) => u.nameZh ?? u.nameEn);
  if (names.length === 0) return '';
  const shown = names.slice(0, 3).join('、');
  return `${isSupportCharacter(unit) ? '一定要跟隊' : '可帶'}：${shown}${names.length > 3 ? ` 等 ${names.length} 種` : ''}`;
}

function describeLock(check: AddUnitCheck): string {
  if (check.atLimit) return `${check.count}/${check.limit} 已達上限`;
  return check.shortBy > 0 ? `${check.count > 0 ? '再加 1 隊' : '分數不夠，'}還差 ${check.shortBy} 分` : '';
}

/** The info sheet opens from the unit's name, which many players tap to add it: let them do so right there. */
const AddFromInfo: React.FC<{ check?: AddUnitCheck; onAdd: () => void; onDone: () => void }> = ({ check, onAdd, onDone }) => {
  // The sheet stays a moment after adding, so a second tap lands on this button and not on the page below
  const [added, setAdded] = useState(false);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (!added) return;
    const timer = setTimeout(() => done.current(), ADDED_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [added]);
  return added ? (
    <div
      role="status"
      data-testid="unit-info-added"
      className="w-full min-h-[48px] rounded-xl border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] text-[var(--status-ok-text)] text-sm font-black flex items-center justify-center"
    >
      ✓ 已加入軍表
    </div>
  ) : check ? (
    <button
      type="button"
      data-testid="unit-info-add"
      disabled={!check.canAdd}
      onClick={() => {
        onAdd();
        setAdded(true);
      }}
      className="w-full min-h-[48px] rounded-xl gd-lit bg-[var(--faction-primary)] text-[var(--faction-on-primary)] text-sm font-black cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
    >
      {check.canAdd
        ? `${check.count > 0 ? `已有 ${check.count} 隊，再加 1 隊` : '加入軍表'}（${check.nextCost} 分）`
        : check.limit === 1 && check.count > 0
          ? '已經在軍表裡'
          : describeLock(check) || '現在不能加入'}
    </button>
  ) : null;
};

const ADDED_PAUSE_MS = 700;

/** The first rows and one button for the rest, so a long group never turns into a dozen screens at once. */
const PickRows: React.FC<{
  units: UnitDatasheet[];
  inRoster: (unitId: string) => boolean;
  renderRow: (unit: UnitDatasheet) => React.ReactNode;
}> = ({ units, inRoster, renderRow }) => {
  const [showAll, setShowAll] = useState(false);
  // Taken once: a row must not disappear under the finger when it is unticked
  const [pinned] = useState(() => new Set(units.filter((u) => inRoster(u.id)).map((u) => u.id)));
  const shown = showAll ? units : pickPage(units, pinned);
  return (
    <div className="space-y-2">
      {shown.map(renderRow)}
      {shown.length < units.length && (
        <button
          type="button"
          data-testid="pick-show-rest"
          onClick={() => setShowAll(true)}
          className="w-full min-h-[48px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] text-sm font-bold cursor-pointer"
        >
          再看 {units.length - shown.length} 種
        </button>
      )}
    </div>
  );
};

/** Step 1: only which models are on the table. Wargear, leaders and size wait for step 2. */
/** The price in the list already includes default wargear that costs points; swapping it makes the unit cheaper. */
const hasPaidDefault = (unit: UnitDatasheet) =>
  unit.wargearOptions.some((o) => (o.choices.find((c) => c.id === o.defaultChoiceId)?.pointsDelta ?? 0) > 0);

export const PickStep: React.FC<{
  faction: FactionBaselineData;
  checks: Map<string, AddUnitCheck>;
  pointsOf: (instanceId: string) => number;
  filter: PickFilter;
  onFilterChange: (filter: PickFilter) => void;
}> = ({ faction, checks, pointsOf, filter, onFilterChange }) => {
  const {
    roster,
    noviceMode,
    addUnitToRoster,
    removeUnitFromRoster,
    updateRosterUnit,
    loadReadyRoster,
    clearRoster,
    replacedRoster,
    restoreReplacedRoster,
    showToast,
  } = useAppStore();
  /** Units that fitted when the button was pressed; frozen, so no row moves away under the finger while adding */
  const [fits, setFits] = useState<{ factionId: string; ids: Set<string> } | null>(null);
  const fitIds = fits?.factionId === roster.factionId ? fits.ids : null;
  const [search, setSearch] = useState('');
  const [referenceOpen, setReferenceOpen] = useState(false);
  const referenceCount = getFactionConfig(roster.factionId).metaLists.length;
  const [manageOpen, setManageOpen] = useState(false);
  const [showLegends, setShowLegends] = useState(false);
  const [openHintId, setOpenHintId] = useState<string | null>(null);
  const [infoUnit, setInfoUnit] = useState<UnitDatasheet | null>(null);

  const readySize = getReadyRosterSize(getFactionConfig(roster.factionId), roster);
  const canRestore = replacedRoster !== null && replacedRoster.factionId === roster.factionId;
  const legendsCount = faction.units.filter((u) => u.isLegends).length;
  const withLegends = !noviceMode && showLegends;

  const instancesByUnitId = useMemo(() => {
    const map = new Map<string, RosterUnit[]>();
    for (const ru of roster.units) map.set(ru.unitId, [...(map.get(ru.unitId) ?? []), ru]);
    return map;
  }, [roster.units]);

  const units = useMemo(
    () => faction.units.filter((u) => withLegends || !u.isLegends || instancesByUnitId.has(u.id)),
    [faction.units, withLegends, instancesByUnitId]
  );
  const unverifiedCount = useMemo(() => units.filter(hasUnverifiedStats).length, [units]);
  const visibleUnits = useMemo(() => {
    const q = search.trim().toLowerCase();
    return units.filter(
      (u) =>
        matchesFilter(u, filter) &&
        (!fitIds || fitIds.has(u.id) || instancesByUnitId.has(u.id)) &&
        (!q ||
          (u.nameZh ?? '').toLowerCase().includes(q) ||
          u.nameEn.toLowerCase().includes(q) ||
          u.keywords.some((k) => k.toLowerCase().includes(q)))
    );
  }, [units, filter, search, fitIds, instancesByUnitId]);
  /** Closed groups first: opening one is one tap, scrolling past ninety units is not */
  const groups = useMemo(() => groupPickUnits(visibleUnits), [visibleUnits]);
  const grouped = !search.trim() && !fitIds && groups.length > 1;
  const [openGroups, setOpenGroups] = useState<Set<PickGroupId>>(() => new Set<PickGroupId>(['battleline']));
  const toggleGroup = (id: PickGroupId) =>
    setOpenGroups((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const tooDearCount = units.filter((u) => (checks.get(u.id)?.shortBy ?? 0) > 0 && !instancesByUnitId.has(u.id)).length;

  const renderRow = (unit: UnitDatasheet) => {
    const instances = instancesByUnitId.get(unit.id) ?? [];
    const last = instances[instances.length - 1];
    const check = checks.get(unit.id);
    if (!check) return null;
    const { count, limit, canAdd } = check;
    const name = unit.nameZh ?? unit.nameEn;
    const lead = isCharacter(unit) ? describeLeadTargetsZh(unit, faction) : '';
    // A unit that can only be taken once needs nothing but its tick
    const lock = limit === 1 && count > 0 ? '' : describeLock(check);
    const points =
      count > 0
        ? `${instances.reduce((sum, i) => sum + pointsOf(i.instanceId), 0)} 分`
        : `${check.nextCost} 分${unit.pointsTiers.length > 1 ? '起' : ''}`;

    return (
      <div
        key={unit.id}
        data-testid={`pick-row-${unit.id}`}
        className={`gd-plate rounded-2xl border p-3 space-y-2.5 bg-[var(--bg-surface)] ${
          count > 0 ? 'border-[var(--faction-primary)]/70' : 'border-[var(--border-main)]'
        }`}
      >
        <div className="flex flex-wrap items-center gap-x-3">
          <button
            type="button"
            data-testid={`pick-toggle-${unit.id}`}
            aria-pressed={count > 0}
            aria-label={count > 0 ? `取消 1 隊 ${name}` : `勾選 ${name}`}
            disabled={count === 0 && !canAdd}
            onClick={() => (last ? removeUnitFromRoster(last.instanceId) : addUnitToRoster(unit))}
            className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center shrink-0 border transition cursor-pointer disabled:cursor-not-allowed ${
              count > 0
                ? 'gd-lit bg-[var(--faction-primary)] text-[var(--faction-on-primary)] border-transparent'
                : canAdd
                  ? 'bg-[var(--bg-inset)] text-transparent border-[var(--border-strong)] hover:border-[var(--faction-primary)]'
                  : 'bg-[var(--bg-inset)] text-[var(--text-muted)] border-[var(--border-main)] opacity-60'
            }`}
          >
            {count === 0 && !canAdd ? <Lock className="w-4 h-4" /> : <Check className="w-5 h-5" />}
          </button>

          <button
            type="button"
            data-testid={`unit-info-${unit.id}`}
            aria-label={`看 ${name} 的說明`}
            onClick={() => setInfoUnit(unit)}
            className="min-w-[6rem] flex-1 min-h-[44px] text-left cursor-pointer"
          >
            <div className="text-sm font-black text-[var(--text-main)] leading-snug underline decoration-dotted underline-offset-4">
              {name}
            </div>
            <div className="text-xs text-[var(--text-muted)] truncate">
              <span className="font-mono-hud font-bold text-[var(--text-main)]">{points}</span>
              {count === 0 && hasPaidDefault(unit) ? '（含要加分的預設裝備）' : ''} ·{' '}
              {unit.nameEn}
            </div>
            <div data-testid={`pick-role-${unit.id}`} className="pt-0.5 text-xs leading-relaxed text-[var(--text-muted)]">
              {describeUnitRoleZh(unit, faction.factionId)}
            </div>
          </button>

          <div className="ml-auto flex items-center gap-1 shrink-0">
            <button
              type="button"
              data-testid={`unit-hint-${unit.id}`}
              aria-expanded={openHintId === unit.id}
              aria-label={`看 ${name} 的主要數值`}
              onClick={() => setOpenHintId((id) => (id === unit.id ? null : unit.id))}
              className={`min-h-[44px] min-w-[36px] flex items-center justify-center cursor-pointer ${
                openHintId === unit.id ? 'text-[var(--faction-text)]' : 'text-[var(--text-muted)]'
              }`}
            >
              <Info className="w-5 h-5" />
            </button>
            {limit > 1 && (
              <>
                {last && (
                  <>
                    <button
                      type="button"
                      aria-label={`減少 1 隊 ${name}`}
                      onClick={() => removeUnitFromRoster(last.instanceId)}
                      className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span
                      data-testid={`pick-count-${unit.id}`}
                      className="w-6 text-center text-sm font-black font-mono-hud tabular-nums"
                    >
                      {count}
                    </span>
                  </>
                )}
                <button
                  type="button"
                  data-testid={`pick-add-${unit.id}`}
                  aria-label={canAdd ? `增加 1 隊 ${name}` : `不能再加 ${name}：${describeLock(check)}`}
                  disabled={!canAdd}
                  onClick={() => addUnitToRoster(unit)}
                  className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] flex items-center justify-center cursor-pointer enabled:hover:border-[var(--faction-primary)] disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>

        {last && unit.pointsTiers.length > 1 && (
          <div data-testid={`pick-size-${unit.id}`} className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-bold">{count > 1 ? `第 ${count} 隊` : '這隊'}幾人？</span>
            {unit.pointsTiers.map((tier) => (
              <button
                key={tier.models}
                type="button"
                aria-pressed={last.modelCount === tier.models}
                onClick={() => updateRosterUnit(last.instanceId, (ru) => resizeRosterUnit(ru, unit, tier.models))}
                className={`min-h-[44px] px-3 rounded-xl border font-bold cursor-pointer ${
                  last.modelCount === tier.models
                    ? 'border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--faction-text)]'
                    : 'border-[var(--border-strong)] bg-[var(--bg-inset)]'
                }`}
              >
                {tier.models} 人
              </button>
            ))}
          </div>
        )}

        {(lead || lock || (count > 0 && canAdd && check.nextTax > 0)) && (
          <div className="pl-[56px] text-xs leading-relaxed text-[var(--text-muted)]">
            {lead && <div>{lead}</div>}
            {lock ? (
              <div data-testid={`pick-lock-${unit.id}`} className="font-bold text-amber-600">
                {lock}
              </div>
            ) : (
              count > 0 &&
              canAdd &&
              check.nextTax > 0 && (
                <div>
                  再加 1 隊要 {check.nextCost} 分（重複編入加價 {check.nextTax} 分）
                </div>
              )
            )}
          </div>
        )}

        {openHintId === unit.id && (
          <div data-testid="unit-hint" className="space-y-2 pt-2 border-t border-[var(--border-main)]">
            <dl className="grid grid-cols-4 gap-1.5 text-center">
              {(
                [
                  ['M', '移動', unit.stats.m],
                  ['T', '韌性', unit.stats.t],
                  ['Sv', '護甲', unit.stats.sv],
                  ['W', '血量', unit.stats.w],
                ] as const
              ).map(([key, zh, value]) => (
                <div key={key} className="rounded-xl bg-[var(--bg-inset)] py-1.5">
                  <dt className="text-xs text-[var(--text-muted)]">
                    {key} {zh}
                  </dt>
                  <dd className="text-base font-black tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4" data-testid="builder-pick-step">
      {unverifiedCount > 0 && (
        <p
          data-testid="checklist-unverified-note"
          className="rounded-xl border border-amber-500/50 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed"
        >
          <b>資料待核對：</b>這個陣營有 {unverifiedCount} 種單位的武器數值與技能尚未核對 11 版官方資料（分數已核對）。開打前請以官方 40K App 為準。
        </p>
      )}

      {/* Ready-made lists: open while the list is empty, one tap away afterwards */}
      <details
        key={roster.units.length === 0 ? 'empty' : 'filled'}
        data-testid="checklist-size-panel"
        open={roster.units.length === 0 || undefined}
        className="gd-plate rounded-2xl border border-[var(--border-main)] bg-[var(--bg-surface)]"
      >
        <summary className="min-h-[48px] px-4 py-3 text-sm font-bold cursor-pointer">
          不想自己選？幫我配好一隊
        </summary>
        <div className="p-3 pt-0 grid grid-cols-3 gap-1.5">
          {READY_SIZES.map(({ size, labelZh, noteZh }) => {
            const active = readySize === size && roster.units.length > 0;
            return (
              <button
                key={size}
                type="button"
                data-testid={`checklist-ready-${size}`}
                aria-pressed={active}
                onClick={() => loadReadyRoster(size)}
                className={`min-h-[52px] rounded-xl border text-sm font-black cursor-pointer ${
                  active
                    ? 'border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--faction-text)]'
                    : 'border-[var(--border-strong)] bg-[var(--bg-inset)]'
                }`}
              >
                {labelZh}
                <span className="block text-xs font-semibold text-[var(--text-muted)]">{noteZh}</span>
              </button>
            );
          })}
        </div>
        {referenceCount > 0 && (
          <div className="px-3 pb-3">
            <button
              type="button"
              data-testid="checklist-reference-lists"
              onClick={() => setReferenceOpen(true)}
              className="w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] text-sm font-bold cursor-pointer"
            >
              看參考軍表（{referenceCount} 份）
            </button>
          </div>
        )}
      </details>
      {referenceOpen && (
        <LookupSheet
          title="參考軍表"
          subtitle="比較適合已經會玩的人。第一次玩，用上面配好的就好。"
          testId="reference-lists-sheet"
          onClose={() => setReferenceOpen(false)}
        >
          <ReferenceListsSection onLoaded={() => setReferenceOpen(false)} />
        </LookupSheet>
      )}

      <button
        type="button"
        data-testid="pick-paste-code"
        onClick={() => setManageOpen(true)}
        className="w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] text-sm font-bold cursor-pointer"
      >
        已經有軍表代碼？貼上就好
      </button>
      {manageOpen && <RosterManageSheet onClose={() => setManageOpen(false)} />}

      {(roster.units.length > 0 || canRestore) && (
        <div className="flex items-center justify-end gap-4 text-sm text-[var(--text-muted)]">
          {canRestore && (
            <button
              type="button"
              data-testid="checklist-restore"
              onClick={restoreReplacedRoster}
              className="min-h-[44px] underline underline-offset-4 cursor-pointer"
            >
              復原剛才的軍表（{replacedRoster.units.length} 隊）
            </button>
          )}
          {roster.units.length > 0 && (
            <button
              type="button"
              data-testid="checklist-clear"
              onClick={() => {
                clearRoster();
                onFilterChange('ALL');
              }}
              className="min-h-[44px] underline underline-offset-4 cursor-pointer"
            >
              清空重選
            </button>
          )}
        </div>
      )}

      <section className="space-y-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜尋手上的盒裝或單位名稱…"
            aria-label="搜尋單位"
            className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-sm text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--faction-primary)]"
          />
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {FILTERS.map((pill) => (
            <button
              key={pill.id}
              type="button"
              aria-pressed={filter === pill.id}
              onClick={() => onFilterChange(pill.id)}
              className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold shrink-0 border cursor-pointer transition ${
                filter === pill.id
                  ? 'gd-lit bg-[var(--faction-primary)] text-[var(--faction-on-primary)] border-transparent'
                  : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-main)] hover:text-[var(--text-main)]'
              }`}
            >
              {pill.label}
            </button>
          ))}
          {!noviceMode && legendsCount > 0 && (
            <label className="min-h-[44px] px-2 inline-flex items-center gap-1.5 shrink-0 text-xs font-bold text-[var(--text-muted)] cursor-pointer">
              <input type="checkbox" checked={showLegends} onChange={(e) => setShowLegends(e.target.checked)} />
              傳奇單位（{legendsCount}）
            </label>
          )}
        </div>
        {(fitIds || (roster.units.length > 0 && tooDearCount > 0)) && (
          <button
            type="button"
            data-testid="pick-only-fits"
            aria-pressed={fitIds !== null}
            onClick={() =>
              setFits(
                fitIds
                  ? null
                  : { factionId: roster.factionId, ids: new Set(units.filter((u) => checks.get(u.id)?.canAdd).map((u) => u.id)) }
              )
            }
            className="w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] text-sm font-bold cursor-pointer"
          >
            {fitIds ? '顯示全部單位' : `只看剩下的分數放得進去的（隱藏 ${tooDearCount} 種）`}
          </button>
        )}
      </section>

      <section data-testid="pick-list" className="space-y-2 scroll-mt-40">
        {grouped
          ? groups.map((g) => {
              const open = openGroups.has(g.id);
              const picked = g.units.reduce((n, u) => n + (instancesByUnitId.get(u.id)?.length ?? 0), 0);
              return (
                <div key={g.id} className="space-y-2">
                  <button
                    type="button"
                    data-testid={`pick-group-${g.id}`}
                    aria-expanded={open}
                    onClick={() => toggleGroup(g.id)}
                    className="w-full min-h-[56px] rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-inset)] px-4 py-2 flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <span className="min-w-0">
                      <span className="block text-sm font-black">
                        {g.labelZh}（{g.units.length} 種）
                      </span>
                      <span className="block text-xs text-[var(--text-muted)]">{g.noteZh}</span>
                    </span>
                    <span className="flex items-center gap-2 shrink-0">
                      {picked > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-[var(--faction-soft)] text-[var(--faction-text)] text-xs font-black">
                          已選 {picked} 隊
                        </span>
                      )}
                      <ChevronDown className={`w-5 h-5 transition ${open ? 'rotate-180' : ''}`} />
                    </span>
                  </button>
                  {open && (
                    <PickRows
                      key={`${roster.factionId}-${filter}`}
                      units={g.units}
                      inRoster={(id) => instancesByUnitId.has(id)}
                      renderRow={renderRow}
                    />
                  )}
                </div>
              );
            })
          : visibleUnits.length > 0 && (
              <PickRows
                key={`${roster.factionId}-${filter}-${search.trim()}-${fitIds ? 'fits' : 'all'}`}
                units={visibleUnits}
                inRoster={(id) => instancesByUnitId.has(id)}
                renderRow={renderRow}
              />
            )}

        {visibleUnits.length === 0 && (
          <div className="gd-plate rounded-2xl border border-[var(--border-main)] bg-[var(--bg-surface)] py-8 text-center text-sm text-[var(--text-muted)]">
            沒有符合條件的單位，試試清空搜尋或切換「全部」。
          </div>
        )}
      </section>

      {infoUnit && (
        <UnitInfoSheet
          unit={infoUnit}
          rosterUnit={instancesByUnitId.get(infoUnit.id)?.[0]}
          factionId={roster.factionId}
          onClose={() => setInfoUnit(null)}
          footer={<AddFromInfo check={checks.get(infoUnit.id)} onAdd={() => addUnitToRoster(infoUnit)} onDone={() => setInfoUnit(null)} />}
        />
      )}
    </div>
  );
};
