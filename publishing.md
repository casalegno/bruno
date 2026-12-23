**English**
| [Türkçe](docs/publishing/publishing_tr.md)
| [Deutsch](docs/publishing/publishing_de.md)
| [Français](docs/publishing/publishing_fr.md)
| [Português (BR)](docs/publishing/publishing_pt_br.md)
| [বাংলা](docs/publishing/publishing_bn.md)
| [Română](docs/publishing/publishing_ro.md)
| [Polski](docs/publishing/publishing_pl.md)
| [简体中文](docs/publishing/publishing_cn.md)
| [正體中文](docs/publishing/publishing_zhtw.md)
| [日本語](docs/publishing/publishing_ja.md)
| [Nederlands](docs/publishing/publishing_nl.md)
| [فارسی](docs/publishing/publishing_fa.md)

### Publishing Bruno to a new package manager

While our code is open source and available for everyone to use, we kindly request that you reach out to us before considering publication on new package managers. As the creator of Bruno, I hold the trademark `Bruno` for this project and would like to manage its distribution. If you'd like to see Bruno on a new package manager, please raise a GitHub issue.

While the majority of our features are free and open source (which covers REST and GraphQL Apis),
we strive to strike a harmonious balance between open-source principles and sustainability - https://github.com/usebruno/bruno/discussions/269



Chiudi la versione locale di Bruno, poi apri PowerShell nella cartella del repository ed esegui:

```sh
cd D:\brunogit
npm.cmd run build:web
```
Se termina senza errori, crea il pacchetto Windows:

```sh
node scripts/build-local-windows.cjs
```
Il primo comando ricompila l’interfaccia includendo la nuova tab Git; il secondo prepara l’applicazione con la tua icona personalizzata.

Troverai l’eseguibile qui:
D:\brunogit\packages\bruno-electron\out-local\win-unpacked\Bruno.exe
Per distribuirlo ai colleghi, passa tutta la cartella win-unpacked. Per usare il pannello Git, ogni collega deve avere Git installato.