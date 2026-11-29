import { XMLParser } from 'fast-xml-parser';
import { strFromU8, unzipSync } from 'fflate';
import type { ArmyRoster, FactionBaselineData, RosterUnit, UnitDatasheet } from '../types/schema.ts';
import { createDefaultRosterUnit, evaluateRoster, getActiveDetachments } from './builder-engine.ts';
import { synthesizeUnitForFaction } from './faction-registry.ts';
import {
  escapeHtml,
  MAX_IMPORTED_UNITS,
  MAX_ROSZ_FILE_BYTES,
  MAX_SHARE_CODE_CHARS,
  MAX_XML_BYTES,
  safeJsonParseNoProto,
  sanitizeImportedRoster,
} from './security.ts';

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  processEntities: false, // Block XML entity expansion (Billion Laughs / XXE)
  allowBooleanAttributes: true,
});

function asArray<T>(v: T | T[] | undefined): T[] {
  if (!v) return [];
  return Array.isArray(v) ? v : [v];
}

/**
 * Parses a BattleScribe / NewRecruit .ros or .rosz file and matches units against the latest faction schema.
 * Enforces file size, decompressed XML size (anti-ZIP-bomb), entity expansion disablement, and unit caps.
 */
export function importRoszRoster(
  fileName: string,
  buffer: ArrayBuffer,
  faction: FactionBaselineData
): { roster: ArmyRoster; matchedCount: number; unmatchedNames: string[] } {
  if (buffer.byteLength === 0) {
    throw new Error('匯入檔案為空');
  }
  if (buffer.byteLength > MAX_ROSZ_FILE_BYTES) {
    throw new Error('檔案過大（上限 5 MB），已中止解析以保護瀏覽器安全');
  }

  let xmlText = '';
  if (fileName.toLowerCase().endsWith('.rosz') || fileName.toLowerCase().endsWith('.zip')) {
    let oversizedEntry = false;
    let totalExtractedBytes = 0;
    const files = unzipSync(new Uint8Array(buffer), {
      filter: (file) => {
        if (file.originalSize > MAX_XML_BYTES) {
          oversizedEntry = true;
          return false;
        }
        totalExtractedBytes += file.originalSize;
        if (totalExtractedBytes > MAX_XML_BYTES) {
          oversizedEntry = true;
          return false;
        }
        return true;
      },
    });
    if (oversizedEntry) {
      throw new Error('壓縮檔解壓後超過 10 MB 安全上限，已攔截（防禦 ZIP 炸彈）');
    }
    const entry = Object.keys(files).find((k) => k.toLowerCase().endsWith('.ros')) ?? Object.keys(files)[0];
    if (!entry) throw new Error('.rosz 檔案中找不到 .ros 軍表 XML');
    if (files[entry].byteLength > MAX_XML_BYTES) {
      throw new Error('.ros XML 內容超過 10 MB 安全上限');
    }
    xmlText = strFromU8(files[entry]);
  } else {
    if (buffer.byteLength > MAX_XML_BYTES) {
      throw new Error('.ros 檔案超過安全上限');
    }
    xmlText = new TextDecoder().decode(buffer);
  }

  const doc = xmlParser.parse(xmlText) as { roster?: Record<string, unknown> };
  const root = doc.roster;
  if (!root) throw new Error('無效的 .ros XML：缺少 <roster> 節點');

  const rosterName = String(root['@_name'] ?? fileName.replace(/\.(rosz|ros)$/i, ''))
    .trim()
    .slice(0, 100);
  const forces = asArray<Record<string, unknown>>(
    (root.forces as { force?: unknown })?.force as Record<string, unknown>[]
  );

  const importedUnits: RosterUnit[] = [];
  const unmatchedNames: string[] = [];

  for (const force of forces) {
    const selections = asArray<Record<string, unknown>>(
      (force.selections as { selection?: unknown })?.selection as Record<string, unknown>[]
    );
    for (const sel of selections) {
      if (importedUnits.length >= MAX_IMPORTED_UNITS) break;
      const selType = String(sel['@_type'] ?? '').toLowerCase();
      if (selType !== 'unit' && selType !== 'model') continue;

      const rawName = String(sel['@_name'] ?? '').trim().slice(0, 120);
      const lower = rawName.toLowerCase();
      const matched = faction.units.find(
        (u) =>
          u.nameEn.toLowerCase() === lower ||
          lower.includes(u.nameEn.toLowerCase()) ||
          u.nameEn.toLowerCase().includes(lower)
      );

      if (!matched) {
        unmatchedNames.push(rawName);
        continue;
      }

      const ru = createDefaultRosterUnit(matched);
      const cats = asArray<Record<string, unknown>>(
        (sel.categories as { category?: unknown })?.category as Record<string, unknown>[]
      ).map((c) => String(c['@_name'] ?? '').toLowerCase());
      if (cats.some((c) => c.includes('warlord'))) ru.isWarlord = true;

      importedUnits.push(ru);
    }
  }

  const roster: ArmyRoster = {
    id: `roster-rosz-${Date.now()}`,
    name: rosterName || '匯入軍表',
    factionId: faction.factionId,
    battleSize: 'strike-force',
    selectedDetachmentIds: faction.detachments[0] ? [faction.detachments[0].id] : [],
    units: importedUnits,
    updatedAt: new Date().toISOString(),
  };

  return { roster, matchedCount: importedUnits.length, unmatchedNames };
}

