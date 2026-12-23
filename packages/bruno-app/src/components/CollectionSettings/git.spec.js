import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { useSelector, useDispatch } from 'react-redux';
import CollectionSettings from './index';

jest.mock('react-redux', () => ({ useSelector: jest.fn(), useDispatch: jest.fn() }));
jest.mock('providers/ReduxStore/slices/collections', () => ({ updateSettingsSelectedTab: (payload) => ({ type: 'settings', payload }) }));
jest.mock('providers/ReduxStore/slices/tabs', () => ({ addTab: (payload) => ({ type: 'addTab', payload }) }));
jest.mock('./StyledWrapper', () => ({ children }) => <div>{children}</div>);
jest.mock('./ProxySettings', () => () => null);
jest.mock('./ClientCertSettings', () => () => null);
jest.mock('./Headers', () => () => null);
jest.mock('./Auth', () => () => null);
jest.mock('./Script', () => () => null);
jest.mock('./Tests', () => () => null);
jest.mock('./Presets', () => () => null);
jest.mock('./Protobuf', () => () => null);
jest.mock('./Vars/index', () => () => null);
jest.mock('./Overview/index', () => () => <div>Overview content</div>);
jest.mock('components/Git/RepositoryPanel', () => () => <div>Git panel</div>);
jest.mock('components/StatusDot', () => () => null);

let root;
let container;
let dispatch;
const collection = { uid: 'collection', pathname: '/workspace/collection', settingsSelectedTab: 'overview' };

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  dispatch = jest.fn();
  useDispatch.mockReturnValue(dispatch);
  useSelector.mockImplementation((selector) => selector({ workspaces: {
    activeWorkspaceUid: 'workspace',
    workspaces: [{ uid: 'workspace', pathname: '/workspace', scratchCollectionUid: 'scratch' }]
  } }));
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  delete window.ipcRenderer;
  delete global.IS_REACT_ACT_ENVIRONMENT;
});

test('independent collection exposes its own Git tab', async () => {
  window.ipcRenderer = { invoke: jest.fn(async (channel, folder) => ({ root: folder, ownsRepository: true })) };
  await act(async () => root.render(<CollectionSettings collection={collection} />));
  const tab = container.querySelector('[data-testid="collection-settings-tab-git"]');
  expect(tab).not.toBeNull();
  await act(async () => tab.click());
  expect(dispatch).toHaveBeenCalledWith({ type: 'settings', payload: { collectionUid: 'collection', tab: 'git' } });
});

test('inherited repository links to workspace Git without an independent collection tab', async () => {
  window.ipcRenderer = { invoke: jest.fn(async (channel, folder) => ({ root: '/workspace', ownsRepository: folder === '/workspace' })) };
  await act(async () => root.render(<CollectionSettings collection={collection} />));
  expect(container.querySelector('[data-testid="collection-settings-tab-git"]')).toBeNull();
  await act(async () => container.querySelector('[data-testid="collection-parent-repository"] button').click());
  expect(dispatch).toHaveBeenCalledWith({ type: 'addTab', payload: { uid: 'scratch-git', collectionUid: 'scratch', type: 'workspaceGit' } });
});

test('a folder outside Git shows neither a tab nor a parent repository link', async () => {
  window.ipcRenderer = { invoke: jest.fn(async () => ({ root: null, ownsRepository: false })) };
  await act(async () => root.render(<CollectionSettings collection={collection} />));
  expect(container.querySelector('[data-testid="collection-settings-tab-git"]')).toBeNull();
  expect(container.querySelector('[data-testid="collection-parent-repository"]')).toBeNull();
});

test('missing Git does not prevent opening collection settings', async () => {
  window.ipcRenderer = { invoke: jest.fn(async () => { throw new Error('Git not installed'); }) };
  await act(async () => root.render(<CollectionSettings collection={collection} />));
  expect(container.textContent).toContain('Overview content');
  expect(container.querySelector('[data-testid="collection-settings-tab-git"]')).toBeNull();
});
