import { XMLParser } from 'fast-xml-parser';
import { strFromU8, unzipSync } from 'fflate';
import type { ArmyRoster, FactionBaselineData, RosterUnit, UnitDatasheet } from '../types/schema.ts';
import { createDefaultRosterUnit, evaluateRoster, getActiveDetachments } from './builder-engine.ts';
import { synthesizeUnitForFaction } from './faction-registry.ts';

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
});

function asArray<T>(v: T | T[] | undefined): T[] {
  if (!v) return [];
  return Array.isArray(v) ? v : [v];
}

/**
 * Parses a BattleScribe / NewRecruit .ros or .rosz file and matches units against the latest faction schema.
 */
export function importRoszRoster(
  fileName: string,
  buffer: ArrayBuffer,
  faction: FactionBaselineData
): { roster: ArmyRoster; matchedCount: number; unmatchedNames: string[] } {
  let xmlText = '';
  if (fileName.toLowerCase().endsWith('.rosz') || fileName.toLowerCase().endsWith('.zip')) {
    const files = unzipSync(new Uint8Array(buffer));
    const entry = Object.keys(files).find((k) => k.toLowerCase().endsWith('.ros')) ?? Object.keys(files)[0];
    if (!entry) throw new Error('.rosz 檔案中找不到 .ros 軍表 XML');
    xmlText = strFromU8(files[entry]);
  } else {
    xmlText = new TextDecoder().decode(buffer);
  }

  const doc = xmlParser.parse(xmlText) as { roster?: Record<string, unknown> };
  const root = doc.roster;
  if (!root) throw new Error('無效的 .ros XML：缺少 <roster> 節點');

  const rosterName = String(root['@_name'] ?? fileName.replace(/\.(rosz|ros)$/i, ''));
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
      const selType = String(sel['@_type'] ?? '').toLowerCase();
      if (selType !== 'unit' && selType !== 'model') continue;

      const rawName = String(sel['@_name'] ?? '').trim();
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
    name: rosterName,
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
  const clean = code.trim().replace(/^TAU11E:/i, '');
  const bin = atob(clean);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  const json = new TextDecoder().decode(bytes);
  const parsed = JSON.parse(json) as ArmyRoster;
  if (!parsed || !Array.isArray(parsed.units)) {
    throw new Error('無效的軍表分享碼格式');
  }
  return parsed;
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
    const synth = synthesizeUnitForFaction(faction.factionId, ds, ru.selectedDrones);
    const extras = [
      ru.isWarlord ? '♛ 戰帥' : '',
      enh ? `強化：${enh.nameZh ?? enh.nameEn} (+${enh.points})` : '',
      p && p.repetitionTax > 0 ? `累進稅 +${p.repetitionTax}` : '',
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

export function openPrintableUnitCards(
  roster: ArmyRoster,
  faction: FactionBaselineData,
  layout: 'a4' | 'poker'
): void {
  const summary = evaluateRoster(roster, faction);
  const unitMap = new Map<string, UnitDatasheet>(faction.units.map((u) => [u.id, u]));
  const cardWidth = layout === 'poker' ? '63mm' : '185mm';

  const htmlCards = roster.units
    .map((ru) => {
      const u = unitMap.get(ru.unitId);
      if (!u) return '';
      const synth = synthesizeUnitForFaction(faction.factionId, u, ru.selectedDrones);
      const pts = summary.unitPricing[ru.instanceId]?.totalPoints ?? 0;
      return `
        <div class="card">
          <div class="head">
            <div>
              <div class="zh">${u.nameZh ?? u.nameEn} ${ru.isWarlord ? '♛' : ''}</div>
              <div class="en">${u.nameEn} · ×${ru.modelCount}</div>
            </div>
            <div class="pts">${pts} PTS</div>
          </div>
          <div class="stats">
            <div><span>M</span><b>${u.stats.m}</b></div>
            <div><span>T</span><b>${u.stats.t}</b></div>
            <div><span>Sv</span><b>${u.stats.sv}</b></div>
            <div><span>InSv</span><b>${u.stats.invuln ?? '-'}</b></div>
            <div><span>W</span><b>${synth.effectiveWounds}</b></div>
            <div><span>Ld</span><b>${u.stats.ld}</b></div>
            <div><span>OC</span><b>${u.stats.oc}</b></div>
          </div>
          ${synth.droneSummaryTags.length ? `<div class="drone">無人機：${synth.droneSummaryTags.join(' / ')}</div>` : ''}
          <table>
            <thead><tr><th>武器</th><th>射程</th><th>A</th><th>BS/WS</th><th>S</th><th>AP</th><th>D</th></tr></thead>
            <tbody>
              ${[...synth.mergedRangedWeapons, ...u.meleeWeapons]
                .map(
                  (w) =>
                    `<tr><td><b>${w.nameZh ?? w.nameEn}</b>${w.keywords.length ? `<br/><small>[${w.keywords.join(', ')}]</small>` : ''}</td><td>${w.range}</td><td>${w.attacks}</td><td>${w.skill}</td><td>${w.strength}</td><td>${w.ap}</td><td>${w.damage}</td></tr>`
                )
                .join('')}
            </tbody>
          </table>
          <div class="abs">${u.abilities.map((a) => `<div><b>${a.nameEn}：</b>${a.textZh ?? a.textEn}</div>`).join('')}</div>
          <div class="kw">${synth.effectiveKeywords.join(' · ')}</div>
        </div>`;
    })
    .join('');

  const win = window.open('', '_blank', 'width=960,height=800');
  if (!win) return;
  win.document.write(`<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8" />
    <title>${roster.name} - 單位卡列印 (${layout === 'poker' ? '撲克尺寸 63×88mm' : 'A4'})</title>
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
      @media print { .no-print { display: none; } }
    </style></head><body>
    <div class="no-print" style="margin-bottom:10px;"><button onclick="window.print()">列印 / 另存 PDF</button></div>
    <div class="grid">${htmlCards}</div></body></html>`);
  win.document.close();
}
