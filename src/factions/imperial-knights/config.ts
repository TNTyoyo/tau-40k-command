import type { FactionConfig } from '../../core/faction-config.ts';
import type { FactionBaselineData } from '../../types/schema.ts';
import { DEFAULT_IK_ROSTER, STARTER_1000_IK_ROSTER } from './default-roster.ts';
import { IK_GLOSSARY_TIPS } from './glossary-tips.ts';
import ikRaw from './imperial_knights_11e.json' with { type: 'json' };
import { IK_LOGIC_PLUGIN } from './plugin-logic.ts';
import { IK_ROSTER_VALIDATORS } from './validators.ts';

export const IK_BASELINE_DATA: FactionBaselineData = ikRaw as unknown as FactionBaselineData;

/**
 * Node-safe unified FactionConfig for Imperial Knights (11th Edition Faction Pack · GW MFM v1.6).
 * Browser UI widget (CodeChivalricWidget) is attached at boot via factions/imperial-knights/index.ts.
 */
export const IK_FACTION_CONFIG: FactionConfig = {
  id: 'imperial-knights',
  rulesetVersion: IK_BASELINE_DATA.ruleset_version ?? '11e',
  nameZh: IK_BASELINE_DATA.nameZh ?? '帝國騎士',
  nameEn: IK_BASELINE_DATA.nameEn,
  shortLabel: 'IK',
  themeAccent: {
    primary: '#2563EB',
    secondary: '#F59E0B',
  },
  hqSummaryZh: '騎士家族作戰總部（騎士道準則 功績＋美德榮耀追蹤 · 8 分遣隊含 ARMIGERS 互斥）',
  coverageSummaryZh:
    '已上線：22 完整非傳奇單位＋8 分遣隊＋騎士道準則互動面板＋2,000/1,000 分範本',
  defaultRoster: DEFAULT_IK_ROSTER,
  starter1000Roster: STARTER_1000_IK_ROSTER,
  searchPlaceholder:
    '搜尋中/英文單位或關鍵字 (如 雷克斯、捍衛者、聖騎士、角龍槍騎兵、守望者、煉獄侍從、海格林、QUESTORIS、ARMIGER)...',
  baseline: IK_BASELINE_DATA,
  units: IK_BASELINE_DATA.units,
  detachments: IK_BASELINE_DATA.detachments,
  enhancements: IK_BASELINE_DATA.detachments.flatMap((d) => d.enhancements),
  stratagems: IK_BASELINE_DATA.detachments.flatMap((d) => d.stratagems),
  metaLists: [],
  glossaryTips: IK_GLOSSARY_TIPS,
  validators: IK_ROSTER_VALIDATORS,
  plugin: IK_LOGIC_PLUGIN,
  armyRuleWidgets: [],
  phaseCoach: {
    movementNextCtaZh:
      '大騎士具備「超重型步行機甲」可跨過 ≤4" 地形與非泰坦單位！指揮階段 Bondsman 連結侍從後推進 → 進入射擊階段',
    shootingChecklistStep1Zh:
      '【美德 (Quality) 檢查】若為「武勇卓絕」每隊射擊可免費重擲 1 命中＋1 致傷；英勇打擊矛陣全軍突進享 [突擊]！',
    shootingChecklistStep2Zh:
      '【功績 (Deed) 進度】擊毀關鍵目標達成功績後，立即於騎士道準則面板點擊「達成誓言 → 榮耀」領取 +1/+2 CP！',
    chargeEmptyNoteZh:
      '點選下方騎士標記本回合成功衝鋒！大騎士重劈 (Strike) 拆大物、橫掃 (Sweep) 清人海，角龍槍騎兵可免費 0 CP 發動裝甲衝撞！',
    chargeEmptyNextCtaZh: '衝鋒到位 → 進入近戰階段（為了榮耀與皇座！）',
    opponentDefenseReminders: (activeUnits, unitMap) => {
      const reminders: { unitName: string; note: string }[] = [
        {
          unitName: '離子護盾（遠程 5++，留 1 CP 備用「旋轉離子護盾」轉 4++！）',
          note: '帝國騎士標準離子護盾僅防遠程攻擊（5++），角龍槍騎兵為全向（含近戰）4++。面對敵方高 AP 重火力務必留 1 CP 旋轉護盾！',
        },
      ];
      let hasDefender = false;
      let hasLancer = false;
      for (const lu of activeUnits) {
        const ds = unitMap.get(lu.unitId);
        if (!ds) continue;
        if (ds.id === 'ik-knight-defender') hasDefender = true;
        if (ds.id === 'ik-cerastus-knight-lancer') hasLancer = true;
      }
      if (hasDefender) {
        reminders.push({
          unitName: '捍衛者騎士（虛空護盾立場：為掩護友軍提供 4++ 遠程掩護！）',
          note: '敵方射擊穿過捍衛者騎士或其庇護光環內友軍時，可觸發虛空護盾降傷／4++ 減免，記得提醒對手檢查站位與光環！',
        });
      }
      if (hasLancer) {
        reminders.push({
          unitName: '角龍騎士·槍騎兵（全向 4++ 無敵豁免 ＋ 衝鋒免費 0 CP 裝甲衝撞）',
          note: '槍騎兵的離子護手於遠程與近戰皆為 4++ 無敵豁免，是極少數能硬抗敵方高 AP 近戰反打的大騎士！',
        });
      }
      return reminders;
    },
    isMeleeSpecialist: (_lu, ds) =>
      Boolean(
        ds?.keywords.some((k) =>
          [
            'CANIS REX',
            'KNIGHT GALLANT',
            'CERASTUS KNIGHT LANCER',
            'CERASTUS KNIGHT ATROPOS',
            'ARMIGER WARGLAIVE',
          ].includes(k.toUpperCase())
        )
      ),
    calculatorBonusLabelZh: '武勇卓絕重擲 / Bondsman 連結加成 / 英勇打擊 [突擊]',
    calculatorBonusSubZh: '套用美德重擲 1 命中＋1 致傷、Bondsman 光環或分遣隊 [持續命中/致命命中]',
  },
};
