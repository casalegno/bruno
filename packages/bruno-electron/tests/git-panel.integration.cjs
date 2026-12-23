const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { execFileSync } = require('node:child_process');
const { inspectRepository, getRepositoryStatus, getRepositoryDiff, runRepositoryAction } = require('../src/utils/git-panel');

const git = (cwd, ...args) => execFileSync('git', args, {
  cwd,
  windowsHide: true,
  encoding: 'utf8',
  env: { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: process.platform === 'win32' ? 'NUL' : '/dev/null', GIT_TERMINAL_PROMPT: '0' }
}).trim();

const fixture = async (t) => {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), 'bruno-git-panel-'));
  // Only remove this test's newly created directory.
  t.after(() => fs.rm(base, { recursive: true, force: true }));
  const root = path.join(base, 'workspace');
  await fs.mkdir(root);
  git(root, 'init', '-b', 'main');
  git(root, 'config', 'user.email', 'git-panel-test@example.invalid');
  git(root, 'config', 'user.name', 'Git panel test');
  git(root, 'config', 'commit.gpgsign', 'false');
  git(root, 'config', 'core.autocrlf', 'false');
  return { base, root };
};

const seed = async (root) => {
  await fs.writeFile(path.join(root, 'request.bru'), 'original\n');
  git(root, 'add', '.');
  git(root, 'commit', '-m', 'Initial');
};

test('workspace owns its repo; inherited collection has no independent repository; nested repo does', async (t) => {
  const { base, root } = await fixture(t);
  const inherited = path.join(root, 'collections', 'inherited');
  await fs.mkdir(inherited, { recursive: true });
  assert.equal((await inspectRepository(root)).ownsRepository, true);
  const child = await inspectRepository(inherited);
  assert.equal(child.ownsRepository, false);
  assert.equal(child.root, await fs.realpath(root));
  const own = path.join(root, 'collections', 'independent');
  await fs.mkdir(own);
  git(own, 'init', '-b', 'main');
  assert.equal((await inspectRepository(own)).ownsRepository, true);
  await assert.rejects(runRepositoryAction(inherited, 'stage', { file: 'request.bru' }), /does not own/);
  assert.equal((await inspectRepository(base)).root, null);
});

test('worktree .git file is recognized as its own repository', async (t) => {
  const { base, root } = await fixture(t);
  await seed(root);
  const worktree = path.join(base, 'worktree');
  git(root, 'worktree', 'add', '-b', 'worktree-test', worktree);
  assert.equal((await fs.stat(path.join(worktree, '.git'))).isFile(), true);
  assert.equal((await inspectRepository(worktree)).ownsRepository, true);
});

test('stage and unstage on an unborn branch preserve the new file', async (t) => {
  const { root } = await fixture(t);
  await fs.writeFile(path.join(root, 'new.bru'), 'new request\n');
  assert.match(await getRepositoryDiff(root, 'new.bru', false), /new request/);
  await runRepositoryAction(root, 'stage', { file: 'new.bru' });
  assert.equal((await getRepositoryStatus(root)).files[0].index, 'A');
  await runRepositoryAction(root, 'unstage', { file: 'new.bru' });
  assert.equal((await getRepositoryStatus(root)).files[0].index, '?');
  assert.equal(await fs.readFile(path.join(root, 'new.bru'), 'utf8'), 'new request\n');
});

test('staged and working diffs stay separate; commits include only staged changes', async (t) => {
  const { root } = await fixture(t);
  await seed(root);
  await fs.writeFile(path.join(root, 'request.bru'), 'staged version\n');
  await runRepositoryAction(root, 'stage', { file: 'request.bru' });
  await fs.writeFile(path.join(root, 'request.bru'), 'working version\n');
  const status = await getRepositoryStatus(root);
  assert.equal(status.files[0].index, 'M');
  assert.equal(status.files[0].working, 'M');
  assert.match(await getRepositoryDiff(root, 'request.bru', true), /\+staged version/);
  assert.match(await getRepositoryDiff(root, 'request.bru', false), /\+working version/);
  await assert.rejects(runRepositoryAction(root, 'commit', { message: '  ' }), /message/);
  await runRepositoryAction(root, 'commit', { message: 'Save staged version' });
  assert.equal(git(root, 'show', 'HEAD:request.bru'), 'staged version');
  assert.equal(await fs.readFile(path.join(root, 'request.bru'), 'utf8'), 'working version\n');
});

