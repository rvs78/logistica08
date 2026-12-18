# Crèdits i llicències dels recursos

## Veus (assets/audio/voices/) · generades amb Piper TTS (MIT)
- **Català**: models `ca_ES-upc_ona-medium` i `ca_ES-upc_pau-x_low`, entrenats amb el corpus **UPC FestCat** (Universitat Politècnica de Catalunya, https://collectivat.cat/asr#upc-festcat-tts-corpora) · **CC BY-SA 3.0 ES**. Els àudios generats es distribueixen amb la mateixa llicència.
- **Castellà**: `es_ES-davefx-medium` (dataset OHF Voice, **CC0**) i `es_ES-sharvard-medium` (Sharvard Corpus, University of Edinburgh, https://datashare.ed.ac.uk/handle/10283/574 · **CC BY 3.0**).
- Regenerar: `node tools/voices/build.mjs` (cal Piper i les veus a `C:/Users/Ruben/Tools`).

## Textures (assets/tex/) · Poly Haven (https://polyhaven.com) · CC0
asphalt_02, hexagonal_concrete_paving, clay_roof_tiles, rubble, damaged_plaster, beige_wall_001, yellow_plaster, white_stucco; cel HDR blaubeuren_church_square (1k). Reduïdes i comprimides amb ffmpeg.

## Models 3D (assets/models/)
- **Personatges** (tes_f, tes_m, v_*, bomber, guardia): generats amb **MPFB 2** (extensió de MakeHuman per a Blender, GPL; només eina) i els **MakeHuman system assets (CC0)**. Uniforme del SEM pintat per script segons la foto de referència del professor. Animacions walk/idle fetes per script. Agent de trànsit genèric (sense insígnies reals). `tools/blender/build_people.py`.
- **Ambulància**: modelada per script a Blender (`tools/blender/build_ambulance.py`), imatge segons la referència del professor (groga amb quadres vermells, estrella de la vida, 112). No reprodueix logotips oficials.

## Codi de tercers
three.js 0.187 (MIT) · jsPDF (MIT) · icones Tabler (MIT) · lletres DM Sans, DM Serif Display i Atkinson Hyperlegible (OFL).
- **Botigues i rètols de la ciutat**: noms inventats (cap marca ni logotip reals), textures generades per codi (`js/world/materials.js`, `js/world/props.js`).
