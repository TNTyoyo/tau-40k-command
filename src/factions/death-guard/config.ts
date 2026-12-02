import type { FactionConfig } from '../../core/faction-config.ts';
import type { FactionBaselineData } from '../../types/schema.ts';
import deathGuardBaselineRaw from './death_guard_11e.json' with { type: 'json' };
import { DEFAULT_DG_ROSTER, STARTER_1000_DG_ROSTER } from './default-roster.ts';
import { DEATH_GUARD_GLOSSARY_TIPS } from './glossary-tips.ts';
import { DEATH_GUARD_LOGIC_PLUGIN } from './plugin-logic.ts';
import { DEATH_GUARD_ROSTER_VALIDATORS } from './validators.ts';

const DEATH_GUARD_BASELINE = deathGuardBaselineRaw as unknown as FactionBaselineData;

/**
 * Node-safe unified FactionConfig for Death Guard (11th Edition Faction Pack · GW MFM v1.6).
 * Browser UI widget (NurglesGiftWidget) is attached at boot via factions/death-guard/index.ts.
 */
export const DEATH_GUARD_FACTION_CONFIG: FactionConfig = {
  id: 'death-guard',
  rulesetVersion: DEATH_GUARD_BASELINE.ruleset_version ?? '11e',
  nameZh: DEATH_GUARD_BASELINE.nameZh ?? '死亡守衛',
  nameEn: DEATH_GUARD_BASELINE.nameEn,
  shortLabel: 'DG',
  themeAccent: {
    primary: '#84CC16',
    secondary: '#65A30D',
  },
  hqSummaryZh: '瘟疫星球前進指揮部（納垢之賜光環 R1 3"/R2 6"/R3+ 9" · 瘟疫陸戰隊 T6 雙領袖 · 9 分遣隊）',
  coverageSummaryZh:
    '已上線：30 完整核心非傳奇單位＋9 分遣隊＋納垢之賜自動光環互動面板＋2,000/1,000 分範本',
  defaultRoster: DEFAULT_DG_ROSTER,
  starter1000Roster: STARTER_1000_DG_ROSTER,
  searchPlaceholder: '搜尋中/英文單位或關鍵字 (如 莫塔里安、泰法斯、瘟疫陸戰隊、死亡裹屍布、無人機、NURGLE)...',
  baseline: DEATH_GUARD_BASELINE,
  units: DEATH_GUARD_BASELINE.units,
  detachments: DEATH_GUARD_BASELINE.detachments,
  enhancements: DEATH_GUARD_BASELINE.detachments.flatMap((d) => d.enhancements),
  stratagems: DEATH_GUARD_BASELINE.detachments.flatMap((d) => d.stratagems),
  metaLists: [],
  glossaryTips: DEATH_GUARD_GLOSSARY_TIPS,
  validators: DEATH_GUARD_ROSTER_VALIDATORS,
  plugin: DEATH_GUARD_LOGIC_PLUGIN,
  armyRuleWidgets: [],
  phaseCoach: {
    movementNextCtaZh: '緩步推進與 6" 裹屍布空降完成 → 進入射擊階段',
    shootingChecklistStep1Zh:
      '確認敵軍是否位於上方「納垢之賜光環」內或剛被瘟疫陸戰隊／重疫砲命中（陷入 [受染] -1T 與所選瘟疫）！',
    shootingChecklistStep2Zh:
      '劇毒領主先鎖定目標 → 重疫砲無人機與瘟疫爆裂爬行車的 [爆破] 武器享全重擲命中！',
    chargeEmptyNoteZh:
      '點選下方單位標記本回合成功衝鋒！死亡裹屍布對 [受染] 敵軍 6" 深打後衝鋒距離超近！',
    chargeEmptyNextCtaZh: '衝鋒完成 → 進入近戰階段（播撒祖父恩賜！）',
    opponentDefenseReminders: (activeUnits, unitMap) => {
      const reminders: { unitName: string; note: string }[] = [];
      let hasMortarion = false;
      let hasBlightspawn = false;
      for (const lu of activeUnits) {
        const ds = unitMap.get(lu.unitId);
        if (!ds) continue;
        if (ds.id === 'dg-mortarion') hasMortarion = true;
        if (ds.id === 'dg-foul-blightspawn') hasBlightspawn = true;
      }
      reminders.push({
        unitName: '納垢之賜光環防守減益',
        note: '別忘檢查敵軍是否處於光環內（-1T 加上碎骨／噬顱／腐魂）；劇毒病媒 2 CP「惡心韌性」可全階段減傷 1！',
      });
      if (hasMortarion) {
        reminders.push({
          unitName: '莫塔里安 6" 反應技',
          note: '對手移入 8" 內可發動反應移動 5"，或遭射擊後觸發友軍反擊！自身常駐 5+ 無懼傷痛。',
        });
      }
      if (hasBlightspawn) {
        reminders.push({
          unitName: '污穢瘟疫使 (Foul Blightspawn)',
          note: '每場 1 次賦予所屬瘟疫陸戰隊 [先手攻擊]，且 9" 內禁止敵軍推進！',
        });
      }
      return reminders;
    },
    isMeleeSpecialist: (_lu, ds) => {
      if (!ds) return false;
      const kws = ds.keywords.map((k) => k.toUpperCase());
      return (
        kws.includes('TERMINATOR') ||
        ds.id === 'dg-mortarion' ||
        ds.id === 'dg-typhus' ||
        ds.id === 'dg-lord-of-contagion' ||
        ds.id === 'dg-daemon-prince-of-nurgle' ||
        ds.id === 'dg-daemon-prince-of-nurgle-with-wings' ||
        ds.id === 'dg-plague-marines'
      );
    },
    calculatorBonusLabelZh: '納垢之賜（受染減益 -1T / 碎骨 Sv+1）',
    calculatorBonusSubZh: '已套用光環減益或 5+ 致命爆擊',
  },
};
