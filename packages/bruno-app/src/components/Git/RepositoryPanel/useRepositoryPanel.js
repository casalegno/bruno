import { useCallback, useEffect, useRef, useState } from 'react';

const useRepositoryPanel = (folder) => {
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [log, setLog] = useState('');
  const appendLog = useCallback((text) => setLog((previous) => previous + text), []);
  const [preview, setPreview] = useState(null);
  const locked = useRef(false);
  const active = useRef(true);

  const execute = useCallback(async (task) => {
    if (locked.current) {
      appendLog('Another Git operation is running. Wait for it to finish.\n');
      return false;
    }
    locked.current = true;
    setBusy(true);
    setError('');
    try {
      await task(() => active.current);
      return true;
    } catch (err) {
      if (active.current) {
        setError(err.message);
        appendLog(`ERROR: ${err.message}\n`);
      }
      return false;
    } finally {
      locked.current = false;
      if (active.current) setBusy(false);
    }
  }, [appendLog]);

  const refresh = useCallback(() => execute(async (isActive) => {
    const next = await window.ipcRenderer.invoke('renderer:git-status', folder);
    if (isActive()) {
      setStatus(next);
      setPreview(null);
      appendLog(`[${new Date().toLocaleTimeString()}] Status: ${next.branch || 'detached HEAD'}, ${next.files.length} changed file(s), ahead ${next.ahead || 0}, behind ${next.behind || 0}.\n`);
    }
  }), [folder, execute, appendLog]);

  useEffect(() => {
    active.current = true;
    const unsubscribe = window.ipcRenderer.on?.('main:git-operation-output', (event) => {
      if (active.current && event.folder === folder) appendLog(event.text);
    });
    refresh();
    window.addEventListener('focus', refresh);
    return () => {
      active.current = false;
      unsubscribe?.();
      window.removeEventListener('focus', refresh);
    };
  }, [refresh, folder, appendLog]);

  const run = (action, options = {}) => execute(async (isActive) => {
    appendLog(`\n[${new Date().toLocaleTimeString()}] > ${action}${options.file ? ` ${options.file}` : options.remote ? ` ${options.remote}` : options.branch ? ` ${options.branch}` : ''}\n`);
    let operationError;
    try {
      await window.ipcRenderer.invoke('renderer:git-action', folder, action, options);
      if (isActive()) appendLog(`${action} completed.\n`);
    } catch (err) {
      operationError = err;
    }
    // A failed synchronization may have left conflicts: refresh even on failure.
    if (isActive()) {
      setPreview(null);
      try {
        const next = await window.ipcRenderer.invoke('renderer:git-status', folder);
        if (isActive()) setStatus(next);
      } catch (err) {
        if (!operationError) operationError = err;
      }
    }
    if (operationError) throw operationError;
  });

  const showDiff = (file, staged) => execute(async (isActive) => {
    appendLog(`\n[${new Date().toLocaleTimeString()}] > diff ${staged ? '--cached ' : ''}${file.path}\n`);
    setPreview(null);
    const text = await window.ipcRenderer.invoke('renderer:git-diff', folder, file.path, staged);
    if (isActive()) appendLog('Diff loaded.\n');
    if (isActive()) setPreview({ path: file.path, staged, text: text || 'No textual changes (check file mode, submodule or binary changes).' });
  });

  return { status, busy, error, log, preview, refresh, run, showDiff };
};

export default useRepositoryPanel;
