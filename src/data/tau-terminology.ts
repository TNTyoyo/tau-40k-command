/**
 * Single Source of Truth (SSOT) for T'au Empire 11th Edition Traditional Chinese Terminology.
 * Shared across Army Builder, Meta/Reference Lists, Glossary, Setup Wizard, Battle HUD, and Debrief Engine.
 */

export const TAU_ARMY_RULE_ZH = '為了上上善道';
export const TAU_ARMY_RULE_EN = 'For the Greater Good';
export const TAU_ARMY_RULE_DISPLAY = `${TAU_ARMY_RULE_ZH} (${TAU_ARMY_RULE_EN})`;

export interface DetachmentTermEntry {
  id: string;
  nameZh: string;
  nameEn: string;
  displayName: string;
}

export const TAU_DETACHMENT_TERMS: Record<string, DetachmentTermEntry> = {
  'tau-montka': {
    id: 'tau-montka',
    nameZh: '蒙特卡',
    nameEn: "Mont'ka",
    displayName: "蒙特卡 (Mont'ka)",
  },
  'tau-kauyon': {
    id: 'tau-kauyon',
    nameZh: '考雍',
    nameEn: 'Kauyon',
    displayName: '考雍 (Kauyon)',
  },
  'tau-retaliation-cadre': {
    id: 'tau-retaliation-cadre',
    nameZh: '報復核心隊',
    nameEn: 'Retaliation Cadre',
    displayName: '報復核心隊 (Retaliation Cadre)',
  },
  'tau-kroot-hunting-pack': {
    id: 'tau-kroot-hunting-pack',
    nameZh: '克魯特狩獵群',
    nameEn: 'Kroot Hunting Pack',
    displayName: '克魯特狩獵群 (Kroot Hunting Pack)',
  },
  'tau-auxiliary-cadre': {
    id: 'tau-auxiliary-cadre',
    nameZh: '盟軍核心隊',
    nameEn: 'Auxiliary Cadre',
    displayName: '盟軍核心隊 (Auxiliary Cadre)',
  },
  'tau-experimental-prototype': {
    id: 'tau-experimental-prototype',
    nameZh: '實驗原型核心隊',
    nameEn: 'Experimental Prototype Cadre',
    displayName: '實驗原型核心隊 (Experimental Prototype Cadre)',
  },
  'tau-advanced-acquisition': {
    id: 'tau-advanced-acquisition',
    nameZh: '先進偵察核心隊',
    nameEn: 'Advanced Acquisition Cadre',
    displayName: '先進偵察核心隊 (Advanced Acquisition Cadre)',
  },
};

export function getDetachmentTerm(id: string): DetachmentTermEntry | undefined {
  return TAU_DETACHMENT_TERMS[id];
}

export function formatDetachmentDisplay(
  input: string | { id: string; nameZh?: string; nameEn: string }
): string {
  if (typeof input === 'string') {
    return TAU_DETACHMENT_TERMS[input]?.displayName ?? input;
  }
  const canonical = TAU_DETACHMENT_TERMS[input.id];
  if (canonical) return canonical.displayName;
  if (input.nameZh && input.nameZh !== input.nameEn) {
    return `${input.nameZh} (${input.nameEn})`;
  }
  return input.nameZh ?? input.nameEn;
}

export function formatDetachmentIds(ids: string[]): string {
  return ids.map((id) => formatDetachmentDisplay(id)).join(' + ');
}
