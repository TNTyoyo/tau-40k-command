import type { FactionConfig } from '../../core/faction-config.ts';
import type { FactionBaselineData } from '../../types/schema.ts';
import ecBaselineRaw from './emperors_children_11e.json' with { type: 'json' };
import { DEFAULT_EC_ROSTER, STARTER_1000_EC_ROSTER } from './default-roster.ts';
import { EC_GLOSSARY_TIPS } from './glossary-tips.ts';
import { EC_LOGIC_PLUGIN } from './plugin-logic.ts';
import { EC_ROSTER_VALIDATORS } from './validators.ts';

const EC_BASELINE = ecBaselineRaw as unknown as FactionBaselineData;

/**
 * Node-safe unified FactionConfig for Emperor's Children (11th Edition Faction Pack · GW MFM v1.6).
 * Browser UI widget (ThrillSeekersWidget) is attached at boot via factions/emperors-children/index.ts.
 */
export const EC_FACTION_CONFIG: FactionConfig = {
  id: 'emperors-children',
  rulesetVersion: EC_BASELINE.ruleset_version ?? '11e',
  nameZh: EC_BASELINE.nameZh ?? '帝皇之子',
  nameEn: EC_BASELINE.nameEn,
  shortLabel: 'EC',
  themeAccent: {
    primary: '#C026D3',
    secondary: '#F59E0B',
  },
  hqSummaryZh: '色孽歡愉軍團總部（快感追尋者防呆檢核 ＋ 傲慢秘會誓約計數 · 10 分遣隊含惡魔狂歡節）',
  coverageSummaryZh:
    '已上線：23 完整非傳奇單位（18 本家＋5 色孽惡魔盟軍）＋10 分遣隊＋快感追尋者互動面板＋2,000/1,000 分範本',
  defaultRoster: DEFAULT_EC_ROSTER,
  starter1000Roster: STARTER_1000_EC_ROSTER,
  searchPlaceholder:
    '搜尋中/英文單位或關鍵字 (如 福格瑞姆、盧修斯、狂喜領主、噪音、違規者、折磨者、無瑕劍客、褻瀆者、犀牛、魅魔)...',
  baseline: EC_BASELINE,
  units: EC_BASELINE.units,
  detachments: EC_BASELINE.detachments,
  enhancements: EC_BASELINE.detachments.flatMap((d) => d.enhancements),
  stratagems: EC_BASELINE.detachments.flatMap((d) => d.stratagems),
  metaLists: [],
  glossaryTips: EC_GLOSSARY_TIPS,
  validators: EC_ROSTER_VALIDATORS,
  plugin: EC_LOGIC_PLUGIN,
  armyRuleWidgets: [],
  phaseCoach: {
    movementNextCtaZh: '高速突進與犀牛車到位（記得全軍突進／撤退照樣可射衝，但請規劃好分頭單挑目標！）→ 進入射擊階段',
    shootingChecklistStep1Zh:
      '【快感追尋者順序提醒】若本階段有「突進／撤退」的射擊單位，請讓他們「先開火」或鎖定尚未被他隊射過的敵軍！',
    shootingChecklistStep2Zh:
      '【噪音與點殺】噪音戰士全無視掩體並壓低敵軍領導 -1；折磨者全槍械內建 [精準] 可直接點殺敵軍領袖！',
    chargeEmptyNoteZh:
      '點選下方單位標記本回合成功衝鋒！突進／撤退的近戰隊請先宣告衝鋒避免目標已被他隊鎖定；飛翼親王衝鋒撞出至多 6 致命傷！',
    chargeEmptyNextCtaZh: '衝鋒到位 → 進入近戰階段（為了極致的完美！）',
    opponentDefenseReminders: (activeUnits, unitMap) => {
      const reminders: { unitName: string; note: string }[] = [
        {
          unitName: '防禦計謀提醒（厭憎之甲 AP-1 / 黑暗王子 4+ 抗致命傷）',
          note: '對手集火時可留 1 CP 開「厭憎之甲 (AP 惡化 1)」或「黑暗王子庇護 (6+ FNP / 致命傷 4+ FNP)」保住關鍵主力！',
        },
      ];
      let hasDpw = false;
      let hasLucius = false;
      let hasFulgrim = false;
      for (const lu of activeUnits) {
        const ds = unitMap.get(lu.unitId);
        if (!ds) continue;
        if (ds.id === 'ec-daemon-prince-wings') hasDpw = true;
        if (ds.id === 'ec-lucius-the-eternal') hasLucius = true;
        if (ds.id === 'ec-fulgrim') hasFulgrim = true;
      }
      if (hasDpw) {
        reminders.push({
          unitName: '色孽飛翼惡魔親王（痛楚刺激：全場受傷 -1D！）',
          note: '所有分配給飛翼親王的攻擊傷害一律 -1（最低 1），非常能扛！',
        });
      }
      if (hasLucius) {
        reminders.push({
          unitName: '永恆者盧修斯（5+ FNP ＋ 單走獨行＆先攻！）',
          note: '盧修斯自帶 5+ 無懼傷痛；單走時享有獨行特工且近戰階段常駐「先攻 Fights First」！',
        });
      }
      if (hasFulgrim) {
        reminders.push({
          unitName: '福格瑞姆（對手指揮開始三選一防禦！）',
          note: '記得於對手指揮階段開始為福格瑞姆擇一：被攻 -1 命中／常駐先攻／6" 內敵軍撤退測領導失敗禁止撤退！',
        });
      }
      return reminders;
    },
    isMeleeSpecialist: (_lu, ds) =>
      Boolean(
        ds?.keywords.some((k) =>
          [
            'FULGRIM',
            'LUCIUS THE ETERNAL',
            'LORD EXULTANT',
            'FLAWLESS BLADES',
            'INFRACTORS',
            'MAULERFIEND',
            'DAEMON PRINCE',
            'DAEMON PRINCE WITH WINGS',
          ].includes(k.toUpperCase())
        )
      ),
    calculatorBonusLabelZh: '傲慢秘會契約點增益 / 無瑕劍客 3+ 暴擊致傷 / 狂喜領主 [致命命中]',
    calculatorBonusSubZh: '先套用契約點重擲 1／5+ 暴擊、無雙劍士團衝鋒增益或狂喜領主 [致命命中]',
  },
};
