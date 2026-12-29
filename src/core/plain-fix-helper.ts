import { plainPendingText } from './pending-data.ts';
import { FORCE_DISPOSITION_MAP, normalizeDispositionId } from '../data/mission-deck-11e.ts';
import type {
  ArmyRoster,
  Detachment,
  Enhancement,
  FactionBaselineData,
  ForceDispositionId,
  ValidationIssue,
} from '../types/schema.ts';
import { evaluateRoster, findWarlordCandidate, isUnitEligibleForEnhancements, pickDetachment, pickWarlordAfterAdding, type RosterSummary } from './builder-engine.ts';
import { findEnhancement } from './enhancement-stats.ts';
import { plainName } from './roll-reminders.ts';
import { findUnattachedSupports, getLeadOptions, getRosterUnitLabels } from './roster-attachments.ts';

export type PlainFixActionType =
  | 'SET_WARLORD'
  | 'KEEP_FIRST_WARLORD'
  | 'REMOVE_LAST_UNIT'
  | 'SWITCH_TO_INCURSION'
  | 'SWITCH_TO_STRIKE_FORCE'
  | 'KEEP_FIRST_DETACHMENT'
  | 'SWITCH_DETACHMENT'
  | 'REMOVE_EXCESS_COPY'
  | 'REMOVE_LAST_ENHANCEMENT'
  | 'REMOVE_ENHANCEMENT'
  | 'FIX_WARGEAR'
  | 'FILTER_CHARACTER'
  | 'ATTACH_SUPPORT'
  | 'ADD_BODYGUARD';

export interface PlainFixItem {
  id: string;
  severity: 'error' | 'warning';
  code: string;
  titleZh: string;
  reasonZh: string;
  actionLabelZh?: string;
  actionType?: PlainFixActionType;
  targetInstanceId?: string;
  targetUnitId?: string;
  targetDetachmentId?: string;
  /** 另一個解法：換回能用的分遣隊 */
  altDetachment?: { id: string; labelZh: string };
}

/** Units the faction validators treat as Supreme Commander even without that keyword in the data. */
const SUPREME_COMMANDER_IDS = new Set([
  'tau-shadowsun',
  'cust-trajann-valoris',
  'ork-ghazghkull-thraka',
  'admech-belisarius-cawl',
  'admech-thulia-ghuld',
]);

/** A detachment under which this problem is gone and no new one appears; null when the detachment is not the cause. */
function findDetachmentWithout(
  roster: ArmyRoster,
  faction: FactionBaselineData,
  summary: RosterSummary,
  code: string
): Detachment | null {
  const known = new Set(summary.issues.filter((i) => i.severity === 'error').map((i) => i.code));
  known.delete(code);
  return (
    faction.detachments.find((det) => {
      if (roster.selectedDetachmentIds.includes(det.id) || pickDetachment(roster.battleSize, [], det).blockedZh) {
        return false;
      }
      const { issues } = evaluateRoster({ ...roster, selectedDetachmentIds: [det.id] }, faction);
      return issues.every((i) => i.severity !== 'error' || known.has(i.code));
    }) ?? null
  );
}

/** Data texts open with 「違規：」 and shout; the player did nothing wrong, so say it calmly. */
const calm = (text: string) => text.replace(/^違規[：:]\s*/, '').replace(/[！!]$/, '。');

/**
 * Translates technical 11E validation issues into plain-language Traditional Chinese
 * explanations paired with a concrete 1-tap fix action for mobile beginners.
 */