export function encodeRosterShareCode(roster: ArmyRoster): string {
  const json = JSON.stringify(roster);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return `TAU11E:${btoa(bin)}`;
}

export function decodeRosterShareCode(code: string): ArmyRoster {
  const trimmed = code.trim();
  if (!trimmed || trimmed.length > MAX_SHARE_CODE_CHARS) {
    throw new Error('軍表分享碼無效或超過安全長度上限（256 KB）');
  }
  const clean = trimmed.replace(/^TAU11E:/i, '');
  const bin = atob(clean);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  const json = new TextDecoder().decode(bytes);
  const parsed = safeJsonParseNoProto(json);
  return sanitizeImportedRoster(parsed);
}

export function exportRosterMarkdown(roster: ArmyRoster, faction: FactionBaselineData): string {
  const summary = evaluateRoster(roster, faction);
  const dets = getActiveDetachments(roster, faction);
  const unitMap = new Map(faction.units.map((u) => [u.id, u]));
  const enhMap = new Map(
    faction.detachments.flatMap((d) => d.enhancements.map((e) => [e.id, e] as const))
  );

  const lines: string[] = [
    `# ${roster.name}`,
    `- 陣營：${faction.nameZh ?? faction.nameEn} (${faction.nameEn})`,
    `- 規模：${summary.sizeRules.nameZh} — **${summary.totalPoints} / ${summary.sizeRules.pointsLimit} pts**`,
    `- 分遣隊 (${summary.dpUsed}/${summary.dpLimit} DP)：${
      dets.map((d) => `${d.nameZh ?? d.nameEn} [${d.dpCost} DP]`).join(' + ') || '未選擇'
    }`,
    '',
    '## 部隊編制',
  ];

  for (const ru of roster.units) {
    const ds = unitMap.get(ru.unitId);
    if (!ds) continue;
    const p = summary.unitPricing[ru.instanceId];
    const enh = ru.enhancementId ? enhMap.get(ru.enhancementId) : undefined;
    const synth = synthesizeUnitForFaction(faction.factionId, ds, ru.selectedDrones, ru.modelCount);
    const extras = [
      ru.isWarlord ? '♛ 戰帥' : '',
      enh ? `強化：${enh.nameZh ?? enh.nameEn} (+${enh.points})` : '',
      p && p.repetitionTax > 0 ? `累進稅 +${p.repetitionTax}` : '',
      p && p.wargearPoints > 0 ? `裝備 +${p.wargearPoints}` : '',
    ]
      .filter(Boolean)
      .join(' | ');

    lines.push(
      `- **${ds.nameZh ?? ds.nameEn}** (${ds.nameEn}) ×${ru.modelCount} — **${p?.totalPoints ?? 0} pts**${
        extras ? ` [${extras}]` : ''
      }`
    );
    if (synth.droneSummaryTags.length > 0) {
      lines.push(`  - 無人機：${synth.droneSummaryTags.join('、')}`);
    }
  }

  lines.push('', '_Generated by T\'au Tactical Command (11th Edition PWA)_');
  return lines.join('\n');
}

