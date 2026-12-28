import React, { useEffect } from 'react';
import { useBackStep } from '../../core/use-back-step.ts';
import { ArrowLeftRight, X } from 'lucide-react';
import {
  TACTICAL_ROLE_META,
  type RosterComparisonResult,
} from '../../core/roster-role-classifier.ts';

interface RosterCompareModalProps {
  comparison: RosterComparisonResult;
  onClose: () => void;
  onLoadReference: () => void;
}

export const RosterCompareModal: React.FC<RosterCompareModalProps> = ({
  comparison,
  onClose,
  onLoadReference,
}) => {
  useBackStep(true, onClose);
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="與我的軍表比較"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-2xl max-h-[88vh] overflow-y-auto dark-scrollbar rounded-t-2xl sm:rounded-xl border border-[var(--accent-gold)] bg-[var(--bg-surface)] p-4 space-y-4"
      >
        <div className="flex items-start justify-between gap-2 border-b border-[var(--border-main)] pb-3">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="w-5 h-5 text-[var(--accent-gold)] shrink-0" />
            <div>
              <h3 className="text-sm sm:text-base font-black text-[var(--accent-gold)]">
                參考軍表 vs 我的軍表比較
              </h3>
              <div className="text-xs text-[var(--text-muted)]">
                同樣的分數，兩邊各花在哪裡
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉比較視窗"
            className="touch-btn p-1.5 rounded border border-[var(--border-main)] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Summary Header */}
        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="tac-inset p-3 border-[var(--accent-cyan)]/50 space-y-1">
            <div className="text-[11px] font-bold text-[var(--accent-cyan)]">參考軍表</div>
            <div className="font-black break-words">{comparison.refName}</div>
            <div className="font-mono-hud text-base font-black text-[var(--accent-gold)]">
              {comparison.refPoints} 分
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">
              {comparison.refDetachments.join(' + ') || '未選分遣隊'}
            </div>
          </div>
          <div className="tac-inset p-3 space-y-1">
            <div className="text-[11px] font-bold text-[var(--text-muted)]">我的軍表</div>
            <div className="font-black break-words">{comparison.myName}</div>
            <div className="font-mono-hud text-base font-black text-[var(--accent-emerald)]">
              {comparison.myPoints} 分
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">
              {comparison.myDetachments.join(' + ') || '未選分遣隊'}
            </div>
          </div>
        </div>

        {Math.abs(comparison.refPoints - comparison.myPoints) > 200 && (
          <p data-testid="compare-size-warning" className="rounded-xl border border-[var(--status-warn-border)] px-3 py-2 text-xs font-bold text-[var(--status-warn-text)]">
            兩份軍表差 {Math.abs(comparison.refPoints - comparison.myPoints)} 分，規模不同，下面的分數不能直接比。
          </p>
        )}

        {/* Role Allocation Diff */}
        <div className="space-y-2">
          <div className="text-xs font-black text-[var(--accent-cyan)]">
            分數花在哪一類部隊
          </div>
          <p className="text-[var(--text-muted)] text-xs leading-relaxed">
            每隊只算進它最主要的一類。寫 0 分，是指沒有專門做這件事的部隊，不是做不到。
          </p>
          <div className="space-y-2">
            {comparison.refRoles.orderedBuckets.map((refB) => {
              const myB = comparison.myRoles.buckets[refB.role];
              const diff = refB.points - myB.points;
              const meta = TACTICAL_ROLE_META[refB.role];
              return (
                <div key={refB.role} className="tac-inset p-2.5 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`font-black ${meta.colorClass}`}>{refB.labelZh}</span>
                    <span className="font-mono-hud font-bold">
                      參考 {refB.points} 分・我 {myB.points} 分
                      <span
                        className={`ml-1.5 ${
                          diff > 0
                            ? 'text-[var(--accent-cyan)]'
                            : diff < 0
                              ? 'text-amber-300'
                              : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {diff > 0 ? `參考多 ${diff}` : diff < 0 ? `我多 ${-diff}` : '一樣'}
                      </span>
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <div className="h-2 rounded bg-[var(--bg-surface)] overflow-hidden">
                      <div className={`h-full ${meta.barClass}`} style={{ width: `${refB.pct}%` }} />
                    </div>
                    <div className="h-2 rounded bg-[var(--bg-surface)] overflow-hidden">
                      <div
                        className={`h-full opacity-60 ${meta.barClass}`}
                        style={{ width: `${myB.pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Unit Diff Lists */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
          <div className="tac-inset p-2.5 space-y-1">
            <div className="font-black text-emerald-400">
              共同單位 ({comparison.sharedUnits.length})
            </div>
            {comparison.sharedUnits.length === 0 ? (
              <div className="text-[var(--text-muted)]">無重疊單位</div>
            ) : (
              comparison.sharedUnits.map((u) => (
                <div key={u.unitId} className="flex justify-between gap-1 text-[11px]">
                  <span className="min-w-0 break-words">{u.nameZh}</span>
                  <span className="font-mono-hud text-[var(--text-muted)] shrink-0">
                    {u.refCount} vs {u.myCount}
                  </span>
                </div>
              ))
            )}
          </div>

          <div className="tac-inset p-2.5 space-y-1">
            <div className="font-black text-[var(--accent-cyan)]">
              參考表獨有 ({comparison.onlyInRef.length})
            </div>
            {comparison.onlyInRef.length === 0 ? (
              <div className="text-[var(--text-muted)]">無</div>
            ) : (
              comparison.onlyInRef.map((u) => (
                <div key={u.unitId} className="flex justify-between gap-1 text-[11px]">
                  <span className="min-w-0 break-words">{u.nameZh}</span>
                  <span className="font-mono-hud text-[var(--accent-cyan)] shrink-0">×{u.count}</span>
                </div>
              ))
            )}
          </div>

          <div className="tac-inset p-2.5 space-y-1">
            <div className="font-black text-amber-300">
              我的軍表獨有 ({comparison.onlyInMine.length})
            </div>
            {comparison.onlyInMine.length === 0 ? (
              <div className="text-[var(--text-muted)]">無</div>
            ) : (
              comparison.onlyInMine.map((u) => (
                <div key={u.unitId} className="flex justify-between gap-1 text-[11px]">
                  <span className="min-w-0 break-words">{u.nameZh}</span>
                  <span className="font-mono-hud text-amber-300 shrink-0">×{u.count}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-[var(--border-main)]">
          <button
            type="button"
            onClick={onClose}
            className="touch-btn px-4 py-2 rounded border border-[var(--border-main)] text-xs font-bold cursor-pointer"
          >
            關閉
          </button>
          <button
            type="button"
            onClick={onLoadReference}
            className="touch-btn px-4 py-2 rounded bg-[var(--accent-gold)] text-[var(--bg-page)] font-black text-xs cursor-pointer"
          >
            改用這份參考軍表
          </button>
        </div>
      </div>
    </div>
  );
};
