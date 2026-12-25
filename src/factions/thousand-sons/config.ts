import type { FactionConfig } from '../../core/faction-config.ts';
import type { FactionBaselineData } from '../../types/schema.ts';
import thousandSonsBaselineRaw from './thousand_sons_11e.json' with { type: 'json' };
import { DEFAULT_TS_ROSTER, STARTER_1000_TS_ROSTER } from './default-roster.ts';
import { THOUSAND_SONS_GLOSSARY_TIPS } from './glossary-tips.ts';
import { THOUSAND_SONS_LOGIC_PLUGIN } from './plugin-logic.ts';
import { THOUSAND_SONS_ROSTER_VALIDATORS } from './validators.ts';

const THOUSAND_SONS_BASELINE = thousandSonsBaselineRaw as unknown as FactionBaselineData;

/**
 * Node-safe unified FactionConfig for Thousand Sons (11th Edition Faction Pack · GW MFM v1.7).
 * Browser UI widget (CabalOfSorcerersWidget) is attached at boot via factions/thousand-sons/index.ts.
 */
export const THOUSAND_SONS_FACTION_CONFIG: FactionConfig = {
  id: 'thousand-sons',
  rulesetVersion: THOUSAND_SONS_BASELINE.ruleset_version ?? '11e',
  nameZh: THOUSAND_SONS_BASELINE.nameZh ?? '千子',
  nameEn: THOUSAND_SONS_BASELINE.nameEn,
  shortLabel: 'TS',
  themeAccent: {
    primary: '#2563EB',
    secondary: '#F59E0B',
  },
  hqSummaryZh: '秘術巫師總部（11 版四大儀式 2D6＋導引亞空間 · 9 分遣隊含 MUTANT 互斥）',
  coverageSummaryZh:
    '已上線：28 完整非傳奇單位＋9 分遣隊＋巫師秘會四大儀式面板＋2,000/1,000 分範本',
  defaultRoster: DEFAULT_TS_ROSTER,
  starter1000Roster: STARTER_1000_TS_ROSTER,
  searchPlaceholder:
    '搜尋中/英文單位或關鍵字 (如 瑪格努斯、阿里曼、紅字戰士、聖甲蟲終結者、變異漩渦巨獸、賽赫塔爾智械、PSYCHIC)...',
  baseline: THOUSAND_SONS_BASELINE,
  units: THOUSAND_SONS_BASELINE.units,
  detachments: THOUSAND_SONS_BASELINE.detachments,
  enhancements: THOUSAND_SONS_BASELINE.detachments.flatMap((d) => d.enhancements),
  stratagems: THOUSAND_SONS_BASELINE.detachments.flatMap((d) => d.stratagems),
  metaLists: [],
  glossaryTips: THOUSAND_SONS_GLOSSARY_TIPS,
  validators: THOUSAND_SONS_ROSTER_VALIDATORS,
  plugin: THOUSAND_SONS_LOGIC_PLUGIN,
  armyRuleWidgets: [],
  phaseCoach: {
    movementNextCtaZh: '巫師與紅字戰士卡好 24" 儀式視線（漩渦巨獸靠近 6" 提供 +1 檢定！）→ 進入射擊階段',
    shootingChecklistStep1Zh:
      '【射擊階段開始】先打開上方「巫師秘會四大儀式」面板：依序施放「命運破滅（重擲命中）」、「命運扭曲（AP +1/+2）」與「末日閃電（致命傷）」，再開始全軍射擊！',
    shootingChecklistStep2Zh:
      '對高價目標開完命運扭曲＋命運破滅後，優先由「紅字戰士（對據點目標重擲致傷）」與「聖甲蟲終結者」集火收割；「時間湧動」留給搶點或拉開距離的隊伍！',
    chargeEmptyNoteZh:
      '千子主力以中距離靈能與亞空間烈焰見長，僅讓瑪格努斯、聖甲蟲終結者或惡魔引擎收尾衝鋒；注意被「時間湧動」移動過的單位本回合不可衝鋒！',
    chargeEmptyNextCtaZh: '衝鋒確認 → 進入近戰階段（萬變皆在計畫之中！）',
    opponentDefenseReminders: (activeUnits, unitMap) => {
      const reminders: { unitName: string; note: string }[] = [];
      let hasMagnus = false;
      let hasExalted = false;
      let hasRubric = false;
      for (const lu of activeUnits) {
        const ds = unitMap.get(lu.unitId);
        if (!ds) continue;
        if (ds.id === 'ts-magnus-the-red') hasMagnus = true;
        if (ds.id === 'ts-exalted-sorcerer') hasExalted = true;
        if (ds.id === 'ts-rubric-marines') hasRubric = true;
      }
      reminders.push({
        unitName: '紅字裝甲 ＋ 全軍無敵豁免提醒',
        note: '紅字戰士與聖甲蟲終結者皆擁有 5+ 無敵豁免（崇高巫師帶隊升級為 4+ 無敵！），對手移動階段結束時，別忘記留 1 CP 讓亞空間火焰槍小隊發動火力警戒（Overwatch）！',
      });
      if (hasExalted) {
        reminders.push({
          unitName: '崇高巫師（4++ 無敵盾 ＋ 復活紅字戰士）',
          note: '崇高巫師附掛紅字戰士時提供 4+ 無敵豁免，並在我方指揮階段復活倒下的紅字戰士！',
        });
      }
      if (hasMagnus) {
        reminders.push({
          unitName: '猩紅之王・瑪格努斯（-1 傷害減免 / 2+ 4++）',
          note: '瑪格努斯內建 2+ / 4++ 並減免來襲傷害 -1（最低 1），是全場最硬的機動靈能核心！',
        });
      }
      if (hasRubric) {
        reminders.push({
          unitName: '亞空間火焰槍火力警戒（Overwatch 威脅）',
          note: '10 人亞空間火焰槍紅字小隊搭配煉獄大師／巫師，可在對手移動階段結束時，對 12" 內看得見的敵軍發動火力警戒！',
        });
      }
      return reminders;
    },
    isMeleeSpecialist: (_lu, ds) => {
      if (!ds) return false;
      return (
        ds.id === 'ts-magnus-the-red' ||
        ds.id === 'ts-maulerfiend' ||
        ds.id === 'ts-daemon-prince' ||
        ds.id === 'ts-daemon-prince-wings' ||
        ds.id === 'ts-mutalith-vortex-beast' ||
        ds.id === 'ts-scarab-occult-terminators'
      );
    },
    calculatorBonusLabelZh: '命運破滅（重擲命中）＋ 命運扭曲（AP +1/+2）＋ 紅字戰士重擲致傷',
    calculatorBonusSubZh: '射擊前先套用大議會靈能增益或四大儀式 AP/重擲效果',
  },
};
