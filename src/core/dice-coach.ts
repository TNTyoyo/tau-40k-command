import type { WeaponProfile } from '../types/schema.ts';
import {
  calculateQuickAttack11e,
  expectedDiceValue,
  getWoundRollNeeded,
  withRollModifier,
} from './math-engine.ts';
import { applyTargetKeywords, describeTargetZh, getAntiKeywords, getCritWoundNeeded, getKeywordAmount, matchesTarget } from './weapon-keywords.ts';

export interface TargetPreset {
  id: string;
  labelZh: string;
  shortSpecZh: string;
  toughness: number;
  save: number;
  invuln?: number;
  wounds: number;
  models: number;
  keywords: string[];
}

export const TARGET_PRESETS: TargetPreset[] = [
  {
    id: 'light-infantry',
    labelZh: '輕步兵',
    shortSpecZh: 'T3 · Sv5+ · W1',
    toughness: 3,
    save: 5,
    wounds: 1,
    models: 10,
    keywords: ['INFANTRY'],
  },
  {
    id: 'space-marine',
    labelZh: '星際戰士',
    shortSpecZh: 'T5 · Sv3+ · W2',
    toughness: 5,
    save: 3,
    wounds: 2,
    models: 5,
    keywords: ['INFANTRY'],
  },
  {
    id: 'heavy-elite',
    labelZh: '重甲精英',
    shortSpecZh: 'T5 · Sv2+/4++ · W3',
    toughness: 5,
    save: 2,
    invuln: 4,
    wounds: 3,
    models: 5,
    keywords: ['INFANTRY'],
  },
  {
    id: 'vehicle-monster',
    labelZh: '坦克／巨獸',
    shortSpecZh: 'T10 · Sv3+ · W12',
    toughness: 10,
    save: 3,
    wounds: 12,
    models: 1,
    keywords: ['VEHICLE'],
  },
];

/** Lowest / highest result of a damage expression such as "2", "D3", "D6+1" or "2D6". */
export function getDamageRange(expr: string): { min: number; max: number } {
  const clean = expr.trim().toUpperCase().replace(/\s+/g, '');
  if (/^\d+$/.test(clean)) return { min: parseInt(clean, 10), max: parseInt(clean, 10) };
  const m = clean.match(/^(\d*)D(\d+)([+-]\d+)?$/);
  if (!m) return { min: 1, max: 1 };
  const count = m[1] ? parseInt(m[1], 10) : 1;
  const bonus = m[3] ? parseInt(m[3], 10) : 0;
  return { min: Math.max(1, count + bonus), max: count * parseInt(m[2], 10) + bonus };
}

/**
 * Weapons carried by every model scale down with casualties; special weapons are kept
 * (players normally remove regular models first) but never exceed the surviving models.
 */
export function scaleWeaponCountToSurvivors(
  equipped: number,
  startingModels: number,
  currentModels: number
): number {
  if (startingModels <= 0 || currentModels >= startingModels) return Math.max(1, equipped);
  const alive = Math.max(1, currentModels);
  if (equipped % startingModels === 0) return (equipped / startingModels) * alive;
  return Math.max(1, equipped > startingModels ? Math.ceil((equipped * alive) / startingModels) : Math.min(equipped, alive));
}

export interface DiceCoachInput {
  weapon: WeaponProfile;
  weaponCount: number;
  targetToughness: number;
  targetSave: number;
  targetInvuln?: number;
  targetWounds: number;
  targetModels: number;
  /** 目標的不知痛，例如 5 代表 5+；沒有就不給 */
  targetFeelNoPain?: number;
  hasCover: boolean;
  targetHasStealth?: boolean;
  isGuided?: boolean;
  observerHasMarkerlight?: boolean;
  withinHalfRange?: boolean;
  moved3OrLess?: boolean;
  /** 命中骰、致傷骰的加減（玩家自己選的，最多 ±1）。掩體改的是 BS，不算在這裡 */
  hitModifier?: number;
  woundModifier?: number;
  extraKeywords?: string[];
  /** 目標的關鍵字（整支部隊的都算），給 [ANTI] 用；不知道就不給 */
  targetKeywords?: string[];
  /** Actual dice results entered by player during tabletop play (optional override for next step's dice count). */
  /** 玩家改過的命中骰顆數（例如有的模型打不到）；攻擊數固定的武器才用得到 */
  hitDice?: number;
  actualHits?: number;
  actualWounds?: number;
  actualFailedSaves?: number;
}

