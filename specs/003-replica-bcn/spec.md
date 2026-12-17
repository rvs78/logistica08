# Especificació 003 · «Rèplica BCN» · Triatge START en món obert

- **Estat**: v2 · F1 publicada (17-12-2026) · F2 en curs (17-12-2026)
- **Mòdul**: 0053 Logística sanitària en emergències · CFGM Emergències Sanitàries (TES) · TES 1M · ISVH
- **Unitat**: UD3 · La resposta (§3.1 fases i sectorització, §3.3 atenció sanitària i START, §3.4 hospital de campanya). Font única: presentació Canva «UD3 · La resposta» (vegeu `content-map.md`).
- **Repositori**: `rvs78/logistica08` (GitHub Pages, branca `main`, arrel). Encara només en local fins que l'F1 sigui estable.

## Decisions del professor (proposta aprovada el 17-12-2026)
| Pregunta | Decisió |
| --- | --- |
| Idioma | Català a tota la interfície; les veus de les víctimes poden barrejar català i castellà |
| Unitat | «UD3 · La resposta» (títol real del Canva) |
| Càmera | Zenital 3/4 que segueix l'ambulància (joc original; només s'agafa el tipus de càmera) |
| Zona | Eixample Dret, de la Sagrada Família a les Glòries; hospital de campanya a les Glòries |
| Accés | Nom i cognoms, correu `@isvh.cat` i la contrasenya de classe de Logística (la de logistica01–07) |
| Durada | 20–35 min per partida |
| Rànquing | Fase 5 (opcional); la base és l'informe PDF per a Classroom |

## Abast de l'F1
Trama de 6 × 5 illes de l'Eixample (Sicília → Cartagena, Rosselló → Consell de Cent) amb noms reals i l'hospital de campanya en una esplanada a l'est («Glòries»). La trama és simplificada: l'F2 la substituirà per la geometria d'OpenStreetMap. 4 avisos amb 8 víctimes, una zona vermella de Bombers, ràdio, minimapa amb GPS, primer contacte, box de triatge START complet, debriefing i PDF.

## Requisits
**REQ-01** Entrada amb nom (mínim nom i un cognom), correu `@isvh.cat` i contrasenya (SHA-256, la de logistica01–07). Peu amb logo, mòdul, activitat, autor i correu. Partida desada al navegador per correu.
**REQ-02** Briefing en entrar (es pot reobrir): cas, rol, fase secundària (6–24 h), controls, puntuació.
**REQ-03** Ciutat 3D (three.js) amb càmera zenital 3/4 que segueix l'ambulància. Conducció arcade amb teclat (WASD/fletxes, espai fre, E interactua, H sirena) i botons tàctils. Col·lisions amb les illes, la runa i els vehicles. Sense WebGL: avís i mode de només triatge.
**REQ-04** HUD: rellotge d'operació (H+06:00 a l'inici, temps real), fase, minimapa amb avisos, hospital, zona vermella i ruta GPS (camí més curt pels carrers), ràdio amb hora, emissor i text (llegit en veu alta si el navegador pot), ocupació de l'ambulància (0/2) i sirena.
**REQ-05** Avisos no lineals: tots els avisos actius des del començament o al cap de pocs minuts (la ràdio els anuncia); l'alumne tria l'ordre. Les víctimes vermelles tenen un temps límit: si no arriben a l'hospital a temps, empitjoren (passen a negre) i la ràdio avisa 2 min abans.
**REQ-06** Zona vermella: tram tallat amb cinta i Bombers. Entrar-hi resta punts de seguretat i la ràdio ho recrimina; el GPS l'evita.
**REQ-07** Primer contacte (en aturar-se a un avís): per a cada víctima, «Demana-li que camini» i «Mira si respira» (i «Obre la via aèria» si no respira); decisió: punt de trobada (camina), llitera i ambulància, o cobrir i comunicar (no respira ni amb la via aèria oberta). Capacitat de l'ambulància: 2.
**REQ-08** Box de triatge en primera persona a l'hospital, per a cada víctima descarregada: accions START que revelen constants només en fer-les (caminar, «mira, escolta, sent» 15 s amb recompte de respiracions per part de l'alumne, obrir via aèria, prémer l'ungla amb cronòmetre, pols radial, ordre senzilla), monitor de SpO₂/FC com a distractor, color (V/G/Vd/N), zona de l'hospital i lloc de la polsera (canell, turmell o roba). Cronòmetre visible.
**REQ-09** Debriefing: nota, barres per bloc, matriu de confusió (color de referència × color assignat), línia de temps per víctima i explicació de cada error amb el pas START i la diapositiva. Botó d'informe PDF (jsPDF) i botó de tornar a jugar (nova partida amb la mateixa llavor + intent).
**REQ-10** Variació per alumne: llavor a partir del correu; noms, edats i constants varien sense canviar la categoria START de referència.
**REQ-11** Accessibilitat: color sempre amb lletra i forma, subtítols de tota veu a la ràdio, `prefers-reduced-motion`, controls de teclat, so desactivable. Sense desbordaments a 1920×1080 i 1366×768; a 390×844 el joc es mostra amb controls tàctils.

