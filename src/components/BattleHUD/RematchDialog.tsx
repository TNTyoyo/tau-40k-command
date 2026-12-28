import React, { useEffect } from 'react';
import { useBackStep } from '../../core/use-back-step.ts';
import { X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore.ts';
import type { ActiveBattleState } from '../../types/schema.ts';

/** "原軍表再戰一局": start again at once, or go through the setup wizard with the same army. */
export const RematchDialog: React.FC<{
  battle: ActiveBattleState;
  /** Opened from the end of a game: keep that game as a report first */
  saveReport: boolean;
  onClose: () => void;
}> = ({ battle, saveReport, onClose }) => {
  const { startRematch, archiveCurrentBattle, showToast } = useAppStore();

  useBackStep(true, onClose);
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const start = (mode: 'quick' | 'wizard') => {
    if (saveReport) archiveCurrentBattle();
    startRematch(mode);
    onClose();
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    showToast(
      `${saveReport ? '上一局已存成戰報。' : ''}${mode === 'quick' ? '新的一局開始' : '軍表和編組都帶過來了，重新設定這一局'}`,
      'success'
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="原軍表再戰一局"
      data-testid="rematch-dialog"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="tac-card w-full max-w-md p-5 space-y-4 border-[var(--faction-border)]">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-black">原軍表再戰一局</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉再戰視窗"
            className="w-[44px] h-[44px] -m-2 inline-flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-sm text-[var(--text-muted)] leading-relaxed">
          軍表、裝備和開局編組照舊，回合、CP、VP 和血量全部重來。
          {saveReport ? '這一局會先存成戰報。' : '目前這一局不會存成戰報。'}
        </p>
        <button
          type="button"
          data-testid="rematch-quick"
          onClick={() => start('quick')}
          className="w-full min-h-[52px] px-4 py-2 rounded-xl gd-lit gd-cta bg-[var(--faction-primary)] text-[var(--faction-on-primary)] text-sm font-black cursor-pointer hover:brightness-110 transition"
        >
          沿用原設定立即開打
          <span className="block text-xs font-bold opacity-85">對手、任務、地圖和先手都一樣</span>
        </button>
        {!battle.isPracticePresetBattle && (
          <button
            type="button"
            data-testid="rematch-wizard"
            onClick={() => start('wizard')}
            className="w-full min-h-[52px] px-4 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] text-sm font-black cursor-pointer hover:border-[var(--faction-primary)] transition"
          >
            重新執行 11E 開戰精靈
            <span className="block text-xs font-bold text-[var(--text-muted)]">重選對手、方針、任務和先手</span>
          </button>
        )}
      </div>
    </div>
  );
};
