import React from 'react';
import type { PhaseId } from '../../types/schema.ts';

/** 11E Core Rules 03.04, 09.06, 11.02–11.04, 05.03–05.04, 14.01–14.03, in plain words. */
const BASICS: Partial<Record<PhaseId, string[]>> = {
  movement: [
    '每隊最多走 M 那麼遠，從模型底座邊緣量起。',
    '突進：先擲 1D6 加到 M 上，但這回合不能衝鋒、不能做動作，也只有突擊 (Assault) 武器能射擊。',
    '據點：模型碰到那塊地形區就算數。每個階段結束時，OC 總和比較高的一方控制，平手就沒人控制。',
  ],
  charge: [
    '離敵人 12" 內才能宣告衝鋒。擲 2D6（兩顆相加），就是最多能衝的距離。',
    '衝鋒後要貼到目標：水平 2"、垂直 5" 內（接戰範圍）。距離不夠就留在原地。',
  ],
  fight: [
    '有先攻的單位先打，之後雙方輪流各選一隊。被打中時擲豁免，AP 會讓護甲變差，無敵豁免不受影響；近戰沒有掩體。',
    '記分：這個回合結束時，打開上方計分板，照自己的主要任務和次要任務條件加分。',
  ],
};

/** The checklist skips the basics; this keeps them one tap away. */
export const ClassicPhaseBasics: React.FC<{ phase: PhaseId }> = ({ phase }) => {
  const lines = BASICS[phase];
  if (!lines) return null;
  return (
    <details
      data-testid="classic-phase-basics"
      className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)]"
    >
      <summary className="min-h-[44px] px-3 py-2.5 text-sm font-bold cursor-pointer">忘記基本規則？點開看</summary>
      <ul className="px-3 pb-3 space-y-1.5 text-xs leading-relaxed">
        {lines.map((line) => (
          <li key={line}>• {line}</li>
        ))}
      </ul>
    </details>
  );
};
