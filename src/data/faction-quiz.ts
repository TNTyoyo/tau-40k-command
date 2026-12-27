/** 陣營小測驗：6 題，每題 4 選 1。題目和介紹都是自己寫的，只談喜好與風格，不涉及規則數值。 */

export type QuizQuestionId = 'side' | 'fight' | 'army' | 'look' | 'setback' | 'color';

export interface QuizOption {
  id: string;
  labelZh: string;
  /** 接在「因為你」後面 */
  reasonZh: string;
  swatches?: string[];
}

export interface QuizQuestion {
  id: QuizQuestionId;
  titleZh: string;
  weight: number;
  options: QuizOption[];
}

export const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 'side',
    titleZh: '看電影時，你通常支持誰？',
    weight: 3,
    options: [
      { id: 'hero', labelZh: '守護大家的英雄', reasonZh: '支持英雄' },
      { id: 'villain', labelZh: '很有魅力的反派', reasonZh: '喜歡反派' },
      { id: 'alien', labelZh: '從沒見過的外星種族', reasonZh: '對外星種族好奇' },
      { id: 'underdog', labelZh: '不起眼，卻撐到最後的人', reasonZh: '支持不起眼的小人物' },
    ],
  },
  {
    id: 'fight',
    titleZh: '跟朋友打水球大戰，你會？',
    weight: 2,
    options: [
      { id: 'charge', labelZh: '第一個衝上去', reasonZh: '喜歡直接衝上去' },
      { id: 'shoot', labelZh: '站遠遠的，瞄準再丟', reasonZh: '喜歡在遠處瞄準' },
      { id: 'trick', labelZh: '繞到背後嚇他一跳', reasonZh: '喜歡出其不意' },
      { id: 'hold', labelZh: '守住水龍頭，誰都別想過來', reasonZh: '喜歡守住陣地' },
    ],
  },
  {
    id: 'army',
    titleZh: '你想在桌上擺出什麼？',
    weight: 2.5,
    options: [
      { id: 'horde', labelZh: '一大片小兵，氣勢驚人', reasonZh: '想擺出一大片小兵' },
      { id: 'elite', labelZh: '幾個超強的菁英', reasonZh: '想要少而強的菁英' },
      { id: 'giant', labelZh: '巨大的機甲或怪獸', reasonZh: '想要巨大的模型' },
      { id: 'mix', labelZh: '小兵、車子、英雄都來一點', reasonZh: '什麼都想來一點' },
    ],
  },
  {
    id: 'look',
    titleZh: '哪種造型最吸引你？',
    weight: 2.5,
    options: [
      { id: 'knight', labelZh: '厚重盔甲和騎士', reasonZh: '喜歡盔甲和騎士' },
      { id: 'tech', labelZh: '機器人和高科技', reasonZh: '喜歡機器人和科技' },
      { id: 'monster', labelZh: '怪物，越可怕越好', reasonZh: '喜歡可怕的怪物' },
      { id: 'elegant', labelZh: '華麗又神祕', reasonZh: '喜歡華麗神祕的造型' },
    ],
  },
  {
    id: 'setback',
    titleZh: '計畫被打亂了，你會？',
    weight: 2,
    options: [
      { id: 'stubborn', labelZh: '咬牙撐住，絕不後退', reasonZh: '遇到困難會撐住' },
      { id: 'adapt', labelZh: '馬上換一招', reasonZh: '反應快、會變通' },
      { id: 'laugh', labelZh: '大笑三聲，繼續衝', reasonZh: '樂天，不怕出錯' },
      { id: 'plan', labelZh: '沒關係，我早有備案', reasonZh: '做事有計畫' },
    ],
  },
  {
    id: 'color',
    titleZh: '哪組顏色你看了最喜歡？',
    weight: 1,
    options: [
      { id: 'cool', labelZh: '藍色、銀色', reasonZh: '喜歡藍色和銀色', swatches: ['#2563EB', '#CBD5E1'] },
      { id: 'red', labelZh: '紅色、黑色', reasonZh: '喜歡紅色和黑色', swatches: ['#DC2626', '#1F2937'] },
      { id: 'green', labelZh: '綠色、骨頭色', reasonZh: '喜歡綠色系', swatches: ['#4D7C0F', '#E7DFC6'] },
      { id: 'gold', labelZh: '金色、紫色', reasonZh: '喜歡金色和紫色', swatches: ['#D4AF37', '#7E22CE'] },
    ],
  },
];

