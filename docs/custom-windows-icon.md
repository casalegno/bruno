# Icona personalizzata e build Windows

Riepilogo delle personalizzazioni del clone: [Modifiche locali](local-changes.md).

## File dell'icona

| Uso | Percorso |
| --- | --- |
| Icona personalizzata da modificare | `packages/bruno-electron/resources/icons/win/custom.ico` |
| Icona originale conservata come riferimento | `packages/bruno-electron/resources/icons/win/icon.ico` |
| PNG di partenza ad alta risoluzione | `packages/bruno-electron/resources/icons/png/1024x1024.png` |

`custom.ico` è stato inizialmente creato come copia dell'originale e può essere sostituito con una versione personalizzata. Esportare un vero ICO quadrato, preferibilmente con trasparenza e dimensioni 16, 32, 48 e 256 pixel incluse. Non basta rinominare un PNG in `.ico`.

Lo stesso ICO viene inserito nell'eseguibile e usato per la finestra Windows. Il pacchetto include anche la copia runtime in `resources/icons/custom.ico`. I riferimenti sono in `packages/bruno-electron/electron-builder-config.js` e `packages/bruno-electron/src/index.js`.

## Rigenerazione

Chiudere la build locale di Bruno prima di rigenerarla. Lo script richiede le dipendenze installate e i pacchetti interni già compilati. Dalla radice del repository:

```powershell
npm.cmd run build:web
```

Se termina senza errori, eseguire:

```powershell
node scripts/build-local-windows.cjs
```

Il primo comando ricompila l'interfaccia, incluse le modifiche alla tab Git. Il secondo copia `packages/bruno-app/dist` nella parte Electron, corregge i percorsi degli asset, confeziona l'applicazione Windows x64 e inserisce l'icona personalizzata. Dopo modifiche alla sola icona, con interfaccia già aggiornata, è sufficiente il secondo comando.

Il risultato è:

```text
packages/bruno-electron/out-local/win-unpacked/Bruno.exe
```

La build locale è senza firma digitale e senza installer. Lo script disabilita il passaggio di firma/modifica risorse e l'hook di notarizzazione del progetto originale; inserisce poi l'icona direttamente con `rcedit-x64.exe`, evitando l'estrazione dei collegamenti simbolici macOS presenti nel pacchetto dei tool di firma.

## Tool per l'icona

Lo script cerca `rcedit-x64.exe` nella cache locale di electron-builder sotto `%LOCALAPPDATA%/electron-builder/Cache/winCodeSign`. In alternativa impostare `RCEDIT_PATH` al percorso del tool:

```powershell
$env:RCEDIT_PATH = 'C:\percorso\rcedit-x64.exe'
node scripts/build-local-windows.cjs
```

Il comando segnala errore se il tool non viene trovato o l'inserimento dell'icona fallisce.

## Uso e distribuzione

Per distribuire l'applicazione copiare o comprimere **tutta la cartella `win-unpacked`**. Il solo eseguibile non basta. I colleghi Windows x64 possono estrarre la cartella e avviare `Bruno.exe`; Node.js non serve per avviare il pacchetto. Git deve essere installato separatamente per usare il pannello Git. Collection e workspace vanno condivisi separatamente.

Se Windows mostra ancora una vecchia icona, chiudere l'applicazione, rimuovere il collegamento dalla barra delle applicazioni e aggiungerlo nuovamente dopo il riavvio di Bruno.
