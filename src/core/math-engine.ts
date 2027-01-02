import type { WeaponProfile } from '../types/schema.ts';
import { applyTargetKeywords, getCritWoundNeeded, getKeywordAmount } from './weapon-keywords.ts';

export interface AttackCalcInput {
  weapon: WeaponProfile;
  weaponCount: number;
  targetToughness: number;
  targetSave: number; // 2..7
  targetInvuln?: number;
  targetWounds: number;
  targetModels: number;
  hasCover: boolean; // 11e: -1 BS unless IGNORES COVER!
  targetHasStealth?: boolean; // 11e v1.7 rule 24.18: Stealth gives Cover (-1 BS) and nullifies [IGNORES COVER]
  isGuided: boolean; // FTGG: improves BS by 1
  observerHasMarkerlight: boolean; // FTGG: grants IGNORES COVER
  withinHalfRange: boolean;
  moved3OrLess: boolean; // 11e HEAVY
  rerollHits: 'none' | 'ones' | 'all';
  rerollWounds: 'none' | 'ones' | 'all';
  /** 命中骰、致傷骰的加減（±1）；掩體改的是 BS，另外算 */
  hitModifier?: number;
  woundModifier?: number;
  extraKeywords?: string[]; // e.g., Mont'ka LETHAL HITS or Kauyon SUSTAINED HITS 2
  /** 目標的關鍵字，給 [ANTI] 和「致命命中：步兵」這類能力用；不知道就不給 */
  targetKeywords?: string[];
}

export interface AttackCalcOutput {
  /** 改過的 BS／WS，還沒算命中骰的加減 */
  effectiveSkill: string;
  hitRatePct: number;
  woundNeeded: number;
  effectiveSave: number;
  expectedAttacks: number;
  expectedHits: number;
  expectedWounds: number;
  expectedDamage: number;
  expectedKills: number;
  hazardousRiskPerWeapon: string | null;
  activeTags: string[];
  ignoresCoverNegatedByStealth: boolean;
}

export function expectedDiceValue(expr: string): number {
  const clean = expr.trim().toUpperCase().replace(/\s+/g, '');
  if (/^\d+$/.test(clean)) return parseInt(clean, 10);
  const m = clean.match(/^(\d*)D(\d+)([+-]\d+)?$/);
  if (!m) return 1;
  const count = m[1] ? parseInt(m[1], 10) : 1;
  const sides = parseInt(m[2], 10);
  const bonus = m[3] ? parseInt(m[3], 10) : 0;
  return count * ((sides + 1) / 2) + bonus;
}

export function getWoundRollNeeded(strength: number, toughness: number): number {
  if (strength >= toughness * 2) return 2;
  if (strength > toughness) return 3;
  if (strength === toughness) return 4;
  if (strength * 2 <= toughness) return 6;
  return 5;
}

/** 骰面 1 一定失敗、6 一定成功，所以加減之後門檻只會在 2 到 6 之間 */
export const withRollModifier = (need: number, modifier = 0): number =>
  modifier ? Math.min(6, Math.max(2, need - modifier)) : need;

function hasKw(kws: string[], target: string): boolean {
  const u = target.toUpperCase();
  return kws.some((k) => k.toUpperCase() === u || k.toUpperCase().startsWith(u + ' '));
}

function getKwNum(kws: string[], prefix: string): number {
  const u = prefix.toUpperCase();
  for (const k of kws) {
    const n = k.toUpperCase();
    if (n === u) return 1;
    if (n.startsWith(u + ' ')) {
      const parsed = parseInt(n.slice(u.length).trim(), 10);
      return Number.isFinite(parsed) ? parsed : 1;
    }
  }
  return 0;
}

