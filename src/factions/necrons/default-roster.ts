import type { ArmyRoster } from '../../types/schema.ts';
import { withStarterLoadouts } from '../../core/starter-loadouts.ts';

/**
 * 11th Edition Necrons 2,000-pt Strike Force Starter Roster (GW MFM v1.7 (2026-12-09)).
 * Total: 1,970 / 2,000 pts (0 errors, 3 / 3 DP: Awakened Dynasty, 3/3 Enhancements).
 * Showcases 11E Leader + Support co-attachment:
 * - Imotekh the Stormlord (Warlord, 100) + Plasmancer (SUPPORT, 60) -> Immortals 10m (120)
 * - Overlord w/ Translocation Shroud (90 + Nether-realm Casket 20 = 110) + Orikan the Diviner (SUPPORT, 90) -> Necron Warriors 20m (180)
 * - Technomancer (SUPPORT, 80 + Veil of Darkness 20 = 100) -> Canoptek Wraiths 6m (220)
 * - Skorpekh Lord (95 + Enaegic Dermal Bond 30 = 125) -> Skorpekh Destroyers 3m (85)
 * - Canoptek Reanimator (75) + 2x Doomsday Ark (200x2 = 400) + Lokhust Heavy Destroyers 2m (100)
 * - Hexmark Destroyer (65) + Ophydian Destroyers 3m (80) + Deathmarks 5m (60)
 */
export const DEFAULT_NEC_ROSTER: ArmyRoster = withStarterLoadouts({
  id: 'nec-starter-2000-11e',
  name: '太空死靈・覺醒王朝復生大陣 (11E · 1,970 分)',
  factionId: 'necrons',
  battleSize: 'strike-force',
  selectedDetachmentIds: ['nec-awakened-dynasty'],
  updatedAt: '2026-12-09T00:00:00.000Z',
  units: [
    {
      instanceId: 'nec-2k-imotekh',
      unitId: 'nec-imotekh-the-stormlord',
      modelCount: 1,
      isWarlord: true,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '風暴霸主伊莫特克（戰帥）', choices: {} }],
    },
    {
      instanceId: 'nec-2k-overlord-ts',
      unitId: 'nec-overlord-translocation',
      modelCount: 1,
      isWarlord: false,
      enhancementId: 'nec-enh-nether-realm-casket',
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '相位傳送霸主', choices: {} }],
    },
    {
      instanceId: 'nec-2k-orikan',
      unitId: 'nec-orikan-the-diviner',
      modelCount: 1,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '先知歐里坎（輔助領袖）', choices: {} }],
    },
    {
      instanceId: 'nec-2k-plasmancer',
      unitId: 'nec-plasmancer',
      modelCount: 1,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '電漿術士（輔助領袖）', choices: {} }],
    },
    {
      instanceId: 'nec-2k-technomancer',
      unitId: 'nec-technomancer',
      modelCount: 1,
      isWarlord: false,
      enhancementId: 'nec-enh-veil-of-darkness',
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '科技術士（輔助領袖）', choices: {} }],
    },
    {
      instanceId: 'nec-2k-skorpekh-lord',
      unitId: 'nec-skorpekh-lord',
      modelCount: 1,
      isWarlord: false,
      enhancementId: 'nec-enh-enaegic-dermal-bond',
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '蠍尾毀滅者領主', choices: {} }],
    },
    {
      instanceId: 'nec-2k-warriors',
      unitId: 'nec-necron-warriors',
      modelCount: 20,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: Array.from({ length: 20 }, (_, i) => ({
        modelIndex: i + 1,
        label: `死靈戰士 #${i + 1}`,
        choices: {},
      })),
    },
    {
      instanceId: 'nec-2k-immortals',
      unitId: 'nec-immortals',
      modelCount: 10,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: Array.from({ length: 10 }, (_, i) => ({
        modelIndex: i + 1,
        label: `不朽者 #${i + 1}`,
        choices: {},
      })),
    },
    {
      instanceId: 'nec-2k-wraiths',
      unitId: 'nec-canoptek-wraiths',
      modelCount: 6,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: Array.from({ length: 6 }, (_, i) => ({
        modelIndex: i + 1,
        label: `冥工幽靈 #${i + 1}`,
        choices: {},
      })),
    },
    {
      instanceId: 'nec-2k-skorpekhs',
      unitId: 'nec-skorpekh-destroyers',
      modelCount: 3,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: Array.from({ length: 3 }, (_, i) => ({
        modelIndex: i + 1,
        label: `蠍尾毀滅者 #${i + 1}`,
        choices: {},
      })),
    },
    {
      instanceId: 'nec-2k-reanimator',
      unitId: 'nec-canoptek-reanimator',
      modelCount: 1,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '冥工復生獸', choices: {} }],
    },
    {
      instanceId: 'nec-2k-dda-1',
      unitId: 'nec-doomsday-ark',
      modelCount: 1,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '末日方舟 #1', choices: {} }],
    },
    {
      instanceId: 'nec-2k-dda-2',
      unitId: 'nec-doomsday-ark',
      modelCount: 1,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '末日方舟 #2', choices: {} }],
    },
    {
      instanceId: 'nec-2k-lhd',
      unitId: 'nec-lokhust-heavy-destroyers',
      modelCount: 2,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [
        { modelIndex: 1, label: '洛赫斯特重型毀滅者 #1', choices: {} },
        { modelIndex: 2, label: '洛赫斯特重型毀滅者 #2', choices: {} },
      ],
    },
    {
      instanceId: 'nec-2k-hexmark',
      unitId: 'nec-hexmark-destroyer',
      modelCount: 1,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '六臂神槍毀滅者', choices: {} }],
    },
    {
      instanceId: 'nec-2k-ophydians',
      unitId: 'nec-ophydian-destroyers',
      modelCount: 3,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: Array.from({ length: 3 }, (_, i) => ({
        modelIndex: i + 1,
        label: `蛇形毀滅者 #${i + 1}`,
        choices: {},
      })),
    },
    {
      instanceId: 'nec-2k-deathmarks',
      unitId: 'nec-deathmarks',
      modelCount: 5,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: Array.from({ length: 5 }, (_, i) => ({
        modelIndex: i + 1,
        label: `死亡印記狙擊手 #${i + 1}`,
        choices: {},
      })),
    },
  ],
});