export type DiceCoachStepId = 'hit' | 'wound' | 'save' | 'damage';

export interface DiceCoachStep {
  id: DiceCoachStepId;
  stepNum: number;
  titleZh: string;
  titleEn: string;
  diceCountLabel: string;
  thresholdLabel: string;
  /** What the two big boxes are called when nothing is rolled in this step */
  diceCaptionZh?: string;
  thresholdCaptionZh?: string;
  plainExplainZh: string;
  remindersZh: string[];
  isAutoSuccess?: boolean;
  isUnmodifiableFail?: boolean;
}

export interface DiceCoachPlan {
  isMelee: boolean;
  effectiveSkill: string;
  /** 命中骰、致傷骰面要擲到幾：掩體、反○○ 和 ±1 都算進去了。畫面和擲骰器都用這兩個 */
  hitNeeded: number;
  woundNeeded: number;
  effectiveSave: number;
  ignoresCoverNegatedByStealth: boolean;
  suggestedAttackCount: number;
  /** 每把武器的攻擊數要先擲骰時（例如 D6）才有，給擲骰器用；數字固定就是 null */
  attackRoll: { dice: string[]; plus: number } | null;
  /** 照這把武器的規則，最多可能命中幾顆（連擊多出來的也算） */
  maxHits: number;
  /** 給擲骰器用：擲出 6 或暴擊時會多發生什麼 */
  effects: { torrent: boolean; lethal: boolean; sustained: string; devastating: boolean; critWoundNeeded: number };
  damagePerHitLabel: string;
  /** Possible damage of one unsaved attack (Melta already included). */
  damageRange: { min: number; max: number };
  /** Dice carried into each step: the player's real result, or the average when not entered yet. */
  carried: { hits: number; wounds: number; failedSaves: number };
  steps: [DiceCoachStep, DiceCoachStep, DiceCoachStep, DiceCoachStep];
}

const modifierZh = (what: string, need: number, before: number, modifier = 0) =>
  modifier
    ? `別的規則讓${what}骰${modifier > 0 ? '加' : '減'} 1，${need === before ? `門檻還是 ${need}+` : `所以骰面 ${need}+ 就算過`}。`
    : '';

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

/**
 * Produces a beginner-friendly 4-step tabletop dice plan (Hit -> Wound -> Save -> Damage)
 * strictly aligned with Warhammer 40,000 11th Edition & Balance Update v1.7.
 */
