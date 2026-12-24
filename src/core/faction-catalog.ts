export type FactionGroupId = 'imperium' | 'space-marines' | 'chaos' | 'xenos';
export type FactionStatus = 'ready' | 'coming_soon';

export interface FactionSvgElement {
  tag: 'path' | 'circle' | 'rect' | 'polygon' | 'line';
  attrs: Record<string, string | number>;
}

export interface FactionCatalogEntry {
  id: string;
  group: FactionGroupId;
  nameZh: string;
  nameEn: string;
  playstyleTagZh: string;
  accentColor: string;
  iconSvg: string;
  iconElements: FactionSvgElement[];
  status: FactionStatus;
  extends?: string;
}

export interface FactionGroupMeta {
  id: FactionGroupId;
  nameZh: string;
  nameEn: string;
}

export const FACTION_GROUPS: FactionGroupMeta[] = [
  { id: 'imperium', nameZh: '帝國', nameEn: 'Imperium' },
  { id: 'space-marines', nameZh: '星際戰士', nameEn: 'Space Marines' },
  { id: 'chaos', nameZh: '混沌', nameEn: 'Chaos' },
  { id: 'xenos', nameZh: '異星', nameEn: 'Xenos' },
];

function serializeSvg(elements: FactionSvgElement[]): string {
  const inner = elements
    .map(({ tag, attrs }) => {
      const attrStr = Object.entries(attrs)
        .map(([k, v]) => `${k}="${String(v)}"`)
        .join(' ');
      return `<${tag} ${attrStr}/>`;
    })
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
}

function defineEntry(
  raw: Omit<FactionCatalogEntry, 'iconSvg'>
): FactionCatalogEntry {
  return {
    ...raw,
    iconSvg: serializeSvg(raw.iconElements),
  };
}

/**
 * Unified Warhammer 40,000 11th Edition Faction Catalog across 4 Grand Alliances.
 * Space Marine Chapters declare `extends: 'space-marines'` so `resolveFactionConfig()`
 * automatically inherits shared Adeptus Astartes units, detachments, enhancements & stratagems.
 */