test('deleted files can be staged and unstaged without restoring the working copy', async (t) => {
  const { root } = await fixture(t);
  await seed(root);
  await fs.unlink(path.join(root, 'request.bru'));
  await runRepositoryAction(root, 'stage', { file: 'request.bru' });
  assert.equal((await getRepositoryStatus(root)).files[0].index, 'D');
  await runRepositoryAction(root, 'unstage', { file: 'request.bru' });
  assert.equal((await getRepositoryStatus(root)).files[0].working, 'D');
  await assert.rejects(fs.stat(path.join(root, 'request.bru')), { code: 'ENOENT' });
  await assert.rejects(runRepositoryAction(root, 'stage', { file: '../other.bru' }), /Refresh/);
  await assert.rejects(runRepositoryAction(root, 'discard', {}), /Unsupported/);
});

test('renamed files can be previewed and fully unstaged', async (t) => {
  const { root } = await fixture(t);
  await seed(root);
  git(root, 'mv', 'request.bru', 'renamed.bru');
  const file = (await getRepositoryStatus(root)).files.find((entry) => entry.path === 'renamed.bru');
  assert.equal(file.from, 'request.bru');
  assert.match(await getRepositoryDiff(root, 'renamed.bru', true), /rename/);
  await runRepositoryAction(root, 'unstage', { file: 'renamed.bru' });
  assert.equal(git(root, 'diff', '--cached'), '');
});

test('fetch, push and pull use a local remote and preserve compatible local changes', async (t) => {
  const { base, root } = await fixture(t);
  await seed(root);
  const remote = path.join(base, 'remote.git');
  git(base, 'init', '--bare', remote);
  git(root, 'remote', 'add', 'origin', remote);
  await runRepositoryAction(root, 'push', { remote: 'origin' });
  assert.equal((await getRepositoryStatus(root)).tracking, 'origin/main');
  const peer = path.join(base, 'peer');
  git(base, 'clone', '--branch', 'main', remote, peer);
  git(peer, 'config', 'user.email', 'peer@example.invalid');
  git(peer, 'config', 'user.name', 'Peer');
  git(peer, 'config', 'commit.gpgsign', 'false');
  await fs.writeFile(path.join(peer, 'peer.bru'), 'peer\n');
  git(peer, 'add', '.');
  git(peer, 'commit', '-m', 'Peer update');
  git(peer, 'push');
  await runRepositoryAction(root, 'fetch', { remote: 'origin' });
  assert.equal((await getRepositoryStatus(root)).behind, 1);
  await runRepositoryAction(root, 'pull', { remote: 'origin' });
  assert.equal(await fs.readFile(path.join(root, 'peer.bru'), 'utf8'), 'peer\n');
  await fs.writeFile(path.join(root, 'request.bru'), 'unsaved in Git\n');
  await runRepositoryAction(root, 'pull', { remote: 'origin' });
  assert.equal(await fs.readFile(path.join(root, 'request.bru'), 'utf8'), 'unsaved in Git\n');
  await assert.rejects(runRepositoryAction(root, 'push', { remote: 'unconfigured' }), /configured remote/);
});

test('branch checkout requires a clean working tree', async (t) => {
  const { root } = await fixture(t);
  await seed(root);
  git(root, 'branch', 'feature');
  await fs.writeFile(path.join(root, 'request.bru'), 'local\n');
  await assert.rejects(runRepositoryAction(root, 'checkout', { branch: 'feature' }), /local changes/);
  await runRepositoryAction(root, 'stage', { file: 'request.bru' });
  await runRepositoryAction(root, 'commit', { message: 'Local' });
  await runRepositoryAction(root, 'checkout', { branch: 'feature' });
  assert.equal((await getRepositoryStatus(root)).branch, 'feature');
});


