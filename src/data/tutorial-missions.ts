export interface TutorialQuestionStep {
  id: string;
  phaseBadge: string;
  situationZh: string;
  fixedDiceLabel?: string;
  fixedDiceValues?: number[];
  questionZh: string;
  options: {
    id: string;
    labelZh: string;
    isCorrect: boolean;
    feedbackZh: string;
  }[];
  coachTakeawayZh: string;
}

export interface TutorialStage {
  id: string;
  stageNumber: number;
  titleZh: string;
  subtitleZh: string;
  durationMin: number;
  isLiveLaunchStage?: boolean;
  steps: TutorialQuestionStep[];
}

export const TUTORIAL_STAGES: TutorialStage[] = [
  {
    id: 'stage-1-shooting',
    stageNumber: 1,
    titleZh: '一次射擊結算（含 11 版掩體）',
    subtitleZh: '命中 → 致傷 → 豁免，3 分鐘搞懂 40K 最核心擲骰流程',
    durationMin: 3,
    steps: [
      {
        id: 's1-hit',
        phaseBadge: '步驟 1 / 3 · 命中擲骰（Hit）',
        situationZh:
          '你的「危機炎刃戰鬥服」（1 架，雙飛彈莢艙共 4 發，BS 4+、S 7、AP -1、D 2）瞄準躲在輕型掩體後的敵方星際戰士（T 4、Sv 3+、W 2）。',
        fixedDiceLabel: '固定命中擲骰結果（4 顆 D6）',
        fixedDiceValues: [2, 4, 5, 6],
        questionZh: '敵人躲在掩體後，依第 11 版規則（掩體 = 攻擊方 -1 BS），這 4 顆骰子有幾發命中？',
        options: [
          {
            id: 'a',
            labelZh: '3 發命中（4、5、6 都算中）',
            isCorrect: false,
            feedbackZh: '差一點！這是 10 版舊觀念。第 11 版「掩體優勢」會讓遠程武器 BS 惡化 1（4+ 變 5+），所以點數 4 這次沒中！',
          },
          {
            id: 'b',
            labelZh: '2 發命中（BS 4+ 吃掩體變 5+，只有 5 與 6 命中）',
            isCorrect: true,
            feedbackZh: '答對了！第 11 版掩體不再加護甲，而是直接讓射擊方 BS -1（4+ → 5+），所以只有 5、6 命中！',
          },
          {
            id: 'c',
            labelZh: '1 發命中（只有 6 算中）',
            isCorrect: false,
            feedbackZh: '只有 6 命中是「火力警戒 Overwatch」的規則；正常射擊吃掩體只是 BS 4+ 惡化為 5+。',
          },
        ],
        coachTakeawayZh: '記住口訣：11 版掩體 = 射擊變難（BS 惡化 1）！',
      },
      {
        id: 's1-wound',
        phaseBadge: '步驟 2 / 3 · 致傷擲骰（Wound）',
        situationZh: '剛才有 2 發飛彈命中！現在比較武器力量 S 7 vs 敵方韌性 T 4（力量大於韌性，但還沒到兩倍 8）。',
        fixedDiceLabel: '固定致傷擲骰結果（2 顆 D6）',
        fixedDiceValues: [2, 5],
        questionZh: 'S 7 打 T 4 需要幾點以上致傷？這次共有幾發成功致傷？',
        options: [
          {
            id: 'a',
            labelZh: '需要 2+ 致傷 → 2 發全致傷',
            isCorrect: false,
            feedbackZh: '2+ 致傷必須「力量 ≥ 2 倍韌性」（S ≥ 8 打 T 4）。S 7 只是大於 T 4，所以需要 3+！',
          },
          {
            id: 'b',
            labelZh: '需要 3+ 致傷 → 1 發成功致傷（只有 5 過關）',
            isCorrect: true,
            feedbackZh: '完全正確！S > T 時需要 3+ 致傷，點數 5 成功、點數 2 失敗，共 1 發致傷！',
          },
          {
            id: 'c',
            labelZh: '需要 4+ 致傷 → 1 發成功致傷',
            isCorrect: false,
            feedbackZh: '4+ 是「力量等於韌性 (S = T)」的時候；S 7 > T 4 所以只要 3+ 就致傷！',
          },
        ],
        coachTakeawayZh: '致傷速記：S≥2T 要 2+、S>T 要 3+、S=T 要 4+、S<T 要 5+、2S≤T 要 6+。',
      },
      {
        id: 's1-save',
        phaseBadge: '步驟 3 / 3 · 豁免與傷害結算（Save & Damage）',
        situationZh: '這 1 發成功致傷的飛彈擁有 AP -1、傷害 D 2。星際戰士原本護甲 Sv 3+、單模血量 2 W。',
        fixedDiceLabel: '敵方固定豁免擲骰（1 顆 D6）',
        fixedDiceValues: [3],
        questionZh: '敵方吃 AP -1 後豁免門檻變多少？擲出 3 的結果是？',
        options: [
          {
            id: 'a',
            labelZh: '豁免變 4+，擲出 3 失敗 → 造成 2 傷，擊殺 1 名星際戰士！',
            isCorrect: true,
            feedbackZh: '太棒了！Sv 3+ 吃 AP -1 變成 4+（11 版掩體不加護甲），擲出 3 失敗，吃滿 2 點傷害直接帶走 1 名 2 血星際戰士！',
          },
          {
            id: 'b',
            labelZh: '掩體 +1 護甲抵銷 AP -1，維持 3+ 豁免成功！',
            isCorrect: false,
            feedbackZh: '陷阱！那是 10 版規則。11 版掩體已經改成在命中階段扣 -1 BS，不會在豁免階段加護甲！',
          },
        ],
        coachTakeawayZh: '恭喜完成第 1 關！你已經完全學會 40K 第 11 版射擊結算流程。',
      },
    ],
  },
  {
    id: 'stage-2-ftgg',
    stageNumber: 2,
    titleZh: '標記與引導（為了上上善道 FTGG）',
    subtitleZh: '學會鈦帝國靈魂連攜：BS 改善 1 ＋ 標記光束無視掩體！',
    durationMin: 3,
    steps: [
      {
        id: 's2-obs',
        phaseBadge: '步驟 1 / 3 · 指派觀測單位（Observer）',
        situationZh:
          '同樣是剛才躲在掩體裡的星際戰士！這次你的射擊階段一開始，場上有一隊未震懾的「隱形戰鬥服」（具 MARKERLIGHT 關鍵字）能看見他們。',
        questionZh: '讓「危機炎刃戰鬥服」開火前，應該先做什麼？',
        options: [
          {
            id: 'a',
            labelZh: '直接讓危機炎刃開火，隱形戰鬥服最後再射',
            isCorrect: false,
            feedbackZh: '千萬別直接射！鈦帝國天生 BS 4+，不先開 FTGG 觀測標記就浪費了全軍核心規則！',
          },
          {
            id: 'b',
            labelZh: '先指派「隱形戰鬥服」擔任觀測單位標記目標，再讓危機炎刃引導開火！',
            isCorrect: true,
            feedbackZh: '完美！隱形戰鬥服不但帶 MARKERLIGHT 賦予 [無視掩體]，還自帶技能讓引導單位重擲命中 1 與致傷 1！',
          },
        ],
        coachTakeawayZh: '口訣：射擊階段先開 FTGG 面板點觀測者，再輪流引導開火！',
      },
      {
        id: 's2-guided',
        phaseBadge: '步驟 2 / 3 · 引導開火威力對比',
        situationZh:
          '現在危機炎刃戰鬥服是「引導單位（Guided）」，射擊被隱形戰鬥服（具 MARKERLIGHT）標記的掩體敵軍：原本 BS 4+ → FTGG 改善為 3+，且獲得 [無視掩體] 完全無視 11 版 -1 BS 掩體懲罰！',
        fixedDiceLabel: '一模一樣的 4 顆固定命中骰',
        fixedDiceValues: [2, 4, 5, 6],
        questionZh: '現在這 4 顆骰子有幾發命中？',
        options: [
          {
            id: 'a',
            labelZh: '2 發命中',
            isCorrect: false,
            feedbackZh: '再看一次：因為觀測者有 MARKERLIGHT，你獲得 [無視掩體] 不再吃 -1 BS，再加上 FTGG 改善為 3+！',
          },
          {
            id: 'b',
            labelZh: '3 發命中（4、5、6 全中，比沒標記多出 50% 火力！）',
            isCorrect: true,
            feedbackZh: '太神啦！同樣的骰運，沒標記只中 2 發，有 FTGG + MARKERLIGHT 直接中 3 發（3+ 命中），這就是鈦帝國的精髓！',
          },
        ],
        coachTakeawayZh: '11 版因為掩體會扣 -1 BS，帶標記無人機（MARKERLIGHT）的觀測隊價值翻倍！',
      },
      {
        id: 's2-limit',
        phaseBadge: '步驟 3 / 3 · 觀測資格防呆檢查',
        situationZh: '你的某支探路者小隊上一回合被打到低於半數，剛才指揮階段戰鬥震懾檢定失敗，陷入了「戰鬥震懾（Battle-shock）」狀態。',
        questionZh: '這支陷入戰鬥震懾的探路者小隊，本回合還能當 FTGG 觀測單位嗎？',
        options: [
          {
            id: 'a',
            labelZh: '不能！震懾單位與防禦工事皆無法擔任觀測單位',
            isCorrect: true,
            feedbackZh: '正確！所以本 App 的 FTGG 面板會自動幫你把震懾單位排除，不會點錯。',
          },
          {
            id: 'b',
            labelZh: '可以，震懾只影響 OC 歸 0',
            isCorrect: false,
            feedbackZh: '不對喔！陷入戰鬥震懾除了 OC 歸 0、不能吃己方計謀，也喪失 FTGG 觀測資格！',
          },
        ],
        coachTakeawayZh: '實戰 HUD 中幫震懾單位打開紅色開關，FTGG 面板就會自動排除它！',
      },
    ],
  },
  {
    id: 'stage-3-transport',
    stageNumber: 3,
    titleZh: '運輸艇下車突擊（魔鬼魚＋攻堅小隊）',
    subtitleZh: '鈦帝國最經典王牌套路：突進搶點 → 下車 30 發核彈清空目標！',
    durationMin: 3,
    steps: [
      {
        id: 's3-advance',
        phaseBadge: '步驟 1 / 2 · 魔鬼魚「快速部署」',
        situationZh:
          '第 1 回合移動階段，你的「魔鬼魚運輸艇」車上載著「攻堅小隊（10 人）＋火刃首領」。魔鬼魚移動 12" 外加突進擲出 4"，一共飛衝了 16" 到中場目標點旁！',
        fixedDiceLabel: '固定突進擲骰（1 顆 D6）',
        fixedDiceValues: [4],
        questionZh: '一般運輸載具突進後乘員不能下車，但魔鬼魚運輸艇突進完後，車上的攻堅小隊能下車射擊嗎？',
        options: [
          {
            id: 'a',
            labelZh: '可以！魔鬼魚技能「快速部署 (Rapid Deployment)」允許突進後乘員照常下車開火',
            isCorrect: true,
            feedbackZh: '完全掌握！攻堅小隊射程只有 10"，全靠魔鬼魚突進 16"＋下車 3" 把他們直接送到敵人臉前！',
          },
          {
            id: 'b',
            labelZh: '不行，突進後一定要等下回合才能下車',
            isCorrect: false,
            feedbackZh: '一般運輸車確實不行，但魔鬼魚運輸艇天生有專屬規則「快速部署」，突進後乘員依然可以下車射擊（只是不能衝鋒）！',
          },
        ],
        coachTakeawayZh: '開局精靈步驟 2 記得把「攻堅小隊」裝載進「魔鬼魚運輸艇」，實戰就不容易忘記！',
      },
      {
        id: 's3-volley',
        phaseBadge: '步驟 2 / 2 · 火刃首領齊射火力＋目標點全重擲',
        situationZh:
          '10 名攻堅小隊下車進到 10" 內射擊站在目標點上的敵軍！脈衝爆破槍原本每人 2 發（BS 3+, S 6, AP -1, D 1），車上一起下車的「火刃首領」提供技能「齊射火力 (Volley Fire)：所領單位每名模型遠程攻擊 +1」。',
        questionZh: '這 10 名攻堅小隊一共可以射出幾發脈衝爆破槍，且享有什麼特殊重擲？',
        options: [
          {
            id: 'a',
            labelZh: '20 發，重擲命中 1',
            isCorrect: false,
            feedbackZh: '別忘了火刃首領讓全隊每個人攻擊次數 +1，10 個人每人變 3 發！',
          },
          {
            id: 'b',
            labelZh: '30 發（10×3），加上敵人在目標點上，享有「致傷全重擲」！',
            isCorrect: true,
            feedbackZh: '超猛！經 FTGG 引導後就是 30 發 BS 2+、S 6、AP -1、無視掩體、致傷全重擲——任何步兵站在目標點上都會直接蒸發！',
          },
        ],
        coachTakeawayZh: '魔鬼魚＋攻堅小隊＋火刃首領＝鈦帝國新手最容易上手的奪點神組合！',
      },
    ],
  },
  {
    id: 'stage-4-full-turn',
    stageNumber: 4,
    titleZh: '第一個完整回合（五階段與 11 版關鍵新規）',
    subtitleZh: '串起指揮 → 移動 → 射擊 → 衝鋒 → 近戰，零遺漏打完一整輪',
    durationMin: 3,
    steps: [
      {
        id: 's4-command',
        phaseBadge: '階段 1 / 5 · 指揮階段',
        situationZh: '你的第 2 回合指揮階段開始！',
        questionZh: '在指揮階段中，下列哪一項說法符合第 11 版規則？',
        options: [
          {
            id: 'a',
            labelZh: '雙方各領 +1 核心 CP，且上一回合陷入戰鬥震懾的單位「不會」自動解除',
            isCorrect: true,
            feedbackZh: '精準記住 11 版大改動！震懾不會自動解除，必須再檢定或靠技能解除，HUD 的震懾按鈕也會替你保留狀態。',
          },
          {
            id: 'b',
            labelZh: '只有回合方拿 1 CP，而且震懾狀態自動清空',
            isCorrect: false,
            feedbackZh: '不對喔！第 11 版雙方指揮階段都能拿 +1 核心 CP，而且震懾不會自動解除！',
          },
        ],
        coachTakeawayZh: '指揮階段三件事：領 CP → 測震懾 → 算主線分。',
      },
      {
        id: 's4-hidden',
        phaseBadge: '階段 2 / 5 · 移動階段與 11 版隱藏（Hidden）',
        situationZh:
          '你的「探路者小隊」躲在密集地形內且尚未遠程開火，處於第 11 版新狀態「隱藏（Hidden）」。',
        questionZh: '一般情況下，敵人必須拉近到幾吋內才能看到處於「隱藏（Hidden）」的步兵？',
        options: [
          {
            id: 'a',
            labelZh: '15"（若中間隔著密集地形臥倒 Gone to Ground 更縮減為 12"）',
            isCorrect: true,
            feedbackZh: '答對了！善用 15"/12" 偵測距離卡住敵方長射程火力，如果選「先進偵察核心隊 (Advanced Acquisition Cadre)」甚至射擊也不會破隱！',
          },
          {
            id: 'b',
            labelZh: '24" 以內都看得到',
            isCorrect: false,
            feedbackZh: '比你想的安全很多！11 版 Hidden 偵測距離只有 15"（隔密集地形臥倒為 12"）！',
          },
        ],
        coachTakeawayZh: '移動階段多看一眼地形與 15" 偵測圈，鈦帝國脆皮步兵存活率直接翻倍！',
      },
      {
        id: 's4-stratlock',
        phaseBadge: '階段 3–5 · 射擊計謀鎖定、衝鋒與近戰',
        situationZh:
          '射擊階段你已經對「危機炎刃戰鬥服」施放了一張計謀；接著換對手回合他準備衝鋒進入近戰。',
        questionZh: '關於第 11 版計謀鎖定與衝鋒／近戰流程，哪個敘述完全正確？',
        options: [
          {
            id: 'a',
            labelZh: '同階段 1 單位限受 1 次計謀；衝鋒先擲 2D6 再選目標；近戰先全體聚攏（Pile In）再交替搏鬥',
            isCorrect: true,
            feedbackZh: '滿分通關！你已經把第 11 版最重要的系統改動全部記起來了！',
          },
          {
            id: 'b',
            labelZh: '只要 CP 夠就能對同單位疊加 3 張計謀；衝鋒必須先宣告目標再擲骰',
            isCorrect: false,
            feedbackZh: '這是舊版觀念！11 版單階段 1 單位限 1 次計謀，且衝鋒改為先擲 2D6 距離再選合法目標。',
          },
        ],
        coachTakeawayZh: '現在你已經準備好開啟「新手教練模式」，用自己的軍表上場實戰！',
      },
    ],
  },
  {
    id: 'stage-5-live-match',
    stageNumber: 5,
    titleZh: '結業實戰：用你的軍表打一局！',
    subtitleZh: '自動開啟實戰 HUD「新手教練模式」，每階段只提醒你現在要做的 1 件事',
    durationMin: 1,
    isLiveLaunchStage: true,
    steps: [],
  },
];
