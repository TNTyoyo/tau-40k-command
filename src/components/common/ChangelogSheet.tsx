import React from 'react';
import { getReleasedChangelog } from '../../data/changelog.ts';
import { LookupSheet } from './UnitInfoSheet.tsx';

export const ChangelogSheet: React.FC<{ siteVersion: string; onClose: () => void }> = ({ siteVersion, onClose }) => (
  <LookupSheet title="更新紀錄" subtitle={`你現在用的是 ${siteVersion} 版`} testId="changelog" onClose={onClose}>
    <div className="space-y-5">
      {getReleasedChangelog().map((entry) => (
        <section key={entry.version} className="space-y-2">
          <h4 className="text-base font-black flex flex-wrap items-baseline gap-x-2">
            {entry.version}
            <span className="text-xs font-semibold text-[var(--text-muted)]">{entry.date}</span>
          </h4>
          <ul className="list-disc pl-5 space-y-1.5 text-sm leading-relaxed">
            {entry.highlights.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  </LookupSheet>
);