test('Push merges remote commits before publishing local commits; Pull does not publish', async (t) => {
  const { base, root } = await fixture(t);
  await seed(root);
  const remote = path.join(base, 'remote.git');
  git(base, 'init', '--bare', remote);
  git(root, 'remote', 'add', 'origin', remote);
  await runRepositoryAction(root, 'push', { remote: 'origin' });
  const peer = path.join(base, 'peer');
  git(base, 'clone', '--branch', 'main', remote, peer);
  git(peer, 'config', 'user.email', 'peer@example.invalid');
  git(peer, 'config', 'user.name', 'Peer');
  git(peer, 'config', 'commit.gpgsign', 'false');
  await fs.writeFile(path.join(root, 'local.bru'), 'local\n');
  git(root, 'add', '.');
  git(root, 'commit', '-m', 'Local update');
  await fs.writeFile(path.join(peer, 'peer.bru'), 'peer\n');
  git(peer, 'add', '.');
  git(peer, 'commit', '-m', 'Peer update');
  git(peer, 'push');
  await runRepositoryAction(root, 'push', { remote: 'origin' });
  assert.equal(await fs.readFile(path.join(root, 'peer.bru'), 'utf8'), 'peer\n');
  assert.equal(git(remote, 'show', 'main:local.bru'), 'local');
  assert.equal(git(remote, 'show', 'main:peer.bru'), 'peer');
  const remoteHead = git(remote, 'rev-parse', 'main');
  await fs.writeFile(path.join(root, 'private.bru'), 'not published by pull\n');
  git(root, 'add', '.');
  git(root, 'commit', '-m', 'Local only');
  await runRepositoryAction(root, 'pull', { remote: 'origin' });
  assert.equal(git(remote, 'rev-parse', 'main'), remoteHead);
});

test('Push stops on a conflicting pull and leaves the remote unchanged', async (t) => {
  const { base, root } = await fixture(t);
  await seed(root);
  const remote = path.join(base, 'remote.git');
  git(base, 'init', '--bare', remote);
  git(root, 'remote', 'add', 'origin', remote);
  await runRepositoryAction(root, 'push', { remote: 'origin' });
  const peer = path.join(base, 'peer');
  git(base, 'clone', '--branch', 'main', remote, peer);
  git(peer, 'config', 'user.email', 'peer@example.invalid');
  git(peer, 'config', 'user.name', 'Peer');
  git(peer, 'config', 'commit.gpgsign', 'false');
  await fs.writeFile(path.join(root, 'request.bru'), 'local conflict\n');
  git(root, 'add', '.');
  git(root, 'commit', '-m', 'Local conflicting update');
  await fs.writeFile(path.join(peer, 'request.bru'), 'remote conflict\n');
  git(peer, 'add', '.');
  git(peer, 'commit', '-m', 'Remote conflicting update');
  git(peer, 'push');
  const remoteHead = git(remote, 'rev-parse', 'main');
  await assert.rejects(runRepositoryAction(root, 'push', { remote: 'origin' }));
  assert.equal(git(remote, 'rev-parse', 'main'), remoteHead);
  assert.equal((await getRepositoryStatus(root)).files.some((file) => file.conflict), true);
});


test('Git operation output includes real command output for the panel log', async (t) => {
  const { root } = await fixture(t);
  await fs.writeFile(path.join(root, 'logged.bru'), 'log test\n');
  const output = [];
  await runRepositoryAction(root, 'stage', { file: 'logged.bru' }, (text) => output.push(text));
  await runRepositoryAction(root, 'commit', { message: 'Logged commit' }, (text) => output.push(text));
  assert.match(output.join(''), /Logged commit/);
  assert.match(output.join(''), /logged.bru/);
});
