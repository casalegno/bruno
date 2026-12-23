import React, { useEffect, useRef, useState } from 'react';
import Button from 'ui/Button';
import useRepositoryPanel from './useRepositoryPanel';
import StyledWrapper from './StyledWrapper';

const RepositoryPanel = ({ folder }) => {
  const { status, busy, error, log, preview, refresh, run, showDiff } = useRepositoryPanel(folder);
  const logRef = useRef(null);
  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [log]);
  const [message, setMessage] = useState('');
  const [selectedRemote, setSelectedRemote] = useState('');
  const remotes = status?.remotes || [];
  const remote = remotes.includes(selectedRemote) ? selectedRemote
    : remotes.find((name) => status?.tracking?.startsWith(`${name}/`)) || (remotes.includes('origin') ? 'origin' : remotes[0]) || '';
  const files = status?.files || [];
  const staged = files.filter((file) => ![' ', '?'].includes(file.index));
  const working = files.filter((file) => file.working !== ' ' || file.index === '?');
  const hasConflicts = files.some((file) => file.conflict);

  const commit = async (event) => {
    event.preventDefault();
    if (await run('commit', { message })) setMessage('');
  };

  const fileList = (label, entries, isStaged) => (
    <section className="mb-4" aria-label={label}>
      <h3 className="font-semibold mb-2">{label} ({entries.length})</h3>
      {!entries.length && <p className="git-muted">No files.</p>}
      {entries.map((file) => (
        <div className={`git-file flex items-center gap-2 py-2 ${file.index === '?' || file.index === 'A' ? 'git-file-new' : file.index === 'M' || file.working === 'M' ? 'git-file-modified' : ''}`} key={file.path}>
          <span className="font-mono" title={file.conflict ? 'Conflict' : 'Git status'}>{isStaged ? file.index : file.working}</span>
          <button
            type="button"
            className="git-file-name flex-1"
            disabled={busy}
            data-testid={`git-${isStaged ? 'staged' : 'working'}-file`}
            onClick={() => showDiff(file, isStaged)}
          >
            {file.from ? `${file.from} → ${file.path}` : file.path}{file.conflict ? ' (conflict)' : ''}
          </button>
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            data-testid={isStaged ? 'git-unstage' : 'git-stage'}
            onClick={() => run(isStaged ? 'unstage' : 'stage', { file: file.path })}
          >
            {isStaged ? 'Unstage' : 'Stage'}
          </Button>
        </div>
      ))}
    </section>
  );

  return (
    <StyledWrapper data-testid="git-repository-panel" aria-busy={busy}>
      <div className="flex items-center justify-between gap-3 mb-3">
        <h2 className="font-semibold">Git repository</h2>
        <Button size="sm" variant="outline" onClick={refresh} disabled={busy} data-testid="git-refresh">Refresh</Button>
      </div>
      <p className="repository-path mb-3">{status?.root || folder}</p>
      <label htmlFor="git-operation-log" className="block font-semibold mb-2">Git operation log</label>
      <textarea
        id="git-operation-log"
        ref={logRef}
        className={`git-operation-log w-full mb-4 ${error ? 'git-error' : ''}`}
        rows={8}
        readOnly
        spellCheck={false}
        aria-invalid={Boolean(error)}
        value={log}
        data-testid="git-operation-log"
      />
      {!status && busy && <p>Loading Git status…</p>}
      {status && (
        <>
          <div className="flex flex-wrap items-center gap-3 mb-4">
            <label>Branch{' '}
              <select
                aria-label="Git branch"
                disabled={busy || files.length > 0}
                value={status.detached ? '' : status.branch || ''}
                onChange={(event) => run('checkout', { branch: event.target.value })}
              >
                {(status.detached || !status.branches.includes(status.branch)) && <option value={status.detached ? '' : status.branch || ''} disabled>{status.detached ? 'Detached HEAD' : `${status.branch || 'Branch'} (no commits yet)`}</option>}
                {status.branches.map((branch) => <option key={branch} value={branch}>{branch}</option>)}
              </select>
            </label>
            <span className="git-sync-summary" data-testid="git-sync-summary">{status.tracking || 'No upstream'} · ↑ {status.ahead || 0} · ↓ {status.behind || 0}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 mb-4">
            <select aria-label="Git remote" value={remote} onChange={(event) => setSelectedRemote(event.target.value)} disabled={busy || !remotes.length}>
              {!remotes.length && <option value="">No remotes configured</option>}
              {remotes.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
            <Button size="sm" variant="outline" disabled={busy || !remote} onClick={() => run('fetch', { remote })}>Fetch</Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => run('pull', { remote })}
            >Pull
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => run('push', { remote })}
            >Push
            </Button>
          </div>
          <p className="git-muted mb-4">All paths and staged changes below belong to this repository. Only saved files appear here.</p>
          {hasConflicts && <p role="alert" className="git-message mb-4">Resolve conflicts in your editor, save the files and stage them before committing.</p>}
          {fileList('Working tree', working, false)}
          {fileList('Staged changes', staged, true)}
          <form onSubmit={commit} className="mb-4">
            <label htmlFor="git-commit-message" className="block mb-2">Commit message</label>
            <textarea
              id="git-commit-message"
              className="w-full mb-2"
              rows={3}
              value={message}
              disabled={busy}
              onChange={(event) => setMessage(event.target.value)}
            />
            <Button type="submit" size="sm" disabled={busy || !message.trim() || !staged.length || hasConflicts} data-testid="git-commit">
              Commit all staged changes ({staged.length})
            </Button>
          </form>
          {preview && (
            <section className="git-message" aria-label="Git diff">
              <h3 className="font-semibold mb-2">{preview.path} · {preview.staged ? 'Staged' : 'Working tree'}</h3>
              <pre data-testid="git-diff">{preview.text}</pre>
            </section>
          )}
        </>
      )}
    </StyledWrapper>
  );
};

export default RepositoryPanel;
