/**
 * 抽出這一輪的戰錘愛好者。由程式擲骰，不讓 AI 自己挑，避免每次都是同一種人。
 *   node --experimental-strip-types scripts/team/draw-fans.ts [--count=4] [--seed=數字] [--save]
 * --save 會把結果記進 team/fans-history.json，之後幾輪會避開相同的陣營與目標。
 * 同一個 seed 配上同一份紀錄，會抽出同一批人。
 */
import { randomInt } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const HISTORY = 'team/fans-history.json';
const REMEMBER = 12; // 避開最近幾位用過的陣營與目標
const KEEP = 120;

const EXPERIENCE = {
  new: ['昨天才買第一盒模型，沒玩過任何桌遊', '看過兩部影片，還沒打過一局', '只打過一場教學局，規則忘了大半', '常玩電子遊戲和桌遊，但第一次碰戰鎚'],
  mid: ['停在第 9 版，剛回鍋，常用舊規則理解', '主要玩殺戮小隊，很少打大型 40K', '一個月打一場，每次都要重查規則', '只跟固定的兩個朋友在家玩'],
  old: ['每週打兩場，準備參加比賽', '從第 5 版玩到現在，規則很熟但不愛用手機', '常當裁判，對用詞和時機很挑剔', '有五個陣營，常換軍隊測試'],
} as const;

const GOAL = [
  '用手上現有的模型湊出一份合法軍表', '從開局打完第一個完整回合', '打到一半接手朋友的手機繼續玩', '臨時查一條規則，30 秒內要找到答案',
  '算這次射擊划不划算', '算錯分數，想改回來', '比較兩份軍表再決定帶哪份', '打完後看戰報，想知道自己為什麼輸',
  '第一次換一個完全不熟的陣營', '教旁邊的人玩，邊玩邊解釋', '匯入朋友傳來的軍表', '只想看看這個 App 值不值得留下',
  '在對手回合弄清楚自己能做什麼', '把 1000 分的軍表擴充到 2000 分', '用完教學關，再自己開一局', '記錄次要任務並確認得分條件',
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

type Level = keyof typeof EXPERIENCE;
export interface Fan {
  id: string; level: Level; experience: string; goal: string; personality: string; situation: string;
  network: string; device: (typeof DEVICE)[number]; faction: string; opponent: string;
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

/** 每一輪至少一位新手、一位老手，其餘完全隨機。同一輪內特質不重複。 */
export function drawFans(count: number, seed: number, factions: readonly string[], history: readonly Fan[] = []): Fan[] {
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
  const levels: Level[] = ['new', 'old'];
  while (levels.length < count) levels.push(anyOf(['new', 'mid', 'old'] as const));

  return levels.slice(0, count).map((level, i) => {
    const faction = pick(factions, recent.map((f) => f.faction));
    return {
      id: `${seed}-${i + 1}`,
      level,
      experience: pick(EXPERIENCE[level], recent.slice(-4).map((f) => f.experience)),
      goal: pick(GOAL, recent.map((f) => f.goal)),
      personality: pick(PERSONALITY, recent.slice(-6).map((f) => f.personality)),
      situation: pick(SITUATION),
      network: anyOf(NETWORK),
      device: pick(DEVICE),
      faction,
      opponent: anyOf(factions.filter((f) => f !== faction)),
    };
  });
}

function main() {
  const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
  const count = Number(arg('count') ?? 4);
  const seed = Number(arg('seed') ?? randomInt(1, 2 ** 31));
  if (!Number.isInteger(count) || count < 2 || count > 8) throw new Error('--count 要是 2 到 8 的整數');
  if (!Number.isInteger(seed)) throw new Error('--seed 要是整數');
  const factions = readdirSync('src/factions', { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('_')).map((d) => d.name).sort();
  const history: Fan[] = existsSync(HISTORY) ? JSON.parse(readFileSync(HISTORY, 'utf8')) : [];
  const fans = drawFans(count, seed, factions, history);
  if (process.argv.includes('--save')) {
    writeFileSync(HISTORY, `${JSON.stringify([...history, ...fans].slice(-KEEP), null, 2)}\n`);
  }
  console.log(JSON.stringify({ seed, fans }, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
