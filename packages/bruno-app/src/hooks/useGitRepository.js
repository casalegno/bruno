import { useEffect, useState } from 'react';

/** Probe when opening a folder and when returning from an external Git client. */
const useGitRepository = (folder) => {
  const [result, setResult] = useState(null);
  useEffect(() => {
    let active = true;
    let sequence = 0;
    const inspect = async () => {
      const request = ++sequence;
      try {
        const info = folder ? await window.ipcRenderer.invoke('renderer:git-inspect', folder) : null;
        if (active && request === sequence) setResult({ folder, info });
      } catch (error) {
        if (active && request === sequence) setResult({ folder, error: error.message });
      }
    };
    inspect();
    window.addEventListener('focus', inspect);
    return () => {
      active = false;
      window.removeEventListener('focus', inspect);
    };
  }, [folder]);
  return result?.folder === folder ? result : {};
};

export default useGitRepository;
