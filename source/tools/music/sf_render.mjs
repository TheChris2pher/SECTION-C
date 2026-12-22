// Render MIDI stems with a SoundFont: node sf_render.mjs jobs.json   (jobs: [{mid, wav, tail}])
// Needs SFBANK = folder with GeneralUser-GS.sf2 and `npm i spessasynth_core` (see README in music/).
import fs from 'fs'; import path from 'path';
const BANK = process.env.SFBANK || '/home/claude/sfbank';
const { SoundBankLoader, BasicMIDI, SpessaSynthProcessor, SpessaSynthSequencer } = await import(path.join(BANK, 'node_modules/spessasynth_core/dist/index.js'));
const SR = 44100, BUF = 128;
const ab = (p) => { const b = fs.readFileSync(p); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const sb = SoundBankLoader.fromArrayBuffer(ab(path.join(BANK, 'GeneralUser-GS.sf2')));
for (const j of JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))) {
  const midi = BasicMIDI.fromArrayBuffer(ab(j.mid));
  const synth = new SpessaSynthProcessor(SR, { eventsEnabled: false });
  synth.soundBankManager.addSoundBank(sb, 'main'); await synth.processorInitialized;
  const seq = new SpessaSynthSequencer(synth); seq.skipToFirstNoteOn = false; seq.loadNewSongList([midi]); seq.play();
  const total = Math.ceil((midi.duration + (j.tail ?? 4)) * SR), L = new Float32Array(total), R = new Float32Array(total);
  for (let f = 0; f < total; f += BUF) { const n = Math.min(BUF, total - f); seq.processTick(); synth.process(L, R, f, n); }
  const I = new Float32Array(total * 2); for (let i = 0; i < total; i++) { I[2 * i] = L[i]; I[2 * i + 1] = R[i]; }
  fs.writeFileSync(j.wav, Buffer.from(I.buffer));
}