export function buildPlainValidationFixes(
  roster: ArmyRoster,
  faction: FactionBaselineData,
  summary: RosterSummary
): PlainFixItem[] {
  const unitMap = new Map(faction.units.map((u) => [u.id, u]));
  const items: PlainFixItem[] = [];
  const unitLabels = getRosterUnitLabels(roster, faction);
  let hasWargearFix = false;
  // Trying every detachment is the slow part, so each kind of problem is looked up once
  const betterFor = new Map<string, Detachment | null>();

  for (let idx = 0; idx < summary.issues.length; idx += 1) {
    const issue: ValidationIssue = summary.issues[idx];
    const id = `${issue.code}-${idx}`;

    if (issue.code === 'NO_WARLORD') {
      const candidateId = findWarlordCandidate(roster, faction);
      const firstEligible = roster.units.find((ru) => ru.instanceId === candidateId);
      if (firstEligible) {
        const ds = unitMap.get(firstEligible.unitId);
        const name = ds?.nameZh ?? ds?.nameEn ?? '角色';
        items.push({
          id,
          severity: 'warning',
          code: issue.code,
          titleZh: '還沒指定戰帥（Warlord）',
          reasonZh: '每支軍隊需要一位領袖帶隊，否則無法完成合規開戰。',
          actionLabelZh: `點此設「${name}」為戰帥`,
          actionType: 'SET_WARLORD',
          targetInstanceId: firstEligible.instanceId,
        });
      } else {
        items.push({
          id,
          severity: 'warning',
          code: issue.code,
          titleZh: '軍表還沒有角色（Character）可當戰帥',
          reasonZh: '先從清單勾選至少 1 位「角色 / 史詩英雄」來擔任戰帥。',
          actionLabelZh: '只看可當戰帥的角色',
          actionType: 'FILTER_CHARACTER',
        });
      }
      continue;
    }

    if (issue.code === 'MULTIPLE_WARLORDS') {
      const firstWarlord = roster.units.find((ru) => ru.isWarlord);
      items.push({
        id,
        severity: 'error',
        code: issue.code,
        titleZh: '指定了超過 1 位戰帥（Warlord）',
        reasonZh: '全軍只能有 1 位戰帥，系統可以幫你保留第一位。',
        actionLabelZh: '只保留第一位戰帥',
        actionType: 'KEEP_FIRST_WARLORD',
        targetInstanceId: firstWarlord?.instanceId,
      });
      continue;
    }

    if (issue.code.endsWith('SUPREME_COMMANDER_WARLORD')) {
      const commander = roster.units.find(
        (ru) =>
          SUPREME_COMMANDER_IDS.has(ru.unitId) ||
          unitMap.get(ru.unitId)?.keywords.some((k) => k.toUpperCase() === 'SUPREME COMMANDER')
      );
      const ds = commander && unitMap.get(commander.unitId);
      items.push({
        id,
        severity: issue.severity,
        code: issue.code,
        titleZh: '最高指揮官必須當戰帥',
        reasonZh: issue.messageZh,
        actionLabelZh: ds ? `設「${ds.nameZh ?? ds.nameEn}」為戰帥` : undefined,
        actionType: ds ? 'SET_WARLORD' : undefined,
        targetInstanceId: commander?.instanceId,
      });
      continue;
    }

    if (issue.code === 'OVER_POINTS') {
      const lastUnit = roster.units[roster.units.length - 1];
      const lastDs = lastUnit ? unitMap.get(lastUnit.unitId) : undefined;
      const overBy = Math.abs(summary.remainingPoints);
      if (roster.battleSize === 'practice-500') {
        items.push({
          id,
          severity: 'error',
          code: issue.code,
          titleZh: `超過 500 分練習上限（超出 ${overBy} 分）`,
          reasonZh: '模型總分超過新手練習局上限，你可以升級成 1,000 分標準局或移除最後加入的單位。',
          actionLabelZh: '改用 1,000 分標準局',
          actionType: 'SWITCH_TO_INCURSION',
        });
      } else if (lastUnit) {
        items.push({
          id,
          severity: 'error',
          code: issue.code,
          titleZh: `總分超出上限 ${overBy} 分`,
          reasonZh: `目前 ${summary.totalPoints} / ${summary.sizeRules.pointsLimit} 分，先移除一個單位就能立刻變合法。`,
          actionLabelZh: `移除最後加入的「${lastDs?.nameZh ?? lastDs?.nameEn ?? '單位'}」`,
          actionType: 'REMOVE_LAST_UNIT',
          targetInstanceId: lastUnit.instanceId,
        });
      } else {
        items.push({
          id,
          severity: 'error',
          code: issue.code,
          titleZh: `總分超出上限 ${overBy} 分`,
          reasonZh: issue.messageZh,
          actionLabelZh: roster.battleSize === 'incursion' ? '改用 2,000 分標準局' : undefined,
          actionType: roster.battleSize === 'incursion' ? 'SWITCH_TO_STRIKE_FORCE' : undefined,
        });
      }
      continue;
    }

    if (issue.code === 'DP_EXCEEDED' || issue.code === 'DETACHMENT_TAG_CONFLICT') {
      items.push({
        id,
        severity: 'error',
        code: issue.code,
        titleZh: issue.code === 'DP_EXCEEDED' ? '分遣隊點數（DP）超過上限' : '分遣隊互斥規則衝突',
        reasonZh: issue.messageZh,
        actionLabelZh: '只保留第一個分遣隊',
        actionType: 'KEEP_FIRST_DETACHMENT',
      });
      continue;
    }

    if (issue.code === 'UNIT_COPY_EXCEEDED') {
      const counts = new Map<string, string[]>();
      for (const ru of roster.units) {
        const list = counts.get(ru.unitId) ?? [];
        list.push(ru.instanceId);
        counts.set(ru.unitId, list);
      }
      let excessInstanceId: string | undefined;
      let excessName = '該單位';
      for (const [uid, insts] of counts.entries()) {
        const ds = unitMap.get(uid);
        if (!ds) continue;
        if (issue.messageZh.includes(ds.nameZh ?? ds.nameEn)) {
          excessInstanceId = insts[insts.length - 1];
          excessName = ds.nameZh ?? ds.nameEn;
          break;
        }
      }
      items.push({
        id,
        severity: 'error',
        code: issue.code,
        titleZh: `「${excessName}」重複編入超過上限`,
        reasonZh: issue.messageZh,
        actionLabelZh: excessInstanceId ? `移除多出的 1 隊「${excessName}」` : undefined,
        actionType: excessInstanceId ? 'REMOVE_EXCESS_COPY' : undefined,
        targetInstanceId: excessInstanceId,
      });
      continue;
    }

    if (issue.code === 'ENHANCEMENT_INACTIVE_DETACHMENT') {
      // 換分遣隊後強化失效：說清楚是誰的哪個強化，讓玩家自己選要留強化還是留分遣隊
      if (items.some((i) => i.code === issue.code)) continue;
      const active = new Set(roster.selectedDetachmentIds);
      const inUse = faction.detachments.filter((d) => active.has(d.id)).map((d) => `「${plainName(d)}」`).join('、');
      for (const ru of roster.units) {
        const enh = findEnhancement(faction, ru.enhancementId);
        const home = enh && faction.detachments.find((d) => d.enhancements.some((e) => e.id === enh.id));
        if (!enh || !home || active.has(home.id)) continue;
        items.push({
          id: `${issue.code}-${ru.instanceId}`,
          severity: 'error',
          code: issue.code,
          titleZh: `「${unitLabels.get(ru.instanceId) ?? '角色'}」的強化「${plainName(enh)}」現在不能用`,
          reasonZh: `這個強化屬於分遣隊「${plainName(home)}」。${inUse ? `你現在選的是${inUse}。` : '你還沒選它。'}`,
          actionLabelZh: '拿掉這個強化',
          actionType: 'REMOVE_ENHANCEMENT',
          targetInstanceId: ru.instanceId,
          altDetachment: pickDetachment(roster.battleSize, [], home).blockedZh
            ? undefined
            : { id: home.id, labelZh: `留著強化，改用「${plainName(home)}」分遣隊` },
        });
      }
      continue;
    }

    if (issue.code === 'ENHANCEMENT_SLOTS_EXCEEDED') {
      const lastEnhUnit = [...roster.units].reverse().find((ru) => Boolean(ru.enhancementId));
      const lastEnhDs = lastEnhUnit ? unitMap.get(lastEnhUnit.unitId) : undefined;
      items.push({
        id,
        severity: 'error',
        code: issue.code,
        titleZh: `強化名額超過上限（${summary.enhancementSlotsUsed}/${summary.maxEnhancements}）`,
        reasonZh: '本場規模能帶的強化數量有限，先卸下一個強化即可恢復合法。',
        actionLabelZh: lastEnhUnit
          ? `卸下「${lastEnhDs?.nameZh ?? lastEnhDs?.nameEn ?? '角色'}」的強化`
          : undefined,
        actionType: lastEnhUnit ? 'REMOVE_LAST_ENHANCEMENT' : undefined,
        targetInstanceId: lastEnhUnit?.instanceId,
      });
      continue;
    }

    if (
      issue.code.startsWith('WARGEAR_') ||
      issue.code.startsWith('DRONE_') ||
      issue.code === 'UPGRADE_ENHANCEMENT_MUTEX'
    ) {
      if (!hasWargearFix) {
        hasWargearFix = true;
        items.push({
          id,
          severity: 'error',
          code: issue.code,
          titleZh: '有裝備或無人機組合不符合 11 版規定',
          reasonZh: issue.messageZh,
          actionLabelZh: '一鍵自動修正違規裝備',
          actionType: 'FIX_WARGEAR',
        });
      }
      continue;
    }

    if (issue.severity === 'error') {
      // One switch solves every line of the same kind, so ask once
      if (items.some((i) => i.code === issue.code && i.actionType === 'SWITCH_DETACHMENT')) continue;
      if (!betterFor.has(issue.code)) {
        betterFor.set(issue.code, findDetachmentWithout(roster, faction, summary, issue.code));
      }
      const better = betterFor.get(issue.code);
      if (better) {
        items.push({
          id,
          severity: 'error',
          code: issue.code,
          titleZh: '現在的分遣隊不能帶這個單位',
          reasonZh: calm(issue.messageZh),
          actionLabelZh: `幫我換成「${plainName(better)}」分遣隊`,
          actionType: 'SWITCH_DETACHMENT',
          targetDetachmentId: better.id,
        });
        continue;
      }
    }

    // 現在的戰帥不能當，換一位就沒事：給一顆按鈕，不只丟一句違規
    if (issue.severity === 'error' && issue.code.includes('WARLORD')) {
      const betterId = pickWarlordAfterAdding(roster, faction);
      const better = roster.units.find((ru) => ru.instanceId === betterId);
      const ds = better && !better.isWarlord ? unitMap.get(better.unitId) : undefined;
      if (ds) {
        items.push({
          id,
          severity: 'error',
          code: issue.code,
          titleZh: '戰帥要換人',
          reasonZh: calm(issue.messageZh),
          actionLabelZh: `改由「${ds.nameZh ?? ds.nameEn}」當戰帥`,
          actionType: 'SET_WARLORD',
          targetInstanceId: betterId,
        });
        continue;
      }
    }

    if (issue.severity === 'error' || issue.code === 'NO_DETACHMENT') {
      items.push({
        id,
        severity: issue.severity === 'error' ? 'error' : 'warning',
        code: issue.code,
        titleZh: issue.severity === 'error' ? '尚有規則問題需要處理' : '提醒事項',
        reasonZh: calm(issue.messageZh),
      });
    }
  }

  const labels = getRosterUnitLabels(roster, faction);
  for (const instanceId of findUnattachedSupports(roster, faction)) {
    const name = labels.get(instanceId) ?? '支援角色';
    const target = getLeadOptions(roster, faction, instanceId).find((o) => o.canAttach);
    items.push({
      id: `SUPPORT_UNATTACHED-${instanceId}`,
      severity: 'error',
      code: 'SUPPORT_UNATTACHED',
      titleZh: `「${name}」還沒跟隊`,
      reasonZh: target
        ? '支援角色（Support）不能單獨上場，一定要跟著一支部隊。'
        : '支援角色（Support）不能單獨上場。軍表裡還沒有能跟的部隊，回去加一隊，或取消這位角色。',
      actionLabelZh: target ? `跟「${target.nameZh}」一隊` : '回去選部隊',
      actionType: target ? 'ATTACH_SUPPORT' : 'ADD_BODYGUARD',
      targetInstanceId: instanceId,
    });
  }

  return items;
}