export function calculateQuickAttack11e(input: AttackCalcInput): AttackCalcOutput {
  const kws = applyTargetKeywords([...input.weapon.keywords, ...(input.extraKeywords ?? [])], input.targetKeywords);
  const activeTags: string[] = [];

  const isMelee =
    input.weapon.type === 'melee' || input.weapon.range.trim().toLowerCase() === 'melee';
  const isTorrent = hasKw(kws, 'TORRENT');
  const isLethal = hasKw(kws, 'LETHAL HITS');
  const isDevastating = hasKw(kws, 'DEVASTATING WOUNDS');
  const isTwinLinked = hasKw(kws, 'TWIN-LINKED');
  const isHeavy = hasKw(kws, 'HEAVY');
  const isHazardous = hasKw(kws, 'HAZARDOUS');
  const rawIgnoresCover =
    hasKw(kws, 'IGNORES COVER') || (input.isGuided && input.observerHasMarkerlight);
  const targetStealthActive = !isMelee && Boolean(input.targetHasStealth);
  const ignoresCoverNegatedByStealth = rawIgnoresCover && targetStealthActive;
  const effectiveIgnoresCover = rawIgnoresCover && !targetStealthActive;
  const effectiveHasCover = !isMelee && (input.hasCover || targetStealthActive);
  // 可能是骰子，例如 [SUSTAINED HITS D3]，平均就用骰子的平均
  const sustainedX = expectedDiceValue(getKeywordAmount(kws, 'SUSTAINED HITS') || '0');
  const rapidFireX = expectedDiceValue(getKeywordAmount(kws, 'RAPID FIRE') || '0');
  const meltaX = getKwNum(kws, 'MELTA');
  const blastX = getKwNum(kws, 'BLAST');
  const cleaveX = getKwNum(kws, 'CLEAVE');

  const rawSkillMatch = input.weapon.skill.match(/(\d)/);
  let skillNum = rawSkillMatch ? parseInt(rawSkillMatch[1], 10) : 4;

  if (!isTorrent) {
    if (input.weapon.type === 'ranged' && input.isGuided) {
      skillNum = Math.max(2, skillNum - 1);
      activeTags.push('FTGG 引導 (BS 改善 1)');
    }
    if (!isMelee && effectiveHasCover && !effectiveIgnoresCover) {
      skillNum = Math.min(6, skillNum + 1);
      if (ignoresCoverNegatedByStealth) {
        activeTags.push('v1.7 規則 24.18：目標具 [隱匿 Stealth]，[無視掩體] 無效（維持 -1 BS 掩體減益）');
      } else if (targetStealthActive && !input.hasCover) {
        activeTags.push('目標具 [隱匿 Stealth · 12"外]：遠程 BS -1');
      } else {
        activeTags.push('11版掩體 (-1 BS)');
      }
    } else if (!isMelee && effectiveHasCover && effectiveIgnoresCover) {
      activeTags.push('無視掩體 [IGNORES COVER]');
    }
    if (input.weapon.type === 'ranged' && isHeavy && input.moved3OrLess) {
      skillNum = Math.max(2, skillNum - 1);
      activeTags.push('HEAVY (移動≤3" +1命中)');
    }
  } else {
    activeTags.push('TORRENT (自動命中)');
  }

  let bonusAtk = 0;
  if (rapidFireX > 0 && input.withinHalfRange) {
    bonusAtk += rapidFireX;
    activeTags.push(`RAPID FIRE +${rapidFireX}`);
  }
  if (blastX > 0 && input.targetModels >= 5) {
    const b = Math.floor(input.targetModels / 5) * blastX;
    bonusAtk += b;
    activeTags.push(`BLAST +${b}`);
  }
  // 24.06：這把的攻擊全打同一個目標時才有
  if (cleaveX > 0 && input.targetModels >= 5) {
    const c = Math.floor(input.targetModels / 5) * cleaveX;
    bonusAtk += c;
    activeTags.push(`CLEAVE +${c}`);
  }

  const bonusDmg = meltaX > 0 && input.withinHalfRange ? meltaX : 0;
  if (bonusDmg > 0) activeTags.push(`MELTA +${bonusDmg}傷`);
  if (isLethal) activeTags.push('LETHAL HITS');
  if (sustainedX > 0) activeTags.push(`SUSTAINED HITS ${sustainedX}`);
  if (isDevastating) activeTags.push('DEVASTATING WOUNDS');
  if (isTwinLinked) activeTags.push('TWIN-LINKED');

  const expectedAttacks = (expectedDiceValue(input.weapon.attacks) + bonusAtk) * Math.max(1, input.weaponCount);
  // 24.03：對的目標，未修正擲到 Y+ 就是暴擊致傷，一定成功
  const critWoundNeeded = getCritWoundNeeded(kws, input.targetKeywords);
  const woundNeeded = Math.min(
    withRollModifier(getWoundRollNeeded(input.weapon.strength, input.targetToughness), input.woundModifier),
    critWoundNeeded
  );
  if (critWoundNeeded < 6) activeTags.push(`ANTI ${critWoundNeeded}+`);
  const saveAfterAp = input.targetSave - input.weapon.ap;
  const effectiveSave = Math.min(saveAfterAp, input.targetInvuln ?? 7);

  let pHit = 1;
  let pCritHit = 0;
  if (!isTorrent) {
    const base = Math.max(0, (7 - withRollModifier(skillNum, input.hitModifier)) / 6);
    const crit = 1 / 6;
    if (input.rerollHits === 'ones') {
      pHit = base + (1 / 6) * base;
      pCritHit = crit + (1 / 6) * crit;
    } else if (input.rerollHits === 'all') {
      pHit = base + (1 - base) * base;
      pCritHit = crit + (1 - base) * crit;
    } else {
      pHit = base;
      pCritHit = crit;
    }
  }

  const expectedHits = expectedAttacks * (pHit + pCritHit * sustainedX);
  const rrWound = isTwinLinked ? 'all' : input.rerollWounds;
  const baseW = Math.max(0, (7 - woundNeeded) / 6);
  const pWound =
    rrWound === 'all' ? baseW + (1 - baseW) * baseW : rrWound === 'ones' ? baseW + (1 / 6) * baseW : baseW;
  const critW = (7 - critWoundNeeded) / 6;
  const pCritW = rrWound === 'all' ? critW * (2 - baseW) : rrWound === 'ones' ? critW * (7 / 6) : critW;

  const autoWounds = isLethal ? expectedAttacks * pCritHit : 0;
  const hitsRollingWound = Math.max(0, expectedHits - autoWounds);
  const devWounds = isDevastating ? hitsRollingWound * pCritW : 0;
  const normalWounds = autoWounds + hitsRollingWound * (isDevastating ? Math.max(0, pWound - pCritW) : pWound);
  const expectedWounds = normalWounds + devWounds;

  const pFailSave = effectiveSave >= 7 ? 1 : (effectiveSave - 1) / 6;
  const dmgEach = expectedDiceValue(input.weapon.damage) + bonusDmg;
  const expectedDamage = (normalWounds * pFailSave + devWounds) * dmgEach;
  const effectiveDmgPerModel = Math.min(dmgEach, input.targetWounds);
  const expectedKills = Math.min(
    input.targetModels,
    ((normalWounds * pFailSave + devWounds) * effectiveDmgPerModel) / Math.max(1, input.targetWounds)
  );

  return {
    effectiveSkill: isTorrent ? 'AUTO' : `${skillNum}+`,
    hitRatePct: Number((pHit * 100).toFixed(1)),
    woundNeeded,
    effectiveSave,
    expectedAttacks: Number(expectedAttacks.toFixed(2)),
    expectedHits: Number(expectedHits.toFixed(2)),
    expectedWounds: Number(expectedWounds.toFixed(2)),
    expectedDamage: Number(expectedDamage.toFixed(2)),
    expectedKills: Number(expectedKills.toFixed(2)),
    hazardousRiskPerWeapon: isHazardous
      ? '11版危險檢定 (1–2 觸發，機率 33.3% / 把)：普模 1 傷，載具/怪獸/角色 3 傷'
      : null,
    activeTags,
    ignoresCoverNegatedByStealth,
  };
}
