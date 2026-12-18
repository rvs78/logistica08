# Tasques · F1

- [x] T01 Documents F0 (PRODUCT, DESIGN, CLAUDE, spec, content-map, plan)
- [x] T02 `data/scenario.js`: carrers, avisos, arquetips de víctima, zones de l'hospital
- [x] T03 `js/triage/start.js` + `tests/start.test.mjs`
- [x] T04 `js/eval.js` + `tests/eval.test.mjs`
- [x] T05 Ciutat, ambulància, col·lisions, GPS i HUD
- [x] T06 Primer contacte i hospital (box START)
- [x] T07 Entrada, briefing, debriefing i PDF
- [~] T08 `tests/e2e.py` escrit; pendent d'executar (falta el paquet playwright de Python). Recorregut fet a mà al navegador a 1366×768 i 1920×1080

## Pendents detectats a la prova manual (17-12-2026)
- Rendiment no mesurat en un portàtil real del centre (la prova es va fer amb el navegador en segon pla).
- Perspectiva: a 1920×1080 els terrats propers tapen part del carrer; valorar càmera ortogràfica a l'F2.
- Pas de vianants: es veuen com a línies, no com a ratlles.

# Tasques · F2 (17-12-2026)
- [x] T09 Selector d'avatar TES noia / TES noi i avatar 3D amb l'uniforme (`js/world/avatar.js`)
- [x] T10 Mode a peu: baixar/pujar (F), caminar, primer contacte a peu, llitera amb l'ambulància a prop
- [x] T11 Trucades del CECOS i notificacions del CECAT i del PMA (`js/notify.js`)
- [x] T12 Rèpliques: runa, carrer tallat, GPS que recalcula, avisos 5 i 6
- [x] T13 Retriatge dels grocs que empitjoren al PMA (puntuació i informe)
- [x] T14 Terminologia SEM: unitat SVB Glòries 1, PMA, Àrea Sanitària, zones del PMA; livery Battenberg verd fluorescent
- [ ] T15 Geometria real d'OpenStreetMap (Diagonal, Gran Via, Glòries)
- [ ] T16 Tasques secundàries: senyalitzar una fuga de gas, informar el CECAT d'un edifici en ruïna
- [x] T17 Uniforme i ambulància del SEM segons les fotos del professor (17-12-2026)

# Tasques · F3 art i so (17-12-2026, avançada a petició del professor)
- [x] T18 Eines: Blender 4.5 LTS, Blender MCP (registrat a Claude Code), MPFB 2 + MakeHuman CC0, Piper TTS amb veus ca/es
- [x] T19 Textures PBR (Poly Haven, CC0) i cel HDR; comprimides (3,3 MB)
- [x] T20 Personatges GLB (TES noia/noi amb uniforme, 6 víctimes, bomber) amb walk/idle; vianants a les voreres
- [x] T21 Ambulància del SEM a Blender (Battenberg verd fluorescent, pont de llums animat)
- [x] T22 68 frases amb veu (CECOS, CECAT, PMA, company/a, TES, víctimes en català i castellà) amb filtre de ràdio i cua
- [x] T23 Ambient de ciutat i música per capes (conducció, urgència, box)
- [ ] T24 Vídeo d'introducció (lemo-opuscar / HyperFrames)
- [ ] T25 Comprimir els GLB (meshopt) i mesurar rendiment en un portàtil del centre

# Tasques · Rediseny «videojoc» (design-team, 17-12-2026)
- [x] T26 DESIGN-BRIEF.md (tema «Torn de nit · SEM») i lletra Barlow Condensed (OFL)
- [x] T27 Motion graphic d'intro (js/intro.js), es pot saltar i respecta reduced motion
- [x] T28 Pantalla de títol amb menú i «Fitxa del TES»; selecció de TES amb models 3D (js/preview.js)
- [x] T29 HUD i «Informe del torn» (qualificació S–D) amb el nou sistema (css/game.css)

