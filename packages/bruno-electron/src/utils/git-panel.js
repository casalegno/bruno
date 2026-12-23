const fs = require('fs');
const path = require('path');
const simpleGit = require('simple-git');

const pending = new Set();
const gitAt = (folder) => simpleGit({ baseDir: folder, timeout: { block: 60000 } });

/** Detect repository roots through Git, including worktrees and submodules. */
const inspectRepository = async (folder) => {
  if (!folder) return { root: null, ownsRepository: false };
  if (typeof folder !== 'string' || !path.isAbsolute(folder)) throw new Error('An absolute folder path is required.');
  const resolved = await fs.promises.realpath(folder);
  try {
    const root = await fs.promises.realpath((await gitAt(resolved).revparse(['--show-toplevel'])).trim());
    return { root, ownsRepository: path.relative(root, resolved) === '' };
  } catch (error) {
    if (/not a git repository|must be run in a work tree/i.test(error.message)) return { root: null, ownsRepository: false };
    throw error;
  }
};

const ownRepository = async (folder) => {
  const info = await inspectRepository(folder);
  if (!info.ownsRepository) throw new Error('This folder does not own a Git repository. Open its repository workspace instead.');
  return info.root;
};

const getRepositoryStatus = async (folder) => {
  const root = await ownRepository(folder);
  const git = gitAt(root);
  const [status, remotes, branches] = await Promise.all([git.status(), git.getRemotes(), git.branchLocal()]);
  const files = status.files.map((file) => ({
    path: file.path,
    from: file.from || null,
    index: file.index,
    working: file.working_dir,
    conflict: status.conflicted.includes(file.path)
  }));
  return {
    root,
    branch: status.current,
    detached: status.detached,
    tracking: status.tracking,
    ahead: status.ahead,
    behind: status.behind,
    remotes: remotes.map((remote) => remote.name),
    branches: branches.all,
    files
  };
};

const changedFile = (status, filename) => {
  const file = status.files.find((entry) => entry.path === filename);
  if (!file) throw new Error('The selected file has changed. Refresh the repository status.');
  return file;
};

// Every pathspec is literal: filenames containing ':' or '*' must not select other files.
const literalGit = (git, args) => git.raw(['--literal-pathspecs', ...args]);

const getRepositoryDiff = async (folder, filename, staged) => {
  const status = await getRepositoryStatus(folder);
  const file = changedFile(status, filename);
  const git = gitAt(status.root);
  if (file.index === '?' && !staged) {
    const fullPath = path.resolve(status.root, file.path);
    if (path.relative(status.root, fullPath).startsWith('..')) throw new Error('Invalid file path.');
    const stat = await fs.promises.lstat(fullPath);
    if (stat.isSymbolicLink()) return `Symbolic link: ${await fs.promises.readlink(fullPath)}`;
    if (!stat.isFile() || stat.size > 1024 * 1024) return 'Preview unavailable: directory or file larger than 1 MB.';
    const content = await fs.promises.readFile(fullPath);
    if (content.includes(0)) return 'Binary file: preview unavailable.';
    return `New file: ${file.path}\n\n${content.toString('utf8')}`;
  }
  const paths = file.from ? [file.from, file.path] : [file.path];
  const diff = await literalGit(git, ['diff', '--no-ext-diff', '--no-textconv', ...(staged ? ['--cached'] : []), '--', ...paths]);
  return diff.length > 1024 * 1024 ? `${diff.slice(0, 1024 * 1024)}\n[Preview truncated]` : diff;
};

/** Mutate only the selected repository; never discard, force-push or auto-stage. */
const runRepositoryAction = async (folder, action, options = {}, onOutput = () => {}) => {
  const root = await ownRepository(folder);
  if (pending.has(root)) throw new Error('Another Git operation is already running for this repository.');
  pending.add(root);
  try {
    const status = await getRepositoryStatus(root);
    const git = gitAt(root);
    git.outputHandler((command, stdout, stderr) => {
      stdout.on('data', (data) => onOutput(data.toString()));
      stderr.on('data', (data) => onOutput(data.toString()));
    });
    if (action === 'stage' || action === 'unstage') {
      const file = changedFile(status, options.file);
      const paths = file.from ? [file.from, file.path] : [file.path];
      if (action === 'stage') return await literalGit(git, ['add', '--', ...paths]);
      let hasHead = true;
      try { await git.revparse(['--verify', 'HEAD']); } catch { hasHead = false; }
      return await literalGit(git, hasHead ? ['reset', 'HEAD', '--', ...paths] : ['rm', '--cached', '-f', '--', ...paths]);
    }
    if (action === 'commit') {
      if (typeof options.message !== 'string' || !options.message.trim()) throw new Error('Enter a commit message.');
      if (status.files.some((file) => file.conflict)) throw new Error('Resolve conflicts before committing.');
      if (!status.files.some((file) => ![' ', '?'].includes(file.index))) throw new Error('No staged changes to commit.');
      return await git.commit(options.message.trim());
    }
    if (action === 'checkout') {
      if (!status.branches.includes(options.branch)) throw new Error('Select an existing local branch.');
      if (status.files.length) throw new Error('Commit or move local changes before switching branches.');
      return await git.checkout(options.branch);
    }
    if (!['fetch', 'pull', 'push'].includes(action)) throw new Error('Unsupported Git operation.');
    const remote = options.remote;
    if (!status.remotes.includes(remote)) throw new Error('Select a configured remote.');
    if (action === 'fetch') return await git.fetch(remote);
    if (status.detached || !status.branch) throw new Error('Check out a branch before pulling or pushing.');
    if (status.files.some((file) => file.conflict)) throw new Error('Resolve conflicts before pulling or pushing.');
    const prefix = `${remote}/`;
    const branch = status.tracking?.startsWith(prefix) ? status.tracking.slice(prefix.length) : status.branch;
    // Pull alone synchronizes; Push must synchronize successfully before publishing.
    // Let Git decide whether local changes are compatible with the merge.
    try {
      onOutput(`$ git pull ${remote} ${branch} --no-rebase --no-edit\n`);
      await git.pull(remote, branch, ['--no-rebase', '--no-edit']);
    } catch (error) {
      // A new remote branch has no history to pull on its first push.
      if (action !== 'push' || !/couldn't find remote ref/i.test(error.message)) throw error;
      const heads = await git.listRemote(['--heads', remote, `refs/heads/${branch}`]);
      if (heads.trim()) throw error;
    }
    if (action === 'pull') return;

    onOutput(`$ git push ${remote} HEAD:refs/heads/${branch}\n`);
    return await git.raw(['push', ...(!status.tracking ? ['--set-upstream'] : []), remote, `HEAD:refs/heads/${branch}`]);
  } finally {
    pending.delete(root);
  }
};

module.exports = { inspectRepository, getRepositoryStatus, getRepositoryDiff, runRepositoryAction };
