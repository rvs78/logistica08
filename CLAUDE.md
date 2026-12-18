# Rèplica BCN · instruccions per a Claude

Joc estàtic (GitHub Pages, sense compilació) de triatge START en món obert per a la UD3 · La resposta del mòdul 0053 (TES 1M). Llegeix `specs/003-replica-bcn/spec.md`, `DESIGN.md` i `content-map.md` abans de canviar res.
- Tot el text per a l'alumnat en català; cap afirmació mèdica fora del mapa de continguts (UD3, diapositives 30–32 per a START).
- L'algoritme de referència és només a `js/triage/start.js` (funció pura, amb proves); les víctimes, els avisos i la ciutat, només a `data/scenario.js`.
- Coordenades del món en metres: x cap a l'est (Besòs), z cap al sud (mar); illa de 113,3 m + carrer de 20 m.
- three.js 0.187 a `vendor/three.module.js` + `vendor/three.core.js` (import map a `index.html`).
- Abans de publicar: `node tests/start.test.mjs`, `node tests/eval.test.mjs` i `python tests/e2e.py http://localhost:8765/ <dir>` sense errors; puja `version.json`.
- Terminologia del SEM Catalunya: CECOS (Centre Coordinador del SEM, trucades i avisos), CECAT (Protecció Civil), unitat SVB, Àrea Sanitària amb PMA i PME. L'uniforme de l'avatar és a `UNIFORM` (pendent de validar).
- Triatge (des del 18-12-2026): primer contacte al carrer, maniobres a bord i fitxa amb color START al PMA (`js/triage/card.js`). Trasllat a `js/transport.js` i interiors 3D a `js/world/interior.js`. El box per passos (`js/triage/box.js`) ja no s'obre; només se'n fa servir `patientSVG`.
- Balanç (F4): línia de temps i mapa del recorregut a `js/debrief.js`; diapositives de cada error a `SLIDES` (`js/eval.js`).
- Recursos: textures a `assets/tex` (Poly Haven), models a `assets/models` (scripts a `tools/blender/`, cal Blender 4.5 + MPFB), veus a `assets/audio/voices` (`node tools/voices/build.mjs` després de canviar qualsevol frase de `data/scenario.js` o `data/voices.js`). Crèdits a `assets/CREDITS.md`.
