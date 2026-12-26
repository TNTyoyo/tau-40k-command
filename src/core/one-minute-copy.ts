import {
  foeModels,
  getDemoOutcome,
  hitNeeded,
  myModels,
  saveNeeded,
  shotsEach,
  woundNeeded,
  type DemoSquad,
  type DemoState,
} from './one-minute-demo.ts';

export interface DemoCopy {
  /** 剛剛發生什麼（還沒擲過骰就沒有） */
  happenedZh?: string;
  /** 現在做什麼 */
  nowZh: string;
  /** 為什麼是這個數字 */
  whyZh?: string;
  /** 主按鈕；空的代表這一步有自己的按鈕 */
  buttonZh?: string;
}

const whyWound = (from: DemoSquad, to: DemoSquad) => {
  const s = from.strength;
  const t = to.toughness;
  return `武器力量 ${s}，對上身體強韌度 ${t}：${s > t ? '比較強，好打傷' : s === t ? '一樣強，一半一半' : '比較弱，難打傷'}。`;
};

const whySave = (from: DemoSquad, to: DemoSquad) =>
  from.ap < 0
    ? `護甲原本 ${to.save} 以上就擋得住，但這把槍能穿甲，所以難 ${-from.ap} 點。`
    : `護甲愈厚，要擲的數字愈小。這件是 ${to.save} 以上。`;

/** 自己開槍之後的結果，接在「輪到對手」前面 */
function afterMyShots(s: DemoState): string {
  const last = s.rolls[s.rolls.length - 1];
  if (!s.fallen) return last?.labelZh === '命中' ? '一發都沒命中，這種事常發生。' : '打中了，但沒有一發打得傷。';
  if (s.fallen.models > 0) return `擋下 ${last.successes} 發，對手倒下 ${s.fallen.models} 個。`;
  return last.successes === last.values.length ? '全部被對手擋下來了。' : '對手受傷了，但還沒有人倒下。';
}

function afterFoeShots(s: DemoState): string {
  const last = s.rolls[s.rolls.length - 1];
  const cover = s.spot === 'ruins' ? '廢墟幫了忙。' : '';
  if (last.labelZh === '對手命中') return `對手一發都沒命中。${cover}`;
  if (last.labelZh === '對手致傷') return '對手打中了，但沒有一發打得傷你。';
  if (!s.fallen) return '';
  if (s.fallen.models > 0) return `擋下 ${last.successes} 發，你倒下 ${s.fallen.models} 個。`;
  return last.successes === last.values.length ? '全部擋下來了！' : '有人受傷，但沒有人倒下。';
}

export function getDemoCopy(s: DemoState): DemoCopy {
  const shots = myModels(s) * shotsEach(s.me);
  switch (s.step) {
    case 'place':
      return { nowZh: '中間那圈是據點。打完兩輪，誰站進圈裡的人多就誰贏。對手已經在裡面了，你這隊要去哪？' };
    case 'hit':
      return {
        happenedZh: s.spot === 'ruins' ? '躲好了。對手會比較難打中你。' : '站上據點了，但四周沒有東西擋。',
        nowZh: `先開槍。${myModels(s)} 個人，每人 ${shotsEach(s.me)} 發，就是 ${shots} 顆骰子。擲出 ${hitNeeded(s.me, false)} 以上算打中。`,
        whyZh: s.me.rapidFire ? `這把槍平常每人 ${s.me.attacks} 發。敵人在射程一半以內，多打 ${s.me.rapidFire} 發。` : undefined,
        buttonZh: `擲 ${shots} 顆骰子`,
      };
    case 'wound':
      return {
        happenedZh: `打中 ${s.pending} 發！`,
        nowZh: `打中不一定打得傷。打中的 ${s.pending} 顆再擲一次，要 ${woundNeeded(s.me, s.foe)} 以上。`,
        whyZh: whyWound(s.me, s.foe),
        buttonZh: `再擲 ${s.pending} 顆`,
      };
    case 'save':
      return {
        happenedZh: `${s.pending} 發打得傷。`,
        nowZh: `最後換對手擲，看護甲擋不擋得住。對手要擲 ${saveNeeded(s.me, s.foe)} 以上。`,
        whyZh: whySave(s.me, s.foe),
        buttonZh: `對手擲 ${s.pending} 顆`,
      };
    case 'foe':
      return {
        happenedZh: afterMyShots(s),
        nowZh: '輪到對手開槍打你，步驟一模一樣。',
        buttonZh: '看對手開槍',
      };
    case 'my-save':
      return {
        happenedZh: `對手打中 ${s.rolls[0].successes} 發，其中 ${s.pending} 發打得傷。${s.spot === 'ruins' ? '你躲在廢墟裡，已經少中了一些。' : ''}`,
        nowZh: `換你擲護甲。擲出 ${saveNeeded(s.foe, s.me)} 以上就擋住。`,
        whyZh: whySave(s.foe, s.me),
        buttonZh: `擲護甲 ${s.pending} 顆`,
      };
    case 'volley':
      return s.spot === 'ruins'
        ? { happenedZh: afterFoeShots(s), nowZh: '第 2 輪，又輪到你。這是最後一次機會，要走上據點嗎？' }
        : {
            happenedZh: afterFoeShots(s),
            nowZh: '第 2 輪，又輪到你。三次骰子你都會了，這次一口氣擲完。',
            buttonZh: '全部擲完',
          };
    default:
      return getResultCopy(s);
  }
}

function getResultCopy(s: DemoState): DemoCopy {
  const { outcome } = getDemoOutcome(s);
  const mine = s.spot === 'objective' ? myModels(s) : 0;
  const theirs = foeModels(s);
  const count = `圈裡：你 ${mine} 個，對手 ${theirs} 個。`;
  if (s.spot === 'ruins') {
    return {
      happenedZh: outcome === 'tie' ? '沒有人拿下據點' : '據點還是對手的',
      nowZh: `${count}你的人都還在廢墟裡，不算站上據點。打倒再多，不站上去就拿不到分。`,
    };
  }
  return {
    happenedZh: outcome === 'win' ? '你拿下據點了！' : outcome === 'tie' ? '平手，誰也沒拿下據點' : '據點被對手守住了',
    nowZh: `${count}${outcome === 'win' ? '40K 就是這樣贏的：不是打倒最多人，是站住據點。' : '骰子有時就是這樣，再來一次可能完全不同。'}`,
  };
}
