import type { ArmyRoster, BattleSizeId, DroneType, ModelWargearSelection, RosterUnit } from '../types/schema.ts';

export const MAX_ROSZ_FILE_BYTES = 5 * 1024 * 1024; // 5 MB compressed upload limit
export const MAX_XML_BYTES = 10 * 1024 * 1024; // 10 MB decompressed XML limit (anti-ZIP-bomb)
export const MAX_SHARE_CODE_CHARS = 256 * 1024; // 256 KB max share code
export const MAX_IMPORTED_UNITS = 150;
export const MAX_MODEL_COUNT = 50;
export const MAX_DRONES_PER_UNIT = 20;

const ALLOWED_BATTLE_SIZES = new Set<BattleSizeId>(['practice-500', 'incursion', 'strike-force', 'onslaught']);
const ALLOWED_DRONE_TYPES = new Set<DroneType>(['shield', 'marker', 'gun', 'missile', 'guardian']);
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Strictly escapes untrusted text for safe interpolation into HTML templates.
 */
export function escapeHtml(input: unknown): string {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/`/g, '&#96;');
}

/**
 * Validates that an external link uses strictly HTTPS (blocking javascript:, data:, vbscript:, http:).
 */
export function sanitizeExternalUrl(rawUrl: string | undefined | null): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Parses JSON while stripping prototype-pollution keys (__proto__, constructor, prototype).
 */
export function safeJsonParseNoProto<T = unknown>(json: string): T {
  return JSON.parse(json, (key, value) => {
    if (DANGEROUS_KEYS.has(key)) return undefined;
    return value;
  }) as T;
}

function sanitizeStringRecord(raw: unknown, maxEntries = 30): Record<string, string> {
  const out: Record<string, string> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  let count = 0;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (count >= maxEntries) break;
    if (DANGEROUS_KEYS.has(k)) continue;
    if (typeof v === 'string') {
      out[k.slice(0, 80)] = v.slice(0, 120);
      count += 1;
    }
  }
  return out;
}

function sanitizeModelSelections(raw: unknown, modelCount: number): ModelWargearSelection[] {
  if (!Array.isArray(raw)) return [];
  const cap = Math.min(raw.length, modelCount, MAX_MODEL_COUNT);
  const out: ModelWargearSelection[] = [];
  for (let i = 0; i < cap; i++) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const modelIndex =
      typeof obj.modelIndex === 'number' && Number.isFinite(obj.modelIndex)
        ? Math.max(1, Math.min(MAX_MODEL_COUNT, Math.floor(obj.modelIndex)))
        : i + 1;
    const label =
      typeof obj.label === 'string' && obj.label.trim()
        ? obj.label.trim().slice(0, 60)
        : `模型 #${modelIndex}`;
    out.push({
      modelIndex,
      label,
      choices: sanitizeStringRecord(obj.choices, 16),
    });
  }
  return out;
}

const ALLOWED_DISPOSITIONS = new Set<string>([
  'take-and-hold',
  'purge-the-foe',
  'disruption',
  'reconnaissance',
  'priority-assets',
]);

/**
 * Validates and normalizes an untrusted ArmyRoster payload (e.g. from ShareCode or external import),
 * blocking prototype pollution, oversized arrays, invalid enums, and runaway strings.
 */
export function sanitizeImportedRoster(raw: unknown): ArmyRoster {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('無效的軍表格式');
  }
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.units)) {
    throw new Error('無效的軍表分享碼格式（缺少 units 陣列）');
  }
  if (obj.units.length > MAX_IMPORTED_UNITS) {
    throw new Error(`匯入軍表超過單位數量上限（最多 ${MAX_IMPORTED_UNITS} 隊）`);
  }

  const battleSize: BattleSizeId =
    typeof obj.battleSize === 'string' && ALLOWED_BATTLE_SIZES.has(obj.battleSize as BattleSizeId)
      ? (obj.battleSize as BattleSizeId)
      : 'strike-force';

  const selectedDetachmentIds: string[] = Array.isArray(obj.selectedDetachmentIds)
    ? obj.selectedDetachmentIds
        .filter((d): d is string => typeof d === 'string' && d.trim().length > 0)
        .slice(0, 10)
        .map((d) => d.trim().slice(0, 80))
    : [];

  const selectedDisposition =
    typeof obj.selectedDisposition === 'string' &&
    ALLOWED_DISPOSITIONS.has(obj.selectedDisposition)
      ? (obj.selectedDisposition as ArmyRoster['selectedDisposition'])
      : undefined;

  const leaderAttachmentsRaw = sanitizeStringRecord(obj.leaderAttachments, 60);
  const leaderAttachments =
    Object.keys(leaderAttachmentsRaw).length > 0 ? leaderAttachmentsRaw : undefined;

  const units: RosterUnit[] = [];
  for (let idx = 0; idx < obj.units.length; idx++) {
    const rawUnit = obj.units[idx];
    if (!rawUnit || typeof rawUnit !== 'object' || Array.isArray(rawUnit)) continue;
    const u = rawUnit as Record<string, unknown>;
    if (typeof u.unitId !== 'string' || !u.unitId.trim()) continue;

    const modelCount =
      typeof u.modelCount === 'number' && Number.isFinite(u.modelCount)
        ? Math.max(1, Math.min(MAX_MODEL_COUNT, Math.floor(u.modelCount)))
        : 1;

    const selectedDrones: DroneType[] = Array.isArray(u.selectedDrones)
      ? u.selectedDrones
          .filter((d): d is DroneType => typeof d === 'string' && ALLOWED_DRONE_TYPES.has(d as DroneType))
          .slice(0, MAX_DRONES_PER_UNIT)
      : [];

    const sanitizedUnit: RosterUnit = {
      instanceId:
        typeof u.instanceId === 'string' && u.instanceId.trim()
          ? u.instanceId.trim().slice(0, 80)
          : `imp-u-${idx + 1}`,
      unitId: u.unitId.trim().slice(0, 80),
      modelCount,
      isWarlord: Boolean(u.isWarlord),
      ...(typeof u.enhancementId === 'string' && u.enhancementId.trim()
        ? { enhancementId: u.enhancementId.trim().slice(0, 80) }
        : {}),
      unitWideChoices: sanitizeStringRecord(u.unitWideChoices, 20),
      modelSelections: sanitizeModelSelections(u.modelSelections, modelCount),
      selectedDrones,
      ...(typeof u.notes === 'string' && u.notes.trim()
        ? { notes: u.notes.trim().slice(0, 500) }
        : {}),
    };
    units.push(sanitizedUnit);
  }

  return {
    id:
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim().slice(0, 80)
        : `roster-import-${Date.now()}`,
    name:
      typeof obj.name === 'string' && obj.name.trim()
        ? obj.name.trim().slice(0, 100)
        : '匯入軍表',
    factionId:
      typeof obj.factionId === 'string' && obj.factionId.trim()
        ? obj.factionId.trim().slice(0, 40)
        : 'tau',
    battleSize,
    selectedDetachmentIds,
    ...(selectedDisposition ? { selectedDisposition } : {}),
    ...(leaderAttachments ? { leaderAttachments } : {}),
    units,
    updatedAt:
      typeof obj.updatedAt === 'string' && obj.updatedAt.trim()
        ? obj.updatedAt.trim().slice(0, 40)
        : new Date().toISOString(),
  };
}
