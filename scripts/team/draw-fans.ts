/**
 * 抽出這一輪的戰錘愛好者。由程式擲骰，不讓 AI 自己挑，避免每次都是同一種人。
 *   node --experimental-strip-types scripts/team/draw-fans.ts [--count=4] [--new=幾位新人] [--seed=數字] [--save]
 * 至少一半是新人；--new 可以指定更多。
 * --save 會把結果記進 team/fans-history.json，之後幾輪會避開相同的背景、陣營與目標。
 * 同一個 seed 配上同一份紀錄，會抽出同一批人。
 */
import { randomInt } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const HISTORY = 'team/fans-history.json';
const REMEMBER = 12; // 避開最近幾位用過的陣營與目標
const KEEP = 120;

const EXPERIENCE = {
  new: [
    '昨天才買第一盒模型，沒玩過任何桌遊', '看過兩部影片，還沒打過一局', '只打過一場教學局，規則忘了大半', '常玩電子遊戲和桌遊，但第一次碰戰鎚',
    '朋友丟連結過來，只知道是打仗的模型，名詞全都不懂', '玩過戰鎚的電玩，喜歡世界觀，不知道桌上要怎麼玩',
    '看過戰鎚小說和動畫，認得角色，沒碰過規則', '玩鋼彈和塗裝，買戰鎚只為了塗，第一次想下場打',
    '玩卡牌遊戲的人，想知道這個好不好上手', '陪伴侶來店裡，對方在打，自己沒事先看看',
    '幫孩子買了入門盒的家長，要先學會才能陪他玩', '玩跑團的人，喜歡角色故事，看到一堆數字會怕',
    '路過模型店被展示桌吸引，什麼都還沒買，怕太貴太難', '玩歷史兵棋的人，懂量距離和擲骰，完全不懂戰鎚用語',
    '線上遊戲的公會長，想帶三個朋友一起入坑', '只玩過手遊，沒耐心看字，靠圖和顏色判斷',
    '退休後想找新嗜好，眼睛容易累，學得慢但很認真', '大學社團招新時被拉來，下週就要跟學長打第一場',
  ],
  mid: ['停在第 9 版，剛回鍋，常用舊規則理解', '主要玩殺戮小隊，很少打大型 40K', '一個月打一場，每次都要重查規則', '只跟固定的兩個朋友在家玩',
    '休息三年剛回來，模型還在，規則全換了', '主要玩西格瑪時代，剛跨來 40K', '模型塗得多、打得少，每次都被朋友提醒規則'],
  old: ['每週打兩場，準備參加比賽', '從第 5 版玩到現在，規則很熟但不愛用手機', '常當裁判，對用詞和時機很挑剔', '有五個陣營，常換軍隊測試',
    '店家員工，每週帶新客人打體驗局', '社團老師，一次要帶六個學生', '只用實體卡和紙本，覺得 App 都很多餘'],
} as const;

const GOAL = [
  '用手上現有的模型湊出一份合法軍表', '從開局打完第一個完整回合', '打到一半接手朋友的手機繼續玩', '臨時查一條規則，30 秒內要找到答案',
  '算這次射擊划不划算', '算錯分數，想改回來', '比較兩份軍表再決定帶哪份', '打完後看戰報，想知道自己為什麼輸',
  '第一次換一個完全不熟的陣營', '教旁邊的人玩，邊玩邊解釋', '匯入朋友傳來的軍表', '只想看看這個 App 值不值得留下',
  '在對手回合弄清楚自己能做什麼', '把 1000 分的軍表擴充到 2000 分', '用完教學關，再自己開一局', '記錄次要任務並確認得分條件',
] as const;

/** 新人才有的目標：先看懂、決定要不要入坑，不是來查規則的 */
export const PICK_FACTION = '還沒選陣營，想靠這個網站決定玩哪一個';
const NEW_GOAL = [
  PICK_FACTION, '5 分鐘內搞懂這遊戲在玩什麼，再決定要不要入坑', '想知道第一次開打要準備什麼東西',
  '跟另一個也沒玩過的朋友，兩個人照著畫面打第一局', '想介紹給朋友，先自己走一遍確認看得懂', '看到不懂的名詞就點開，看能不能一路看懂',
] as const;

const PERSONALITY = [
  '急性子，不讀說明，直接亂點', '很謹慎，每個字都看完才按', '愛追問為什麼，不接受只有結論', '容易挫折，卡兩次就想關掉',
  '愛比較，常拿其他 App 對照', '什麼都想自訂，討厭被引導', '怕按錯，一直找復原', '安靜，不抱怨，但會默默放棄',
  '愛挑錯字和用詞不一致', '重視氣氛和陣營風格', '只在乎速度，討厭多餘的動畫', '專門嘗試奇怪的操作，看會不會壞',
] as const;

const SITUATION = [
  '店裡很吵，對手在等你', '在家慢慢玩，時間很多', '捷運上單手操作', '燈光很暗的地下室', '比賽計時中，剩 20 分鐘',
  '同時在跟朋友聊天，常忘記做到哪', '手機剩 8% 電，只想快點完成', '小孩在旁邊，一直被打斷',
] as const;

const NETWORK = [
  '網路正常', '網路正常', '載入後立刻斷線，全程離線', '很慢的 3G', '中途斷線再恢復', '中途重新整理頁面',
] as const;

