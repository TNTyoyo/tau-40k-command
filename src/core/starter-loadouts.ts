import type { ArmyRoster, RosterUnit } from '../types/schema.ts';

/**
 * 範例軍表的建議配裝。集中在這裡，各陣營的 default-roster.ts 只列單位、強化與戰帥。
 * 未列出的單位一律使用官方資料卡的起始裝備。
 *
 * 選項代號為資料檔 id 去掉單位前綴，例如 'opt2-1' = `<unitId>-opt2` 選 `<unitId>-opt2-1`。
 */
interface StarterLoadout {
  /** 整個單位一次選定的裝備 */
  unit?: string[];
  /** 隊長（第 1 個模型）的裝備 */
  leader?: string[];
  /** 個別模型的裝備與人數（'all' = 全隊） */
  models?: Record<string, number | 'all'>;
}

const STARTER_LOADOUTS: Record<string, StarterLoadout> = {
  // Adepta Sororitas
  'as-paragon-warsuits': { models: { 'opt3-2': 1 } },
  // Astra Militarum
  'am-cadian-heavy-weapons-squad': { models: { 'opt1-4': 'all' } },
  'am-leman-russ-battle-tank': { unit: ['opt2-1'] },
  'am-leman-russ-exterminator': { unit: ['opt2-1'] },
  // Black Templars
  'bt-crusader-squad': { models: { 'opt2-1': 1 } },
  'bt-sword-brethren-squad': { models: { 'opt3-1': 1 } },
  'bt-impulsor': { unit: ['opt3-3'] },
  // Blood Angels
  'ba-sanguinary-guard': { models: { 'opt1-1': 1 } },
  'ba-baal-predator': { unit: ['opt1-2', 'opt2-1'] },
  'ba-death-company-jump-packs': { models: { 'opt2-1': 1 } },
  'ba-captain': { unit: ['opt1-1', 'opt2-1'] },
  // Space Marines
  'sm-captain': { unit: ['opt3-1'] },
  'sm-captain-jump-pack': { unit: ['opt2-1'] },
  'sm-intercessor-squad': { unit: ['opt1-2'], models: { 'opt3-1': 1 } },
  'sm-assault-intercessor-squad': { unit: ['opt2-1'] },
  'sm-impulsor': { unit: ['opt1-4'] },
  'sm-terminator-squad': { models: { 'opt3-1': 1 } },
  'sm-outrider-squad': { unit: ['opt1-2'] },
  'sm-redemptor-dreadnought': { unit: ['opt4-1'] },
  // Chaos Space Marines
  'csm-havocs': { models: { 'opt3-3': 4 } },
  // Dark Angels
  'da-ravenwing-darkshroud': { unit: ['opt1-1'] },
  // Death Guard
  'dg-foetid-bloat-drone': { unit: ['opt1-1'] },
  // Deathwatch
  'dw-deathwatch-veterans': { unit: ['opt2-1'], models: { 'opt7-1': 1, 'opt6-1': 1 } },
  'dw-indomitor-kill-team': { models: { 'opt2-1': 3 } },
  'dw-spectrus-kill-team': { models: { 'opt2-1': 2 } },
  'dw-terminator-squad': { models: { 'opt2-2': 3 } },
  'dw-corvus-blackstar': { unit: ['opt1-1', 'opt3-1'] },
  // Genestealer Cults
  'gsc-achilles-ridgerunners': { models: { 'opt1-1': 'all' } },
  // Grey Knights
  'gk-grand-master-dreadknight': { unit: ['opt1-1', 'opt2-3', 'opt3-4'] },
  'gk-brotherhood-librarian': { unit: ['opt1-2'] },
  'gk-brother-captain': { unit: ['opt1-3'] },
  'gk-venerable-dreadnought': { unit: ['opt1-2'] },
  'gk-purifier-squad': { models: { 'opt1-1': 2 } },
  'gk-brotherhood-terminator-squad': { models: { 'opt1-3': 1 } },
  'gk-paladin-squad': { models: { 'opt1-3': 1 } },
  // Necrons
  'nec-necron-warriors': { models: { 'opt1-1': 'all' } },
  'nec-immortals': { models: { 'opt1-1': 'all' } },
  // Orks
  'ork-warboss': { unit: ['opt1-1'] },
  'ork-boyz': { leader: ['opt2-1'] },
  // Space Wolves
  'sw-blood-claws': { unit: ['opt1-1'] },
  'sw-wolf-guard-battle-leader': { unit: ['opt1-1'] },
  'sw-thunderwolf-cavalry': { models: { 'opt2-1': 'all' } },
  'sw-grey-hunters': { unit: ['opt1-1'] },
  'sw-bjorn-the-fell-handed': { unit: ['opt1-1'] },
  'sw-wolf-guard-terminators': { unit: ['opt1-1'], models: { 'opt3-1': 1 } },
  // Tyranids
  'tyr-tyrannofex': { unit: ['opt1-2'] },
};

function choiceEntry(unitId: string, code: string): [string, string] {
  return [`${unitId}-${code.slice(0, code.lastIndexOf('-'))}`, `${unitId}-${code}`];
}

function applyLoadout(unit: RosterUnit): RosterUnit {
  const loadout = STARTER_LOADOUTS[unit.unitId];
  if (!loadout) return unit;
  const modelSelections = Array.from({ length: unit.modelCount }, (_, idx) => {
    const existing = unit.modelSelections[idx];
    return existing
      ? { ...existing, choices: { ...existing.choices } }
      : { modelIndex: idx + 1, label: `模型 #${idx + 1}`, choices: {} as Record<string, string> };
  });
  const equip = (idx: number, code: string) => {
    const [optionId, choiceId] = choiceEntry(unit.unitId, code);
    modelSelections[idx].choices[optionId] = choiceId;
  };
  for (const code of loadout.leader ?? []) equip(0, code);
  // 特殊武器從第 2 個模型開始依序分給不同模型，避免同一人重複換裝
  let next = 1;
  for (const [code, count] of Object.entries(loadout.models ?? {})) {
    if (count === 'all') {
      modelSelections.forEach((_, idx) => equip(idx, code));
      continue;
    }
    for (let n = 0; n < count && next < unit.modelCount; n += 1, next += 1) equip(next, code);
  }
  return {
    ...unit,
    modelSelections,
    unitWideChoices: {
      ...Object.fromEntries((loadout.unit ?? []).map((code) => choiceEntry(unit.unitId, code))),
      ...unit.unitWideChoices,
    },
  };
}

export function withStarterLoadouts(roster: ArmyRoster): ArmyRoster {
  return { ...roster, units: roster.units.map(applyLoadout) };
}
