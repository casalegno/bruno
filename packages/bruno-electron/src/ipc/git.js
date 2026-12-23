const { ipcMain } = require('electron');
const { cloneGitRepository } = require('../utils/git');
const { inspectRepository, getRepositoryStatus, getRepositoryDiff, runRepositoryAction } = require('../utils/git-panel');
const { createDirectory, removeDirectory } = require('../utils/filesystem');

const registerGitIpc = (mainWindow) => {
  ipcMain.handle('renderer:git-inspect', (event, folder) => inspectRepository(folder));
  ipcMain.handle('renderer:git-status', (event, folder) => getRepositoryStatus(folder));
  ipcMain.handle('renderer:git-diff', (event, folder, file, staged) => getRepositoryDiff(folder, file, staged === true));
  ipcMain.handle('renderer:git-action', async (event, folder, action, options) => {
    await runRepositoryAction(folder, action, options, (text) => {
      if (!event.sender.isDestroyed()) {
        event.sender.send('main:git-operation-output', { folder, text });
      }
    });
    return { success: true };
  });

  ipcMain.handle('renderer:clone-git-repository', async (event, { url, path, processUid }) => {
    let directoryCreated = false;
    try {
      await createDirectory(path);
      directoryCreated = true;
      await cloneGitRepository(mainWindow, { url, path, processUid });
      return 'Repository cloned successfully';
    } catch (error) {
      if (directoryCreated) {
        await removeDirectory(path);
      }
      return Promise.reject(error);
    }
  });
};

module.exports = registerGitIpc;
