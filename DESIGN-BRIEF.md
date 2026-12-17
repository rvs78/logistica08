# DESIGN-BRIEF · Rèplica BCN (rediseny «videojoc», 17-12-2026)

**Encàrrec del professor:** el joc «sembla una activitat corrent»; ha de semblar un videojoc des de la pantalla inicial, amb presentació pròpia i un *motion graphic* elegant. Es manté tot el contingut didàctic i el funcionament.

## Concepte: «Torn de nit · SEM»
Barcelona després del terratrèmol: pols, asfalt mullat de llum blava i la groga fluorescent de l'uniforme del SEM com a única llum càlida. El jugador és un TES que entra de torn. Referents de to: jocs de simulació d'emergències i *menús de títol* cinematogràfics (no arcade, no infantil). Seriós, respectuós, amb tensió.

## Sistema
- **Fons:** nit d'asfalt `#0a0e15` → `#121826`; vidre fosc per a panells (`rgb(12 16 26 / .78)` + desenfocament).
- **Accent principal:** groc SEM fluorescent `#f2e800` (botó principal, selecció, focus). **Secundari:** taronja `#ff6a13` (alertes, urgència). **Sirena:** blau `#2f7bff` (resplendors, ràdio). Colors de triatge només per al triatge.
- **Tipografia:** *Barlow Condensed* 700/800 (títols, rètols, xifres del HUD, en majúscules i amb espaiat) + *DM Sans* per al text. Xifres tabulars al HUD.
- **Forma:** cantonades tallades a 45° (*chamfer*, com els xamfrans de l'Eixample) als panells i botons principals; bandes reflectants (franja diagonal) com a motiu.
- **Textura:** gra subtil i vinyeta al títol; cap degradat llampant.

## Pantalles
1. **Intro (motion graphic, 8–10 s, se salta amb qualsevol tecla o clic):** sismograma que s'agita → la trama de l'Eixample apareix línia a línia → onades des de l'epicentre → titular «RÈPLICA BCN» amb la banda reflectant → subtítol «06:42 · M6,1 · SISMICAT». Amb *reduced motion*: només fosa a la pantalla de títol.
2. **Títol / menú:** fons amb la trama animada (sense 3D, lleuger), logotip gran, menú vertical (Nova partida / Continua / Com es juga / Opcions) i panell «Fitxa del TES» per entrar (nom, correu, contrasenya). Peu discret amb ISVH, mòdul i autor.
3. **Selecció de personatge + briefing de missió:** les dues targetes de TES com a *character select* (gran, amb el model a la targeta), dades de la unitat, missió en 3 línies, controls com a llegenda de tecles, botó «Comença el torn».
4. **HUD:** mateixos blocs, restilitzats: vidre fosc, xifres condensades, accent groc, rellotge gran tipus marcador.
5. **Balanç = «Informe del torn»:** nota com a qualificació de missió (lletra S/A/B/C/D a més de la nota), barres per bloc, matriu i llistat amb el mateix sistema.

## Regles
- Contrast AA mínim (text sobre vidre fosc); el groc només com a fons de text fosc o com a accent, mai text groc petit sobre blanc.
- Tot el moviment respecta `prefers-reduced-motion` i l'opció del joc.
- No es toca la lògica del joc ni els identificadors que fan servir les proves (`#lg`, `#bGo`, `.avopt`, `#prompt`, `.box`…).
- Sense dependències noves (només la lletra OFL local).
