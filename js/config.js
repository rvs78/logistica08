// Configuració de l'aula (spec 003 · REQ-01).
// Contrasenya de classe de Logística (la de logistica01–07): només se'n desa l'empremta SHA-256.
export const PASS_SHA256 = 'a017f2a772b109f4ab9073155516fd71797d3a1fc329f228f35fb087050f8eb8';
export const EMAIL_RE = /^[a-z0-9._%+-]+@isvh\.cat$/;
export const STORE = 'lse-replica-bcn-v1';
export const VERSION = 1;
export const APP_NAME = 'Rèplica BCN';
export const ACTIVITY = 'Triatge START en món obert';
export const MODULE = '0053 Logística sanitària en emergències';
export const COURSE = 'CFGM Emergències Sanitàries (TES)';
export const GROUP = 'TES 1M';
export const RA = 'UD3 · La resposta';
export const SCHOOL = "Institut d'FP Sanitària Vall d'Hebron";
export const AUTHOR = 'Rubén Vallejo Sáez';
export const EMAIL = 'ruben.vallejo@isvh.cat';
// Presentació de la unitat (enllaç públic del Canva, el mateix que logistica07).
export const CANVA = 'https://www.canva.com/d/lKxb0P1eJXrR-hj';
// F5 · Rànquing de classe (Google Sheets + Apps Script, vegeu tools/sheets/README.md).
// Enganxa aquí l'URL de l'aplicació web (…/exec). Buit = rànquing desactivat.
export const RANKING_URL = '';
export const RANKING_KEY = 'rbcn-tes1m'; // ha de coincidir amb KEY a tools/sheets/Code.gs