const DEVICE = [
  { name: '小螢幕手機', width: 360, height: 640, fontScale: 1 },
  { name: '一般手機', width: 390, height: 844, fontScale: 1 },
  { name: '大手機', width: 430, height: 932, fontScale: 1 },
  { name: '手機加大字體', width: 390, height: 844, fontScale: 1.3 },
  { name: '手機橫放', width: 844, height: 390, fontScale: 1 },
  { name: '平板', width: 820, height: 1180, fontScale: 1 },
  { name: '筆電', width: 1366, height: 768, fontScale: 1 },
] as const;

/** 用手機和網頁的熟練度，和懂不懂戰鎚無關 */
export const LOW_TECH = [
  '平常只用手機打電話和傳訊息，很少開網頁，看不懂圖示',
  '孫子幫忙開好網頁才會用，只敢按寫著字的大按鈕',
  '習慣紙本規則書和紙筆，第一次用這種工具，常漏看畫面下方還有東西',
] as const;
const TECH = [...LOW_TECH, '一般會用，常見的 App 都沒問題', '一般會用，常見的 App 都沒問題', '很熟，會自己找捷徑和設定'] as const;

export const OWN_ARMY = '從零自己選單位、配裝備和強化，不用一鍵範本';
const ARMY = [OWN_ARMY, '先載入範本，再照手上的模型換掉幾隊', '直接用現成範本'] as const;

type Level = keyof typeof EXPERIENCE;
export interface Fan {
  id: string; level: Level; experience: string; goal: string; personality: string; situation: string;
  network: string; device: (typeof DEVICE)[number]; faction: string; opponent: string;
  /** 2026-12-26 起才有，較早的紀錄沒有這兩項 */
  tech?: string; army?: string;
}

/** 可重現的亂數產生器（mulberry32），種子來自系統亂數或 --seed。 */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 每一輪至少一半是新人（使用者要求：要有新的思考，網站才能帶更多人入坑）。有空位時至少一位老手，
 * 另外至少一位不擅長用軟體的人（多半是懂戰鎚的），至少一半的人從零組軍。
 * 其餘完全隨機。同一輪內特質不重複（熟練度和組軍方式除外）。
 */
export function drawFans(count: number, seed: number, factions: readonly string[], history: readonly Fan[] = [], newcomers = Math.ceil(count / 2)): Fan[] {
  const next = rng(seed);
  const recent = history.slice(-REMEMBER);
  const taken = new Set<unknown>();
  const pick = <T>(pool: readonly T[], avoid: readonly unknown[] = []): T => {
    const unused = pool.filter((x) => !taken.has(x));
    const fresh = unused.filter((x) => !avoid.includes(x));
    const from = fresh.length ? fresh : unused.length ? unused : pool;
    const chosen = from[Math.floor(next() * from.length)];
    taken.add(chosen);
    return chosen;
  };
  const anyOf = <T>(pool: readonly T[]): T => pool[Math.floor(next() * pool.length)];
  const levels: Level[] = Array<Level>(Math.min(newcomers, count)).fill('new');
  if (levels.length < count) levels.push('old');
  while (levels.length < count) levels.push(anyOf(['new', 'mid', 'old'] as const));

  const fans = levels.slice(0, count).map((level, i): Fan => {
    const goals = level === 'new' ? [...NEW_GOAL, ...NEW_GOAL, ...GOAL] : GOAL;
    const goal = pick<string>(goals, recent.map((f) => f.goal));
    const faction = goal === PICK_FACTION ? '還沒選，自己在網站上挑' : pick(factions, recent.map((f) => f.faction));
    // 同一種背景要等其他背景大多出場過才會再來
    const met = history.filter((f) => f.level === level).map((f) => f.experience);
    const pool: readonly string[] = EXPERIENCE[level];
    return {
      id: `${seed}-${i + 1}`,
      level,
      experience: pick(pool, met.slice(-Math.max(1, pool.length - count))),
      goal,
      personality: pick(PERSONALITY, recent.slice(-6).map((f) => f.personality)),
      situation: pick(SITUATION),
      network: anyOf(NETWORK),
      device: pick(DEVICE),
      faction,
      opponent: anyOf(factions.filter((f) => f !== faction)),
    };
  });

  const all = fans.map((_, i) => i);
  const knowsTheGame = all.filter((i) => fans[i].level !== 'new');
  const clumsy = anyOf(knowsTheGame.length > 0 && next() < 0.75 ? knowsTheGame : all);
  const offset = Math.floor(next() * count);
  return fans.map((fan, i) => ({
    ...fan,
    tech: anyOf(i === clumsy ? LOW_TECH : TECH),
    army: (i + offset) % count < Math.ceil(count / 2) ? OWN_ARMY : anyOf(ARMY),
  }));
}

function main() {
  const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
  const count = Number(arg('count') ?? 4);
  const seed = Number(arg('seed') ?? randomInt(1, 2 ** 31));
  if (!Number.isInteger(count) || count < 2 || count > 8) throw new Error('--count 要是 2 到 8 的整數');
  const newcomers = Number(arg('new') ?? Math.ceil(count / 2));
  if (!Number.isInteger(newcomers) || newcomers < Math.ceil(count / 2) || newcomers > count) throw new Error('--new 至少要有一半的人，最多全部');
  if (!Number.isInteger(seed)) throw new Error('--seed 要是整數');
  const factions = readdirSync('src/factions', { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('_')).map((d) => d.name).sort();
  const history: Fan[] = existsSync(HISTORY) ? JSON.parse(readFileSync(HISTORY, 'utf8')) : [];
  const fans = drawFans(count, seed, factions, history, newcomers);
  if (process.argv.includes('--save')) {
    writeFileSync(HISTORY, `${JSON.stringify([...history, ...fans].slice(-KEEP), null, 2)}\n`);
  }
  console.log(JSON.stringify({ seed, fans }, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