/** 打法稱號：第 5 題給形容詞，第 2 題給類型 */
export const STYLE_NAMES: Record<string, { nameZh: string; noteZh: string }> = {
  charge: { nameZh: '衝鋒型', noteZh: '你想把距離拉近，直接近戰分勝負。' },
  shoot: { nameZh: '神射型', noteZh: '你想在遠處先削弱對手，不讓他靠近。' },
  trick: { nameZh: '奇襲型', noteZh: '你想從對手沒防備的地方出現。' },
  hold: { nameZh: '鐵壁型', noteZh: '你想站穩據點，讓對手推不動。' },
};
export const STYLE_MOODS: Record<string, string> = {
  stubborn: '不服輸的',
  adapt: '靈活的',
  laugh: '樂天的',
  plan: '深思熟慮的',
};

export interface FactionQuizProfile {
  /** 白話介紹：是誰、怎麼打 */
  introZh: string;
  /** 每題每個選項跟這個陣營合不合，0（沒寫）到 3（非常合） */
  fit: Record<QuizQuestionId, Record<string, number>>;
}

export const FACTION_QUIZ_PROFILES: Record<string, FactionQuizProfile> = {
  'grey-knights': {
    introZh: '專門獵殺惡魔的銀甲戰士，每個人都有超能力。人數少，擅長瞬間移動到戰場另一頭。',
    fit: { side: { hero: 3 }, fight: { trick: 3, charge: 1, shoot: 1 }, army: { elite: 3, giant: 1 }, look: { knight: 3, elegant: 1 }, setback: { plan: 2, adapt: 2 }, color: { cool: 3 } },
  },
  'adeptus-custodes': {
    introZh: '皇帝的黃金護衛，個個以一擋十。模型很少，適合想少畫幾隻、又想站得穩的人。',
    fit: { side: { hero: 3 }, fight: { hold: 3, charge: 2 }, army: { elite: 3 }, look: { elegant: 3, knight: 2 }, setback: { stubborn: 2, plan: 1 }, color: { gold: 3 } },
  },
  'adepta-sororitas': {
    introZh: '穿動力甲的戰鬥修女，靠信仰和火焰作戰，關鍵時刻能用「奇蹟骰」扭轉結果。',
    fit: { side: { hero: 2, underdog: 2 }, fight: { shoot: 2, charge: 1, hold: 1 }, army: { mix: 3, horde: 1 }, look: { elegant: 2, knight: 2 }, setback: { stubborn: 3, adapt: 1 }, color: { red: 3 } },
  },
  'astra-militarum': {
    introZh: '一群普通士兵，加上大量坦克和大砲。人多車多，在遠處用火力壓制對手。',
    fit: { side: { underdog: 3, hero: 1 }, fight: { shoot: 3, hold: 2 }, army: { horde: 3, mix: 3 }, look: { tech: 1, knight: 1 }, setback: { stubborn: 3, plan: 2 }, color: { green: 3 } },
  },
  'imperial-knights': {
    introZh: '貴族駕駛的巨大機甲。整支軍隊只有幾台，每一台都是全場焦點。',
    fit: { side: { hero: 3 }, fight: { charge: 2, hold: 2, shoot: 2 }, army: { giant: 3 }, look: { knight: 3, tech: 2 }, setback: { stubborn: 2, plan: 2 }, color: { cool: 2, red: 1, gold: 1 } },
  },
  'adeptus-mechanicus': {
    introZh: '崇拜機器的改造人軍團，把身體換成機械，用各種古怪武器在遠處開火。',
    fit: { side: { underdog: 2, hero: 1 }, fight: { shoot: 3, hold: 1 }, army: { mix: 2, horde: 1 }, look: { tech: 3, monster: 1 }, setback: { plan: 3, adapt: 1 }, color: { red: 3 } },
  },
  'imperial-agents': {
    introZh: '審判官、刺客和各路特務組成的小隊，什麼人都有，靠奇招取勝。',
    fit: { side: { underdog: 2, hero: 2 }, fight: { trick: 3, shoot: 1 }, army: { mix: 2, elite: 2 }, look: { elegant: 2, knight: 1 }, setback: { adapt: 3, plan: 2 }, color: { red: 2, gold: 1 } },
  },
  ultramarines: {
    introZh: '最有紀律的藍色星際戰士。遠近都能打，講究配合與規劃。',
    fit: { side: { hero: 3 }, fight: { shoot: 2, hold: 2, charge: 1 }, army: { mix: 3, elite: 1 }, look: { knight: 3 }, setback: { plan: 3 }, color: { cool: 3 } },
  },
  'blood-angels': {
    introZh: '外表優雅、內心狂暴的紅色星際戰士。背著噴射背包，從天而降打近戰。',
    fit: { side: { hero: 3 }, fight: { charge: 3, trick: 1 }, army: { mix: 2, elite: 2 }, look: { knight: 2, elegant: 2 }, setback: { laugh: 1, stubborn: 2 }, color: { red: 3 } },
  },
  'dark-angels': {
    introZh: '藏著祕密的綠色星際戰士，有重甲菁英，也有機車隊，擅長穩穩守住。',
    fit: { side: { hero: 3 }, fight: { hold: 3, shoot: 2 }, army: { elite: 2, mix: 2 }, look: { knight: 3, elegant: 1 }, setback: { stubborn: 2, plan: 2 }, color: { green: 3 } },
  },
  'space-wolves': {
    introZh: '像維京人的星際戰士，帶著巨狼豪邁衝鋒，越打越開心。',
    fit: { side: { hero: 3 }, fight: { charge: 3 }, army: { elite: 2, mix: 2 }, look: { knight: 2, monster: 2 }, setback: { laugh: 3, stubborn: 1 }, color: { cool: 3 } },
  },
  'black-templars': {
    introZh: '永不停止遠征的十字軍，黑白盔甲配長劍，一大群人往前衝。',
    fit: { side: { hero: 3 }, fight: { charge: 3 }, army: { horde: 3, mix: 1 }, look: { knight: 3 }, setback: { stubborn: 3, laugh: 1 }, color: { red: 2 } },
  },
  deathwatch: {
    introZh: '從各戰團挑出來的外星獵人，小隊裡每個人拿不同武器，見招拆招。',
    fit: { side: { hero: 3 }, fight: { shoot: 2, trick: 3 }, army: { elite: 3 }, look: { knight: 2, tech: 2 }, setback: { adapt: 3, plan: 1 }, color: { cool: 1, red: 2 } },
  },
  'space-marines': {
    introZh: '最經典的主角軍隊，什麼都會一點。模型和教學最好找，很多人的第一支軍隊就是他們。',
    fit: { side: { hero: 3 }, fight: { charge: 1, shoot: 2, hold: 1, trick: 1 }, army: { mix: 3, elite: 1 }, look: { knight: 3, tech: 1 }, setback: { adapt: 3, plan: 1, stubborn: 1 }, color: { cool: 3 } },
  },
  'chaos-space-marines': {
    introZh: '背叛人類的星際戰士，用危險的契約換取力量，遠近都能打。',
    fit: { side: { villain: 3 }, fight: { charge: 2, shoot: 2 }, army: { mix: 3, horde: 1 }, look: { knight: 2, monster: 2 }, setback: { adapt: 2, laugh: 1, plan: 1 }, color: { red: 3, gold: 1 } },
  },
  'death-guard': {
    introZh: '散播瘟疫的腐爛戰士。走得慢，但非常難打死，一步一步把對手逼到牆角。',
    fit: { side: { villain: 3 }, fight: { hold: 3, shoot: 1 }, army: { mix: 2, elite: 2, horde: 1 }, look: { monster: 3 }, setback: { stubborn: 3 }, color: { green: 3 } },
  },
  'thousand-sons': {
    introZh: '埃及風的巫師軍團，帶著空盔甲組成的士兵，用法術和子彈在遠處攻擊。',
    fit: { side: { villain: 3 }, fight: { shoot: 3, trick: 2 }, army: { elite: 2, mix: 2 }, look: { elegant: 3, knight: 1 }, setback: { plan: 3 }, color: { cool: 2, gold: 2 } },
  },
  'world-eaters': {
    introZh: '拿著鏈鋸斧的狂戰士，計畫只有一個：衝過去砍。',
    fit: { side: { villain: 3 }, fight: { charge: 3 }, army: { mix: 2, elite: 1, horde: 2 }, look: { monster: 2, knight: 2 }, setback: { laugh: 3, stubborn: 1 }, color: { red: 3 } },
  },
  'emperors-children': {
    introZh: '追求完美與刺激的華麗戰士，有音波武器和劍術高手，動作非常快。',
    fit: { side: { villain: 3 }, fight: { charge: 3, trick: 2 }, army: { elite: 3 }, look: { elegant: 3 }, setback: { adapt: 2, laugh: 2 }, color: { gold: 3 } },
  },
  'chaos-daemons': {
    introZh: '來自地獄般異世界的惡魔，造型千奇百怪，能突然出現在對手身邊。',
    fit: { side: { villain: 3, alien: 1 }, fight: { trick: 3, charge: 2 }, army: { mix: 2, horde: 2, giant: 1 }, look: { monster: 3, elegant: 1 }, setback: { adapt: 2, laugh: 2 }, color: { gold: 2, red: 2 } },
  },
  'chaos-knights': {
    introZh: '被黑暗力量腐化的巨大機甲。數量少，光站在那裡就很嚇人。',
    fit: { side: { villain: 3 }, fight: { charge: 2, shoot: 2, hold: 2, trick: 1 }, army: { giant: 3 }, look: { monster: 2, knight: 2, tech: 2 }, setback: { stubborn: 2, laugh: 2, plan: 1, adapt: 1 }, color: { red: 2 } },
  },
  aeldari: {
    introZh: '古老優雅的太空精靈。速度很快但不耐打，靠走位和精準出手取勝。',
    fit: { side: { alien: 3 }, fight: { trick: 3, shoot: 2 }, army: { elite: 3, mix: 2 }, look: { elegant: 3, tech: 1 }, setback: { adapt: 3, plan: 2 }, color: { cool: 2, gold: 1 } },
  },
  drukhari: {
    introZh: '黑暗精靈海盜，坐著飛艇高速突襲，打了就跑。',
    fit: { side: { alien: 3, villain: 2 }, fight: { trick: 3, charge: 2 }, army: { mix: 3 }, look: { elegant: 2, monster: 1 }, setback: { adapt: 2, laugh: 2 }, color: { gold: 3, green: 1 } },
  },
  tyranids: {
    introZh: '吞噬一切的外星蟲群。小蟲像海浪一樣多，後面還跟著巨大的怪獸。',
    fit: { side: { alien: 3 }, fight: { charge: 3, trick: 1 }, army: { horde: 3, giant: 3 }, look: { monster: 3 }, setback: { adapt: 2, laugh: 1, stubborn: 1 }, color: { gold: 2, red: 1 } },
  },
  orks: {
    introZh: '愛打架的綠皮獸人，坐拼裝車、拿爛武器，一大群人又吼又笑往前衝。',
    fit: { side: { alien: 3, underdog: 1 }, fight: { charge: 3 }, army: { horde: 3, mix: 2 }, look: { monster: 2, tech: 1 }, setback: { laugh: 3 }, color: { green: 3 } },
  },
  necrons: {
    introZh: '沉睡千萬年後醒來的金屬骷髏。倒下了還會站起來，慢慢推進、很難消滅。',
    fit: { side: { alien: 3, villain: 1 }, fight: { hold: 3, shoot: 2 }, army: { mix: 2, horde: 2, giant: 1 }, look: { tech: 2, monster: 2 }, setback: { stubborn: 3, plan: 1 }, color: { green: 3, cool: 1 } },
  },
  tau: {
    introZh: '相信科技的年輕外星種族，有帥氣的戰鬥機甲。擅長遠遠開火，不喜歡近戰。',
    fit: { side: { alien: 3, underdog: 1 }, fight: { shoot: 3, trick: 1 }, army: { giant: 2, mix: 2, elite: 1 }, look: { tech: 3 }, setback: { plan: 3, adapt: 1 }, color: { gold: 2, cool: 1 } },
  },
  'genestealer-cults': {
    introZh: '混進人類社會的外星邪教，用礦工裝備起義，從地底和暗處冒出來。',
    fit: { side: { underdog: 3, alien: 2 }, fight: { trick: 3, charge: 2 }, army: { horde: 3, mix: 2 }, look: { monster: 3, tech: 1 }, setback: { adapt: 2, plan: 2, laugh: 1 }, color: { gold: 2, red: 1 } },
  },
  'leagues-of-votann': {
    introZh: '矮壯頑固的太空礦工，科技先進、裝甲厚實。誰欠了他們，一定會討回來。',
    fit: { side: { underdog: 3, alien: 2 }, fight: { hold: 3, shoot: 2 }, army: { elite: 3, mix: 2 }, look: { tech: 3, knight: 1 }, setback: { stubborn: 3, plan: 1 }, color: { red: 1, gold: 1, cool: 1 } },
  },
};
