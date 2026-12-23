# Modifiche locali a Bruno

Aggiornato il 23 dicembre 2026. Questo documento raccoglie le personalizzazioni implementate nel clone e rimanda alle istruzioni operative.

## Pannello Git

- Tab **Git** nel workspace quando la sua cartella è la radice di un repository.
- Tab **Git** nelle **Collection Settings** per una collection con repository autonomo.
- Collegamento alla tab del workspace per le collection che ne condividono il repository.
- Rilevamento tramite Git, compatibile con worktree e submodule in cui `.git` è un file.
- Pannello condiviso con branch, upstream, conteggi ahead/behind, remoti, file modificati e staged, preview delle differenze, stage/unstage, commit, cambio branch locale e fetch.
- Pulsanti **Pull** e **Push** sempre cliccabili. Pull esegue soltanto il pull; Push sincronizza prima con un pull e pubblica solo se la sincronizzazione riesce. Gli errori e i conflitti interrompono il push.
- Risultati delle operazioni in una textarea cumulativa di sola lettura, con orari, output Git, errori e scorrimento automatico.
- Indicatori **↑ / ↓** ingranditi a 18 px; file nuovi e aggiunti in verde, file modificati in arancione, secondo il tema.

Uso, comportamento dei comandi, limiti e test: [Git in workspace e collection](git-panel.md).

## Build Windows e icona

- Script locale per creare un pacchetto Windows x64 senza installer e senza firma digitale.
- Icona personalizzabile `custom.ico`, applicata sia alla finestra sia all'eseguibile.
- Inserimento dell'icona con `rcedit-x64.exe`, senza utilizzare il passaggio di firma/notarizzazione del progetto originale.

Percorsi e istruzioni: [Icona e build Windows](custom-windows-icon.md).

## Ricompilare dopo le modifiche

Chiudere la versione locale di Bruno. Dalla radice del clone, eseguire il secondo comando soltanto se il primo termina senza errori:

```powershell
npm.cmd run build:web
node scripts/build-local-windows.cjs
```

`build:web` ricompila l'interfaccia. Lo script locale usa l'interfaccia compilata, include il codice Electron aggiornato e inserisce l'icona personalizzata. Non basta eseguire il solo script di packaging dopo una modifica all'interfaccia.

Il risultato è `packages/bruno-electron/out-local/win-unpacked/Bruno.exe`. Per la distribuzione ai colleghi serve l'intera cartella `win-unpacked`; Git deve essere installato sui computer che usano il pannello Git. Le collection e i workspace sono dati separati dal pacchetto dell'applicazione.

## File principali

| Area | File o cartella |
| --- | --- |
| Pannello e log dell'interfaccia | `packages/bruno-app/src/components/Git/RepositoryPanel/` |
| Rilevamento repository nell'interfaccia | `packages/bruno-app/src/hooks/useGitRepository.js` |
| Tab collection | `packages/bruno-app/src/components/CollectionSettings/index.js` |
| Apertura tab workspace | `packages/bruno-app/src/providers/ReduxStore/slices/workspaces/actions.js` |
| Registrazione e visualizzazione tab | `packages/bruno-app/src/providers/ReduxStore/slices/tabs.js`, `components/RequestTabPanel/index.js`, `components/RequestTabs/RequestTab/` sotto `packages/bruno-app/src/` |
| Operazioni Git | `packages/bruno-electron/src/utils/git-panel.js` |
| Comandi e output tra Electron e interfaccia | `packages/bruno-electron/src/ipc/git.js` |
| Build locale Windows | `scripts/build-local-windows.cjs` |
| Configurazione icona | `packages/bruno-electron/electron-builder-config.js`, `packages/bruno-electron/src/index.js` |

La documentazione riguarda modifiche ai sorgenti: la loro presenza nell'eseguibile dipende dall'ultima ricompilazione effettuata.
