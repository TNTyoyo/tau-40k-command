import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

test('Batch 3 (3.1): UnitStatNameplate Chinese labels & tap explanation, detachment flavor, and novice subtraction', () => {
  const plateSrc = fs.readFileSync(
    path.resolve('src/components/common/UnitStatNameplate.tsx'),
    'utf8'
  );
  assert.ok(plateSrc.includes("shortZh: '移動'"));
  assert.ok(plateSrc.includes("shortZh: '特保'"));
  assert.ok(plateSrc.includes('4++'));
  assert.ok(plateSrc.includes('stat-explain-'));

  const unitCardSrc = fs.readFileSync(
    path.resolve('src/components/Builder/UnitConfigCard.tsx'),
    'utf8'
  );
  assert.ok(unitCardSrc.includes("noviceMode ? 'A攻擊' : 'A'"));
  assert.ok(unitCardSrc.includes("noviceMode ? 'D傷害' : 'D'"));

  const builderSrc = fs.readFileSync(
    path.resolve('src/components/Builder/BuilderPage.tsx'),
    'utf8'
  );
  assert.ok(builderSrc.includes('det-plain-impact-'));
  assert.ok(builderSrc.includes('!noviceMode && nextTax > 0'));
  assert.ok(builderSrc.includes('min-w-[230px]'));
});

test('Batch 3 (3.2): DD6 typo fix, top toast, modal Escape listeners, dark scrollbar, wizard mobileShort & copy cleanup', () => {
  const toolsSrc = fs.readFileSync(path.resolve('src/components/Tools/ToolsPage.tsx'), 'utf8');
  assert.equal(toolsSrc.includes('/ D{item.weapon.damage}'), false, 'ToolsPage must not render DD6');
  assert.ok(toolsSrc.includes('/ 傷害 {item.weapon.damage}'));

  const toastSrc = fs.readFileSync(path.resolve('src/components/common/GlobalToast.tsx'), 'utf8');
  assert.ok(toastSrc.includes('top-16'));
  assert.equal(toastSrc.includes('bottom-24'), false);

  const wizardSrc = fs.readFileSync(
    path.resolve('src/components/SetupWizard/SetupWizardPage.tsx'),
    'utf8'
  );
  assert.ok(wizardSrc.includes("mobileShort: '軍表'"));
  assert.ok(wizardSrc.includes("mobileShort: '先手'"));

  const tauJson = fs.readFileSync(path.resolve('src/factions/tau/tau_11e.json'), 'utf8');
  assert.equal(tauJson.includes('（Wahapedia 核對）'), false);

  const glossaryJson = fs.readFileSync(path.resolve('src/data/glossary.json'), 'utf8');
  assert.equal(glossaryJson.includes('"[BLAST"'), false, 'glossary must not split [BLAST bracket');

  const refListsSrc = fs.readFileSync(
    path.resolve('src/components/Meta/ReferenceListsSection.tsx'),
    'utf8'
  );
  assert.equal(refListsSrc.includes('手動整理'), false);

  const winrateSrc = fs.readFileSync(
    path.resolve('src/components/Meta/WinrateSection.tsx'),
    'utf8'
  );
  assert.equal(winrateSrc.includes('手動維護單一 JSON'), false);

  const provSrc = fs.readFileSync(
    path.resolve('src/components/common/ProvenanceBadge.tsx'),
    'utf8'
  );
  assert.equal(provSrc.includes('待確認：'), false);

  // All key modals must listen for Escape
  for (const modalPath of [
    'src/components/BattleHUD/MissionMapModal.tsx',
    'src/components/BattleHUD/OpponentUnitsDrawer.tsx',
    'src/components/BattleHUD/DiceStepCoachSheet.tsx',
    'src/components/Meta/RosterCompareModal.tsx',
    'src/components/BattleHUD/BattleHudPage.tsx',
    'src/components/Scoreboard/ScoreboardPage.tsx',
  ]) {
    const src = fs.readFileSync(path.resolve(modalPath), 'utf8');
    assert.ok(src.includes("'Escape'"), `${modalPath} must handle Escape key`);
  }

  const cssSrc = fs.readFileSync(path.resolve('src/index.css'), 'utf8');
  assert.ok(cssSrc.includes('.dark-scrollbar'));
});
