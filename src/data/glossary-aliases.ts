/**
 * 新手會打的白話，只拿來搜尋，不會在規則文字裡變成連結。
 * 前提是那一條真的有回答到；沒寫過的規則（例如次要任務能不能換）不要硬掛。
 */
export const GLOSSARY_ALIASES: Record<string, string[]> = {
  'basic-vp': ['計分', '記分', '算分', '得分', '怎麼贏', '怎樣算贏'],
  'basic-objective': ['佔領', '占點', '搶點', '搶據點'],
  'basic-oc': ['搶點', '控制力'],
  'basic-deployment-zone': ['布陣', '佈陣', '部署', '擺哪裡', '放哪裡'],
  'basic-advance': ['跑遠一點', '多跑'],
  'basic-m': ['走多遠', '移動多遠', '能走幾吋'],
  'basic-hit': ['打中'],
  'basic-wound': ['打傷'],
  'basic-damage': ['扣幾血', '扣多少血'],
  'basic-dice': ['骰子'],
  'rapid-fire': ['一半距離', '半射程', '一半射程'],
  melta: ['一半距離', '半射程', '一半射程'],
  'terrain-basics': ['穿牆', '繞過去', '繞路', '翻牆', '爬牆', '擋路', '有牆', '遇到牆'],
  cover: ['躲牆後', '躲在牆後'],
  hidden: ['躲起來', '躲著', '躲好'],
  charge: ['衝過去', '衝多遠', '衝得到'],
  'engagement-range': ['貼住', '貼著', '貼身', '貼到', '離敵人多近', '停多近', '太近'],
  'battle-shock': ['嚇到', '嚇壞'],
  'deep-strike': ['空降', '從天而降'],
};

/** 「新手常搞錯的規則」也搜得到 */
export const LESSON_ALIASES: Record<string, string[]> = {
  coherency: ['隊形', '隊員距離', '散開', '分散', '黏一起', '黏在一起', '拉開', '拉多開', '拉多遠', '站多開', '隊伍距離', 'coherency'],
  split: ['分開打', '分開射', '分火', '兩個目標', '打兩隊', '射兩隊', '不同目標'],
  'fall-back': ['撤退', '後撤', '脫離近戰', '退出近戰', '退出來', 'fall back', 'fall-back'],
  range: ['個看得到', '個人看得到', '只有前排', '一部分在射程'],
  blocked: ['看不看得到', '看得到嗎', '看不到', '視線', '隔著牆', 'line of sight'],
  peek: ['部分看到', '部分看得到', '看到一半', '看到一部分', '只露出', '露出', '看得到嗎', '看不看得到'],
  window: ['窗戶', '窗', '一樓', '門縫'],
  'low-wall': ['矮牆'],
  tank: ['坦克掩體', '載具掩體'],
  'one-out': ['一個在外面', '一個站外面'],
  'own-squad': ['擋到隊友', '隊友擋', '擋到自己'],
  engaged: ['射近戰', '近戰中能射', '射進近戰'],
  'one-six': ['擲出6', '擲出 6', '擲出1', '擲出 1', '自然6'],
  'fight-back': ['還手', '反擊', '誰先打', '近戰順序'],
  'melee-cover': ['近戰掩體', '近戰有掩體'],
  spill: ['傷害溢出', '多的傷害', '傷害太多'],
  'wounded-first': ['分配傷害', '扣誰', '誰先死', '先扣誰'],
};

/** 句子裡常順口帶到、但通常不是在問它的詞：排最後 */
export const PASSING_WORD_IDS = new Set([
  'infantry', 'vehicle', 'monster', 'character', 'walker', 'beast', 'mounted', 'battleline', 'imperium', 'terminator', 'psyker', 'basic-dice', 'basic-hit',
]);
