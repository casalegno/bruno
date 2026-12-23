import React, { act, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import RepositoryPanel from './index';

jest.mock('./StyledWrapper', () => ({ children, ...props }) => <div {...props}>{children}</div>);
jest.mock('ui/Button', () => ({ children, disabled, onClick, type = 'button', 'data-testid': testId }) => (
  <button type={type} disabled={disabled} onClick={onClick} data-testid={testId}>{children}</button>
));

let container;
let root;
let status;
let outputListener;
let unsubscribe;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  status = {
    root: '/workspace', branch: 'main', branches: ['main'], detached: false,
    remotes: ['origin'], tracking: 'origin/main', ahead: 0, behind: 0,
    files: [{ path: 'example.bru', index: '?', working: '?', conflict: false }]
  };
  unsubscribe = jest.fn();
  window.ipcRenderer = { on: jest.fn((channel, listener) => {
    outputListener = listener; return unsubscribe;
  }), invoke: jest.fn(async (channel, folder, ...args) => {
    if (channel === 'renderer:git-status') return status;
    if (channel === 'renderer:git-diff') return '+example request';
    if (channel === 'renderer:git-action') {
      status = { ...status, files: [{ path: 'example.bru', index: 'A', working: ' ', conflict: false }] };
      return { success: true };
    }
    throw new Error('Unexpected IPC: ' + channel);
  }) };
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  delete window.ipcRenderer;
  delete global.IS_REACT_ACT_ENVIRONMENT;
});

test('stage refreshes the file lists and diff targets the staged file, including under StrictMode', async () => {
  await act(async () => root.render(<StrictMode><RepositoryPanel folder="/workspace" /></StrictMode>));
  expect(container.querySelector('[data-testid="git-working-file"]').textContent).toContain('example.bru');
  await act(async () => container.querySelector('[data-testid="git-stage"]').click());
  expect(window.ipcRenderer.invoke).toHaveBeenCalledWith('renderer:git-action', '/workspace', 'stage', { file: 'example.bru' });
  expect(container.querySelector('[data-testid="git-working-file"]')).toBeNull();
  await act(async () => container.querySelector('[data-testid="git-staged-file"]').click());
  expect(window.ipcRenderer.invoke).toHaveBeenCalledWith('renderer:git-diff', '/workspace', 'example.bru', true);
  expect(container.querySelector('[data-testid="git-diff"]').textContent).toBe('+example request');
});

test('conflicts prevent commits but Pull and Push remain enabled', async () => {
  status.files = [{ path: 'conflict.bru', index: 'U', working: 'U', conflict: true }];
  await act(async () => root.render(<RepositoryPanel folder="/workspace" />));
  expect(container.querySelector('[role="alert"]').textContent).toContain('Resolve conflicts');
  expect(container.querySelector('[data-testid="git-commit"]').disabled).toBe(true);
  for (const label of ['Push', 'Pull']) {
    expect([...container.querySelectorAll('button')].find((button) => button.textContent === label).disabled).toBe(false);
  }
});

test('failed Git operations show their error and re-enable refresh', async () => {
  await act(async () => root.render(<RepositoryPanel folder="/workspace" />));
  window.ipcRenderer.invoke.mockRejectedValueOnce(new Error('Git operation failed'));
  await act(async () => container.querySelector('[data-testid="git-stage"]').click());
  expect(container.querySelector('[data-testid="git-operation-log"]').value).toContain('Git operation failed');
  expect(container.querySelector('[data-testid="git-refresh"]').disabled).toBe(false);
});

test('Pull and Push remain enabled with no remote, detached HEAD and no commits', async () => {
  status = { ...status, remotes: [], detached: true, branch: null, branches: [] };
  await act(async () => root.render(<RepositoryPanel folder="/workspace" />));
  for (const label of ['Pull', 'Push']) {
    expect([...container.querySelectorAll('button')].find((button) => button.textContent === label).disabled).toBe(false);
  }
});

