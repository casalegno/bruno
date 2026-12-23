# Git in workspace e collection

Riepilogo delle personalizzazioni del clone: [Modifiche locali](local-changes.md).

## Posizione delle tab

| Contesto | Comportamento |
| --- | --- |
| Workspace alla radice di un repository | Apre una tab **Git** accanto a **Overview** ed **Environments**. |
| Collection con repository autonomo | Mostra una tab **Git** nelle **Collection Settings**. |
| Collection contenuta nel repository del workspace | Mostra un collegamento alla tab Git del workspace. |
| Cartella contenuta in un altro repository | Indica il repository padre senza esporre operazioni autonome. |
| Cartella fuori da Git | Non aggiunge la tab Git. |

La radice viene individuata con `git rev-parse --show-toplevel`, includendo worktree e submodule in cui `.git` è un file. Se si inizializza un repository a workspace già aperto, riselezionare il workspace per aggiungere la tab.

## Operazioni

Il pannello condiviso mostra branch, upstream, remoti, conteggi **↑ ahead / ↓ behind**, **Working tree**, **Staged changes** e differenze del file selezionato. Gli indicatori di sincronizzazione hanno dimensione 18 px e carattere semigrassetto.

| Comando | Comportamento |
| --- | --- |
| Refresh | Aggiorna lo stato dal repository. |
| Stage / Unstage | Aggiunge o rimuove dall'index il file selezionato. Unstage conserva le modifiche sul disco, anche prima del primo commit. |
| Commit | Registra tutte le modifiche staged del repository con il messaggio inserito. |
| Cambio branch | Passa a un branch locale esistente quando il working tree è pulito. |
| Fetch | Recupera gli aggiornamenti dal remoto selezionato. |
| Pull | Esegue soltanto `git pull` dal remoto e branch scelti, con `--no-rebase --no-edit`. |
| Push | Esegue prima lo stesso pull di sincronizzazione, poi il push normale. |

**Pull e Push restano sempre cliccabili.** Se mancano remoto o branch, oppure ci sono conflitti, l'errore viene segnalato dopo il clic. Le operazioni restano serializzate: un clic durante un comando in corso mostra un messaggio di attesa senza avviare comandi concorrenti.

Il pull usa il merge per integrare eventuali commit locali e remoti divergenti. Può quindi creare un merge commit quando necessario. Git decide se le modifiche locali sul disco sono compatibili con l'operazione; non vengono eseguiti stage, salvataggi o stash automatici.

Push pubblica solo se la sincronizzazione riesce. In caso di conflitto o errore interrompe il push e aggiorna lo stato per mostrare i file coinvolti. Il primo push di un branch remoto ancora inesistente procede dopo aver verificato che non ci sia storia remota da recuperare. In assenza di upstream, il push lo configura.

## Log delle operazioni e colori

I risultati sono mostrati in una **textarea di sola lettura**, ridimensionabile in verticale, con carattere monospaziato e scorrimento automatico. Le nuove voci vengono aggiunte senza cancellare quelle precedenti:

- orario e operazione richiesta;
- output effettivo di Git ricevuto durante i comandi;
- esito dell'operazione ed eventuali errori;
- riepiloghi di stato e caricamento delle differenze.

Il log appartiene al pannello aperto: non viene salvato su disco né conservato quando il componente viene chiuso. Non è lo storico dei commit. L'output è inoltrato alla finestra chiamante e filtrato per cartella del repository.

I nomi dei file e i codici di stato usano i colori del tema:

| Stato | Colore |
| --- | --- |
| Nuovo non tracciato (`?`) o aggiunto (`A`) | Verde |
| Modificato nel working tree o nell'index (`M`) | Arancione |

La distinzione vale sia in **Working tree** sia in **Staged changes**.

## Prerequisiti e limiti

Git deve essere installato sul computer. Le operazioni usano la configurazione Git e le credenziali già disponibili al processo; non c'è un modulo di login Git. I comandi remoti partono solo al clic dell'utente.

L'elenco riguarda l'intero repository e i soli file salvati su disco. Le modifiche ancora nell'editor di Bruno non vengono salvate automaticamente prima del commit. Stage di file con conflitti presuppone che l'utente li abbia risolti e salvati nell'editor.

Lo stato viene aggiornato all'apertura del pannello, al ritorno del focus nell'applicazione, dopo le operazioni e con Refresh. La preview dei nuovi file ha un limite di 1 MB; le differenze grandi vengono troncate. Non sono presenti comandi per scartare file, force push, creazione repository o risoluzione guidata dei conflitti.

## Verifiche senza build

Dalla radice del clone:

```powershell
node --test packages/bruno-electron/tests/git-panel.integration.cjs
node node_modules/jest/bin/jest.js --config packages/bruno-app/jest.config.js --runInBand --no-cache --runTestsByPath packages/bruno-app/src/components/Git/RepositoryPanel/index.spec.js packages/bruno-app/src/components/CollectionSettings/git.spec.js
```

I test Git usano solo repository temporanei e un remoto locale, senza modificare collection o contattare servizi remoti. Verificano rilevamento dei repository, stage/unstage, commit, rinomine, cambio branch, sincronizzazione Push/Pull, conflitti e output Git. I test dell'interfaccia verificano le tab, i pulsanti sempre attivi, il log cumulativo e le classi di colore dei file.

Per includere le modifiche nell'eseguibile seguire i [comandi di ricompilazione](local-changes.md#ricompilare-dopo-le-modifiche).
