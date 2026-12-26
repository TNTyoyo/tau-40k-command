import type { GlossaryEntry } from '../types/schema.ts';
import { findGlossaryEntry, getGlossaryEntryById, GLOSSARY_ENTRIES } from './glossary-dict.ts';

export interface RuleToken {
  part: string;
  hit?: GlossaryEntry;
}

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function compile(entries: GlossaryEntry[]): RegExp {
  const terms = entries.flatMap((e) => e.terms).sort((a, b) => b.length - a.length);
  // "4++" is how players write an invulnerable save
  return new RegExp(`(\\d\\+\\+|${terms.map(escapeRegex).join('|')})`, 'gi');
}

const LINKED = GLOSSARY_ENTRIES.filter((e) => !e.searchOnly);
const BASICS = GLOSSARY_ENTRIES.filter((e) => e.searchOnly && e.id.startsWith('basic-'));
const MATCH = compile(LINKED);
const MATCH_WITH_BASICS = compile([...LINKED, ...BASICS]);

/** Weapon abilities whose Chinese name is an everyday word: only a link when written as an ability, e.g. [突擊]. */
const EVERYDAY_WORDS = new Set(['突擊', '重型', '精準', '洪流', '爆炸', '單發', '長槍', '過載']);

function isAbilityName(before: string, after: string): boolean {
  return /[[【]$/.test(before) || /^\s*[\]】]/.test(after) || /^\s*[[(（]?[A-Z]{3}/.test(after);
}

/** Splits rule text into plain parts and parts that open a glossary entry. */
export function tokenizeRuleText(
  text: string,
  options: { excludeId?: string; withBasics?: boolean } = {}
): RuleToken[] {
  if (!text) return [];
  const parts = text.split(options.withBasics ? MATCH_WITH_BASICS : MATCH);
  const seen = new Set<string>();
  return parts.map((part, i) => {
    if (i % 2 === 0) return { part };
    if (/^\d\+\+$/.test(part)) return linkOnce(part, getGlossaryEntryById('invulnerable-save'));
    if (EVERYDAY_WORDS.has(part) && !isAbilityName(parts[i - 1], parts.slice(i + 1).join(''))) return { part };
    return linkOnce(part, findGlossaryEntry(part) ?? (options.withBasics ? findBasic(part) : undefined));
  });

  function linkOnce(part: string, hit: GlossaryEntry | undefined): RuleToken {
    if (!hit || hit.id === options.excludeId) return { part };
    // Inside an explanation one link per word is enough
    if (options.withBasics && seen.has(hit.id)) return { part };
    seen.add(hit.id);
    return { part, hit };
  }
}

const findBasic = (part: string) =>
  BASICS.find((e) => e.terms.some((t) => t.toLowerCase() === part.toLowerCase()));
