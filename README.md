# Rèplica BCN · Triatge START en món obert · UD3 La resposta · Logística sanitària en emergències

Joc de navegador del mòdul **0053 Logística sanitària en emergències** (CFGM Emergències Sanitàries, grup **TES 1M**, Institut d'FP Sanitària Vall d'Hebron). Terratrèmol a Barcelona, H+6 (fase secundària): l'alumne condueix una ambulància SVB del SEM per l'Eixample, atén els avisos en l'ordre que vol, fa el primer contacte, porta les víctimes a l'hospital de campanya de les Glòries i hi fa el **triatge START en primera persona**. Rep una valoració automàtica i un informe PDF per a Classroom.

**Autor:** Rubén Vallejo Sáez · ISVH · ruben.vallejo@isvh.cat

**Versió 9** · [Joc a GitHub Pages](https://rvs78.github.io/logistica08/). Accés amb nom i cognoms, correu `@isvh.cat` i contrasenya de classe.

## Què fa l'alumnat
1. Tria el TES, respon les trucades del CECOS amb **R** i selecciona un avís al GPS. Al mòbil, toca el minimapa per veure els avisos. La ruta blava evita la zona vermella i els trams tallats pel sisme.
2. Condueix amb **WASD** o les fletxes, frena amb **espai**, canvia la vista amb **V** i activa la sirena amb **H**. Atura’t, baixa amb **F** i acosta’t a peu. **Maj** permet córrer.
3. Prem **E** per fer el primer contacte. Tria punt de trobada, llitera o cobrir i comunicar. L’ambulància ha d’estar a menys de 30 m per carregar-hi una víctima.
4. Si el primer cas és prioritari, el GPS marca el PMA i bloqueja la segona càrrega. Amb una víctima estable pots recollir-ne una altra o seleccionar el PMA. Amb dues víctimes el trasllat és obligatori. Si queden persones a l’avís, pots tornar-hi després.
5. A bord fes les maniobres immediates de cada víctima i prem **Torna al volant**. Condueix fins al cercle verd de les Glòries. Atura’t a dins i prem **E** o **Descarrega i fes START**.
6. Al PMA revisa les dades actuals i assigna el color i la polsera de cada víctima. La zona es determina a partir del color. La pantalla de lliurament tanca el trasllat. Si algú empitjora, el PMA demana un retriatge.
7. Consulta el balanç, revisa els errors i descarrega l’informe PDF per a Classroom.

La capacitat i el trasllat prioritari són regles de l’escenari docent definides a `js/transport.js`. El joc utilitza el color de referència de `js/triage/start.js` per decidir el trasllat, sense mostrar-lo al TES. Les maniobres es valoren segons l’estat a bord i el color segons l’estat al PMA. Si es reprèn una partida, les fitxes ja confirmades es mantenen.

## Valoració (nota = 1 + 9 × punts / 100)
| Bloc | Punts |
| --- | --- |
| Precisió del triatge (infratriatge 0, sobretriatge 0,5) | 45 |
| Maniobres immediates | 15 |
| Gestió de recursos (primer contacte, zona, polsera, vermells a temps i retriatge) | 15 |
| Seguretat i escena (zona vermella, xocs) | 10 |
| Temps de triatge | 15 |

## Desenvolupament
Per a la prova de navegador, introdueix la contrasenya de classe quan es demani o defineix la variable d’entorn `CLASS_PASS` a la sessió local. La prova només permet llegir recursos del joc i bloqueja els enviaments al rànquing.

```bash
python -m http.server 8765                          # http://localhost:8765  (?test=1: temps × 0,1 i ganxos de prova)
node tests/start.test.mjs                           # algoritme START (casos de la diapositiva 31) i arquetips
node tests/eval.test.mjs                            # partida perfecta ≥ 9, buida = 1, infratriatge < sobretriatge
node tests/transport.test.mjs                      # capacitat, urgència i rutes amb rèpliques
node tests/motion.test.mjs                         # Node 22.15+ o 24, moviment i col·lisions
python tests/roads.py http://localhost:8765/        # torn complet simulat i 864 rutes amb obstacles fixos
python tests/e2e.py http://localhost:8765/ e2e-out 1366x768 390x844 1920x1080  # cal: pip install playwright && playwright install chromium
```
Especificació (spec-driven): `PRODUCT.md`, `DESIGN.md` i `specs/003-replica-bcn/`. Escenari, víctimes i ciutat: `data/scenario.js`. Algoritme de referència: `js/triage/start.js`. Publicació: GitHub Pages des de `main` (carpeta arrel), sense compilació.

## Presentació de videojoc (17-12-2026)
Intro animada (sismograma → Eixample → títol; es pot saltar i respecta «reduir moviment»), pantalla de títol amb menú i «Fitxa del TES», selecció de TES amb els models 3D, HUD i «Informe del torn» amb qualificació S–D. Direcció d'art a `DESIGN-BRIEF.md`; capa visual a `css/game.css`; intro a `js/intro.js`. Uniforme i ambulància segons les fotos de referència del professor.

## Art, 3D i so (F3, en curs)
- **3D real** amb three.js: personatges humans fets amb Blender + MPFB (MakeHuman, CC0) amb animacions, ambulància del SEM modelada a Blender, textures PBR de Poly Haven i il·luminació HDR.
- **Veus** en català i castellà (Piper TTS, local i gratuït) amb filtre de ràdio per al CECOS, el CECAT i el PMA; ambient de ciutat (sirenes, alarmes, helicòpter) i música per capes generats al navegador.
- Eines: `tools/blender/` (scripts de Blender), `tools/voices/build.mjs` (veus), `tools/viewer.html` (visor de models). Blender MCP instal·lat per editar models de forma interactiva. Crèdits: `assets/CREDITS.md`.

## Fonts i llicències
Contingut: presentació «UD3 · La resposta» (Ortiz, Aguayo i Tomás, *Logística sanitària en emergències*, Altamar). Escenari fictici. three.js (MIT), jsPDF (MIT), icones Tabler (MIT), lletres DM Sans, DM Serif Display i Atkinson Hyperlegible (OFL).
