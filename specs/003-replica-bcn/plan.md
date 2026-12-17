# Pla · 003 Rèplica BCN

Fases (proposta aprovada el 17-12-2026):
1. **F0 · Spec**: PRODUCT, DESIGN, spec, content-map, CLAUDE. ✔
2. **F1 · Vertical slice** (aquesta especificació): trama de 6 × 5 illes, 4 avisos i 8 víctimes, primer contacte, box START, debriefing i PDF. Veus amb la síntesi del navegador i sirena amb WebAudio.
3. **F2 · Món obert**: geometria OSM de l'Eixample Sagrada Família → Glòries, més avisos, rèpliques que tallen carrers, retriatge dels grocs, tasques secundàries (senyalitzar, informar el CECAT, cobrir amb respecte).
4. **F3 · Art i so**: textures i retrats amb IA (OpenRouter), veus TTS, música per capes, vídeo d'introducció (HyperFrames/Remotion).
5. **F4 · Debriefing complet**: mapa de calor del recorregut, PDF ampliat, selector de qualitat, joystick tàctil.
6. **F5 · Rànquing de classe** (opcional, Supabase o Sheets).

Arquitectura de l'F1:
- `js/app.js` encaminament i estat (entrada → briefing → ciutat ⇄ hospital → debriefing), desat a `localStorage`.
- `js/world/game.js` escena three.js, càmera, bucle; `js/world/city.js` geometria de l'Eixample; `js/world/car.js` conducció i col·lisions; `js/world/nav.js` graf de carrers i camí més curt.
- `js/triage/start.js` algoritme de referència i avaluació del camí; `js/triage/box.js` box en primera persona; `js/triage/contact.js` primer contacte.
- `js/eval.js` puntuació pura; `js/report.js` PDF; `js/hud.js` minimapa i ràdio; `js/audio/sfx.js` sirena, motor, sons i veu.
