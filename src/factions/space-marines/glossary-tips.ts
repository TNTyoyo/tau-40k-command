/**
 * Space Marines-specific practical tips injected into Glossary entries when viewing Space Marines
 * (and automatically inherited by child Chapters via `extends: 'space-marines'`).
 */
export const SPACE_MARINES_GLOSSARY_TIPS: Record<string, string> = {
  'deep-strike':
    '終結者、攔截者、跳躍背包單位與空降倉均具深打；滲透者小隊 (Infiltrators) 則擁有 12" 防深打干擾圈！',
  infiltrators:
    '滲透者小隊、偵察兵小隊與殲滅者可以搶先擺在離敵方部署區和敵軍都超過 8" 的地方，提早卡住中場掩體與反深打空間。',
  scouts:
    '偵察兵小隊、侵襲者小隊與無敵者戰術機甲皆具備開戰前免費斥候移動，搶攻開局主動權。',
  'lethal-hits':
    '副官 (Lieutenant) 與生物藥劑師 (Apothecary Biologis) 均為 11 版支援角色，可直接替帶領小隊提供 [致命命中]！',
  'fights-first':
    '審判官 (Judiciar) 在 11 版已改為支援角色，可與連長同時附掛於劍衛老兵並賦予全隊 [先攻]！',
  'sustained-hits':
    '終結者智庫館長可賦予終結者全隊 [連擊 1]；鐵拳特遣隊讓剛下車的步兵集火運輸車標記目標時也獲 [連擊 1]。',
  lance:
    '短劍特遣隊「天使之力 (1 CP)」與突擊兄弟會「基因鑄力 (1 CP)」皆可替星際戰士近戰單位瞬間加上 [長槍]（衝鋒致傷 +1）。',
  terminator:
    '星際戰士終結者在蘭德爾襲擊者／斥力運輸車中每模佔 2 格，且無法搭乘脈衝星運輸車 (Impulsor) 或犀牛運兵車！',
  psyker:
    '11 版星際戰士智庫館長採用「智庫靈能等級 (Librarius Level 1–3)」，每戰輪可施展總等級不超過其靈能等級的異能。',
};