export const FACTION_CATALOG: FactionCatalogEntry[] = [
  // =========================================================================
  // 1. 帝國 (Imperium)
  // =========================================================================
  defineEntry({
    id: 'grey-knights',
    group: 'imperium',
    nameZh: '灰騎士',
    nameEn: 'Grey Knights',
    playstyleTagZh: '靈能傳送精英',
    accentColor: '#38BDF8',
    status: 'ready',
    iconElements: [
      { tag: 'path', attrs: { d: 'M5 5h14v11l-7 4-7-4V5z' } },
      { tag: 'line', attrs: { x1: 12, y1: 3, x2: 12, y2: 19 } },
      { tag: 'line', attrs: { x1: 8.5, y1: 9, x2: 15.5, y2: 9 } },
    ],
  }),
  defineEntry({
    id: 'adeptus-custodes',
    group: 'imperium',
    nameZh: '帝皇禁軍',
    nameEn: 'Adeptus Custodes',
    playstyleTagZh: '高防精英',
    accentColor: '#D4AF37',
    status: 'ready',
    iconElements: [
      { tag: 'path', attrs: { d: 'M12 3l3 4-3 2-3-2 3-4z' } },
      { tag: 'line', attrs: { x1: 12, y1: 9, x2: 12, y2: 21 } },
      { tag: 'path', attrs: { d: 'M4 10c2.5 0 4.5 1.5 6 3M20 10c-2.5 0-4.5 1.5-6 3' } },
      { tag: 'path', attrs: { d: 'M6 14c2 0 3.5.8 5 2M18 14c-2 0-3.5.8-5 2' } },
    ],
  }),
  defineEntry({
    id: 'adepta-sororitas',
    group: 'imperium',
    nameZh: '戰鬥修女',
    nameEn: 'Adepta Sororitas',
    playstyleTagZh: '奇蹟骰控場',
    accentColor: '#E11D48',
    status: 'ready',
    iconElements: [
      { tag: 'path', attrs: { d: 'M12 3c2 3 2.5 6 0 10-2.5-4-2-7 0-10z' } },
      { tag: 'path', attrs: { d: 'M12 13c-2-3-6-4-7-1 0 2.5 3 3.5 7 3.5s7-1 7-3.5c-1-3-5-2-7 1z' } },
      { tag: 'line', attrs: { x1: 8, y1: 17, x2: 16, y2: 17 } },
      { tag: 'line', attrs: { x1: 12, y1: 15.5, x2: 12, y2: 21 } },
    ],
  }),
  defineEntry({
    id: 'astra-militarum',
    group: 'imperium',
    nameZh: '星界軍',
    nameEn: 'Astra Militarum',
    playstyleTagZh: '人海裝甲砲兵',
    accentColor: '#65A30D',
    status: 'ready',
    iconElements: [
      { tag: 'path', attrs: { d: 'M3 9l6 3-1 3-5-2M21 9l-6 3 1 3 5-2' } },
      { tag: 'circle', attrs: { cx: 12, cy: 11, r: 3 } },
      { tag: 'path', attrs: { d: 'M9 18l3-3 3 3' } },
    ],
  }),
  defineEntry({
    id: 'imperial-knights',
    group: 'imperium',
    nameZh: '帝國騎士',
    nameEn: 'Imperial Knights',
    playstyleTagZh: '巨型機甲',
    accentColor: '#2563EB',
    status: 'ready',
    iconElements: [
      { tag: 'path', attrs: { d: 'M6 4h12l-1 11-5 5-5-5L6 4z' } },
      { tag: 'path', attrs: { d: 'M9 9h6M12 9v8' } },
      { tag: 'path', attrs: { d: 'M8 4l4 3 4-3' } },
    ],
  }),
  defineEntry({
    id: 'adeptus-mechanicus',
    group: 'imperium',
    nameZh: '機械修會',
    nameEn: 'Adeptus Mechanicus',
    playstyleTagZh: '遠程火力陣線',
    accentColor: '#DC2626',
    status: 'ready',
    iconElements: [
      { tag: 'circle', attrs: { cx: 12, cy: 12, r: 5 } },
      { tag: 'circle', attrs: { cx: 12, cy: 12, r: 2 } },
      { tag: 'path', attrs: { d: 'M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1' } },
    ],
  }),
  defineEntry({
    id: 'imperial-agents',
    group: 'imperium',
    nameZh: '帝國特勤',
    nameEn: 'Imperial Agents',
    playstyleTagZh: '特勤刺客混編',
    accentColor: '#B91C1C',
    status: 'ready',
    iconElements: [
      { tag: 'path', attrs: { d: 'M8 4h8M8 20h8M12 4v16' } },
      { tag: 'path', attrs: { d: 'M6 12h12' } },
      { tag: 'circle', attrs: { cx: 12, cy: 12, r: 2.5 } },
    ],
  }),

  // =========================================================================
  // 2. 星際戰士 (Space Marines)
  // =========================================================================
  defineEntry({
    id: 'ultramarines',
    group: 'space-marines',
    nameZh: '極限戰士',
    nameEn: 'Ultramarines',
    playstyleTagZh: '全能均衡首選',
    accentColor: '#1D4ED8',
    status: 'ready',
    extends: 'space-marines',
    iconElements: [
      { tag: 'path', attrs: { d: 'M6 5h3v7a3 3 0 0 0 6 0V5h3' } },
      { tag: 'path', attrs: { d: 'M5 5h4M15 5h4' } },
      { tag: 'path', attrs: { d: 'M7 18.5c1.5 1 3.2 1.5 5 1.5s3.5-.5 5-1.5' } },
    ],
  }),
  defineEntry({
    id: 'blood-angels',
    group: 'space-marines',
    nameZh: '聖血天使',
    nameEn: 'Blood Angels',
    playstyleTagZh: '高速跳包近戰',
    accentColor: '#EF4444',
    status: 'ready',
    extends: 'space-marines',
    iconElements: [
      { tag: 'path', attrs: { d: 'M12 4c2.2 3.8 3.5 6.4 3.5 8.8a3.5 3.5 0 1 1-7 0C8.5 10.4 9.8 7.8 12 4z' } },
      { tag: 'path', attrs: { d: 'M3 9c2.5.5 4.2 1.8 5.3 3.5M21 9c-2.5.5-4.2 1.8-5.3 3.5' } },
      { tag: 'path', attrs: { d: 'M4.5 13.5c1.8.3 3.2 1 4.2 2M19.5 13.5c-1.8.3-3.2 1-4.2 2' } },
    ],
  }),
  defineEntry({
    id: 'dark-angels',
    group: 'space-marines',
    nameZh: '暗黑天使',
    nameEn: 'Dark Angels',
    playstyleTagZh: '重裝高防精英',
    accentColor: '#16A34A',
    status: 'ready',
    extends: 'space-marines',
    iconElements: [
      { tag: 'line', attrs: { x1: 12, y1: 3, x2: 12, y2: 21 } },
      { tag: 'line', attrs: { x1: 9, y1: 7, x2: 15, y2: 7 } },
      { tag: 'path', attrs: { d: 'M3 8l6 4-4 4M21 8l-6 4 4 4' } },
    ],
  }),
  defineEntry({
    id: 'space-wolves',
    group: 'space-marines',
    nameZh: '太空野狼',
    nameEn: 'Space Wolves',
    playstyleTagZh: '衝鋒近戰突擊',
    accentColor: '#38BDF8',
    status: 'ready',
    extends: 'space-marines',
    iconElements: [
      { tag: 'path', attrs: { d: 'M5 6l4 2 3-3 3 3 4-2-1 9-6 5-6-5-1-9z' } },
      { tag: 'path', attrs: { d: 'M9 12l3 2 3-2' } },
    ],
  }),
  defineEntry({
    id: 'black-templars',
    group: 'space-marines',
    nameZh: '黑色聖殿',
    nameEn: 'Black Templars',
    playstyleTagZh: '狂熱近戰人海',
    accentColor: '#E2E8F0',
    status: 'ready',
    extends: 'space-marines',
    iconElements: [
      { tag: 'path', attrs: { d: 'M9 4h6l-1.5 6 6-1.5v6l-6-1.5L15 20H9l1.5-6-6 1.5v-6l6 1.5L9 4z' } },
    ],
  }),
  defineEntry({
    id: 'deathwatch',
    group: 'space-marines',
    nameZh: '死亡守望',
    nameEn: 'Deathwatch',
    playstyleTagZh: '反異形特遣隊',
    accentColor: '#CBD5E1',
    status: 'ready',
    extends: 'space-marines',
    iconElements: [
      { tag: 'path', attrs: { d: 'M6 4h12v9c0 4-3 6.5-6 8-3-1.5-6-4-6-8V4z' } },
      { tag: 'path', attrs: { d: 'M9.5 8h5M9.5 16h5M12 8v8' } },
    ],
  }),
  defineEntry({
    id: 'space-marines',
    group: 'space-marines',
    nameZh: '星際戰士',
    nameEn: 'Space Marines',
    playstyleTagZh: '全能均衡首選',
    accentColor: '#3B82F6',
    status: 'ready',
    iconElements: [
      { tag: 'path', attrs: { d: 'M5 10a7 7 0 0 1 14 0v6l-3 4H8l-3-4v-6z' } },
      { tag: 'path', attrs: { d: 'M8 12l2.5 1M16 12l-2.5 1' } },
      { tag: 'path', attrs: { d: 'M9.5 16.5h5' } },
    ],
  }),

  // =========================================================================
  // 3. 混沌 (Chaos)
  // =========================================================================
  defineEntry({
    id: 'chaos-space-marines',
    group: 'chaos',
    nameZh: '混沌星際戰士',
    nameEn: 'Chaos Space Marines',
    playstyleTagZh: '契約爆發混戰',
    accentColor: '#DC2626',
    status: 'ready',
    iconElements: [
      { tag: 'circle', attrs: { cx: 12, cy: 12, r: 4 } },
      { tag: 'path', attrs: { d: 'M12 2v6M12 16v6M2 12h6M16 12h6M5 5l4.2 4.2M14.8 14.8L19 19M19 5l-4.2 4.2M9.2 14.8L5 19' } },
    ],
  }),
  defineEntry({
    id: 'death-guard',
    group: 'chaos',
    nameZh: '死亡守衛',
    nameEn: 'Death Guard',
    playstyleTagZh: '高韌瘟疫推進',
    accentColor: '#84CC16',
    status: 'ready',
    iconElements: [
      { tag: 'circle', attrs: { cx: 12, cy: 7.5, r: 3.2 } },
      { tag: 'circle', attrs: { cx: 8, cy: 15, r: 3.2 } },
      { tag: 'circle', attrs: { cx: 16, cy: 15, r: 3.2 } },
      { tag: 'circle', attrs: { cx: 12, cy: 12.2, r: 1 } },
    ],
  }),
  defineEntry({
    id: 'thousand-sons',
    group: 'chaos',
    nameZh: '千子',
    nameEn: 'Thousand Sons',
    playstyleTagZh: '靈能法術火力',
    accentColor: '#2563EB',
    status: 'ready',
    iconElements: [
      { tag: 'circle', attrs: { cx: 12, cy: 12, r: 7.5 } },
      { tag: 'path', attrs: { d: 'M12 7c2.5 2 3.5 3.8 3.5 5.5a3.5 3.5 0 1 1-7 0C8.5 10.8 9.5 9 12 7z' } },
      { tag: 'circle', attrs: { cx: 12, cy: 13, r: 1 } },
    ],
  }),
  defineEntry({
    id: 'world-eaters',
    group: 'chaos',
    nameZh: '吞世者',
    nameEn: 'World Eaters',
    playstyleTagZh: '極致近戰狂攻',
    accentColor: '#DC2626',
    status: 'ready',
    iconElements: [
      { tag: 'path', attrs: { d: 'M4 7l3 10 5 3 5-3 3-10' } },
      { tag: 'path', attrs: { d: 'M7 11l2.5 2L12 10l2.5 3L17 11' } },
      { tag: 'line', attrs: { x1: 12, y1: 4, x2: 12, y2: 10 } },
    ],
  }),
  defineEntry({
    id: 'emperors-children',
    group: 'chaos',
    nameZh: '帝皇之子',
    nameEn: "Emperor's Children",
    playstyleTagZh: '極速突擊決鬥',
    accentColor: '#C026D3',
    status: 'ready',
    iconElements: [
      { tag: 'circle', attrs: { cx: 12, cy: 9, r: 4 } },
      { tag: 'path', attrs: { d: 'M12 13v8M9 17.5h6' } },
      { tag: 'path', attrs: { d: 'M6 5c1.5 2 3.5 3 6 3s4.5-1 6-3' } },
    ],
  }),
  defineEntry({
    id: 'chaos-daemons',
    group: 'chaos',
    nameZh: '混沌惡魔',
    nameEn: 'Chaos Daemons',
    playstyleTagZh: '深打惡魔突襲',
    accentColor: '#7C3AED',
    status: 'ready',
    iconElements: [
      { tag: 'path', attrs: { d: 'M6 4c0 4 2 6 6 6s6-2 6-6' } },
      { tag: 'path', attrs: { d: 'M7 12l5 8 5-8' } },
      { tag: 'circle', attrs: { cx: 12, cy: 12, r: 1.5 } },
    ],
  }),
  defineEntry({
    id: 'chaos-knights',
    group: 'chaos',
    nameZh: '混沌騎士',
    nameEn: 'Chaos Knights',
    playstyleTagZh: '恐懼巨型機甲',
    accentColor: '#991B1B',
    status: 'ready',
    iconElements: [
      { tag: 'path', attrs: { d: 'M5 6l4 2 3-4 3 4 4-2-1 10-6 5-6-5-1-10z' } },
      { tag: 'path', attrs: { d: 'M9 11l3 2 3-2M12 13v5' } },
    ],
  }),

  // =========================================================================
  // 4. 異星 (Xenos)
  // =========================================================================
  defineEntry({
    id: 'aeldari',
    group: 'xenos',
    nameZh: '艾達靈族',
    nameEn: 'Aeldari',
    playstyleTagZh: '高速機動精準',
    accentColor: '#0284C7',
    status: 'ready',
    iconElements: [
      { tag: 'path', attrs: { d: 'M12 3L6 18h12L12 3z' } },
      { tag: 'circle', attrs: { cx: 12, cy: 13.5, r: 2.2 } },
      { tag: 'line', attrs: { x1: 12, y1: 18, x2: 12, y2: 21 } },
    ],
  }),
  defineEntry({
    id: 'drukhari',
    group: 'xenos',
    nameZh: '黑暗靈族',
    nameEn: 'Drukhari',
    playstyleTagZh: '極速載具奇襲',
    accentColor: '#9333EA',
    status: 'ready',
    iconElements: [
      { tag: 'path', attrs: { d: 'M12 3l3 8 5 3-6 2-2 5-2-5-6-2 5-3 3-8z' } },
    ],
  }),
  defineEntry({
    id: 'tyranids',
    group: 'xenos',
    nameZh: '泰倫蟲族',
    nameEn: 'Tyranids',
    playstyleTagZh: '蟲海怪獸聯動',
    accentColor: '#C026D3',
    status: 'ready',
    iconElements: [
      { tag: 'path', attrs: { d: 'M12 4c-4.5 1.5-7 5-7 9.5 0 2.5 1.5 4.5 3.5 5.5' } },
      { tag: 'path', attrs: { d: 'M12 4c4.5 1.5 7 5 7 9.5 0 2.5-1.5 4.5-3.5 5.5' } },
      { tag: 'path', attrs: { d: 'M12 6v14M9 11l3 2 3-2' } },
    ],
  }),
  defineEntry({
    id: 'orks',
    group: 'xenos',
    nameZh: '歐克蠻人',
    nameEn: 'Orks',
    playstyleTagZh: '近戰人海',
    accentColor: '#22C55E',
    status: 'ready',
    iconElements: [
      { tag: 'path', attrs: { d: 'M5 7h14v7l-2 5H7l-2-5V7z' } },
      { tag: 'path', attrs: { d: 'M8 15l1.5 3 2.5-2.5L14.5 18 16 15' } },
      { tag: 'circle', attrs: { cx: 9.5, cy: 11, r: 1 } },
      { tag: 'circle', attrs: { cx: 14.5, cy: 11, r: 1 } },
    ],
  }),
  defineEntry({
    id: 'necrons',
    group: 'xenos',
    nameZh: '太空死靈',
    nameEn: 'Necrons',
    playstyleTagZh: '不死復生陣線',
    accentColor: '#10B981',
    status: 'ready',
    iconElements: [
      { tag: 'circle', attrs: { cx: 12, cy: 8, r: 3.5 } },
      { tag: 'path', attrs: { d: 'M12 11.5v9.5M7.5 14.5h9' } },
      { tag: 'path', attrs: { d: 'M5 19h14' } },
    ],
  }),
  defineEntry({
    id: 'tau',
    group: 'xenos',
    nameZh: '鈦帝國',
    nameEn: "T'au Empire",
    playstyleTagZh: '遠程火力',
    accentColor: '#E5A93C',
    status: 'ready',
    iconElements: [
      { tag: 'circle', attrs: { cx: 12, cy: 12, r: 8.5 } },
      { tag: 'circle', attrs: { cx: 12, cy: 8.2, r: 2.3, fill: 'currentColor' } },
      { tag: 'line', attrs: { x1: 12, y1: 10.6, x2: 12, y2: 20 } },
    ],
  }),
  defineEntry({
    id: 'genestealer-cults',
    group: 'xenos',
    nameZh: '基因竊取者教派',
    nameEn: 'Genestealer Cults',
    playstyleTagZh: '伏擊游擊人海',
    accentColor: '#EA580C',
    status: 'ready',
    iconElements: [
      { tag: 'circle', attrs: { cx: 12, cy: 12, r: 7.5 } },
      { tag: 'path', attrs: { d: 'M8 14c1-4 4-6 8-5-1.5 2-2 4-1 6-2.5 1-5 .5-7-1z' } },
    ],
  }),
  defineEntry({
    id: 'leagues-of-votann',
    group: 'xenos',
    nameZh: '沃坦聯盟',
    nameEn: 'Leagues of Votann',
    playstyleTagZh: '高韌中距重火',
    accentColor: '#D97706',
    status: 'ready',
    iconElements: [
      { tag: 'polygon', attrs: { points: '12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5' } },
      { tag: 'path', attrs: { d: 'M8.5 9l3.5 6.5L15.5 9' } },
    ],
  }),
];

export function getFactionCatalogEntry(factionId: string): FactionCatalogEntry | undefined {
  return FACTION_CATALOG.find((e) => e.id === factionId);
}

export function getFactionCatalogByGroup(group: FactionGroupId): FactionCatalogEntry[] {
  return FACTION_CATALOG.filter((e) => e.group === group);
}