export function buildDiceCoachPlan(input: DiceCoachInput): DiceCoachPlan {
  const allKws = [...input.weapon.keywords, ...(input.extraKeywords ?? [])];
  const kws = applyTargetKeywords(allKws, input.targetKeywords);
  const isMelee =
    input.weapon.type === 'melee' || input.weapon.range.trim().toLowerCase() === 'melee';
  const count = Math.max(1, input.weaponCount);
  const isTorrent = hasKw(kws, 'TORRENT');
  const isLethal = hasKw(kws, 'LETHAL HITS');
  const isDevastating = hasKw(kws, 'DEVASTATING WOUNDS');
  const isTwinLinked = hasKw(kws, 'TWIN-LINKED');
  const isHeavy = hasKw(kws, 'HEAVY');
  const isHazardous = hasKw(kws, 'HAZARDOUS');
  const sustained = getKeywordAmount(kws, 'SUSTAINED HITS');
  const rapidFire = input.withinHalfRange ? getKeywordAmount(kws, 'RAPID FIRE') : '';
  const meltaX = getKwNum(kws, 'MELTA');
  const blastX = getKwNum(kws, 'BLAST');
  const cleaveX = getKwNum(kws, 'CLEAVE');

  const calc = calculateQuickAttack11e({
    weapon: input.weapon,
    weaponCount: count,
    targetToughness: input.targetToughness,
    targetSave: input.targetSave,
    targetInvuln: input.targetInvuln,
    targetWounds: input.targetWounds,
    targetModels: input.targetModels,
    hasCover: isMelee ? false : input.hasCover,
    targetHasStealth: isMelee ? false : input.targetHasStealth,
    isGuided: Boolean(input.isGuided),
    observerHasMarkerlight: Boolean(input.observerHasMarkerlight),
    withinHalfRange: Boolean(input.withinHalfRange),
    moved3OrLess: Boolean(input.moved3OrLess),
    rerollHits: 'none',
    rerollWounds: 'none',
    hitModifier: input.hitModifier,
    woundModifier: input.woundModifier,
    extraKeywords: input.extraKeywords,
    targetKeywords: input.targetKeywords,
  });

  const skillNeeded = parseInt(calc.effectiveSkill, 10);
  const hitNeeded = isTorrent || !skillNeeded ? 7 : withRollModifier(skillNeeded, input.hitModifier);

  const baseAtkExpr = input.weapon.attacks.trim().toUpperCase();
  // 半距內的 [RAPID FIRE D6+3] 也要擲骰才知道多幾顆
  const rapidIsRandom = rapidFire !== '' && !/^\d+$/.test(rapidFire);
  const attackDice = [baseAtkExpr, ...(rapidIsRandom ? [rapidFire] : [])].filter((e) => !/^\d+$/.test(e));
  const isFixedNumeric = attackDice.length === 0;
  const bonusPerWeapon =
    (rapidFire && !rapidIsRandom ? parseInt(rapidFire, 10) : 0) +
    Math.floor(input.targetModels / 5) * (blastX + cleaveX);

  let diceCountLabel: string;
  let suggestedAttackCount: number;
  let fullAttackCount = 0;
  if (isFixedNumeric) {
    fullAttackCount = (parseInt(baseAtkExpr, 10) + bonusPerWeapon) * count;
    suggestedAttackCount = input.hitDice ?? fullAttackCount;
    diceCountLabel = `${suggestedAttackCount} 顆`;
  } else {
    suggestedAttackCount = Math.max(1, Math.round(calc.expectedAttacks));
    const bonusSuffix = bonusPerWeapon > 0 ? ` + ${bonusPerWeapon * count}` : '';
    diceCountLabel = `${count}×(${rapidIsRandom ? `${baseAtkExpr}+${rapidFire}` : baseAtkExpr})${bonusSuffix}`;
  }
  const attackRoll = isFixedNumeric
    ? null
    : {
        dice: Array.from({ length: count }, () => attackDice).flat(),
        plus: (bonusPerWeapon + (/^\d+$/.test(baseAtkExpr) ? parseInt(baseAtkExpr, 10) : 0)) * count,
      };

  const mostDice = attackRoll
    ? attackRoll.dice.reduce((sum, d) => sum + getDamageRange(d).max, attackRoll.plus)
    : suggestedAttackCount;
  const maxHits = mostDice * (sustained ? 1 + getDamageRange(sustained).max : 1);

  // Step 1: Hit
  const hitReminders: string[] = [];
  if (bonusPerWeapon > 0 || rapidIsRandom) {
    if (rapidFire) {
      hitReminders.push(`速射 [Rapid Fire ${rapidFire}] 半距內已自動加攻擊骰`);
    }
    if (blastX > 0 && input.targetModels >= 5) {
      hitReminders.push(`爆炸 [Blast] 目標 ${input.targetModels} 模，已自動加攻擊骰`);
    }
    if (cleaveX > 0 && input.targetModels >= 5) {
      hitReminders.push(`劈斬 [Cleave ${cleaveX}] 目標 ${input.targetModels} 模，已自動加攻擊骰（這把的攻擊全打同一個目標才有）`);
    }
  }
  if (isLethal) {
    hitReminders.push('致命命中 [Lethal Hits]：擲出 6 直接跳過致傷，視為成功致傷！');
  }
  if (sustained) {
    hitReminders.push(`連擊命中 [Sustained Hits ${sustained}]：每顆 6 額外多 +${sustained} 顆命中！`);
  }
  if (calc.ignoresCoverNegatedByStealth) {
    hitReminders.push('v1.7 規則 24.18：目標具 [隱匿 Stealth]，[無視掩體] 直接無效，維持 BS -1！');
  }
  if (!isMelee && isHeavy && input.moved3OrLess) {
    hitReminders.push('重型 [Heavy]：本回合移動 ≤ 3"，BS 改善 1 點。');
  }
  if (isTorrent) {
    hitReminders.push('洪流 [Torrent]：直接全部命中，不用擲命中骰！');
  }

  const rawSkillMatch = input.weapon.skill.match(/(\d)\+/);
  const rawSkillLabel = rawSkillMatch ? `${rawSkillMatch[1]}+` : input.weapon.skill;
  let hitExplainZh: string;
  if (isTorrent) {
    hitExplainZh = `此武器具備 [Torrent]，${diceCountLabel} 攻擊全部自動命中，直接進入下一步「致傷」。`;
  } else if (isMelee) {
    hitExplainZh = `近戰不受掩體影響，使用武器技巧 WS ${calc.effectiveSkill}，擲出 ${calc.effectiveSkill} 以上算命中。`;
  } else if (calc.ignoresCoverNegatedByStealth) {
    hitExplainZh = `原始 BS ${rawSkillLabel}，目標具 [隱匿 Stealth] 使 [無視掩體] 失效，套用 11 版掩體減益改擲 ${calc.effectiveSkill}。`;
  } else if (input.hasCover && rawSkillLabel !== calc.effectiveSkill && !input.isGuided) {
    hitExplainZh = `原始 BS ${rawSkillLabel}，目標有掩體，難 1 點，改為擲 ${calc.effectiveSkill} 才算命中。`;
  } else if (input.isGuided && input.observerHasMarkerlight && input.hasCover) {
    hitExplainZh = `已受 FTGG 引導（BS 改善 1）且標記光無視掩體，命中門檻為 ${calc.effectiveSkill}。`;
  } else if (input.isGuided) {
    hitExplainZh = `已套用 FTGG 引導修正，最終命中門檻為 ${calc.effectiveSkill}。`;
  } else if (input.hasCover) {
    hitExplainZh = `原始 BS ${rawSkillLabel}，掩體讓 BS 變差 1，但被武器加成抵銷，命中門檻為 ${calc.effectiveSkill}。`;
  } else {
    hitExplainZh = `原始 BS ${rawSkillLabel}，無掩體減益，最終命中門檻為 ${calc.effectiveSkill}。`;
  }

  const hitStep: DiceCoachStep = {
    id: 'hit',
    stepNum: 1,
    titleZh: '命中檢定',
    titleEn: 'Hit Roll',
    diceCountLabel,
    ...(isTorrent ? { diceCaptionZh: isFixedNumeric ? '攻擊數（不用擲）' : '攻擊數', thresholdCaptionZh: '命中' } : {}),
    thresholdLabel: isTorrent ? '自動命中' : hitNeeded < 7 ? `${hitNeeded}+` : calc.effectiveSkill,
    plainExplainZh: hitExplainZh + (isTorrent ? '' : modifierZh('命中', hitNeeded, skillNeeded, input.hitModifier)),
    remindersZh: hitReminders,
    isAutoSuccess: isTorrent,
  };

  // Step 2: Wound
  const baseWoundNeeded = getWoundRollNeeded(input.weapon.strength, input.targetToughness);
  // 24.03：對的目標，未修正擲到 Y+ 就是暴擊致傷，不管韌性多高
  const critWoundNeeded = getCritWoundNeeded(kws, input.targetKeywords);
  const unmodifiedWound = Math.min(baseWoundNeeded, critWoundNeeded);
  const woundNeeded = calc.woundNeeded;
  const usedAnti = getAntiKeywords(kws).find(
    (a) => a.value === critWoundNeeded && matchesTarget(a.target, input.targetKeywords ?? [])
  );
  const s = input.weapon.strength;
  const t = input.targetToughness;
  let woundRelationZh = '';
  if (s >= t * 2) woundRelationZh = `力量 S${s} 達目標韌性 T${t} 兩倍以上，2+ 致傷`;
  else if (s > t) woundRelationZh = `力量 S${s} 大於目標韌性 T${t}，3+ 致傷`;
  else if (s === t) woundRelationZh = `力量 S${s} 等於目標韌性 T${t}，4+ 致傷`;
  else if (s * 2 <= t) woundRelationZh = `力量 S${s} 不到目標韌性 T${t} 一半，6+ 致傷`;
  else woundRelationZh = `力量 S${s} 小於目標韌性 T${t}，5+ 致傷`;

  const antiHelps = usedAnti && critWoundNeeded < baseWoundNeeded;
  if (antiHelps) woundRelationZh = `${woundRelationZh}。但這把剋${describeTargetZh(usedAnti.target)}，改成 ${critWoundNeeded}+ 就致傷`;
  const critZh = critWoundNeeded < 6 ? `${critWoundNeeded} 以上` : '6 ';

  const woundReminders: string[] = [];
  if (usedAnti) {
    woundReminders.push(
      `反${describeTargetZh(usedAnti.target)} [Anti] ${critWoundNeeded}+：骰面擲出 ${critWoundNeeded} 以上就是暴擊致傷，一定成功${antiHelps ? '' : '（本來的門檻就不比它難）'}。`
    );
  }
  if (isTwinLinked) {
    woundReminders.push('雙聯 [Twin-linked]：沒致傷成功的骰子可全部重擲一次！');
  }
  if (isDevastating) {
    woundReminders.push(`毀滅創傷 [Devastating Wounds]：擲出 ${critZh}直接變致命傷，對手不能擲豁免！`);
  }
  if (hasKw(kws, 'LANCE')) {
    woundReminders.push('長矛 [Lance]：這隊這回合有衝鋒的話，致傷骰 +1。上面的門檻還沒算進去。');
  }
  if (isLethal) {
    woundReminders.push('提示：命中階段擲出的 6 已自動算致傷，不用再擲這一步！');
  }

  // Averages are carried on unrounded: rounding every step drifts away from the real average
  const hitsExact = input.actualHits ?? Math.max(0, calc.expectedHits) * (fullAttackCount > 0 ? suggestedAttackCount / fullAttackCount : 1);
  const woundInputCount = Math.round(hitsExact);
  const woundStep: DiceCoachStep = {
    id: 'wound',
    stepNum: 2,
    titleZh: '致傷檢定',
    titleEn: 'Wound Roll',
    diceCountLabel: `${woundInputCount} 顆`,
    thresholdLabel: `${woundNeeded}+`,
    plainExplainZh: `${woundRelationZh}。${modifierZh('致傷', woundNeeded, unmodifiedWound, input.woundModifier)}拿剛才命中的那幾顆，擲致傷骰；沒過的移開。`,
    remindersZh: woundReminders,
  };

  // Step 3: Save
  const saveAfterAp = input.targetSave - input.weapon.ap;
  const usingInvuln = Boolean(input.targetInvuln && input.targetInvuln < saveAfterAp);
  const effectiveSave = Math.min(saveAfterAp, input.targetInvuln ?? 7);
  const isUnmodifiableFail = effectiveSave >= 7;
  const woundsExact =
    input.actualWounds ??
    (calc.expectedHits > 0 ? hitsExact * Math.min(1, calc.expectedWounds / calc.expectedHits) : 0);
  const saveInputCount = Math.round(woundsExact);
  const saveReminders: string[] = [];
  if (!isMelee) {
    saveReminders.push('11 版重點：掩體改扣攻擊方 BS，這裡不再幫對手加護甲豁免！');
  }
  if (usingInvuln) {
    saveReminders.push(`已改用較佳的無敵豁免 ${input.targetInvuln}++（無視 AP 貫穿）。`);
  }
  if (isDevastating) {
    saveReminders.push(`毀滅創傷 [Devastating Wounds]：剛才致傷擲出 ${critZh}的不能擋，對手只擲其他幾顆。填「沒擋下」時，把這幾顆也算進去。`);
  }

  const saveStep: DiceCoachStep = {
    id: 'save',
    stepNum: 3,
    titleZh: '對手豁免',
    titleEn: 'Saving Throw',
    diceCountLabel: `${saveInputCount} 顆`,
    ...(isUnmodifiableFail ? { diceCaptionZh: '不用擲，全部受傷', thresholdCaptionZh: '豁免' } : {}),
    thresholdLabel: isUnmodifiableFail ? '擋不了' : `${effectiveSave}+`,
    plainExplainZh: isUnmodifiableFail
      ? `對手護甲 ${input.targetSave}+ 被 AP${input.weapon.ap} 完全貫穿且無更佳無敵豁免，全部直接算受傷！`
      : usingInvuln
        ? `原護甲經 AP${input.weapon.ap} 變成 ${saveAfterAp}+，因此對手改擲無敵豁免 ${effectiveSave}+。`
        : `輪到對手擲骰：護甲 ${input.targetSave}+ 經 AP${input.weapon.ap} 修正後，要擲出 ${effectiveSave}+ 才擋得下。`,
    remindersZh: saveReminders,
    isUnmodifiableFail,
  };

  // Step 4: Damage
  const meltaBonus = meltaX > 0 && input.withinHalfRange ? meltaX : 0;
  const baseDmg = input.weapon.damage.trim().toUpperCase();
  const damagePerHitLabel = meltaBonus > 0 ? `${baseDmg}+${meltaBonus}` : baseDmg;
  const failedSaveCount =
    input.actualFailedSaves ??
    Math.max(
      0,
      Math.round(
        isUnmodifiableFail
          ? woundsExact
          : woundsExact * ((effectiveSave - 1) / 6)
      )
    );
  const dmgIsFixed = /^\d+$/.test(baseDmg);
  const baseRange = getDamageRange(baseDmg);
  const damageRange = { min: baseRange.min + meltaBonus, max: baseRange.max + meltaBonus };
  // Excess damage never spills over, so one attack can remove at most one model's wounds
  const fixedDmgOverkill = dmgIsFixed && damageRange.max > input.targetWounds;
  const totalFixedDmg = dmgIsFixed
    ? failedSaveCount * Math.min(damageRange.max, input.targetWounds)
    : null;
  const avgDmgEach = expectedDiceValue(baseDmg) + meltaBonus;

  const damageReminders: string[] = [];
  if (meltaBonus > 0) {
    damageReminders.push(`熱熔 [Melta ${meltaX}] 半距內已自動 +${meltaBonus} 點傷害！`);
  }
  if (isHazardous) {
    damageReminders.push('危險 [Hazardous]：射完後每把武器擲 1D6，擲出 1–2 過熱（普模 1 傷，載具／怪獸／角色 3 傷）！');
  }
  damageReminders.push('多出來的溢出傷害不會轉移到同隊其他模型身上。');

  // 有不知痛時還不能直接扣，要等對手先擲
  const fnp = totalFixedDmg !== null && failedSaveCount > 0 ? input.targetFeelNoPain : undefined;

  const damageStep: DiceCoachStep = {
    id: 'damage',
    stepNum: 4,
    titleZh: '傷害結算',
    titleEn: 'Damage',
    diceCaptionZh: totalFixedDmg !== null ? '沒擋下' : '擲傷害',
    thresholdCaptionZh: fnp ? '對手先擲不知痛' : totalFixedDmg !== null ? '不用擲，直接扣' : '每次擲',
    diceCountLabel: totalFixedDmg !== null ? `${failedSaveCount} 顆` : `${failedSaveCount} 次`,
    thresholdLabel: fnp ? `${fnp}+` : totalFixedDmg !== null ? `共 ${totalFixedDmg} 傷` : damagePerHitLabel,
    plainExplainZh: fnp
      ? `對手沒擋下 ${failedSaveCount} 顆，每顆 ${damagePerHitLabel} 點傷害。先別扣血，對手還能擲骰擋掉一些。`
      : totalFixedDmg !== null
        ? fixedDmgOverkill
          ? `對手沒擋下 ${failedSaveCount} 顆，每次 ${damagePerHitLabel} 點，但目標每模只有 ${input.targetWounds} 血，多的傷害會浪費掉，所以最多扣 ${totalFixedDmg} 點。`
          : `對手沒擋下 ${failedSaveCount} 顆，每次 ${damagePerHitLabel} 點，合計扣減 ${totalFixedDmg} 點血量（目標每模 ${input.targetWounds} 血）。`
        : `對手沒擋下 ${failedSaveCount} 顆，每顆擲 ${damagePerHitLabel}（平均約 ${avgDmgEach.toFixed(1)} 點）決定傷害。`,
    remindersZh: damageReminders,
  };

  return {
    isMelee,
    effectiveSkill: isTorrent ? 'AUTO' : calc.effectiveSkill,
    hitNeeded,
    woundNeeded,
    effectiveSave,
    ignoresCoverNegatedByStealth: calc.ignoresCoverNegatedByStealth,
    suggestedAttackCount,
    attackRoll,
    maxHits,
    effects: { torrent: isTorrent, lethal: isLethal, sustained, devastating: isDevastating, critWoundNeeded },
    damagePerHitLabel,
    damageRange,
    carried: { hits: woundInputCount, wounds: saveInputCount, failedSaves: failedSaveCount },
    steps: [hitStep, woundStep, saveStep, damageStep],
  };
}