export function exportRosterTTS(roster: ArmyRoster, faction: FactionBaselineData): string {
  const summary = evaluateRoster(roster, faction);
  const dets = getActiveDetachments(roster, faction);
  const unitMap = new Map(faction.units.map((u) => [u.id, u]));

  const lines: string[] = [
    `${roster.name} (${summary.totalPoints} Points)`,
    `${faction.nameEn}`,
    dets.map((d) => d.nameEn).join(' / ') || 'Strike Force',
    '',
  ];

  for (const ru of roster.units) {
    const ds = unitMap.get(ru.unitId);
    if (!ds) continue;
    const p = summary.unitPricing[ru.instanceId];
    lines.push(`${ds.nameEn} (${p?.totalPoints ?? 0} Points)`);
    if (ru.isWarlord) lines.push('  • Warlord');
    lines.push(`  • ${ru.modelCount}x ${ds.nameEn}`);
    if (ru.selectedDrones.length > 0) {
      lines.push(`  • Drones: ${ru.selectedDrones.join(', ')}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

/**
 * Generates strictly HTML-escaped, CSP-locked (script-src 'none') printable unit card HTML.
 */
export function buildPrintableUnitCardsHtml(
  roster: ArmyRoster,
  faction: FactionBaselineData,
  layout: 'a4' | 'poker'
): string {
  const summary = evaluateRoster(roster, faction);
  const unitMap = new Map<string, UnitDatasheet>(faction.units.map((u) => [u.id, u]));
  const cardWidth = layout === 'poker' ? '63mm' : '185mm';

  const htmlCards = roster.units
    .map((ru) => {
      const u = unitMap.get(ru.unitId);
      if (!u) return '';
      const synth = synthesizeUnitForFaction(faction.factionId, u, ru.selectedDrones, ru.modelCount);
      const pts = summary.unitPricing[ru.instanceId]?.totalPoints ?? 0;
      return `
        <div class="card">
          <div class="head">
            <div>
              <div class="zh">${escapeHtml(u.nameZh ?? u.nameEn)} ${ru.isWarlord ? '♛' : ''}</div>
              <div class="en">${escapeHtml(u.nameEn)} · ×${escapeHtml(ru.modelCount)}</div>
            </div>
            <div class="pts">${escapeHtml(pts)} PTS</div>
          </div>
          <div class="stats">
            <div><span>M</span><b>${escapeHtml(u.stats.m)}</b></div>
            <div><span>T</span><b>${escapeHtml(u.stats.t)}</b></div>
            <div><span>Sv</span><b>${escapeHtml(u.stats.sv)}</b></div>
            <div><span>InSv</span><b>${escapeHtml(u.stats.invuln ?? '-')}</b></div>
            <div><span>W</span><b>${escapeHtml(synth.effectiveWounds)}</b></div>
            <div><span>Ld</span><b>${escapeHtml(u.stats.ld)}</b></div>
            <div><span>OC</span><b>${escapeHtml(u.stats.oc)}</b></div>
          </div>
          ${synth.droneSummaryTags.length ? `<div class="drone">無人機：${escapeHtml(synth.droneSummaryTags.join(' / '))}</div>` : ''}
          <table>
            <thead><tr><th>武器</th><th>射程</th><th>A</th><th>BS/WS</th><th>S</th><th>AP</th><th>D</th></tr></thead>
            <tbody>
              ${[...synth.mergedRangedWeapons, ...u.meleeWeapons]
                .map(
                  (w) =>
                    `<tr><td><b>${escapeHtml(w.nameZh ?? w.nameEn)}</b>${
                      w.fixedCount && w.fixedCount > 1 ? ` ×${escapeHtml(w.fixedCount)}` : ''
                    }${
                      w.keywords.length ? `<br/><small>[${escapeHtml(w.keywords.join(', '))}]</small>` : ''
                    }</td><td>${escapeHtml(w.range)}</td><td>${escapeHtml(w.attacks)}</td><td>${escapeHtml(w.skill)}</td><td>${escapeHtml(w.strength)}</td><td>${escapeHtml(w.ap)}</td><td>${escapeHtml(w.damage)}</td></tr>`
                )
                .join('')}
            </tbody>
          </table>
          <div class="abs">${u.abilities.map((a) => `<div><b>${escapeHtml(a.nameEn)}：</b>${escapeHtml(a.textZh ?? a.textEn)}</div>`).join('')}</div>
          <div class="kw">${escapeHtml(synth.effectiveKeywords.join(' · '))}</div>
        </div>`;
    })
    .join('');

  const safeTitle = escapeHtml(roster.name);
  const layoutLabel = layout === 'poker' ? '撲克尺寸 63×88mm' : 'A4';

  return `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8" />
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'none';" />
    <meta name="referrer" content="no-referrer" />
    <title>${safeTitle} - 單位卡列印 (${layoutLabel})</title>
    <style>
      body { font-family: "Noto Sans TC", sans-serif; margin: 10mm; color: #111; }
      .grid { display: flex; flex-wrap: wrap; gap: 6mm; }
      .card { width: ${cardWidth}; border: 1.8px solid #111; padding: 6px; page-break-inside: avoid; box-sizing: border-box; font-size: ${layout === 'poker' ? '8px' : '11px'}; }
      .head { display: flex; justify-content: space-between; border-bottom: 1.5px solid #111; padding-bottom: 3px; margin-bottom: 4px; }
      .zh { font-weight: 900; font-size: ${layout === 'poker' ? '10px' : '14px'}; }
      .en { color: #555; font-size: ${layout === 'poker' ? '7.5px' : '10px'}; }
      .pts { font-weight: 900; }
      .stats { display: grid; grid-template-columns: repeat(7, 1fr); gap: 2px; text-align: center; margin-bottom: 4px; }
      .stats div { border: 1px solid #444; padding: 1px; }
      .stats span { display: block; font-size: 7.5px; color: #555; }
      .drone { background: #f3f4f6; padding: 2px 4px; margin-bottom: 4px; font-weight: 700; }
      table { width: 100%; border-collapse: collapse; margin-bottom: 4px; }
      th, td { border: 1px solid #bbb; padding: 2px; text-align: center; }
      th:first-child, td:first-child { text-align: left; }
      .abs { line-height: 1.3; margin-bottom: 4px; }
      .kw { border-top: 1px solid #333; padding-top: 2px; font-weight: 700; font-size: 8px; }
      .print-bar { margin-bottom: 10px; }
      @media print { .no-print { display: none; } }
    </style></head><body>
    <div class="no-print print-bar"><button id="tau-print-btn" type="button">列印 / 另存 PDF</button></div>
    <div class="grid">${htmlCards}</div></body></html>`;
}

export function openPrintableUnitCards(
  roster: ArmyRoster,
  faction: FactionBaselineData,
  layout: 'a4' | 'poker'
): void {
  const html = buildPrintableUnitCardsHtml(roster, faction, layout);
  const win = window.open('', '_blank', 'width=960,height=800');
  if (!win) return;
  // Prevent reverse tabnabbing
  win.opener = null;
  win.document.open();
  win.document.write(html);
  win.document.close();
  // Bind print trigger from parent script instead of inline onclick (compatible with script-src 'none')
  const printBtn = win.document.getElementById('tau-print-btn');
  if (printBtn) {
    printBtn.addEventListener('click', () => win.print());
  }
}
