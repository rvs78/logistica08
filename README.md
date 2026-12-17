# Rèplica BCN · Triatge START en món obert · UD3 La resposta · Logística sanitària en emergències

Joc de navegador del mòdul **0053 Logística sanitària en emergències** (CFGM Emergències Sanitàries, grup **TES 1M**, Institut d'FP Sanitària Vall d'Hebron). Terratrèmol a Barcelona, H+6 (fase secundària): l'alumne condueix una ambulància SVB del SEM per l'Eixample, atén els avisos en l'ordre que vol, fa el primer contacte, porta les víctimes a l'hospital de campanya de les Glòries i hi fa el **triatge START en primera persona**. Rep una valoració automàtica i un informe PDF per a Classroom.

**Autor:** Rubén Vallejo Sáez · ISVH · ruben.vallejo@isvh.cat

**Estat:** F1 publicada a https://rvs78.github.io/logistica08/ · F2 en curs (avatar TES noia/noi, trucades del CECOS, avisos del CECAT, rèpliques i retriatge). Accés: nom i cognoms, correu `@isvh.cat` i la contrasenya de classe de Logística (la de logistica01–07).

## Què fa l'alumnat
0. **Tria l'avatar** (TES noia o TES noi, amb l'uniforme del SEM) i **respon les trucades del CECOS** (R): cada avís arriba per telèfon. El CECAT notifica rèpliques, carrers tallats i la zona vermella.
1. **Condueix** amb càmera zenital (WASD/fletxes, espai, E, H sirena) seguint la ruta GPS del minimapa. La zona vermella (Provença entre Lepant i Padilla) és només per als Bombers.
2. **Baixa de l'ambulància** (F) i acosta't a peu. **Primer contacte**: demana a cada víctima que camini, mira si respira i obre la via aèria si cal; decideix punt de trobada, llitera i ambulància (capacitat 2) o cobrir i comunicar.
3. **Trasllat** al PMA de l'hospital de campanya de les Glòries. Si un groc empitjora, el PMA demana **retriatge**. Les víctimes vermelles empitjoren si triguen massa.
4. **Box de triatge**: camina?, mira-escolta-sent 15 s (l'alumne compta les respiracions), via aèria, pols radial, ompliment capil·lar, ordres senzilles, i un monitor que no és criteri START. Color, zona de l'hospital i polsera.
5. **Balanç**: nota, matriu de triatge, víctima per víctima amb l'error explicat i informe PDF.

## Valoració (nota = 1 + 9 × punts / 100)
| Bloc | Punts |
| --- | --- |
| Precisió del triatge (infratriatge 0, sobretriatge 0,5) | 45 |
| Camí de l'algoritme | 15 |
| Gestió de recursos (primer contacte, zona, polsera, vermells a temps) | 15 |
| Seguretat i escena (zona vermella, xocs) | 10 |
| Temps de triatge | 15 |

## Desenvolupament
```bash
python -m http.server 8765                          # http://localhost:8765  (?test=1: temps × 0,1 i ganxos de prova)
node tests/start.test.mjs                           # algoritme START (casos de la diapositiva 31) i arquetips
node tests/eval.test.mjs                            # partida perfecta ≥ 9, buida = 1, infratriatge < sobretriatge
python tests/e2e.py http://localhost:8765/ e2e-out  # cal: pip install playwright && playwright install chromium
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