/** One-line beginner-friendly impact summary for a detachment. */
export function getDetachmentPlainImpact(detachment: Detachment): string {
  const dispNames = (detachment.unlockedDispositions ?? [])
    .map((raw) => {
      const id = normalizeDispositionId(raw);
      return id ? FORCE_DISPOSITION_MAP[id].nameZh : raw;
    })
    .filter(Boolean);
  // helpZh already says what it does in plain words, and the full rule is one tap below
  if (detachment.helpZh) {
    return dispNames.length > 0 ? `選了它，兵力態勢可以選「${dispNames.join('／')}」，這會決定你的任務怎麼得分。` : '';
  }

  const dispText = dispNames.length > 0 ? `解鎖兵力態勢「${dispNames.join('／')}」` : '';

  // Whole sentences only: a text cut in the middle reads like a riddle
  const rawRule = (detachment.ruleTextZh ?? detachment.ruleText ?? '').replace(/\s+/g, ' ').replace(/\*\*/g, '').trim();
  const ruleText = rawRule.split(/(?<=[。！？])/)[0]?.replace(/[。！？]$/, '') ?? '';

  if (dispText && ruleText) {
    return `這會影響什麼：${ruleText}。${dispText}`;
  }
  if (dispText) return `這會影響什麼：${dispText}，決定可選的任務計分方向。`;
  if (ruleText) return `這會影響什麼：${ruleText}`;
  return `這會影響什麼：消耗 ${detachment.dpCost} DP，決定軍隊專屬強化與計謀。`;
}