# Tasques · F4 balanç i informe (18-12-2026)
- [x] T30 La partida registra el recorregut (un punt cada 2 s), xocs, entrades a la zona vermella, arribada al PMA i parades (`js/play.js`)
- [x] T31 Línia de temps del torn per víctima: trucada, primer contacte, a bord, PMA, triatge, retriatge, temps límit i parada (`js/debrief.js`, SVG)
- [x] T32 Mapa del recorregut amb mapa de calor, traça (ambulància / a peu), avisos i incidències (`js/debrief.js`, canvas)
- [x] T33 Cada error porta la diapositiva de la UD3 i el bloc «Per repassar» les agrupa (`js/eval.js`, `SLIDES`)
- [x] T34 Informe PDF ampliat: per repassar, línia de temps, mapa i seqüència per víctima (6–7 pàgines)
- [x] T35 Opció «Lletra d'alta llegibilitat» (Atkinson Hyperlegible) a Opcions
- [x] T36 Cobrir un vermell que ja ha entrat en parada no compta com a error de primer contacte (prova a `tests/eval.test.mjs`)

# Tasques · Prioritat START i conducció en 3a persona (18-12-2026, abans de l'F5)
- [x] T37 Càmera en 3a persona darrere l'ambulància; tecla V: cabina en 1a persona (tauler, volant, pilars); a peu, darrere el TES
- [x] T38 Minimapa orientat segons la marxa (direcció amunt), brúixola i avisos fora de camp enganxats a la vora
- [x] T39 Les veus passen per una sola cua (la resposta del TES ja no se solapa amb la ràdio del CECOS)
- [x] T40 15 casos START (3 verds, 3 grocs, 7 vermells, 2 negres) amb veus noves
- [x] T41 Interior 3D de l'ambulància (`js/world/interior.js`): llitera amb la víctima, monitor amb ECG, oxigen, DEA, armariets
- [x] T42 Atenció a bord (`js/triage/card.js`): maniobres immediates (via aèria, hemorràgia, PLS; la RCP/DEA és una opció trampa) i «Envia a l'Hospital de Campanya» → fitxa de pistes (com a logistica01) i color START + polsera; pista amb l'esquema START (compta ×0,8)
- [x] T43 Puntuació: el bloc «Camí de l'algoritme» passa a «Maniobres immediates»; la zona la posa el PMA segons el color
- [x] T44 Ciutat: façanes variades, botigues (noms inventats), runa, contenidors, senyals, trànsit, gent corrent i agents de trànsit
- [ ] T45 Validar amb la UD3 (diap. 30–31) les maniobres immediates i la RCP com a opció incorrecta

# Tasques · F5 rànquing de classe (18-12-2026)
- [x] T46 Apps Script per al full de càlcul (`tools/sheets/Code.gs`): una fila per partida, rànquing amb la millor partida de cada alumne, només nom i inicial; sense duplicats; evita fórmules injectades
- [x] T47 El joc envia cada partida en acabar i la deixa a la safata si no hi ha connexió (`js/ranking.js`)
- [x] T48 «Rànquing de la classe» al menú de títol i al balanç (top 3 amb medalles, «tu» destacat)
- [ ] T49 El professor crea el full, implementa l'Apps Script i enganxa l'URL a `RANKING_URL` (`tools/sheets/README.md`)

# Tasques · Balanç final i revisió a fons (18-12-2026)
- [x] T50 Balanç: «Què has de millorar» (ordenat pels punts perduts, amb diapositiva), punts forts, errors per tipus i «Lliura l'informe» (desa el PDF / comparteix-lo); també al PDF
- [x] T51 Revisió de lògica: vermell en parada abans del contacte (cobrir-lo és el correcte), fitxa coherent si empitjora o entra en parada, obrir la via aèria abans de dir negre, avisos de rèpliques en reprendre, noms a les víctimes, textos del flux nou
- [x] T52 Revisió UX/a11y: botons de primer contacte llegibles, contrast de l'atenció a bord, botons d'acció sempre visibles, modal inert, focus, mòbil
- [x] T53 Revisió física/gràfics/àudio: càmera que no entra als edificis i més alta, controls a peu relatius al TES, sortida a peu lliure, 3 cercles de col·lisió de l'ambulància, conductor a l'esquerra, so silenciat de debò, veus i música que no passen a la partida següent, sirena sense límit, teulades de les tendes, figurants més lleugers
