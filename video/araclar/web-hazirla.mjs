// Videoları tanıtım sayfası için hazırlar → frontend/public/videos/
//   - Web için yeniden kodlama (H.264 + AAC, +faststart, 3 sn'de bir anahtar kare: bölüme atlama hızlı olsun)
//   - Kapak görselleri (JPEG)
//   - Altyazı: .srt → .vtt
//   - Kullanım videosunun bölüm başlangıçları → frontend/src/landing/videoChapters.js
// Çalıştırma (video klasöründen): node araclar/web-hazirla.mjs
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const CIKTI = join(KOK, 'cikti');
const HEDEF = join(KOK, '..', 'frontend', 'public', 'videos');
const BOLUM_DOSYASI = join(KOK, '..', 'frontend', 'src', 'landing', 'videoChapters.js');
mkdirSync(HEDEF, { recursive: true });

function ffmpeg(args) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(r.stderr);
}
const mb = (f) => (statSync(f).size / 1048576).toFixed(1);

// Yeniden kodlama ayarları: düz renkli animasyon çok iyi sıkışır; ekran kaydında yazılar keskin kalsın diye CRF daha düşük
const VIDEOLAR = [
  { ad: 'tanitim-yatay', crf: 24, tune: 'animation', ses: '128k' },
  { ad: 'tanitim-dikey', crf: 24, tune: 'animation', ses: '128k' },
  // Sitede altyazı ayrı (.vtt) verildiği için altyazısı gömülmemiş sürüm kullanılır (montaj: VIDEO_ALTYAZI=0)
  { ad: 'kullanim-videosu', kaynak: 'kullanim-videosu-altyazisiz', crf: 23, tune: null, ses: '112k' },
];

for (const v of VIDEOLAR) {
  const kaynak = join(CIKTI, `${v.kaynak || v.ad}.mp4`);
  const hedef = join(HEDEF, `${v.ad}.mp4`);
  ffmpeg(['-i', kaynak, '-c:v', 'libx264', '-preset', 'slow', '-crf', String(v.crf), ...(v.tune ? ['-tune', v.tune] : []),
    '-profile:v', 'high', '-level', '4.1', '-pix_fmt', 'yuv420p', '-g', '90',
    '-c:a', 'aac', '-b:a', v.ses, '-ac', '2', '-movflags', '+faststart', hedef]);
  console.log(`${v.ad}.mp4: ${mb(kaynak)} MB → ${mb(hedef)} MB`);
}

// Kapaklar: reklamda ilk kare (oynatma başlayınca geçiş fark edilmesin), kullanım videosunda
// panelin Genel bakış ekranı (ortadaki oynat düğmesi açılış kartındaki yazıyı örtmesin)
const KAPAKLAR = [
  { ad: 'tanitim-yatay', zaman: 0 },
  { ad: 'tanitim-dikey', zaman: 0 },
  { ad: 'kullanim-videosu', zaman: 46 },
];
for (const k of KAPAKLAR) {
  const hedef = join(HEDEF, `${k.ad}.jpg`);
  ffmpeg(['-ss', String(k.zaman), '-i', join(HEDEF, `${k.ad}.mp4`), '-frames:v', '1', '-q:v', '4', hedef]);
  console.log(`${k.ad}.jpg: ${(statSync(hedef).size / 1024).toFixed(0)} KB`);
}

// Altyazı: SRT → WebVTT (virgüllü milisaniye → nokta, başlık satırı)
const srt = readFileSync(join(CIKTI, 'kullanim-videosu.srt'), 'utf8').replace(/\r/g, '').trim();
const vtt = 'WEBVTT\n\n' + srt
  .split(/\n\n+/)
  .map((blok) => blok.split('\n').slice(1).join('\n').replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2'))
  .join('\n\n') + '\n';
writeFileSync(join(HEDEF, 'kullanim-videosu.tr.vtt'), vtt, 'utf8');
console.log('kullanim-videosu.tr.vtt yazıldı');

// Bölüm başlangıçları: montaj özetindeki sahne başlangıçları (+ geçişin ortası)
const ozet = JSON.parse(readFileSync(join(KOK, '.tmp', 'montaj', 'ozet.json'), 'utf8'));
const baslangiclar = ozet.map((s, i) => (i === 0 ? 0 : Math.round((s.baslangic + 0.25) * 10) / 10));
writeFileSync(BOLUM_DOSYASI, `// Kullanım videosundaki 11 sahnenin başlangıç saniyeleri.
// video/araclar/web-hazirla.mjs üretir (montaj özetinden); elle değiştirme.
// Bölüm adları dil dosyalarında: usageVideo.chapters
export const USAGE_CHAPTER_STARTS = ${JSON.stringify(baslangiclar)};
`, 'utf8');
console.log('bölümler:', baslangiclar.join(', '));
