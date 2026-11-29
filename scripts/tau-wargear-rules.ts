import type { UnitDroneRule, WargearOption, WeaponProfile } from '../src/types/schema.ts';

export interface UnitWargearEnrichment {
  replaceBaseRanged?: boolean;
  extraRanged?: (WeaponProfile & { nameZh: string })[];
  extraMelee?: (WeaponProfile & { nameZh: string })[];
  wargearOptions?: WargearOption[];
  droneRule?: UnitDroneRule;
}

const mkW = (
  id: string,
  nameZh: string,
  nameEn: string,
  type: 'ranged' | 'melee',
  range: string,
  attacks: string,
  skill: string,
  strength: number,
  ap: number,
  damage: string,
  keywords: string[] = [],
  oneShot = false
): WeaponProfile & { nameZh: string } => ({
  id,
  nameZh,
  nameEn,
  type,
  range,
  attacks,
  skill,
  strength,
  ap,
  damage,
  keywords,
  ...(oneShot ? { oneShot: true } : {}),
});

function buildCommanderHardpoints(prefix: string, includeHighOutput: boolean): WargearOption[] {
  const baseChoices = [
    ...(includeHighOutput
      ? [
          {
            id: `${prefix}-ho-burst`,
            labelEn: 'High-output Burst Cannon (Max 1)',
            labelZh: '高輸出連發砲（限 1）',
            addsWeaponIds: ['w-cs-ho-burst'],
            maxPerModel: 1,
          },
        ]
      : []),
    {
      id: `${prefix}-cyclic`,
      labelEn: 'Cyclic Ion Blaster (Max 1)',
      labelZh: '循環離子槍（標準／超載，限 1）',
      addsWeaponIds: [`${prefix}-w-cyclic-std`, `${prefix}-w-cyclic`],
      maxPerModel: 1,
    },
    {
      id: `${prefix}-fusion`,
      labelEn: 'Fusion Blaster',
      labelZh: '熱熔槍',
      addsWeaponIds: [`${prefix}-w-fusion`],
    },
    {
      id: `${prefix}-plasma`,
      labelEn: 'Plasma Rifle',
      labelZh: '電漿步槍',
      addsWeaponIds: [`${prefix}-w-plasma`],
    },
    {
      id: `${prefix}-missile`,
      labelEn: 'Missile Pod',
      labelZh: '飛彈莢艙',
      addsWeaponIds: [`${prefix}-w-missile`],
    },
    {
      id: `${prefix}-burst`,
      labelEn: 'Burst Cannon',
      labelZh: '連發砲',
      addsWeaponIds: [`${prefix}-w-burst`],
    },
    {
      id: `${prefix}-flamer`,
      labelEn: "T'au Flamer",
      labelZh: '鈦帝國噴火器',
      addsWeaponIds: [`${prefix}-w-flamer`],
    },
    {
      id: `${prefix}-airburst`,
      labelEn: 'Airbursting Fragmentation Projector (Max 1)',
      labelZh: '空爆破片發射器（限 1）',
      addsWeaponIds: [`${prefix}-w-airburst`],
      maxPerModel: 1,
    },
    {
      id: `${prefix}-shield-gen`,
      labelEn: 'Shield Generator (4++ Invuln, Max 1)',
      labelZh: '護盾產生器（賦予 4++ 絕對豁免，限 1）',
      maxPerModel: 1,
      grantsInvuln: '4+',
      grantsAbilityNoteZh: '護盾產生器：模型獲得 4++ 絕對豁免',
    },
    {
      id: `${prefix}-wss`,
      labelEn: 'Weapon Support System (Max 1)',
      labelZh: '武器支援系統（無視命中減益，限 1）',
      maxPerModel: 1,
      grantsAbilityNoteZh: '武器支援系統：遠程攻擊無視所有命中擲骰減益',
    },
    {
      id: `${prefix}-bss`,
      labelEn: 'Battlesuit Support System (Max 1)',
      labelZh: '戰鬥服支援系統（撤退可射擊，限 1）',
      maxPerModel: 1,
      grantsAbilityNoteZh: '戰鬥服支援系統：撤退後仍可射擊',
    },
  ];

  const defaults = includeHighOutput
    ? [`${prefix}-ho-burst`, `${prefix}-cyclic`, `${prefix}-missile`, `${prefix}-shield-gen`]
    : [`${prefix}-cyclic`, `${prefix}-missile`, `${prefix}-missile`, `${prefix}-shield-gen`];

  return [0, 1, 2, 3].map((slotIdx) => ({
    id: `opt-${prefix}-hp-${slotIdx + 1}`,
    nameEn: `Hardpoint #${slotIdx + 1}`,
    nameZh: `硬點槽位 #${slotIdx + 1}`,
    kind: 'weapon-swap',
    scope: 'per-model',
    ruleSummaryZh:
      slotIdx === 0
        ? '依第 11 版資料表（Wahapedia 核對）：共 4 個硬點；熱熔槍／電漿步槍／飛彈莢艙／連發砲／噴火器可重複（最多 4 把）；循環離子槍、空爆破片發射器、高輸出連發砲、護盾產生器、戰鬥服支援系統與武器支援系統各限裝 1 件（護盾與兩款支援系統可同時裝）。'
        : undefined,
    defaultChoiceId: defaults[slotIdx],
    choices: baseChoices,
  }));
}

