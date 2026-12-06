import type { FactionConfig } from '../../core/faction-config.ts';
import type { FactionBaselineData } from '../../types/schema.ts';
import { DEFAULT_IA_ROSTER, STARTER_1000_IA_ROSTER } from './default-roster.ts';
import { IA_GLOSSARY_TIPS } from './glossary-tips.ts';
import iaRaw from './imperial_agents_11e.json' with { type: 'json' };
import { IA_LOGIC_PLUGIN } from './plugin-logic.ts';
import { IA_ROSTER_VALIDATORS } from './validators.ts';

export const IA_BASELINE_DATA: FactionBaselineData = iaRaw as unknown as FactionBaselineData;

/**
 * Node-safe unified FactionConfig for Imperial Agents (11th Edition Faction Pack · GW MFM v1.6).
 * Browser UI widget (AssignedAgentsWidget) is attached at boot via factions/imperial-agents/index.ts.
 */
export const IA_FACTION_CONFIG: FactionConfig = {
  id: 'imperial-agents',
  rulesetVersion: IA_BASELINE_DATA.ruleset_version ?? '11e',
  nameZh: IA_BASELINE_DATA.nameZh ?? '帝國特勤',
  nameEn: IA_BASELINE_DATA.nameEn,
  shortLabel: 'IA',
  themeAccent: {
    primary: '#B91C1C',
    secondary: '#D97706',
  },
  hqSummaryZh: '審判庭特遣總部（派遣特工 · 暗影指派刺客替換 · 5 大審判庭／艦隊分遣隊）',
  coverageSummaryZh:
    '已上線：29 完整非傳奇單位＋5 分遣隊＋派遣特工與暗影指派互動面板＋2,000/1,000 分範本',
  defaultRoster: DEFAULT_IA_ROSTER,
  starter1000Roster: STARTER_1000_IA_ROSTER,
  searchPlaceholder:
    '搜尋中/英文單位或關鍵字 (如 德拉蘇斯、卡利杜斯刺客、海軍突擊隊、死亡守望、法務部、灰騎士終結者、RETINUE、ASSASSIN)...',
  baseline: IA_BASELINE_DATA,
  units: IA_BASELINE_DATA.units,
  detachments: IA_BASELINE_DATA.detachments,
  enhancements: IA_BASELINE_DATA.detachments.flatMap((d) => d.enhancements),
  stratagems: IA_BASELINE_DATA.detachments.flatMap((d) => d.stratagems),
  metaLists: [],
  glossaryTips: IA_GLOSSARY_TIPS,
  validators: IA_ROSTER_VALIDATORS,
  plugin: IA_LOGIC_PLUGIN,
  armyRuleWidgets: [],
  phaseCoach: {
    movementNextCtaZh:
      '運用帝國艦隊「秘密部署 / 戰術重布」與四大刺客獨行滲透搶佔據點！載具下客後 → 進入射擊階段',
    shootingChecklistStep1Zh:
      '【帝國艦隊 · 殲滅目標】對標記敵軍全員命中 +1！德拉蘇斯帶領海軍突擊隊可全重擲致傷據點敵軍！',
    shootingChecklistStep2Zh:
      '【反載具與高階火力】利用天鷹／死亡守望殺戮小隊、熾焰戰車多管熱熔與文迪卡爾狙擊手精準點殺關鍵目標！',
    chargeEmptyNoteZh:
      '點選下方單位標記本回合成功衝鋒！埃弗索刺客、灰騎士終結者與死亡守望重雷鎚皆具極強近戰破防能力！',
    chargeEmptyNextCtaZh: '衝鋒到位 → 進入近戰階段（審判庭的裁決不容逃避！）',
    opponentDefenseReminders: (activeUnits, unitMap) => {
      const reminders: { unitName: string; note: string }[] = [
        {
          unitName: '卡利杜斯刺客 · 干擾敵方計謀 (+1 CP 增費光環)',
          note: '卡利杜斯 12" 內敵方發動計謀時須多付 +1 CP（法皇領主光環），對手開計謀前記得檢查距離！',
        },
        {
          unitName: '法務部壓制隊 (Subductor Squad · 4++ 防暴盾牆)',
          note: '壓制隊擁有全隊 4++ 無敵豁免且點數低廉，極適合卡位吸收敵方高 AP 近戰與衝鋒！',
        },
      ];
      let hasDraxus = false;
      for (const lu of activeUnits) {
        const ds = unitMap.get(lu.unitId);
        if (ds?.id === 'ia-inquisitor-draxus') hasDraxus = true;
      }
      if (hasDraxus) {
        reminders.push({
          unitName: '審判官德拉蘇斯（靈能帷幕 18" 無法瞄準保護）',
          note: '指揮階段靈能檢定 2+ 通過後，德拉蘇斯與所率領小隊無法成為 18" 外敵方射擊的目標！',
        });
      }
      return reminders;
    },
    isMeleeSpecialist: (_lu, ds) =>
      Boolean(
        ds?.keywords.some((k) =>
          [
            'EVERSOR ASSASSIN',
            'CALLIDUS ASSASSIN',
            'DEATHWATCH',
            'GREY KNIGHTS TERMINATOR SQUAD',
            'SUBDUCTOR SQUAD',
          ].includes(k.toUpperCase())
        )
      ),
    calculatorBonusLabelZh: '不計代價殲滅 (+1 Hit) / 海軍突擊隊重擲致傷',
    calculatorBonusSubZh: '套用帝國艦隊殲滅指令、審判庭重擲或異形審判庭任務戰術',
  },
};