test('Pull sends only the pull action, remains clickable while busy and does not start concurrent commands', async () => {
  await act(async () => root.render(<RepositoryPanel folder="/workspace" />));
  let finish;
  window.ipcRenderer.invoke.mockImplementation(async (channel) => {
    if (channel === 'renderer:git-action') return await new Promise((resolve) => { finish = resolve; });
    return status;
  });
  const pull = [...container.querySelectorAll('button')].find((button) => button.textContent === 'Pull');
  const push = [...container.querySelectorAll('button')].find((button) => button.textContent === 'Push');
  await act(async () => pull.click());
  expect(pull.disabled).toBe(false);
  expect(push.disabled).toBe(false);
  await act(async () => push.click());
  const actions = window.ipcRenderer.invoke.mock.calls.filter(([channel]) => channel === 'renderer:git-action');
  expect(actions).toEqual([['renderer:git-action', '/workspace', 'pull', { remote: 'origin' }]]);
  await act(async () => finish({ success: true }));
});

test('failed synchronization refreshes conflicts and preserves the operation error', async () => {
  await act(async () => root.render(<RepositoryPanel folder="/workspace" />));
  window.ipcRenderer.invoke.mockImplementation(async (channel) => {
    if (channel === 'renderer:git-action') {
      status = { ...status, files: [{ path: 'example.bru', index: 'U', working: 'U', conflict: true }] };
      throw new Error('Synchronization merge conflict');
    }
    return status;
  });
  await act(async () => [...container.querySelectorAll('button')].find((button) => button.textContent === 'Push').click());
  expect(container.querySelector('[data-testid="git-operation-log"]').value).toContain('Synchronization merge conflict');
  expect(container.textContent).toContain('Resolve conflicts');
});

test('operation log appends streamed output, successful commands and failures without losing history', async () => {
  await act(async () => root.render(<RepositoryPanel folder="/workspace" />));
  const log = container.querySelector('[data-testid="git-operation-log"]');
  expect(log.readOnly).toBe(true);
  const initial = log.value;
  await act(async () => outputListener({ folder: '/another-repository', text: 'ignore this output' }));
  expect(log.value).toBe(initial);
  await act(async () => outputListener({ folder: '/workspace', text: 'Updating remote branch\n' }));
  await act(async () => container.querySelector('[data-testid="git-stage"]').click());
  expect(log.value).toContain(initial);
  expect(log.value).toContain('Updating remote branch');
  expect(log.value).toContain('stage completed.');
  window.ipcRenderer.invoke.mockRejectedValueOnce(new Error('Authentication failed'));
  await act(async () => [...container.querySelectorAll('button')].find((button) => button.textContent === 'Push').click());
  expect(log.value).toContain('stage completed.');
  expect(log.value).toContain('ERROR: Authentication failed');
  expect(log.value.indexOf('stage completed.')).toBeLessThan(log.value.indexOf('ERROR: Authentication failed'));
});

test('new and modified files have different status classes, including staged files', async () => {
  status.files = [
    { path: 'new.bru', index: '?', working: '?', conflict: false },
    { path: 'added.bru', index: 'A', working: ' ', conflict: false },
    { path: 'edited.bru', index: ' ', working: 'M', conflict: false },
    { path: 'staged-edit.bru', index: 'M', working: ' ', conflict: false }
  ];
  await act(async () => root.render(<RepositoryPanel folder="/workspace" />));
  const names = (className) => [...container.querySelectorAll(`.${className} .git-file-name`)].map((node) => node.textContent);
  expect(names('git-file-new')).toEqual(['new.bru', 'added.bru']);
  expect(names('git-file-modified')).toEqual(['edited.bru', 'staged-edit.bru']);
  expect(container.querySelector('[data-testid="git-sync-summary"]').classList.contains('git-sync-summary')).toBe(true);
});
