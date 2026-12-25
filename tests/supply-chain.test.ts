import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

/**
 * 供應鏈守門：推上 main 前 CI 會跑這些檢查，不通過就不會部署。
 * 要改清單時，先照 .claude/agents/site-maintainer.md 查證，並取得使用者同意。
 */
const APPROVED_PACKAGES = [
  'fast-xml-parser',
  'fflate',
  'lucide-react',
  'react',
  'react-dom',
  'zustand',
  '@tailwindcss/vite',
  '@types/node',
  '@types/react',
  '@types/react-dom',
  '@vitejs/plugin-react',
  'tailwindcss',
  'typescript',
  'vite',
];
const KNOWN_INSTALL_SCRIPTS = ['esbuild', 'fsevents'];

const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const lock = JSON.parse(fs.readFileSync('package-lock.json', 'utf8')) as {
  packages: Record<string, { resolved?: string; integrity?: string; inBundle?: boolean; link?: boolean; hasInstallScript?: boolean }>;
};

test('供應鏈：直接使用的套件都在核准清單內', () => {
  const used = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies, ...pkg.optionalDependencies });
  assert.deepEqual(used.sort(), [...APPROVED_PACKAGES].sort());
  assert.equal(pkg.overrides, undefined);
});

test('供應鏈：每個套件都來自 npm 官方庫並有內容指紋，沒有新的安裝腳本', () => {
  const problems: string[] = [];
  const scripts = new Set<string>();
  for (const [path, p] of Object.entries(lock.packages)) {
    if (!path) continue;
    const name = path.slice(path.lastIndexOf('node_modules/') + 'node_modules/'.length);
    if (p.hasInstallScript) scripts.add(name);
    if (p.inBundle) continue; // 隨上層套件一起打包，由上層的指紋保護
    if (p.link || !p.resolved?.startsWith('https://registry.npmjs.org/')) problems.push(`${name} 來源不明：${p.resolved}`);
    if (!p.integrity?.startsWith('sha512-')) problems.push(`${name} 沒有 sha512 指紋`);
  }
  assert.deepEqual(problems, []);
  assert.deepEqual([...scripts].sort(), KNOWN_INSTALL_SCRIPTS);
  assert.match(fs.readFileSync('.npmrc', 'utf8'), /^ignore-scripts=true$/m);
});

test('供應鏈：部署工具鎖定到提交編號，打包步驟拿不到部署身分', () => {
  for (const file of fs.readdirSync('.github/workflows')) {
    const yml = fs.readFileSync(`.github/workflows/${file}`, 'utf8');
    const uses = [...yml.matchAll(/uses:\s*(\S+)/g)].map((m) => m[1]);
    assert.ok(uses.length > 0);
    for (const u of uses) assert.match(u, /^actions\/[\w-]+@[0-9a-f]{40}$/, `${file} 沒有鎖定：${u}`);
    assert.doesNotMatch(yml, /pull_request_target|npm install|npx |curl |wget /);
    const beforeDeploy = yml.slice(0, yml.indexOf('\n  deploy:'));
    assert.doesNotMatch(beforeDeploy, /^\s*id-token:/m);
  }
});

test('供應鏈：網頁只載入自己的檔案', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  const csp = html.match(/content="(default-src[^"]+)"/)?.[1] ?? '';
  assert.match(csp, /default-src 'self'; script-src 'self';/);
  assert.match(csp, /connect-src 'self'/);
  assert.match(csp, /object-src 'none'/);
  assert.doesNotMatch(csp, /https?:|unsafe-eval|\*/);
  assert.doesNotMatch(html, /(?:src|href)="(?:https?:)?\/\//);
});
