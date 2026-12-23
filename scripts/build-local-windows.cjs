const path = require('path');
const fs = require('fs');
const { createRequire } = require('module');
const root = path.resolve(__dirname, '..');
const appDir = path.join(root, 'packages/bruno-electron');
const localRequire = createRequire(path.join(appDir, 'package.json'));
const fse = localRequire('fs-extra');
(async () => {
  const frontend = path.join(root, 'packages/bruno-app/dist');
  if (!fs.existsSync(path.join(frontend, 'index.html'))) throw new Error('Missing frontend build');
  const web = path.join(appDir, 'web');
  await fse.copy(frontend, web);
  for (const name of await fs.promises.readdir(web)) {
    if (name.endsWith('.html')) {
      const file = path.join(web, name);
      await fs.promises.writeFile(file, (await fs.promises.readFile(file, 'utf8')).replace(/\/static/g, './static'));
    }
  }
  const cssDir = path.join(web, 'static/css');
  if (fs.existsSync(cssDir)) for (const name of await fs.promises.readdir(cssDir)) {
    if (name.endsWith('.css')) {
      const file = path.join(cssDir, name);
      await fs.promises.writeFile(file, (await fs.promises.readFile(file, 'utf8')).replace(/\/static\/font/g, '../../static/font'));
    }
  }
  const { build, Platform, Arch } = localRequire('electron-builder');
  const config = localRequire(path.join(appDir, 'electron-builder-config.js'));
  process.env.CSC_IDENTITY_AUTO_DISCOVERY = 'false';
  await build({
    projectDir: appDir,
    targets: Platform.WINDOWS.createTarget(['dir'], Arch.x64),
    config: {
      ...config,
      afterSign: null,
      win: { ...config.win, signAndEditExecutable: false },
      directories: { ...config.directories, output: 'out-local' },
      files: ['**/*', '!out{,/**/*}', '!out-local{,/**/*}']
    }
  });
  // Embed the custom icon without invoking signing or extracting the macOS tools.
  const cache = path.join(process.env.LOCALAPPDATA || '', 'electron-builder/Cache/winCodeSign');
  const candidates = process.env.RCEDIT_PATH ? [process.env.RCEDIT_PATH] : [];
  if (fs.existsSync(cache)) for (const entry of fs.readdirSync(cache, { withFileTypes: true })) {
    if (entry.isDirectory()) candidates.push(path.join(cache, entry.name, 'rcedit-x64.exe'));
  }
  const rcedit = candidates.find(file => fs.existsSync(file));
  if (!rcedit) throw new Error('rcedit-x64.exe not found. Set RCEDIT_PATH to the Windows rcedit executable.');
  const result = require('child_process').spawnSync(rcedit, [
    path.join(appDir, 'out-local/win-unpacked/Bruno.exe'),
    '--set-icon', path.join(appDir, 'resources/icons/win/custom.ico')
  ], { stdio: 'inherit', windowsHide: true });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error('Icon embedding failed: ' + result.status);
  console.log('Custom icon embedded.');
  console.log('Build ready: ' + path.join(appDir, 'out-local/win-unpacked/Bruno.exe'));
})().catch(error => { console.error(error); process.exit(1); });