export const TAU_WARGEAR_ENRICHMENTS: Record<string, UnitWargearEnrichment> = {
  'tau-coldstar': {
    replaceBaseRanged: true,
    extraRanged: [
      mkW('w-cs-ho-burst', '高輸出連發砲', 'High-output Burst Cannon', 'ranged', '18"', '8', '3+', 5, 0, '1'),
      mkW('cs-w-cyclic-std', '循環離子槍（標準）', 'Cyclic Ion Blaster - Standard', 'ranged', '18"', '3', '3+', 7, -1, '1'),
      mkW('cs-w-cyclic', '循環離子槍（超載）', 'Cyclic Ion Blaster - Overcharge', 'ranged', '18"', '3', '3+', 8, -2, '2', ['HAZARDOUS']),
      mkW('cs-w-fusion', '熱熔槍', 'Fusion Blaster', 'ranged', '12"', '1', '3+', 9, -4, 'D6', ['MELTA 2']),
      mkW('cs-w-plasma', '電漿步槍', 'Plasma Rifle', 'ranged', '18"', '1', '3+', 8, -3, '3'),
      mkW('cs-w-missile', '飛彈莢艙', 'Missile Pod', 'ranged', '30"', '2', '3+', 7, -1, '2'),
      mkW('cs-w-burst', '連發砲', 'Burst Cannon', 'ranged', '18"', '4', '3+', 5, 0, '1'),
      mkW('cs-w-flamer', '鈦帝國噴火器', "T'au Flamer", 'ranged', '12"', 'D6', 'N/A', 4, 0, '1', ['IGNORES COVER', 'TORRENT']),
      mkW('cs-w-airburst', '空爆破片發射器', 'Airbursting Fragmentation Projector', 'ranged', '24"', 'D6', '3+', 3, 0, '1', ['BLAST 1', 'INDIRECT FIRE']),
    ],
    wargearOptions: buildCommanderHardpoints('cs', true),
    droneRule: {
      allowedTypes: ['shield', 'marker', 'gun'],
      maxPerModel: 2,
      ruleSummaryZh: '冷星戰鬥服指揮官最多攜帶 2 架無人機（護盾／標記／槍械，可重複）。',
    },
  },

  'tau-enforcer': {
    replaceBaseRanged: true,
    extraRanged: [
      mkW('enf-w-cyclic-std', '循環離子槍（標準）', 'Cyclic Ion Blaster - Standard', 'ranged', '18"', '3', '3+', 7, -1, '1'),
      mkW('enf-w-cyclic', '循環離子槍（超載）', 'Cyclic Ion Blaster - Overcharge', 'ranged', '18"', '3', '3+', 8, -2, '2', ['HAZARDOUS']),
      mkW('enf-w-fusion', '熱熔槍', 'Fusion Blaster', 'ranged', '12"', '1', '3+', 9, -4, 'D6', ['MELTA 2']),
      mkW('enf-w-plasma', '電漿步槍', 'Plasma Rifle', 'ranged', '18"', '1', '3+', 8, -3, '3'),
      mkW('enf-w-missile', '飛彈莢艙', 'Missile Pod', 'ranged', '30"', '2', '3+', 7, -1, '2'),
      mkW('enf-w-burst', '連發砲', 'Burst Cannon', 'ranged', '18"', '4', '3+', 5, 0, '1'),
      mkW('enf-w-flamer', '鈦帝國噴火器', "T'au Flamer", 'ranged', '12"', 'D6', 'N/A', 4, 0, '1', ['IGNORES COVER', 'TORRENT']),
      mkW('enf-w-airburst', '空爆破片發射器', 'Airbursting Fragmentation Projector', 'ranged', '24"', 'D6', '3+', 3, 0, '1', ['BLAST 1', 'INDIRECT FIRE']),
    ],
    wargearOptions: buildCommanderHardpoints('enf', false),
    droneRule: {
      allowedTypes: ['shield', 'marker', 'gun'],
      maxPerModel: 2,
      ruleSummaryZh: '執法者戰鬥服指揮官最多攜帶 2 架無人機（護盾／標記／槍械，可重複）。',
    },
  },

  'tau-fireblade': {
    droneRule: {
      allowedTypes: ['shield', 'marker', 'gun'],
      maxPerModel: 2,
      ruleSummaryZh: '火刃首領最多攜帶 2 架無人機（護盾／標記／槍械）。',
    },
  },

  'tau-ethereal': {
    wargearOptions: [
      {
        id: 'opt-eth-hover',
        nameEn: 'Hover Drone',
        nameZh: '懸浮無人機（選配）',
        kind: 'wargear-toggle',
        scope: 'unit-wide',
        ruleSummaryZh: '可選配懸浮無人機，將移動力提升至 10" 並獲得 FLY 關鍵字。',
        defaultChoiceId: 'ch-eth-foot',
        choices: [
          { id: 'ch-eth-foot', labelEn: 'On Foot (M 6")', labelZh: '徒步（M 6"）' },
          {
            id: 'ch-eth-hover',
            labelEn: 'Hover Drone (M 10" + FLY)',
            labelZh: '懸浮無人機（M 10" ＋ FLY）',
            grantsMove: '10"',
            grantsKeywords: ['FLY'],
            grantsAbilityNoteZh: '懸浮無人機：移動提升為 10" 並獲得飛行 FLY',
          },
        ],
      },
    ],
    droneRule: {
      allowedTypes: ['shield', 'marker', 'gun'],
      maxPerModel: 2,
      ruleSummaryZh: '以太最多攜帶 2 架無人機（護盾／標記／槍械）。',
    },
  },

  'tau-kroot-war-shaper': {
    extraRanged: [mkW('w-kws-pistol', '克魯特手槍', 'Kroot Pistol', 'ranged', '12"', '1', '3+', 4, 0, '1', ['PISTOL'])],
    extraMelee: [mkW('w-kws-stave', '刀杖與獵鉤', 'Bladestave and Prey-hook', 'melee', 'Melee', '4', '2+', 5, -1, '2', ['LETHAL HITS'])],
    wargearOptions: [
      {
        id: 'opt-kws-loadout',
        nameEn: 'Weapon Loadout',
        nameZh: '武裝配置二選一',
        kind: 'weapon-swap',
        scope: 'unit-wide',
        defaultChoiceId: 'ch-kws-bow',
        choices: [
          { id: 'ch-kws-bow', labelEn: 'Dart-bow & Tri-blade', labelZh: '葉刃長弓（三箭）', addsWeaponIds: ['w-kws-bow', 'w-kws-blade'] },
          { id: 'ch-kws-stave', labelEn: 'Kroot Pistol + Bladestave & Prey-hook', labelZh: '克魯特手槍 + 刀杖與獵鉤（致命命中）', addsWeaponIds: ['w-kws-pistol', 'w-kws-stave'] },
        ],
      },
    ],
  },

  'tau-kroot-lone-spear': {
    extraMelee: [mkW('w-kls-spear', '狩獵長矛', 'Hunting Javelin (Melee)', 'melee', 'Melee', '3', '3+', 6, -1, '2', ['LANCE'])],
    wargearOptions: [
      {
        id: 'opt-kls-main',
        nameEn: 'Primary Weapon',
        nameZh: '主武器二選一',
        kind: 'weapon-swap',
        scope: 'unit-wide',
        defaultChoiceId: 'ch-kls-javelin',
        choices: [
          { id: 'ch-kls-javelin', labelEn: 'Blast Javelin & Hunting Spear', labelZh: '爆裂標槍 + 狩獵長矛', addsWeaponIds: ['w-kls-javelin', 'w-kls-spear'] },
          { id: 'ch-kls-longgun', labelEn: 'Kroot Long Gun (Sniper)', labelZh: '克魯特狙擊長槍（重型／精準）', addsWeaponIds: ['w-kls-longgun'] },
        ],
      },
    ],
  },

  'tau-breachers': {
    droneRule: {
      allowedTypes: ['guardian', 'gun', 'marker', 'shield'],
      maxTotalInUnit: 2,
      maxPerType: { guardian: 1 },
      ruleSummaryZh: '攻堅小隊最多攜帶 2 架無人機，且守護無人機（遠程致傷 -1）全隊限 1 架。',
    },
  },

  'tau-strike-team': {
    wargearOptions: [
      {
        id: 'opt-st-rifle',
        nameEn: 'Primary Pulse Weapon',
        nameZh: '逐模型主步槍選擇',
        kind: 'weapon-swap',
        scope: 'per-model',
        ruleSummaryZh: '每名模型皆可自由選擇裝備脈衝步槍或脈衝卡賓槍。',
        defaultChoiceId: 'ch-st-rifle',
        choices: [
          { id: 'ch-st-rifle', labelEn: 'Pulse Rifle (30" RF1)', labelZh: '脈衝步槍 (30" 速射 1)', addsWeaponIds: ['w-st-rifle'] },
          { id: 'ch-st-carbine', labelEn: 'Pulse Carbine (20" A2)', labelZh: '脈衝卡賓槍 (20" A2)', addsWeaponIds: ['w-st-carbine'] },
        ],
      },
    ],
    droneRule: {
      allowedTypes: ['guardian', 'gun', 'marker', 'shield'],
      maxTotalInUnit: 2,
      maxPerType: { guardian: 1 },
      ruleSummaryZh: '突擊小隊最多攜帶 2 架無人機，且守護無人機全隊限 1 架。',
    },
  },

  'tau-devilfish': {
    extraRanged: [
      mkW('w-df-twin-carbine', '雙聯脈衝卡賓槍', 'Twin Pulse Carbine', 'ranged', '20"', '4', '4+', 5, 0, '1', ['ASSAULT', 'TWIN-LINKED']),
    ],
    wargearOptions: [
      {
        id: 'opt-df-secondary',
        nameEn: 'Secondary Weapons',
        nameZh: '副武器槽位（二選一）',
        kind: 'weapon-swap',
        scope: 'unit-wide',
        defaultChoiceId: 'ch-df-sms',
        choices: [
          { id: 'ch-df-sms', labelEn: '2x Smart Missile System', labelZh: '雙智慧飛彈系統 (間接射擊)', addsWeaponIds: ['w-df-sms'] },
          { id: 'ch-df-carbine', labelEn: 'Twin Pulse Carbine', labelZh: '雙聯脈衝卡賓槍', addsWeaponIds: ['w-df-twin-carbine'] },
        ],
      },
      {
        id: 'opt-df-seekers',
        nameEn: 'Seeker Missiles',
        nameZh: '尋標飛彈（至多 2 枚）',
        kind: 'wargear-toggle',
        scope: 'unit-wide',
        defaultChoiceId: 'ch-df-seeker-2',
        choices: [
          { id: 'ch-df-seeker-2', labelEn: '2x Seeker Missiles', labelZh: '裝備 2 枚尋標飛彈', addsWeaponIds: ['w-df-seeker'] },
          { id: 'ch-df-seeker-0', labelEn: 'No Seeker Missiles', labelZh: '不裝備尋標飛彈' },
        ],
      },
    ],
  },

  'tau-pathfinders': {
    extraRanged: [
      mkW('w-pf-semi-gl', '半自動榴彈發射器（EMP/破片）', 'Semi-automatic Grenade Launcher', 'ranged', '18"', '1', '4+', 6, -1, 'D3', ['ANTI-VEHICLE 4+']),
      mkW('w-pf-recon-burst', '偵察無人機連發砲', 'Drone Burst Cannon (Recon)', 'ranged', '18"', '4', '5+', 5, 0, '1'),
    ],
    wargearOptions: [
      {
        id: 'opt-pf-special',
        nameEn: 'Special Weapons (Max 3 in Unit)',
        nameZh: '特殊武器替換（全隊上限 3 人）',
        kind: 'weapon-swap',
        scope: 'per-model',
        groupMaxNonDefault: 3,
        ruleSummaryZh: '限制條件：10 人小隊中最多 3 名探路者可將脈衝卡賓槍替換為磁軌步槍或離子步槍！',
        defaultChoiceId: 'ch-pf-carbine',
        choices: [
          { id: 'ch-pf-carbine', labelEn: 'Pulse Carbine', labelZh: '脈衝卡賓槍（標準）', addsWeaponIds: ['w-pf-carbine'] },
          { id: 'ch-pf-rail', labelEn: 'Rail Rifle (Special)', labelZh: '磁軌步槍（計入 3 人上限）', addsWeaponIds: ['w-pf-rail'], maxInUnit: 3 },
          { id: 'ch-pf-ion', labelEn: 'Ion Rifle Overcharge (Special)', labelZh: '離子步槍超載（計入 3 人上限）', addsWeaponIds: ['w-pf-ion'], maxInUnit: 3 },
        ],
      },
      {
        id: 'opt-pf-gl',
        nameEn: 'Semi-automatic Grenade Launcher (Max 1)',
        nameZh: '半自動榴彈發射器（全隊限 1 人）',
        kind: 'wargear-toggle',
        scope: 'per-model',
        groupMaxNonDefault: 1,
        ruleSummaryZh: '限制條件：全隊僅限 1 名裝備脈衝卡賓槍的模型加掛半自動榴彈發射器。',
        defaultChoiceId: 'ch-pf-gl-none',
        choices: [
          { id: 'ch-pf-gl-none', labelEn: 'None', labelZh: '無' },
          { id: 'ch-pf-gl-yes', labelEn: 'Semi-automatic Grenade Launcher (Max 1)', labelZh: '半自動榴彈發射器（限 1）', addsWeaponIds: ['w-pf-semi-gl'], maxInUnit: 1 },
        ],
      },
      {
        id: 'opt-pf-spec-drone',
        nameEn: 'Special Pathfinder Drone (Pick 1)',
        nameZh: '探路者專屬無人機（全隊三選一）',
        kind: 'drone-slot',
        scope: 'unit-wide',
        ruleSummaryZh: '限制條件：隊長 Shas’ui 可在偵察／重力抑制／脈衝加速無人機中擇一攜帶。',
        defaultChoiceId: 'ch-pf-recon',
        choices: [
          {
            id: 'ch-pf-recon',
            labelEn: 'Recon Drone (Infiltrators + Burst Cannon)',
            labelZh: '偵察無人機（賦予滲透 Infiltrators ＋ 連發砲）',
            addsWeaponIds: ['w-pf-recon-burst'],
            grantsKeywords: ['INFILTRATORS'],
            grantsAbilityNoteZh: '偵察無人機：全隊獲得滲透 Infiltrators',
          },
          {
            id: 'ch-pf-grav',
            labelEn: 'Grav-inhibitor Drone (-2 Enemy Charge)',
            labelZh: '重力抑制無人機（敵方衝鋒擲骰 -2）',
            grantsAbilityNoteZh: '重力抑制無人機：敵方對本隊衝鋒擲骰 -2',
          },
          {
            id: 'ch-pf-pulse-acc',
            labelEn: 'Pulse Accelerator Drone (+6" Carbine Range)',
            labelZh: '脈衝加速無人機（脈衝卡賓槍射程 +6"）',
            grantsAbilityNoteZh: '脈衝加速無人機：脈衝卡賓槍射程提升至 26"',
          },
        ],
      },
    ],
    droneRule: {
      allowedTypes: ['gun', 'marker', 'shield'],
      maxTotalInUnit: 2,
      ruleSummaryZh: '除專屬無人機外，隊長最多再帶 2 架戰術無人機（槍械／標記／護盾）。',
    },
  },

  'tau-stealth': {
    wargearOptions: [
      {
        id: 'opt-sb-weapon',
        nameEn: 'Burst Cannon / Fusion Blaster (1 per 3 models)',
        nameZh: '主武器（每 3 模限 1 把熱熔槍）',
        kind: 'weapon-swap',
        scope: 'per-model',
        ruleSummaryZh: '限制條件：每滿 3 名模型限 1 人可將連發砲替換為熱熔槍（5 模小隊上限 1 把）。',
        defaultChoiceId: 'ch-sb-burst',
        choices: [
          { id: 'ch-sb-burst', labelEn: 'Burst Cannon', labelZh: '連發砲（標準）', addsWeaponIds: ['w-sb-burst'] },
          {
            id: 'ch-sb-fusion',
            labelEn: 'Fusion Blaster (1 per 3 models)',
            labelZh: '熱熔槍（每 3 模限 1）',
            addsWeaponIds: ['w-sb-fusion'],
            maxPerNModels: { max: 1, per: 3 },
          },
        ],
      },
      {
        id: 'opt-sb-shasvre',
        nameEn: "Shas'vre Support System",
        nameZh: '隊長專屬裝備（限隊長 1 名）',
        kind: 'wargear-toggle',
        scope: 'shasui-only',
        defaultChoiceId: 'ch-sb-bss-yes',
        choices: [
          {
            id: 'ch-sb-bss-yes',
            labelEn: 'Battlesuit Support System + Homing Beacon',
            labelZh: '戰鬥服支援系統（撤退可射）＋ 歸航信標',
            grantsAbilityNoteZh: '戰鬥服支援系統：撤退後仍可射擊',
          },
          { id: 'ch-sb-bss-no', labelEn: 'Standard Only', labelZh: '僅歸航信標' },
        ],
      },
    ],
    droneRule: {
      allowedTypes: ['marker', 'shield', 'gun'],
      maxTotalInUnit: 2,
      ruleSummaryZh: '隱形戰鬥服全隊最多攜帶 2 架無人機（標記／護盾／槍械）。',
    },
  },

  'tau-crisis-fireknife': {
    wargearOptions: [1, 2].map((slot) => ({
      id: `opt-fk-hp-${slot}`,
      nameEn: `Weapon Slot #${slot}`,
      nameZh: `硬點武器 #${slot}`,
      kind: 'weapon-swap',
      scope: 'per-model',
      ruleSummaryZh: slot === 1 ? '每架危機炎刃戰鬥服有 2 個獨立硬點，可各自自由選飛彈莢艙或電漿步槍。' : undefined,
      defaultChoiceId: 'ch-fk-missile',
      choices: [
        { id: 'ch-fk-missile', labelEn: 'Missile Pod (30" A2 S7 AP-1 D2)', labelZh: '飛彈莢艙', addsWeaponIds: ['w-fk-missile'] },
        { id: 'ch-fk-plasma', labelEn: 'Plasma Rifle (18" A1 S8 AP-3 D3)', labelZh: '電漿步槍', addsWeaponIds: ['w-fk-plasma'] },
      ],
    })),
    droneRule: {
      allowedTypes: ['shield', 'marker', 'gun'],
      maxPerModel: 2,
      maxPerType: { shield: 3, marker: 3, gun: 3 },
      ruleSummaryZh: '每架戰鬥服最多 2 架無人機且不可重複同款（3 模隊上限 6 架，各類上限 3 架）。',
    },
  },

  'tau-crisis-starscythe': {
    replaceBaseRanged: true,
    extraRanged: [
      mkW('w-st-flamer-1', '鈦帝國噴火器', "T'au Flamer", 'ranged', '12"', 'D6', 'N/A', 4, 0, '1', ['IGNORES COVER', 'TORRENT']),
      mkW('w-st-burst-1', '連發砲', 'Burst Cannon', 'ranged', '18"', '4', '4+', 5, 0, '1'),
    ],
    wargearOptions: [1, 2].map((slot) => ({
      id: `opt-st-hp-${slot}`,
      nameEn: `Weapon Slot #${slot}`,
      nameZh: `硬點武器 #${slot}`,
      kind: 'weapon-swap',
      scope: 'per-model',
      ruleSummaryZh: slot === 1 ? '每架危機星鐮戰鬥服有 2 個獨立硬點，可各自自由選連發砲或噴火器。' : undefined,
      defaultChoiceId: 'ch-st-flamer-1',
      choices: [
        { id: 'ch-st-flamer-1', labelEn: "T'au Flamer (Torrent)", labelZh: '鈦帝國噴火器（自動命中）', addsWeaponIds: ['w-st-flamer-1'] },
        { id: 'ch-st-burst-1', labelEn: 'Burst Cannon (A4 S5)', labelZh: '連發砲', addsWeaponIds: ['w-st-burst-1'] },
      ],
    })),
    droneRule: {
      allowedTypes: ['shield', 'marker', 'gun'],
      maxPerModel: 2,
      maxPerType: { shield: 3, marker: 3, gun: 3 },
      ruleSummaryZh: '每架戰鬥服最多 2 架無人機且不可重複同款（3 模隊上限 6 架，各類上限 3 架）。',
    },
  },

  'tau-crisis-sunforge': {
    droneRule: {
      allowedTypes: ['shield', 'marker', 'gun'],
      maxPerModel: 2,
      maxPerType: { shield: 3, marker: 3, gun: 3 },
      ruleSummaryZh: '每架戰鬥服最多 2 架無人機且不可重複同款（3 模隊上限 6 架，各類上限 3 架）。',
    },
  },

  'tau-kroot-carnivores': {
    wargearOptions: [
      {
        id: 'opt-kc-tangle',
        nameEn: 'Tanglebomb Launcher (1 per 10 models)',
        nameZh: '主武器（每 10 模限 1 把纏結砲）',
        kind: 'weapon-swap',
        scope: 'per-model',
        ruleSummaryZh: '限制條件：每滿 10 名克魯特捕食者，限 1 名將克魯特步槍換為纏結砲（10 人限 1、20 人限 2）。',
        defaultChoiceId: 'ch-kc-rifle',
        choices: [
          { id: 'ch-kc-rifle', labelEn: 'Kroot Rifle', labelZh: '克魯特步槍（標準）', addsWeaponIds: ['w-kc-rifle'] },
          {
            id: 'ch-kc-tangle',
            labelEn: 'Tanglebomb Launcher (1 per 10 models)',
            labelZh: '纏結砲（每 10 模限 1）',
            addsWeaponIds: ['w-kc-tangle'],
            maxPerNModels: { max: 1, per: 10 },
          },
        ],
      },
    ],
  },

  'tau-kroot-farstalkers': {
    extraRanged: [mkW('w-kf-pulse', '脈衝卡賓槍（隊長）', 'Pulse Carbine', 'ranged', '20"', '2', '4+', 5, 0, '1')],
    wargearOptions: [
      {
        id: 'opt-kf-heavy',
        nameEn: 'Heavy Weapon (Max 1 in Unit)',
        nameZh: '重型武器（全隊限 1 人二選一）',
        kind: 'weapon-swap',
        scope: 'per-model',
        groupMaxNonDefault: 1,
        ruleSummaryZh: '限制條件：12 人小隊中僅限 1 名遠獵者可換裝德沃吉特剝皮槍或朗達西部落弓。',
        defaultChoiceId: 'ch-kf-std',
        choices: [
          { id: 'ch-kf-std', labelEn: 'Farstalker Firearm', labelZh: '遠獵者火器（標準）', addsWeaponIds: ['w-kf-rifle'] },
          { id: 'ch-kf-skinner', labelEn: 'Dvorgite Skinner (Max 1)', labelZh: '德沃吉特剝皮槍（限 1）', addsWeaponIds: ['w-kf-dvorgite'], maxInUnit: 1 },
          { id: 'ch-kf-tribalest', labelEn: 'Londaxi Tribalest (Max 1)', labelZh: '朗達西部落弓（限 1）', addsWeaponIds: ['w-kf-londaxi'], maxInUnit: 1 },
        ],
      },
      {
        id: 'opt-kf-broker',
        nameEn: 'Kill-broker Weapon',
        nameZh: '獵殺掮客隊長武器',
        kind: 'weapon-swap',
        scope: 'shasui-only',
        defaultChoiceId: 'ch-kf-broker-std',
        choices: [
          { id: 'ch-kf-broker-std', labelEn: 'Farstalker Firearm', labelZh: '遠獵者火器' },
          { id: 'ch-kf-broker-pulse', labelEn: 'Pulse Carbine', labelZh: '脈衝卡賓槍', addsWeaponIds: ['w-kf-pulse'] },
        ],
      },
    ],
  },

  'tau-vespid': {
    extraRanged: [
      mkW('w-vp-gl', '中子榴彈發射器', 'Neutron Grenade Launcher', 'ranged', '18"', 'D3', '4+', 4, -1, '2', ['BLAST 1']),
      mkW('w-vp-flamer', '胡蜂噴火器', 'T’au Flamer (Vespid)', 'ranged', '12"', 'D6', 'N/A', 4, 0, '1', ['IGNORES COVER', 'TORRENT']),
    ],
    wargearOptions: [
      {
        id: 'opt-vp-special',
        nameEn: 'Special Weapons (10-Model Squad Only)',
        nameZh: '特殊武器（限 10 人滿編，各限 1 把）',
        kind: 'weapon-swap',
        scope: 'per-model',
        groupMaxNonDefault: 3,
        ruleSummaryZh: '限制條件：必須編滿 10 名模型才解鎖！中子磁軌步槍、中子榴彈發射器、噴火器全隊各限 1 把。',
        defaultChoiceId: 'ch-vp-blaster',
        choices: [
          { id: 'ch-vp-blaster', labelEn: 'Neutron Blaster', labelZh: '中子爆破槍（標準）', addsWeaponIds: ['w-vp-blaster'] },
          { id: 'ch-vp-rail', labelEn: 'Neutron Rail Rifle (10+ models, Max 1)', labelZh: '中子磁軌步槍（10 模解鎖・限 1）', addsWeaponIds: ['w-vp-rail'], minUnitModels: 10, maxInUnit: 1 },
          { id: 'ch-vp-gl', labelEn: 'Neutron Grenade Launcher (10+ models, Max 1)', labelZh: '中子榴彈發射器（10 模解鎖・限 1）', addsWeaponIds: ['w-vp-gl'], minUnitModels: 10, maxInUnit: 1 },
          { id: 'ch-vp-flamer', labelEn: 'Flamer (10+ models, Max 1)', labelZh: '胡蜂噴火器（10 模解鎖・限 1）', addsWeaponIds: ['w-vp-flamer'], minUnitModels: 10, maxInUnit: 1 },
        ],
      },
    ],
  },

  'tau-krootox-riders': {
    wargearOptions: [
      {
        id: 'opt-kr-gun',
        nameEn: 'Heavy Gun',
        nameZh: '逐模型重武器二選一',
        kind: 'weapon-swap',
        scope: 'per-model',
        defaultChoiceId: 'ch-kr-rep',
        choices: [
          { id: 'ch-kr-rep', labelEn: 'Repeater Cannon (36" RF2 S7)', labelZh: '連發砲（速射 2）', addsWeaponIds: ['w-kr-repeater'] },
          { id: 'ch-kr-tangle', labelEn: 'Tanglecannon (36" D3 Blast)', labelZh: '纏結砲（爆炸）', addsWeaponIds: ['w-kr-tangle'] },
        ],
      },
    ],
  },

  'tau-broadside': {
    extraRanged: [
      mkW('w-bs-twin-plasma', '雙聯電漿步槍', 'Twin Plasma Rifle', 'ranged', '18"', '1', '4+', 8, -3, '3', ['TWIN-LINKED']),
      mkW('w-bs-twin-sms', '雙聯智慧飛彈系統', 'Twin Smart Missile System', 'ranged', '30"', '3', '5+', 5, 0, '1', ['INDIRECT FIRE', 'TWIN-LINKED']),
    ],
    wargearOptions: [
      {
        id: 'opt-bs-main',
        nameEn: 'Main Weapon',
        nameZh: '逐模型主武器（二選一）',
        kind: 'weapon-swap',
        scope: 'per-model',
        defaultChoiceId: 'ch-bs-rail',
        choices: [
          { id: 'ch-bs-rail', labelEn: 'Heavy Rail Rifle', labelZh: '重型磁軌步槍（毀滅創傷）', addsWeaponIds: ['w-bs-rail'] },
          { id: 'ch-bs-hymp', labelEn: 'High-yield Missile Pods', labelZh: '高產能飛彈莢艙（雙聯）', addsWeaponIds: ['w-bs-hymp'] },
        ],
      },
      {
        id: 'opt-bs-sec',
        nameEn: 'Secondary Weapon / System',
        nameZh: '副武器／系統（每模型擇一）',
        kind: 'weapon-swap',
        scope: 'per-model',
        defaultChoiceId: 'ch-bs-plasma',
        choices: [
          { id: 'ch-bs-plasma', labelEn: 'Twin Plasma Rifle', labelZh: '雙聯電漿步槍', addsWeaponIds: ['w-bs-twin-plasma'] },
          { id: 'ch-bs-sms', labelEn: 'Twin Smart Missile System', labelZh: '雙聯智慧飛彈系統', addsWeaponIds: ['w-bs-twin-sms'] },
          { id: 'ch-bs-wss', labelEn: 'Weapon Support System', labelZh: '武器支援系統（無視命中減益）', grantsAbilityNoteZh: '武器支援系統：無視命中減益' },
        ],
      },
      {
        id: 'opt-bs-aux',
        nameEn: 'Auxiliary Wargear',
        nameZh: '輔助系統（尋標飛彈／撤退支援）',
        kind: 'wargear-toggle',
        scope: 'per-model',
        defaultChoiceId: 'ch-bs-seeker',
        choices: [
          { id: 'ch-bs-seeker', labelEn: 'Seeker Missile (One Shot)', labelZh: '尋標飛彈（一次性）', addsWeaponIds: ['w-bs-seeker'] },
          { id: 'ch-bs-bss', labelEn: 'Battlesuit Support System', labelZh: '戰鬥服支援系統（撤退可射）', grantsAbilityNoteZh: '戰鬥服支援系統：撤退可射擊' },
        ],
      },
    ],
    droneRule: {
      allowedTypes: ['missile', 'shield'],
      maxPerModel: 2,
      ruleSummaryZh: '每架舷砲戰鬥服最多攜帶 2 架無人機（僅限飛彈／護盾無人機）。',
    },
  },

  'tau-ghostkeel': {
    extraRanged: [
      mkW('w-gk-twin-burst', '雙聯連發砲', 'Twin Burst Cannon', 'ranged', '18"', '4', '4+', 5, 0, '1', ['TWIN-LINKED']),
      mkW('w-gk-twin-flamer', '雙聯鈦帝國噴火器', "Twin T'au Flamer", 'ranged', '12"', 'D6', 'N/A', 4, 0, '1', ['IGNORES COVER', 'TORRENT', 'TWIN-LINKED']),
    ],
    wargearOptions: [
      {
        id: 'opt-gk-main',
        nameEn: 'Main Arm Weapon',
        nameZh: '主武器（二選一）',
        kind: 'weapon-swap',
        scope: 'unit-wide',
        defaultChoiceId: 'ch-gk-ion',
        choices: [
          { id: 'ch-gk-ion', labelEn: 'Cyclic Ion Raker (Overcharge)', labelZh: '循環離子耙（超載）', addsWeaponIds: ['w-gk-ion-over'] },
          { id: 'ch-gk-fusion', labelEn: 'Fusion Collider (Melta 2)', labelZh: '熱熔對撞砲（熱熔 2）', addsWeaponIds: ['w-gk-fusion-col'] },
        ],
      },
      {
        id: 'opt-gk-sec',
        nameEn: 'Secondary Weapon',
        nameZh: '副武器（三選一）',
        kind: 'weapon-swap',
        scope: 'unit-wide',
        defaultChoiceId: 'ch-gk-twin-fusion',
        choices: [
          { id: 'ch-gk-twin-fusion', labelEn: 'Twin Fusion Blaster', labelZh: '雙聯熱熔槍', addsWeaponIds: ['w-gk-twin-fusion'] },
          { id: 'ch-gk-twin-burst', labelEn: 'Twin Burst Cannon', labelZh: '雙聯連發砲', addsWeaponIds: ['w-gk-twin-burst'] },
          { id: 'ch-gk-twin-flamer', labelEn: "Twin T'au Flamer", labelZh: '雙聯噴火器', addsWeaponIds: ['w-gk-twin-flamer'] },
        ],
      },
    ],
  },

  'tau-riptide': {
    extraRanged: [
      mkW('w-rip-twin-plasma', '雙聯電漿步槍', 'Twin Plasma Rifle', 'ranged', '18"', '1', '4+', 8, -3, '3', ['TWIN-LINKED']),
      mkW('w-rip-twin-fusion', '雙聯熱熔槍', 'Twin Fusion Blaster', 'ranged', '12"', '1', '4+', 9, -4, 'D6', ['MELTA 2', 'TWIN-LINKED']),
    ],
    wargearOptions: [
      {
        id: 'opt-rip-main',
        nameEn: 'Main Arm Cannon',
        nameZh: '主武器（二選一）',
        kind: 'weapon-swap',
        scope: 'unit-wide',
        defaultChoiceId: 'ch-rip-ion',
        choices: [
          { id: 'ch-rip-ion', labelEn: 'Ion Accelerator (Overcharge)', labelZh: '離子加速器（超載）', addsWeaponIds: ['w-rip-ion-over'] },
          { id: 'ch-rip-burst', labelEn: 'Heavy Burst Cannon', labelZh: '重型連發砲', addsWeaponIds: ['w-rip-burst'] },
        ],
      },
      {
        id: 'opt-rip-sec',
        nameEn: 'Secondary Weapon',
        nameZh: '副武器（三選一）',
        kind: 'weapon-swap',
        scope: 'unit-wide',
        defaultChoiceId: 'ch-rip-sms',
        choices: [
          { id: 'ch-rip-sms', labelEn: 'Twin Smart Missile System', labelZh: '雙聯智慧飛彈系統', addsWeaponIds: ['w-rip-sms'] },
          { id: 'ch-rip-plasma', labelEn: 'Twin Plasma Rifle', labelZh: '雙聯電漿步槍', addsWeaponIds: ['w-rip-twin-plasma'] },
          { id: 'ch-rip-fusion', labelEn: 'Twin Fusion Blaster', labelZh: '雙聯熱熔槍', addsWeaponIds: ['w-rip-twin-fusion'] },
        ],
      },
    ],
    droneRule: {
      allowedTypes: ['missile'],
      maxPerModel: 2,
      ruleSummaryZh: '激流戰鬥服最多攜帶 2 架飛彈無人機（不可選其他無人機）。',
    },
  },

  'tau-hammerhead': {
    extraRanged: [
      mkW('w-hh-accel', '雙加速連發砲', '2x Accelerator Burst Cannon', 'ranged', '18"', '8', '4+', 6, -1, '1'),
      mkW('w-hh-sms', '雙智慧飛彈系統', '2x Smart Missile System', 'ranged', '30"', '6', '5+', 5, 0, '1', ['INDIRECT FIRE']),
      mkW('w-hh-carbine', '雙聯脈衝卡賓槍', 'Twin Pulse Carbine', 'ranged', '20"', '4', '4+', 5, 0, '1', ['ASSAULT', 'TWIN-LINKED']),
    ],
    wargearOptions: [
      {
        id: 'opt-hh-main',
        nameEn: 'Main Turret',
        nameZh: '主砲塔（二選一）',
        kind: 'weapon-swap',
        scope: 'unit-wide',
        defaultChoiceId: 'ch-hh-rail',
        choices: [
          { id: 'ch-hh-rail', labelEn: 'Railgun (S20 AP-5 D6+6)', labelZh: '重型磁軌砲', addsWeaponIds: ['w-hh-railgun'] },
          { id: 'ch-hh-ion', labelEn: 'Ion Cannon (Overcharge)', labelZh: '離子砲（超載）', addsWeaponIds: ['w-hh-ion-over'] },
        ],
      },
      {
        id: 'opt-hh-sec',
        nameEn: 'Secondary Weapons',
        nameZh: '副武器（三選一）',
        kind: 'weapon-swap',
        scope: 'unit-wide',
        defaultChoiceId: 'ch-hh-accel',
        choices: [
          { id: 'ch-hh-accel', labelEn: '2x Accelerator Burst Cannon', labelZh: '雙加速連發砲', addsWeaponIds: ['w-hh-accel'] },
          { id: 'ch-hh-sms', labelEn: '2x Smart Missile System', labelZh: '雙智慧飛彈系統', addsWeaponIds: ['w-hh-sms'] },
          { id: 'ch-hh-carbine', labelEn: 'Twin Pulse Carbine', labelZh: '雙聯脈衝卡賓槍', addsWeaponIds: ['w-hh-carbine'] },
        ],
      },
      {
        id: 'opt-hh-seekers',
        nameEn: 'Seeker Missiles',
        nameZh: '尋標飛彈（至多 2 枚）',
        kind: 'wargear-toggle',
        scope: 'unit-wide',
        defaultChoiceId: 'ch-hh-s2',
        choices: [
          { id: 'ch-hh-s2', labelEn: '2x Seeker Missiles', labelZh: '裝備 2 枚尋標飛彈', addsWeaponIds: ['w-hh-seeker'] },
          { id: 'ch-hh-s0', labelEn: 'None', labelZh: '不裝備' },
        ],
      },
    ],
  },

  'tau-sky-ray': {
    extraRanged: [
      mkW('w-sr-accel', '雙加速連發砲', '2x Accelerator Burst Cannon', 'ranged', '18"', '8', '4+', 6, -1, '1'),
      mkW('w-sr-carbine', '雙聯脈衝卡賓槍', 'Twin Pulse Carbine', 'ranged', '20"', '4', '4+', 5, 0, '1', ['ASSAULT', 'TWIN-LINKED']),
    ],
    wargearOptions: [
      {
        id: 'opt-sr-sec',
        nameEn: 'Secondary Weapons',
        nameZh: '副武器（三選一）',
        kind: 'weapon-swap',
        scope: 'unit-wide',
        defaultChoiceId: 'ch-sr-sms',
        choices: [
          { id: 'ch-sr-sms', labelEn: '2x Smart Missile System', labelZh: '雙智慧飛彈系統', addsWeaponIds: ['w-sr-sms'] },
          { id: 'ch-sr-accel', labelEn: '2x Accelerator Burst Cannon', labelZh: '雙加速連發砲', addsWeaponIds: ['w-sr-accel'] },
          { id: 'ch-sr-carbine', labelEn: 'Twin Pulse Carbine', labelZh: '雙聯脈衝卡賓槍', addsWeaponIds: ['w-sr-carbine'] },
        ],
      },
    ],
  },

  'tau-piranhas': {
    wargearOptions: [
      {
        id: 'opt-pir-main',
        nameEn: 'Nose Weapon',
        nameZh: '逐台機首主武器（二選一）',
        kind: 'weapon-swap',
        scope: 'per-model',
        defaultChoiceId: 'ch-pir-fusion',
        choices: [
          { id: 'ch-pir-fusion', labelEn: 'Piranha Fusion Blaster (Melta 4)', labelZh: '食人魚熱熔槍（熱熔 4）', addsWeaponIds: ['w-pir-fusion'] },
          { id: 'ch-pir-burst', labelEn: 'Piranha Burst Cannon', labelZh: '食人魚連發砲', addsWeaponIds: ['w-pir-burst'] },
        ],
      },
    ],
  },

  'tau-stormsurge': {
    extraRanged: [
      mkW('w-ssg-burst', '雙聯連發砲', 'Twin Burst Cannon', 'ranged', '18"', '4', '4+', 5, 0, '1', ['TWIN-LINKED']),
      mkW('w-ssg-flamer', '雙聯鈦帝國噴火器', "Twin T'au Flamer", 'ranged', '12"', 'D6', 'N/A', 4, 0, '1', ['IGNORES COVER', 'TORRENT', 'TWIN-LINKED']),
      mkW('w-ssg-airburst', '雙聯空爆破片發射器', 'Twin Airbursting Fragmentation Projector', 'ranged', '24"', 'D6', '4+', 3, 0, '1', ['BLAST 1', 'INDIRECT FIRE', 'TWIN-LINKED']),
    ],
    wargearOptions: [
      {
        id: 'opt-ssg-main',
        nameEn: 'Main Cannon',
        nameZh: '主巨砲（二選一）',
        kind: 'weapon-swap',
        scope: 'unit-wide',
        defaultChoiceId: 'ch-ssg-blast',
        choices: [
          { id: 'ch-ssg-blast', labelEn: 'Pulse Blast Cannon (24" S24 AP-6 D12)', labelZh: '脈衝爆破巨砲', addsWeaponIds: ['w-ssg-pulse-blast'] },
          { id: 'ch-ssg-driver', labelEn: 'Pulse Driver Cannon (72" D6+3 Blast)', labelZh: '脈衝驅動巨砲', addsWeaponIds: ['w-ssg-pulse-driver'] },
        ],
      },
      {
        id: 'opt-ssg-sec',
        nameEn: 'Secondary Weapon',
        nameZh: '副武器（三選一）',
        kind: 'weapon-swap',
        scope: 'unit-wide',
        defaultChoiceId: 'ch-ssg-burst',
        choices: [
          { id: 'ch-ssg-burst', labelEn: 'Twin Burst Cannon', labelZh: '雙聯連發砲', addsWeaponIds: ['w-ssg-burst'] },
          { id: 'ch-ssg-flamer', labelEn: "Twin T'au Flamer", labelZh: '雙聯噴火器', addsWeaponIds: ['w-ssg-flamer'] },
          { id: 'ch-ssg-airburst', labelEn: 'Twin Airbursting Fragmentation Projector', labelZh: '雙聯空爆破片發射器', addsWeaponIds: ['w-ssg-airburst'] },
        ],
      },
    ],
  },
};
