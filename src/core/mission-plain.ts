import type { PrimaryMission11e } from '../data/mission-deck-11e.ts';

export interface PlainScoring {
  /** 要先知道的特殊規則 */
  setupZh: string[];
  /** 這回合什麼時候、做到什麼、拿幾分；一行一個條件 */
  nowZh: { whenZh: string; itemsZh: string[] }[];
}

/** 只換說法，不改條件和分數 */
const WORDS: [RegExp, string][] = [
  [/（v1\.7 FAQ[^）]*）/g, ''],
  [/（不計入單回合 15 VP 上限）/g, ''],
  [/（離中點 >6"）/g, '（離戰場中心超過 6"）'],
  [/(個新)?(?:非自家本陣據點|非本陣據點)/g, '$1自己家以外的據點'],
  [/個新自己家/g, '個原本不是你的、自己家'],
  [/(對手|敵方)本陣(據點)?/g, '對手家的據點'],
  [/自家本陣/g, '自己家的據點'],
  [/(\d)\+ (?:敵方單位|支敵方單位)/g, '至少 $1 隊敵人'],
  [/支(敵方單位|敵軍)/g, '隊敵人'],
  [/支單位/g, '隊'],
  [/敵方單位|敵方行動單位|敵軍/g, '敵人'],
  [/友軍|我方單位/g, '自己的部隊'],
  [/本回合擊殺數多於對手上一回合擊殺數/g, '這回合打掉的隊數，比對手上一回合多'],
  [/消滅|擊殺/g, '打掉'],
  [/本回合/g, '這回合'],
  [/(\d)\+ ?(枚|隊|個)?/g, (_: string, n: string, unit?: string) => `至少 ${n} ${unit ?? '個'}`] as unknown as [RegExp, string],
  [/(\d) 個以上/g, '至少 $1 個'],
  [/(控制|打掉|監控|場上有) 至少/g, '$1至少'],
  [/([個枚隊]) (?=[^\x00-\x7F→])/g, '$1'],
  [/我方/g, '你的'],
  [/僅剩/g, '只剩'],
  [/枚/g, '個'],
  [/(控制)?據點多於對手/g, '據點比對手多'],
  [/(控制的)據點比/g, '$1據點比'],
  [/每個再 ?\+(\d) VP/g, '每個再多 $1 分'],
  [/額外 ?\+(\d) VP/g, '再多 $1 分'],
  [/額外 → (\d) VP/g, ' → 再多 $1 分'],
  [/(\d) VP/g, '$1 分'],
];

/** 換字救不了的句子，整句重寫 */
const REWRITTEN: Record<string, string> = {
  '特殊機制：擊殺敵軍的友軍在回合結束時若位於非本陣據點範圍內，可放置行動標記使其「祝聖」':
    '「祝聖」：打掉過敵人的那隊，回合結束時站在自己家以外的據點裡，就在那裡放一個標記。',
  '回合開始：指定 1–3 支位於據點上或上回合擊殺過友軍的敵方單位為「定罪 (Condemned)」（v1.7 FAQ：Punishment 主線可譴責飛行器 AIRCRAFT）':
    '「定罪」：每個回合開始時，點名 1 到 3 隊敵人。只能選站在據點上的，或上回合打掉過你的部隊的。',
  '常駐規則：我方單位移動結束於敵方標記據點上時，直接移除該敵方標記':
    '你的部隊移動完停在有對手標記的據點上，就把那個標記拿掉。',
  '3 支單位分處不同象限（離中點 >6"）→ 3 VP': '戰場切成四塊，你有 3 隊在不同塊，而且離戰場中心超過 6" → 3 分',
  '4 象限皆有單位 → 6 VP': '四塊都有你的部隊 → 6 分',
  '場上僅剩 1 枚標記且由我方獨佔該地形 → 4 VP': '場上只剩 1 個標記，而且那塊地形由你獨佔 → 4 分',
  '滿足最後 1 枚標記獨佔條件 → 5 VP': '最後 1 個標記的地形由你獨佔 → 5 分',
  '開局設置：於自家部署區外挑選 5 塊地形各放 1 枚行動標記': '開戰前，在你的部署區外選 5 塊地形，各放 1 個標記。',
};

export const plainMissionText = (text: string): string =>
  REWRITTEN[text] ?? WORDS.reduce((t, [re, zh]) => t.replace(re, zh), text).replace(/ {2,}/g, ' ').trim();

const LINE = /^R(\d)(?:–R(\d))? (.+?)：(.*)$/;

function scoringTime(when: string, round: number): string {
  // 「指揮階段結束（R5 改回合結束）」「指揮階段結束 / R5 回合結束」
  const isCommand = when.includes('指揮階段') && !(round === 5 && /R5/.test(when));
  return isCommand ? '指揮階段結束時' : '回合結束時';
}

/** 任務卡寫 R1–R5，畫面上統一說「第 1–5 輪」 */
export const roundsZh = (line: string): string =>
  line.replace(/R(\d)(?:–R(\d))? ?/g, (_, from, to) => `第 ${to ? `${from}–${to}` : from} 輪`);

/** 簡化模式用：把任務的得分條件只留這一回合用得到的，換成白話 */
export function getPlainScoring(mission: Pick<PrimaryMission11e, 'scoringBulletsZh'>, round: number): PlainScoring {
  const setupZh: string[] = [];
  const nowZh: PlainScoring['nowZh'] = [];
  for (const line of mission.scoringBulletsZh) {
    const m = line.match(LINE);
    let whenZh: string;
    let body: string;
    if (m) {
      const from = Number(m[1]);
      const to = m[3].includes('/ R5') ? 5 : Number(m[2] ?? from);
      if (round < from || round > to) continue;
      whenZh = scoringTime(m[3], round);
      body = m[4];
    } else if (line.startsWith('對局結束')) {
      if (round < 5) continue;
      whenZh = '整場打完時';
      body = line.replace(/^對局結束[^：]*：/, '');
    } else {
      setupZh.push(plainMissionText(line));
      continue;
    }
    const slot = nowZh.find((n) => n.whenZh === whenZh) ?? { whenZh, itemsZh: [] };
    if (!nowZh.includes(slot)) nowZh.push(slot);
    slot.itemsZh.push(...body.split('；').map((part) => plainMissionText(part)));
  }
  const order = ['指揮階段結束時', '回合結束時', '整場打完時'];
  nowZh.sort((a, b) => order.indexOf(a.whenZh) - order.indexOf(b.whenZh));
  return { setupZh, nowZh };
}
