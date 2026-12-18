# Rànquing de classe (F5) · Google Sheets + Apps Script

El joc és estàtic (GitHub Pages), així que no pot escriure directament en un full de càlcul. Un petit
**Apps Script** vinculat al full fa de pont:

- **Escriure** (`doPost`): en acabar cada partida, el joc envia una fila a la pestanya `Partides`
  (data, nom, correu, grup, partida, nota, punts per bloc, estadístiques, durada i codi de verificació,
  el mateix de l'informe PDF).
- **Llegir** (`doGet`): el joc demana el rànquing i rep la **millor partida de cada alumne**, només amb el
  **nom i la inicial del cognom** (mai el correu).

Si no hi ha connexió, la partida queda guardada al navegador i s'envia la propera vegada que l'alumne entri.
Si s'envia dues vegades, el full no la duplica.

## Instal·lació (10 minuts, una sola vegada)

1. A Google Drive (compte de l'institut), crea un full de càlcul nou, per exemple
   «Rèplica BCN · Rànquing TES 1M».
2. **Extensions → Apps Script**. Esborra el codi d'exemple, enganxa-hi tot el contingut de
   [`Code.gs`](Code.gs) i desa.
3. **Implementa → Implementació nova → Tipus: Aplicació web**.
   - *Executa com a*: **Jo**.
   - *Qui hi té accés*: **Qualsevol persona** (cal perquè el joc hi pugui enviar dades sense iniciar sessió a Google).
   - Autoritza els permisos (el script només fa servir aquest full).
4. Copia l'URL que acaba en **`/exec`** i enganxa-la a `js/config.js`:
   ```js
   export const RANKING_URL = 'https://script.google.com/macros/s/…/exec';
   ```
   Puja `version.json` i publica. A partir d'aquí, el menú «Rànquing de la classe» i el balanç mostren el rànquing.

## Ús

- Les dades completes (amb correus) només són al full: només les veu qui hi tingui accés.
- **Nou curs o nou grup**: canvia el nom de la pestanya `Partides` (es crearà una de nova buida) o canvia
  `GROUP` a `js/config.js` (el rànquing filtra per grup).
- Si canvies `Code.gs`: **Implementa → Gestiona les implementacions → Edita → Versió nova** (l'URL no canvia).
- `KEY` (a `Code.gs`) i `RANKING_KEY` (a `js/config.js`) han de coincidir. No és un secret (el codi del joc
  és públic), només evita que hi escrigui qualsevol bot. L'informe PDF amb el codi de verificació continua
  sent la prova oficial per a la nota.

## Proves sense Google

A les proves locals (`?test=1`) es pot apuntar a un servidor que imiti l'Apps Script:
`localStorage.setItem('rbcn-ranking-url', 'http://127.0.0.1:8798/exec')`.
