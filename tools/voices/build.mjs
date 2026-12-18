// Genera les veus del joc amb Piper TTS (local, gratuït) i ffmpeg: MP3 mono 22 kHz a assets/audio/voices/.
// Ús: node tools/voices/build.mjs   (variables opcionals: PIPER=…\piper.exe  VOICES=…\piper-voices)
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { allLines, voiceKey, VOICE_DEFS } from '../../data/voices.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const PIPER = process.env.PIPER || 'C:/Users/Ruben/Tools/piper/piper/piper.exe';
const VOICES = process.env.VOICES || 'C:/Users/Ruben/Tools/piper-voices';
const OUT = join(ROOT, 'assets', 'audio', 'voices');
mkdirSync(OUT, { recursive: true });
const lines = allLines(), manifest = {};
let made = 0;
for (const { voice, text } of lines) {
  const def = VOICE_DEFS[voice], key = voiceKey(voice, text), mp3 = join(OUT, key + '.mp3');
  if (existsSync(mp3) && !process.env.FORCE) { manifest[key] = `${key}.mp3`; continue; }
  const wav = join(tmpdir(), key + '.wav');
  const args = ['--model', join(VOICES, def.model + '.onnx'), '--output_file', wav, '--length_scale', String((1 / (def.rate || 1)).toFixed(3)), '--sentence_silence', '0.25'];
  if (def.speaker != null) args.push('--speaker', String(def.speaker));
  const p = spawnSync(PIPER, args, { input: text + '\n', encoding: 'utf8' });
  if (!existsSync(wav)) { console.error('PIPER FAIL', voice, text, p.stderr?.slice(-300)); continue; }
  // To (pitch) sense canviar la durada: asetrate + atempo; normalització i MP3.
  const sr = def.model.includes('x_low') ? 16000 : 22050, f = def.pitch || 1;
  const af = `asetrate=${Math.round(sr * f)},aresample=22050,atempo=${(1 / f).toFixed(4)},highpass=f=70,loudnorm=I=-17:TP=-1.5:LRA=9`;
  const q = spawnSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', wav, '-af', af, '-ac', '1', '-ar', '22050', '-c:a', 'libmp3lame', '-b:a', '40k', mp3], { encoding: 'utf8' });
  rmSync(wav, { force: true });
  if (q.status !== 0) { console.error('FFMPEG FAIL', key, q.error?.message || q.stderr); continue; }
  manifest[key] = `${key}.mp3`;
  made++;
}
if (Object.keys(manifest).length === lines.length) {
  writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest));
} else {
  console.error('Falten locucions. Es conserva el manifest anterior.');
  process.exitCode = 1;
}
console.log(`veus: ${lines.length} frases, ${made} generades ara, manifest amb ${Object.keys(manifest).length} entrades`);