/**
 * 11th Edition Necrons 1,000-pt Incursion Novice Starter Roster (GW MFM v1.7 (2026-12-09)).
 * Total: 960 / 1,000 pts (0 errors, 3 / 3 DP: Awakened Dynasty).
 * - Overlord w/ Translocation Shroud (Warlord, 90 + Nether-realm Casket 20 = 110) + Orikan (SUPPORT, 90)
 * - Royal Warden (50) + Plasmancer (SUPPORT, 60)
 * - Necron Warriors 10m (80) + Immortals 10m (120) + Ghost Ark (100)
 * - Canoptek Reanimator (75) + Canoptek Doomstalker (125) + Skorpekh Destroyers 3m (85) + Hexmark Destroyer (65)
 */
export const STARTER_1000_NEC_ROSTER: ArmyRoster = withStarterLoadouts({
  id: 'nec-starter-1000-11e',
  name: '太空死靈・新手千分覺醒軍團 (11E · 960 分)',
  factionId: 'necrons',
  battleSize: 'incursion',
  selectedDetachmentIds: ['nec-awakened-dynasty'],
  updatedAt: '2026-12-09T00:00:00.000Z',
  units: [
    {
      instanceId: 'nec-1k-overlord-ts',
      unitId: 'nec-overlord-translocation',
      modelCount: 1,
      isWarlord: true,
      enhancementId: 'nec-enh-nether-realm-casket',
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '相位傳送霸主（戰帥）', choices: {} }],
    },
    {
      instanceId: 'nec-1k-orikan',
      unitId: 'nec-orikan-the-diviner',
      modelCount: 1,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '先知歐里坎（輔助領袖）', choices: {} }],
    },
    {
      instanceId: 'nec-1k-warden',
      unitId: 'nec-royal-warden',
      modelCount: 1,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '皇家典獄官', choices: {} }],
    },
    {
      instanceId: 'nec-1k-plasmancer',
      unitId: 'nec-plasmancer',
      modelCount: 1,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '電漿術士（輔助領袖）', choices: {} }],
    },
    {
      instanceId: 'nec-1k-warriors',
      unitId: 'nec-necron-warriors',
      modelCount: 10,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: Array.from({ length: 10 }, (_, i) => ({
        modelIndex: i + 1,
        label: `死靈戰士 #${i + 1}`,
        choices: {},
      })),
    },
    {
      instanceId: 'nec-1k-immortals',
      unitId: 'nec-immortals',
      modelCount: 10,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: Array.from({ length: 10 }, (_, i) => ({
        modelIndex: i + 1,
        label: `不朽者 #${i + 1}`,
        choices: {},
      })),
    },
    {
      instanceId: 'nec-1k-ghost-ark',
      unitId: 'nec-ghost-ark',
      modelCount: 1,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '幽魂方舟', choices: {} }],
    },
    {
      instanceId: 'nec-1k-reanimator',
      unitId: 'nec-canoptek-reanimator',
      modelCount: 1,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '冥工復生獸', choices: {} }],
    },
    {
      instanceId: 'nec-1k-doomstalker',
      unitId: 'nec-canoptek-doomstalker',
      modelCount: 1,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '冥工末日步行者', choices: {} }],
    },
    {
      instanceId: 'nec-1k-skorpekhs',
      unitId: 'nec-skorpekh-destroyers',
      modelCount: 3,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: Array.from({ length: 3 }, (_, i) => ({
        modelIndex: i + 1,
        label: `蠍尾毀滅者 #${i + 1}`,
        choices: {},
      })),
    },
    {
      instanceId: 'nec-1k-hexmark',
      unitId: 'nec-hexmark-destroyer',
      modelCount: 1,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '六臂神槍毀滅者', choices: {} }],
    },
  ],
});
