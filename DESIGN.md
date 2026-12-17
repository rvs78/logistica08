# DESIGN · «Rèplica BCN»

> **Des del 17-12-2026 mana `DESIGN-BRIEF.md` (rediseny «videojoc», tema «Torn de nit · SEM»).** Aquest document descriu el sistema de l'F1, que es manté al box de triatge clínic.

Mateix sistema visual que logistica06–07 (presentacions del mòdul) a les pantalles de fora del joc: navy `#1E2742`, tinta `#2B3142`, terracota `#A9502A` per a l'urgència i els avisos del CECAT, DM Serif Display als títols, DM Sans a la interfície (Atkinson Hyperlegible opcional), icones Tabler (traç 2 px).

Colors de triatge (mai sols: sempre amb lletra, paraula i forma):
- **Vermell** `#C62828` · ■ · «V» · Immediat
- **Groc** `#E0A800` · ▲ · «G» · Diferible
- **Verd** `#2E7D32` · ● · «Vd» · Lleu
- **Negre** `#1B1B1B` · ✕ · «N» · Mort / irrecuperable

## Element memorable: la ràdio
Al carrer, el panell inferior esquerre és el registre de la ràdio (el que a logistica07 era la sala de coordinació): cada missatge entra amb hora d'operació (H+hh:mm), qui parla (CECAT, SEM, companya) i el text, que també es llegeix en veu alta. Els avisos del CECAT van en terracota.

## Pantalles
- **Entrada** (com logistica07): formulari a l'esquerra, imatge de portada a la dreta, peu amb el logo de l'ISVH, el mòdul, l'autor i el correu.
- **Briefing**: el cas (terratrèmol, H+6, fase secundària), els controls i com es puntua.
- **Ciutat** (3D, pantalla completa): càmera zenital 3/4 que segueix l'ambulància. HUD: rellotge d'operació i fase (dalt esquerra), minimapa amb avisos i hospital (dalt dreta), ràdio (baix esquerra), ocupació de l'ambulància i sirena (baix dreta). Quan s'arriba a un avís: diàleg de «primer contacte» a peu.
- **Box de triatge** (primera persona): la víctima a la llitera al centre, botons d'acció a l'esquerra, fitxa de constants a la dreta (només el que s'ha mesurat), cronòmetre, i a sota els quatre colors i les zones de l'hospital.
- **Debriefing**: nota, barres per bloc, matriu de confusió del triatge, línia de temps i explicació de cada error; botó de l'informe PDF.

## Ciutat
Eixample procedural: illes de 113,3 m amb xamfrans, carrers de 20 m, noms reals. Edificis de 5–8 plantes en tons pedra i ocre, alguns parcialment esfondrats; runa, cotxes, cinta d'abalisament, pols. Fites: Sagrada Família (silueta), Torre Glòries. L'hospital de campanya són tendes blanques amb creu al centre de les Glòries.

## Moviment
Vibració de càmera a cada rèplica i parpelleig de les llums de l'ambulància; `prefers-reduced-motion` ho desactiva.
