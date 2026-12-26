import React, { useState } from 'react';
import { nameImportedRoster } from '../../core/ready-rosters.ts';
import { getFactionConfig } from '../../core/faction-registry.ts';
import {
  decodeRosterShareCode,
  encodeRosterShareCode,
  exportRosterMarkdown,
  exportRosterTTS,
  importRoszRoster,
  openPrintableUnitCards,
} from '../../core/rosz-parser.ts';
import { copyText } from '../../core/clipboard.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import type { ArmyRoster } from '../../types/schema.ts';
import { LookupSheet } from '../common/UnitInfoSheet.tsx';

const buttonClass =
  'min-h-[44px] px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] text-sm font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

/** Rename, import and export. Opened from the header tools menu so the builder itself stays clean. */
export const RosterManageSheet: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { roster, opponentRoster, setRoster, setOpponentRoster, updateRosterMeta, setActiveTab, showToast } =
    useAppStore();
  const [code, setCode] = useState('');
  const faction = getFactionConfig(roster.factionId).baseline;
  const empty = roster.units.length === 0;

  const copy = (text: string, message: string) =>
    void copyText(text).then((ok) => ok && showToast(message, 'success'));

  const withDecoded = (use: (decoded: ArmyRoster) => void) => {
    try {
      use(nameImportedRoster(decodeRosterShareCode(code)));
      setCode('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '軍表代碼無效', 'error', 8000);
    }
  };

  const importFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const result = importRoszRoster(file.name, await file.arrayBuffer(), faction);
      setRoster(result.roster);
      setActiveTab('builder');
      onClose();
      const missed = result.unmatchedNames.length;
      showToast(
        `已匯入 ${result.matchedCount} 個單位${missed ? `，${missed} 個認不出來：${result.unmatchedNames.slice(0, 3).join('、')}` : ''}`,
        missed ? 'warn' : 'success',
        5000
      );
    } catch (err) {
      showToast(`匯入失敗：${err instanceof Error ? err.message : '未知格式'}`, 'error');
    } finally {
      input.value = '';
    }
  };

  return (
    <LookupSheet title="軍表管理" subtitle="改名、匯入與匯出" testId="roster-manage-sheet" onClose={onClose}>
      <div className="space-y-5">
        <label className="block space-y-1.5">
          <span className="text-sm font-black">軍表名稱</span>
          <input
            type="text"
            data-testid="roster-name-input"
            value={roster.name}
            onChange={(e) => updateRosterMeta({ name: e.target.value })}
            className="tac-input w-full min-h-[44px] px-3 text-sm"
          />
        </label>

        <div className="space-y-2">
          <div className="text-sm font-black">軍表代碼</div>
          <button
            type="button"
            disabled={empty}
            onClick={() => copy(encodeRosterShareCode(roster), '已複製軍表代碼')}
            className={`${buttonClass} w-full`}
          >
            複製我的軍表代碼
          </button>
          <textarea
            value={code}
            onChange={(e) => setCode(e.target.value)}
            rows={3}
            placeholder="40K11E:..."
            aria-describedby="roster-code-note"
            aria-label="貼上軍表代碼"
            data-testid="roster-code-input"
            className="tac-input w-full px-3 py-2 text-sm font-mono-hud"
          />
          <p id="roster-code-note" data-testid="roster-code-note" className="text-xs leading-relaxed text-[var(--text-muted)]">
            只收本站的代碼（40K11E: 開頭），前後多了聊天文字也沒關係。別的工具匯出的文字讀不了；有 .rosz 檔的話，在下面「列印與其他格式」匯入。
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="import-as-mine"
              disabled={!code.trim()}
              onClick={() =>
                withDecoded((decoded) => {
                  setRoster(decoded);
                  setActiveTab('builder');
                  onClose();
                  showToast(`已載入「${decoded.name}」`, 'success');
                })
              }
              className={buttonClass}
            >
              當成我的軍表
            </button>
            <button
              type="button"
              data-testid="import-as-opponent"
              disabled={!code.trim()}
              onClick={() =>
                withDecoded((decoded) => {
                  setOpponentRoster(decoded);
                  showToast(`已載入對手軍表：${getFactionConfig(decoded.factionId).nameZh}`, 'success');
                })
              }
              className={buttonClass}
            >
              當成對手軍表
            </button>
          </div>
          {opponentRoster && (
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="min-w-0">
                對手軍表：{getFactionConfig(opponentRoster.factionId).nameZh}（{opponentRoster.units.length} 隊）
              </span>
              <button
                type="button"
                onClick={() => setOpponentRoster(null)}
                className="min-h-[44px] px-2 underline underline-offset-4 shrink-0 cursor-pointer"
              >
                清除
              </button>
            </div>
          )}
        </div>

        <details className="rounded-xl border border-[var(--border-main)]">
          <summary className="min-h-[44px] px-3 py-2.5 text-sm font-black cursor-pointer">列印與其他格式</summary>
          <div className="p-3 pt-0 grid grid-cols-2 gap-2">
            <button type="button" disabled={empty} onClick={() => openPrintableUnitCards(roster, faction, 'a4')} className={buttonClass}>
              列印 A4 單位卡
            </button>
            <button type="button" disabled={empty} onClick={() => openPrintableUnitCards(roster, faction, 'poker')} className={buttonClass}>
              列印撲克牌卡
            </button>
            <button
              type="button"
              disabled={empty}
              onClick={() => copy(exportRosterMarkdown(roster, faction), '已複製文字版軍表')}
              className={buttonClass}
            >
              複製文字版
            </button>
            <button
              type="button"
              disabled={empty}
              onClick={() => copy(exportRosterTTS(roster, faction), '已複製 TTS 格式')}
              className={buttonClass}
            >
              複製 TTS 格式
            </button>
            <label className={`${buttonClass} col-span-2 inline-flex items-center justify-center`}>
              匯入 .rosz 檔案
              <input type="file" accept=".ros,.rosz,.zip" onChange={importFile} className="sr-only" />
            </label>
          </div>
        </details>
      </div>
    </LookupSheet>
  );
};