const FOCUS: [string, RegExp][] = [
  ['近戰', /近戰|衝鋒|揮擊/],
  ['射擊', /射擊|遠程|射程|警戒/],
  ['移動和進場', /移動|突進|預備隊|深度打擊|深打|空降|進場|下車/],
  ['撐久一點', /豁免|護甲|無懼傷痛|不知痛|不知痛|隱匿|回復|復活|被命中|受.*攻擊/],
  ['搶據點', /據點|OC|戰線/],
];

/** 上面都沒對到才看這些，免得每張卡都寫一長串 */
const MORE_FOCUS: [string, RegExp][] = [
  ['打得更準更痛', /命中|致傷|重擲|連擊|力量 S \+|穿透|AP|BS|WS|戰術準則|毀滅準則|突擊準則/],
  ['削弱對手', /震撼|震懾|致命傷|受染|戰鬥震懾/],
  ['開戰前先站好位置', /滲透|斥候/],
  ['帶盟友一起上場', /混編|盟軍|可編入/],
  ['多拿點數和資源', /CP|痛苦標記|命運骰|產出點數|YP|奇蹟|強化數量/],
];

/** What the detachment rule helps with, so nobody has to compare ten rule texts to pick one. */
export function getDetachmentFocusZh(detachment: Pick<Detachment, 'ruleTextZh' | 'ruleText' | 'helpZh'>): string {
  if (detachment.helpZh) {
    const pending = plainPendingText(detachment.ruleTextZh ?? '').includes('待官方確認');
    return pending ? `${detachment.helpZh}（待官方確認）` : detachment.helpZh;
  }
  const text = detachment.ruleTextZh ?? detachment.ruleText ?? '';
  // 讓對手的骰子 -1 是防守，不是打得更準
  const defence = /(命中|致傷)(擲骰)? ?-1/;
  const pick = (list: [string, RegExp][], t: string) => list.filter(([, re]) => re.test(t)).map(([zh]) => zh);
  const main = pick(FOCUS, text);
  if (main.length === 0 && defence.test(text)) main.push('撐久一點');
  if (main.length === 0) main.push(...pick(MORE_FOCUS, text));
  return main.slice(0, 3).join('、');
}

/** One-line beginner-friendly impact summary for a Force Disposition. */
export function getDispositionPlainImpact(dispositionId: ForceDispositionId): string {
  const meta = FORCE_DISPOSITION_MAP[dispositionId];
  return `這會影響什麼：決定本場對戰的任務計分方向——${meta.shortRoleZh}。`;
}

export function canUnitTakeQuickEnhancement(
  unit: FactionBaselineData['units'][number] | undefined
): boolean {
  return isUnitEligibleForEnhancements(unit);
}
