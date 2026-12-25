import type { FactionConfig } from '../../core/faction-config.ts';
import type { FactionBaselineData } from '../../types/schema.ts';
import votannBaselineRaw from './leagues_of_votann_11e.json' with { type: 'json' };
import { DEFAULT_VOTANN_ROSTER, STARTER_1000_VOTANN_ROSTER } from './default-roster.ts';
import { VOTANN_GLOSSARY_TIPS } from './glossary-tips.ts';
import { VOTANN_LOGIC_PLUGIN } from './plugin-logic.ts';
import { VOTANN_ROSTER_VALIDATORS } from './validators.ts';

const VOTANN_BASELINE = votannBaselineRaw as unknown as FactionBaselineData;

/**
 * Node-safe unified FactionConfig for Leagues of Votann (11th Edition Faction Pack · GW MFM v1.7 (2026-12-09) / App v2.9.0).
 * Browser UI widget (PrioritisedEfficiencyWidget) is attached at boot via factions/leagues-of-votann/index.ts.
 */
export const VOTANN_FACTION_CONFIG: FactionConfig = {
  id: 'leagues-of-votann',
  rulesetVersion: VOTANN_BASELINE.ruleset_version ?? '11e',
  nameZh: VOTANN_BASELINE.nameZh ?? '沃坦聯盟',
  nameEn: VOTANN_BASELINE.nameEn,
  shortLabel: 'LoV',
  themeAccent: {
    primary: '#D97706',
    secondary: '#0D9488',
  },
  hqSummaryZh: '星際礦業聯盟總部（效率優先 YP 與雙姿態 · 10 分遣隊含 HEARTHBAND 互斥）',
  coverageSummaryZh:
    '已上線：22 完整非傳奇單位＋10 分遣隊＋效率優先 YP 雙姿態互動面板＋2,000/1,000 分範本',
  defaultRoster: DEFAULT_VOTANN_ROSTER,
  starter1000Roster: STARTER_1000_VOTANN_ROSTER,
  searchPlaceholder:
    '搜尋中/英文單位或關鍵字 (如 烏薩爾、卡爾、記憶智者、爐衛、雷霆親、鋼傑克、狂戰士、射手座、赫卡通、HERNKYN)...',
  baseline: VOTANN_BASELINE,
  units: VOTANN_BASELINE.units,
  detachments: VOTANN_BASELINE.detachments,
  enhancements: VOTANN_BASELINE.detachments.flatMap((d) => d.enhancements),
  stratagems: VOTANN_BASELINE.detachments.flatMap((d) => d.stratagems),
  metaLists: [],
  glossaryTips: VOTANN_GLOSSARY_TIPS,
  validators: VOTANN_ROSTER_VALIDATORS,
  plugin: VOTANN_LOGIC_PLUGIN,
  armyRuleWidgets: [],
  phaseCoach: {
    movementNextCtaZh: '赫卡通與射手座推進搶點（處於「敵意收購」時記得全軍可重擲突進骰！）→ 進入射擊階段',
    shootingChecklistStep1Zh:
      '【射擊優先順序】先由「布羅克希爾雷霆親」命中剝除目標掩體，再由「卡普里庫斯運輸艇」壓制敵軍 -1 命中！',
    shootingChecklistStep2Zh:
      '【姿態命中 +1 提醒】敵意收購 (0–6 YP) 打據點上敵軍命中 +1；鞏固接管 (7+ YP) 我方站控點內攻擊命中 +1！',
    chargeEmptyNoteZh:
      '點選下方單位標記本回合成功衝鋒！處於「敵意收購 (0–6 YP)」時全軍可重擲衝鋒骰，埃因赫冠軍衝鋒到位直接觸發撞擊致命傷！',
    chargeEmptyNextCtaZh: '衝鋒到位 → 進入近戰階段（為了祖先與公會！）',
    opponentDefenseReminders: (activeUnits, unitMap) => {
      const reminders: { unitName: string; note: string }[] = [
        {
          unitName: '鞏固接管防禦（7+ YP 時高 S 攻擊對我方致傷 -1！）',
          note: '若已累積達 7+ YP 切換至「鞏固接管」，任何武器力量 (S) 高於我方韌性 (T) 的攻擊對我方「非載具」單位皆須承受 -1 致傷檢定！',
        },
      ];
      let hasSteeljacks = false;
      let hasYaegirs = false;
      for (const lu of activeUnits) {
        const ds = unitMap.get(lu.unitId);
        if (!ds) continue;
        if (ds.id === 'lov-ironkin-steeljacks-volkanite' || ds.id === 'lov-ironkin-steeljacks-melee')
          hasSteeljacks = true;
        if (ds.id === 'lov-hernkyn-yaegirs') hasYaegirs = true;
      }
      if (hasSteeljacks) {
        reminders.push({
          unitName: '鐵親鋼傑克（4+/5+ 火力警戒 ＋ 記憶智者免費 0 CP！）',
          note: '鐵親鋼傑克在對手移動階段結束時可開出高命中火力警戒，若配記憶智者更能每回合免費 0 CP 發動！',
        });
      }
      if (hasYaegirs) {
        reminders.push({
          unitName: '赫恩親雅格爾斥候（滲透防線 ＋ 9" 內反應位移 D6"）',
          note: '敵方單位於雅格爾 9" 內結束移動時，雅格爾可立即免費反應移動 D6" 退入掩體或拉開距離！',
        });
      }
      return reminders;
    },
    isMeleeSpecialist: (_lu, ds) =>
      Boolean(
        ds?.keywords.some((k) =>
          [
            'BEREHK STORNBRÖW',
            'EINHYR CHAMPION',
            'BESERKS',
            'EINHYR HEARTHGUARD',
            'IRONKIN STEELJACKS WITH MELEE WEAPONS',
          ].includes(k.toUpperCase())
        )
      ),
    calculatorBonusLabelZh: '姿態命中 +1 / 雷霆親剝掩體 / 赫卡通下車全重擲致傷',
    calculatorBonusSubZh: '先套用敵意收購／鞏固接管命中 +1、卡爾 [致命命中] 或爐衛誓約 AP+1',
  },
};