## Algoritme START de referència (diapositives 30–32)
1. Camina? → **VERD**.
2. Respira? No → obre la via aèria: respira → **VERMELL**; no respira → **NEGRE**.
3. FR > 30 rpm → **VERMELL**.
4. Perfusió: pols radial absent o ompliment capil·lar > 2 s → **VERMELL**.
5. Obeeix ordres senzilles? No → **VERMELL**; sí → **GROC**.

Camí necessari: els passos fins al que decideix (el pas 4 es compleix amb el pols radial o amb l'ompliment capil·lar). Qualsevol pas posterior al decisiu o el monitor és innecessari.

## Avaluació (100 punts → nota = 1 + 9 × punts/100)
| Bloc | Pes | Com es calcula |
| --- | --- | --- |
| Precisió del triatge | 45 | Per víctima triada: encert 1; sobretriatge 0,5; infratriatge 0 (l'infratriatge resta el doble que el sobretriatge). Mitjana sobre **totes** les víctimes que s'havien de triar a l'hospital (les no triades compten 0) |
| Camí de l'algoritme | 15 | Per víctima: 1 si ha fet tots els passos necessaris; −0,25 per pas innecessari, −0,25 si l'ordre no és el de START, −0,25 si el recompte de FR s'allunya més de 4 rpm; 0 si falta un pas necessari |
| Gestió de recursos | 15 | Mitjana de: decisions de primer contacte correctes, zona de l'hospital correcta, polsera al canell o turmell, vermelles arribades a temps |
| Seguretat i escena | 10 | 10 − 3 per entrada a la zona vermella − 0,5 per xoc fort (mínim 0), multiplicat per la fracció de víctimes ateses |
| Temps | 15 | Temps mitjà de triatge: ≤ 30 s → 1; 60 s → 0,5; ≥ 120 s → 0 (lineal), multiplicat per la fracció de víctimes triades |

## Criteris d'acceptació
1. `node tests/start.test.mjs`: els 6 casos de la diapositiva 31 i tots els arquetips de `data/scenario.js` donen el color esperat.
2. `node tests/eval.test.mjs`: una partida perfecta simulada treu ≥ 9; una partida buida treu 1; un infratriatge resta més que un sobretriatge.
3. `python tests/e2e.py http://localhost:8765/ <dir>`: entrada, briefing, conducció automàtica fins a un avís, primer contacte, hospital, triatge, debriefing i PDF a 1920×1080 i 1366×768 sense errors de consola.

## F2 · Avatar, comunicacions del SEM i món dinàmic (decisions del professor, 17-12-2026)
| Pregunta | Decisió |
| --- | --- |
| Avatar | L'alumne tria **TES noia** o **TES noi** abans de començar; és el seu avatar jugable, amb l'uniforme del SEM |
| Terminologia | Tots els conceptes, del **SEM Catalunya**: CECOS, CECAT, unitat SVB, Àrea Sanitària, PMA, PME |
| Comunicacions | Trucades del **CECOS** i avisos del **CECAT** com a notificacions |

**REQ-12** Selector d'avatar al briefing (TES noia / TES noi). Sense avatar no es pot començar. Es desa amb la partida i es veu al HUD i al box.
**REQ-13** Avatar a peu: <kbd>F</kbd> baixa i puja de l'ambulància (aturada); a peu es camina amb WASD (Maj per córrer) i la càmera s'acosta. El primer contacte només es pot fer a peu, a menys de 14 m de l'avís; per carregar una víctima l'ambulància ha de ser a menys de 30 m.
**REQ-14** Trucades del **CECOS** (Centre Coordinador del SEM): cada avís arriba com a trucada entrant que sona fins que es respon (botó o <kbd>R</kbd>); l'avís no s'assigna ni apareix al mapa fins que es respon. Una sola trucada visible; la resta, en cua amb comptador. Avisos del **CECAT** (SISMICAT, zona vermella, rèpliques, talls) i del **PMA Glòries** com a notificacions informatives. Tot queda al registre de comunicacions.
**REQ-15** Rèpliques (CECAT): sacsejada, so, runa que talla un tram de carrer (col·lisió) i GPS que recalcula. Cada rèplica pot portar un avís nou del CECOS (avisos 5 i 6).
**REQ-16** Retriatge: un groc amb TCE triat com a groc empitjora al PMA al cap de 4 min (deixa d'obeir); el PMA ho notifica i l'alumne ha de tornar a les Glòries i fer el retriatge al box. Compta a «Gestió de recursos» només si algun pacient ha empitjorat.
**REQ-17** Imatge del SEM segons les fotos de referència del professor (17-12-2026): uniforme amb jaqueta groc fluorescent, part baixa, coll i avantbraços taronja fluorescent, bandes reflectants, pantaló blau marí amb bandes a la canyella i botes negres; ambulància groga amb franja de quadres vermells i grocs, estrella de la vida blava, «emergències mèdiques», 112, «SUPORT VITAL BÀSIC» i «AMBULÀNCIA» invertit al davant. Colors a `UNIFORM` (`data/scenario.js`) i als scripts de `tools/blender/`.

**Pendent de l'F2:** geometria real d'OpenStreetMap (Diagonal, Gran Via i plaça de les Glòries al seu lloc), més tasques secundàries (senyalitzar una fuga de gas, informar el CECAT d'un edifici en ruïna).
