// randevumtakip tanıtım videosu (35–40 sn, seslendirmesiz): yatay 1920×1080 ve dikey 1080×1920.
//   node reklam/uret.mjs                 → iki yön, tam video
//   node reklam/uret.mjs --test 3,9,13   → yalnızca verilen saniyelerden test kareleri (PNG)
//   node reklam/uret.mjs --yon dikey     → tek yön
// Gerekenler: ffmpeg, Playwright, kullanım videosunun ham kayıtları (.tmp/ham), reklam/muzik.flac
import { chromium } from 'playwright';
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  RENK, selin, ayse, koltuktakiMusteri, salonArka, geceOdasi, sabahResepsiyon, dizustu,
  calanTelefon, defter, makas, kupa, logoKarti, dijitalSaat, geceCamı, gunes, cepTelefonu,
} from './cizim.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const HAM = join(KOK, '.tmp', 'ham');
const ARA = join(KOK, '.tmp', 'reklam', 'uretim');
const CIKTI = join(KOK, 'cikti');
const FPS = 30;
const GECIS = 0.3;
mkdirSync(ARA, { recursive: true });
mkdirSync(CIKTI, { recursive: true });

const args = process.argv.slice(2);
const testSaniyeleri = args.includes('--test') ? args[args.indexOf('--test') + 1].split(',').map(Number) : null;
const yonler = args.includes('--yon') ? [args[args.indexOf('--yon') + 1]] : ['yatay', 'dikey'];
const BOYUT = { yatay: { W: 1920, H: 1080 }, dikey: { W: 1080, H: 1920 } };
const FONT = `Segoe UI, system-ui, sans-serif`;

function ffmpeg(a) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...a], { encoding: 'utf8', maxBuffer: 1 << 26 });
  if (r.status !== 0) throw new Error(`ffmpeg hata:\n${(r.stderr || '').slice(-2500)}`);
}
const sure = (f) => Number(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout);

// ---------- Metinler ----------
const METIN = {
  selin1: 'Bir saniye canım… Alo? Yarın üçe mi? Dur bakayım…',
  selin2: 'Ne saç bitiyor ne telefon…',
  ayse: 'Salon kapalı ama dert değil, randevumu şimdi alırım.',
  anlatici1: 'RandevumTakip ile müşterileriniz randevusunu günün her saati kendisi alır.',
  anlatici2: 'Siz de randevuları, personeli ve izinleri tek panelden yönetirsiniz.',
  selin3: 'Artık telefonla değil, müşterimle ilgileniyorum.',
};

// ---------- Zaman yardımcıları ----------
const yumusak = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const geriSek = (x) => { if (x <= 0) return 0; if (x >= 1) return 1; const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const goz = (t, kayma = 0) => (((t + kayma) % 3.3) < 0.13 ? 0.05 : 1);
const konusma = (t, bas, son) => (t > bas && t < son - 0.4 ? 0.12 + 0.7 * Math.abs(Math.sin((t - bas) * 10.5)) * (0.6 + 0.4 * Math.sin((t - bas) * 3.1)) : 0);

// ---------- Konuşma balonu (çıktı koordinatlarında) ----------
function sar(metin, enFazla) {
  const satirlar = [];
  let s = '';
  for (const k of metin.split(' ')) {
    if ((s + ' ' + k).trim().length > enFazla && s) { satirlar.push(s); s = k; } else s = (s + ' ' + k).trim();
  }
  if (s) satirlar.push(s);
  return satirlar;
}
function balon({ x, y, w, metin, font, kuyruk, t, bas, son }) {
  const p = geriSek((t - bas) / 0.35) * (1 - yumusak((t - (son - 0.25)) / 0.25));
  if (p <= 0.001) return '';
  const pad = font * 0.7;
  const satirlar = sar(metin, Math.floor((w - 2 * pad) / (font * 0.5)));
  const h = pad * 2 + satirlar.length * font * 1.28;
  const [tx, ty] = kuyruk;
  const kx = Math.min(Math.max(tx, x + 60), x + w - 60);
  const altta = ty > y + h;
  const ky = altta ? y + h : y;
  const ox = kx;
  const oy = altta ? y + h : y;
  return `<g transform="translate(${ox},${oy}) scale(${p}) translate(${-ox},${-oy})">
    <rect x="${x + 6}" y="${y + 9}" width="${w}" height="${h}" rx="${font * 0.9}" fill="#000" opacity=".12"/>
    <path d="M${kx - 26},${ky} L${tx},${ty} L${kx + 26},${ky} Z" fill="#ffffff" stroke="${RENK.murekkep}" stroke-width="4" stroke-linejoin="round"/>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${font * 0.9}" fill="#ffffff" stroke="${RENK.murekkep}" stroke-width="4"/>
    <path d="M${kx - 22},${ky + (altta ? -3 : 3)} L${kx + 22},${ky + (altta ? -3 : 3)}" stroke="#ffffff" stroke-width="8"/>
    ${satirlar.map((s, i) => `<text x="${x + w / 2}" y="${y + pad + font * (0.98 + i * 1.28)}" font-family="${FONT}" font-size="${font}" font-weight="600" fill="${RENK.murekkep}" text-anchor="middle">${s}</text>`).join('')}
  </g>`;
}

// Dikey kadraj: yatay dünyanın x0'dan başlayan 607,5 px genişliğindeki dilimi 1,778 kat büyütülür
const DIKEY_OLCEK = 1920 / 1080;
const dunya = (yon, x0, icerik) => (yon === 'yatay' ? icerik : `<g transform="scale(${DIKEY_OLCEK}) translate(${-x0},0)">${icerik}</g>`);

// ---------- Sahneler ----------
// A) Salon: telefon üst üste çalıyor, Selin saç keserken defter karıştırıyor
function sahneA(t, yon) {
  const d = yon === 'dikey';
  const selinPoz = d ? 'translate(905,850) scale(0.95)' : 'translate(830,850) scale(1.25)';
  const musteriX = d ? 1215 : 1230;
  const telefon = d ? `<rect x="762" y="448" width="78" height="12" rx="5" fill="#c99a73"/>` + calanTelefon(801, 404, t, { rozet: 2 + Math.min(2, Math.floor(t / 2.4)) }) : calanTelefon(270, 470, t, { rozet: 2 + Math.min(2, Math.floor(t / 2.4)) });
  const makasAcik = 0.5 + 0.5 * Math.sin(t * 11);
  const defterAci = -12 + 8 * Math.sin(t * 2.2);
  const sahne = `${salonArka()}${koltuktakiMusteri(musteriX, 700)}${telefon}
    <g transform="${selinPoz}">${selin({
      agizAcik: konusma(t, 0.9, 6.7), goz: goz(t), ifade: 'normal', bas: -10 + 3 * Math.sin(t * 1.7),
      sol: [[-62, -228], [-110, -150], [-60, -120]], solEl: defter(-60, -112, defterAci) + cepTelefonu(-62, -300, -28, { olcek: 1.25 }),
      sag: [[62, -228], [150, -262 + 6 * Math.sin(t * 5)], [250, -300 + 8 * Math.sin(t * 5)]], sagEl: makas(262, -304 + 8 * Math.sin(t * 5), -20, makasAcik),
    })}</g>`;
  const b = d
    ? balon({ x: 70, y: 250, w: 940, metin: METIN.selin1, font: 58, kuyruk: [380, 640], t, bas: 0.8, son: 6.7 })
    : balon({ x: 260, y: 40, w: 900, metin: METIN.selin1, font: 46, kuyruk: [780, 300], t, bas: 0.8, son: 6.7 });
  return dunya(yon, 700, sahne) + b;
}

// B) Selin yorgun (yakın plan), elinde yine çalan telefon
function sahneB(t, yon) {
  const d = yon === 'dikey';
  const z = d ? 2.5 : 1.75;
  const yakin = 1 + 0.04 * yumusak(t / 4.4);
  const [cx, cy] = d ? [890, 560] : [900, 560];
  const [W, H] = d ? [1080, 1920] : [1920, 1080];
  const sahne = `${salonArka()}${koltuktakiMusteri(1230, 700)}
    <g transform="translate(830,850) scale(1.25) rotate(${-2 + 1.5 * Math.sin(t * 1.3)})">${selin({
      agizAcik: konusma(t, 0.5, 4.2), goz: goz(t, 1), ifade: 'yorgun', bas: 6 + 2 * Math.sin(t * 1.1),
      sol: [[-62, -228], [-96, -140], [-82, -64]], solEl: `<g transform="translate(-82,-60) scale(0.8)">${calanTelefon(0, 0, t, { rozet: 5 })}</g>`,
      sag: [[62, -228], [96, -140], [84, -70]],
    })}</g>`;
  const b = d
    ? balon({ x: 140, y: 230, w: 800, metin: METIN.selin2, font: 64, kuyruk: [520, 620], t, bas: 0.4, son: 4.25 })
    : balon({ x: 1080, y: 150, w: 640, metin: METIN.selin2, font: 50, kuyruk: [1000, 330], t, bas: 0.4, son: 4.25 });
  return `<g transform="translate(${W / 2},${H / 2}) scale(${z * yakin}) translate(${-cx},${-cy})">${sahne}</g>${b}`;
}

// C) Gece: Ayşe kanepede telefondan randevu alıyor
function sahneC(t, yon) {
  const d = yon === 'dikey';
  const ek = d ? geceCamı(760, 20) + dijitalSaat(1180, 110, '23:40', { gece: true }) : dijitalSaat(640, 210, '23:40', { gece: true });
  const sahne = `${geceOdasi()}${ek}
    <g transform="${d ? 'translate(1010,700) scale(0.8)' : 'translate(1000,690) scale(1.2)'}">${ayse({
      agizAcik: konusma(t, 0.7, 5.6), goz: goz(t, 0.7), ifade: 'mutlu', bas: 4 + 3 * Math.sin(t * 1.2),
      parmak: Math.max(0, Math.sin(t * 9)) * (t > 0.6 ? 1 : 0),
    })}</g>`;
  const b = d
    ? balon({ x: 60, y: 470, w: 960, metin: METIN.ayse, font: 54, kuyruk: [540, 740], t, bas: 0.6, son: 5.6 })
    : balon({ x: 1130, y: 230, w: 680, metin: METIN.ayse, font: 46, kuyruk: [1080, 380], t, bas: 0.6, son: 5.6 });
  return dunya(yon, 706, sahne) + b;
}

// E) Sabah: Selin panelde dolu randevuları görüp gülümsüyor
function sahneE(t, yon) {
  const d = yon === 'dikey';
  const sahne = d
    ? `${sabahResepsiyon()}${gunes(1330, 260, t)}${dijitalSaat(1000, 250, '08:30')}
      <g transform="translate(1300,880) scale(0.8)">${selin({ ifade: 'mutlu', goz: goz(t, 2), bas: -8 + 2 * Math.sin(t * 1.5), bacak: false, sol: [[-62, -228], [-120, -140], [-150, -110]], sag: [[62, -228], [70, -140], [20, -110]] })}</g>
      ${dizustu(1040, 712, 0.62, '#panelGoruntu')}`
    : `${sabahResepsiyon()}${dijitalSaat(1120, 250, '08:30')}
      <g transform="translate(1340,880) scale(1.25)">${selin({ ifade: 'mutlu', goz: goz(t, 2), bas: -8 + 2 * Math.sin(t * 1.5), bacak: false, sol: [[-62, -228], [-120, -140], [-150, -110]], sag: [[62, -228], [70, -140], [20, -110]] })}</g>
      ${dizustu(820, 712, 0.95, '#panelGoruntu')}${kupa(1500, 700, t)}`;
  return dunya(yon, 830, sahne);
}

// G) Kapanış: Selin sakin saç kesiyor, telefon sessiz; logo ve adres
function sahneG(t, yon) {
  const d = yon === 'dikey';
  const makasAcik = 0.4 + 0.3 * Math.sin(t * 6);
  const sahne = `${salonArka()}${koltuktakiMusteri(d ? 1215 : 1230, 700)}${d ? `<rect x="762" y="448" width="78" height="12" rx="5" fill="#c99a73"/>` + calanTelefon(801, 404, t, { calar: false }) : calanTelefon(270, 470, t, { calar: false })}
    <g transform="${d ? 'translate(905,850) scale(0.95)' : 'translate(830,850) scale(1.25)'}">${selin({
      agizAcik: konusma(t, 0.5, 4.6), goz: goz(t, 0.4), ifade: 'mutlu', bas: 4 + 2 * Math.sin(t * 1.2),
      sol: [[-62, -228], [-20, -300], [40, -330]],
      sag: [[62, -228], [150, -250 + 4 * Math.sin(t * 3)], [240, -290 + 4 * Math.sin(t * 3)]], sagEl: makas(252, -294 + 4 * Math.sin(t * 3), -10, makasAcik),
    })}</g>`;
  const b = d
    ? balon({ x: 70, y: 250, w: 940, metin: METIN.selin3, font: 58, kuyruk: [380, 640], t, bas: 0.5, son: 4.6 })
    : balon({ x: 260, y: 60, w: 860, metin: METIN.selin3, font: 46, kuyruk: [780, 300], t, bas: 0.5, son: 4.6 });
  const lp = yumusak((t - 4.8) / 0.6);
  const [W, H] = d ? [1080, 1920] : [1920, 1080];
  const logo = lp > 0
    ? `<rect width="${W}" height="${H}" fill="${RENK.krem}" opacity="${0.82 * lp}"/>
       <g transform="translate(${W / 2},${H / 2 - (d ? 80 : 30)}) scale(${(d ? 1.25 : 1.45) * (0.9 + 0.1 * lp)}) translate(${-W / 2},${-(H / 2)})">${logoKarti(W / 2, H / 2, lp)}</g>`
    : '';
  return dunya(yon, 700, sahne) + b + logo;
}

// ---------- Gerçek ekran kayıtlı bölümler (ffmpeg) ----------
const isaret = (sahne) => JSON.parse(readFileSync(join(HAM, sahne, 'isaretler.json'), 'utf8'));
const kayit = (sahne) => join(HAM, sahne, `${sahne}.webm`);

// Anlatıcı yazısı: büyük, okunaklı, saydam PNG (fade ffmpeg'de)
function anlaticiHtml(metin, { W, H, x, y, w, font, renk, vurgu }) {
  const html = metin.replace('RandevumTakip', `<b style="color:${vurgu}">RandevumTakip</b>`);
  return `<div style="position:absolute;left:${x}px;top:${y}px;width:${w}px;font-family:${FONT};font-size:${font}px;line-height:1.22;font-weight:700;color:${renk};letter-spacing:-0.5px">${html}</div>`;
}

const BOLUMLER = [
  { ad: 'A', sure: 7.0, ciz: sahneA },
  { ad: 'B', sure: 4.4, ciz: sahneB },
  { ad: 'C', sure: 5.8, ciz: sahneC },
  { ad: 'D', sure: 5.8, kayit: 'telefon' },
  { ad: 'E', sure: 2.6, ciz: sahneE },
  { ad: 'F', sure: 6.0, kayit: 'panel' },
  { ad: 'G', sure: 8.6, ciz: sahneG },
];

async function pngOlustur(sayfa, dosya, govde, { W, H }, seffaf = true) {
  await sayfa.setViewportSize({ width: W, height: H });
  await sayfa.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>*{margin:0;box-sizing:border-box}html,body{width:${W}px;height:${H}px;background:transparent;overflow:hidden}</style></head><body>${govde}</body></html>`);
  await sayfa.screenshot({ path: dosya, omitBackground: seffaf });
}

// D) Müşteri telefonu (gerçek kayıt) + anlatıcı 1   F) Panel (gerçek kayıt) + anlatıcı 2
async function kayitBolumu(b, yon, sayfa) {
  const { W, H } = BOYUT[yon];
  const d = yon === 'dikey';
  const zemin = join(ARA, `${yon}-${b.ad}-zemin.png`);
  const cerceve = join(ARA, `${yon}-${b.ad}-cerceve.png`);
  const yazi = join(ARA, `${yon}-${b.ad}-yazi.png`);
  const cikis = join(ARA, `${yon}-${b.ad}.mp4`);

  if (b.kayit === 'telefon') {
    // Ekran 390×844 → ölçeklenip telefon çerçevesine
    const o = d ? 1.38 : 0.98;
    const sw = Math.round(390 * o / 2) * 2, sh = Math.round(844 * o / 2) * 2;
    const sx = d ? Math.round((W - sw) / 2) : 330, sy = d ? 110 : Math.round((H - sh) / 2);
    const c = 16 * o, r = 44 * o;
    await pngOlustur(sayfa, zemin, `<div style="width:${W}px;height:${H}px;background:radial-gradient(900px 700px at 30% 30%,#24345e,#141c36)"></div>
      <div style="position:absolute;left:${sx - c}px;top:${sy - c}px;width:${sw + 2 * c}px;height:${sh + 2 * c}px;border-radius:${r + c}px;background:#111;box-shadow:0 30px 80px rgba(0,0,0,.45)"></div>`, { W, H }, false);
    await pngOlustur(sayfa, cerceve, `<div style="position:absolute;left:${sx - c}px;top:${sy - c}px;width:${sw + 2 * c}px;height:${sh + 2 * c}px;border-radius:${r + c}px;overflow:hidden">
      <div style="position:absolute;inset:${c}px;border-radius:${r}px;box-shadow:0 0 0 300px #111"></div>
      <div style="position:absolute;left:50%;top:${c + 10}px;width:${100 * o}px;height:${26 * o}px;margin-left:${-50 * o}px;border-radius:${13 * o}px;background:#111"></div></div>`, { W, H });
    await pngOlustur(sayfa, yazi, anlaticiHtml(METIN.anlatici1, d
      ? { W, H, x: 80, y: 1400, w: 920, font: 70, renk: '#ffffff', vurgu: '#7fe0c9' }
      : { W, H, x: 900, y: 330, w: 900, font: 66, renk: '#ffffff', vurgu: '#7fe0c9' }), { W, H });
    const i = isaret('sahne-02');
    const bas = i.cumle2 - 0.2, son = i.cumle3 + 0.3; // Randevu al → hizmet → saat → onay → oluşturuldu
    const hiz = (son - bas) / (b.sure - 0.2);
    ffmpeg(['-i', zemin, '-ss', bas.toFixed(2), '-t', (son - bas).toFixed(2), '-i', kayit('sahne-02'), '-i', cerceve, '-loop', '1', '-t', String(b.sure), '-i', yazi,
      '-filter_complex',
      `[1:v]fps=${FPS},setpts=(PTS-STARTPTS)/${hiz.toFixed(4)},scale=${sw}:${sh}:flags=lanczos,tpad=stop_mode=clone:stop_duration=1[ek];` +
      `[0:v][ek]overlay=${sx}:${sy}[a];[a][2:v]overlay=0:0[b];` +
      `[3:v]format=rgba,fade=in:st=0.35:d=0.45:alpha=1,fade=out:st=${(b.sure - 0.4).toFixed(2)}:d=0.35:alpha=1[y];[b][y]overlay=0:0,format=yuv420p,trim=duration=${b.sure}[v]`,
      '-map', '[v]', '-r', String(FPS), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '15', cikis]);
  } else {
    // Panel: kaydın içerik bölgesi (sol 1340×754) tarayıcı penceresine; iki parça art arda
    const fw = d ? 1000 : 1180, fh = Math.round(fw * 754 / 1340 / 2) * 2;
    const fx = d ? 40 : 70, fy = d ? 340 : Math.round((H - fh) / 2) + 20;
    const ust = 44;
    await pngOlustur(sayfa, zemin, `<div style="width:${W}px;height:${H}px;background:linear-gradient(160deg,#e9f5f2,#cfe8e2)"></div>
      <div style="position:absolute;left:${fx - 10}px;top:${fy - ust - 10}px;width:${fw + 20}px;height:${fh + ust + 20}px;border-radius:22px;background:#fff;box-shadow:0 30px 70px rgba(15,61,56,.25)"></div>
      <div style="position:absolute;left:${fx + 10}px;top:${fy - ust + 6}px;display:flex;gap:10px">${['#ef8a6f', '#f2b84b', '#5fa58e'].map((c) => `<span style="width:16px;height:16px;border-radius:50%;background:${c}"></span>`).join('')}</div>
      <div style="position:absolute;left:${fx + 110}px;top:${fy - ust + 2}px;width:${fw - 220}px;height:26px;border-radius:13px;background:#eef2f1;font:600 16px ${FONT};color:#5b6672;display:flex;align-items:center;justify-content:center">randevumtakip.com/admin</div>`, { W, H }, false);
    await pngOlustur(sayfa, yazi, anlaticiHtml(METIN.anlatici2, d
      ? { W, H, x: 80, y: 1080, w: 920, font: 76, renk: RENK.koyuYesil, vurgu: RENK.yesil }
      : { W, H, x: 1330, y: 300, w: 540, font: 62, renk: RENK.koyuYesil, vurgu: RENK.yesil }), { W, H });
    const p1 = isaret('sahne-05'), p2 = isaret('sahne-08');
    const parca = [
      { dosya: kayit('sahne-05'), bas: p1.basla + 0.8, son: p1.basla + 6.6, hedef: b.sure / 2 },
      { dosya: kayit('sahne-08'), bas: p2.basla + 5.0, son: p2.basla + 12.5, hedef: b.sure / 2 + 0.3 },
    ];
    const girdi = parca.flatMap((p) => ['-ss', p.bas.toFixed(2), '-t', (p.son - p.bas).toFixed(2), '-i', p.dosya]);
    const fc = parca.map((p, k) => `[${k + 1}:v]fps=${FPS},setpts=(PTS-STARTPTS)/${((p.son - p.bas) / p.hedef).toFixed(4)},crop=1340:754:0:0,scale=${fw}:${fh}:flags=lanczos,trim=duration=${p.hedef.toFixed(2)},setpts=PTS-STARTPTS[k${k}]`);
    ffmpeg(['-i', zemin, ...girdi, '-loop', '1', '-t', String(b.sure), '-i', yazi,
      '-filter_complex',
      `${fc.join(';')};[k0][k1]concat=n=2:v=1:a=0,tpad=stop_mode=clone:stop_duration=1[ek];[0:v][ek]overlay=${fx}:${fy}[a];` +
      `[3:v]format=rgba,fade=in:st=0.3:d=0.45:alpha=1,fade=out:st=${(b.sure - 0.4).toFixed(2)}:d=0.35:alpha=1[y];[a][y]overlay=0:0,format=yuv420p,trim=duration=${b.sure}[v]`,
      '-map', '[v]', '-r', String(FPS), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '15', cikis]);
  }
  return cikis;
}

// Çizim bölümü: kare kare Playwright → ffmpeg
async function cizimBolumu(b, yon, sayfa) {
  const { W, H } = BOYUT[yon];
  const cikis = join(ARA, `${yon}-${b.ad}.mp4`);
  await hazirla(sayfa, yon);
  const ff = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-',
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '15', '-pix_fmt', 'yuv420p', cikis]);
  const bitis = new Promise((ok, hata) => ff.on('close', (c) => (c === 0 ? ok() : hata(new Error(`ffmpeg çıkış ${c}`)))));
  const kareSayisi = Math.round(b.sure * FPS);
  for (let i = 0; i < kareSayisi; i++) {
    await sayfa.evaluate((html) => { document.getElementById('d').innerHTML = html; }, b.ciz(i / FPS, yon));
    const kare = await sayfa.screenshot({ type: 'jpeg', quality: 93 });
    if (!ff.stdin.write(kare)) await new Promise((r) => ff.stdin.once('drain', r));
  }
  ff.stdin.end();
  await bitis;
  return cikis;
}

let panelGoruntu = null;
async function hazirla(sayfa, yon) {
  const { W, H } = BOYUT[yon];
  if (!panelGoruntu) {
    const i = isaret('sahne-04');
    const yol = join(ARA, 'panel-kare.png');
    ffmpeg(['-ss', (i.basla + 3).toFixed(2), '-i', kayit('sahne-04'), '-frames:v', '1', '-vf', 'crop=1340:754:0:0', yol]);
    panelGoruntu = `data:image/png;base64,${readFileSync(yol).toString('base64')}`;
  }
  await sayfa.setViewportSize({ width: W, height: H });
  await sayfa.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>*{margin:0}body{background:#fff}</style></head><body>
    <svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
      <defs><symbol id="panelGoruntu" viewBox="0 0 1340 754" preserveAspectRatio="xMidYMid slice"><image href="${panelGoruntu}" width="1340" height="754"/></symbol></defs>
      <g id="d"></g></svg></body></html>`);
}

// ---------- Ana akış ----------
const tarayici = await chromium.launch();
const sayfa = await tarayici.newPage({ viewport: { width: 1920, height: 1080 } });

for (const yon of yonler) {
  const { W, H } = BOYUT[yon];
  // Bölümlerin başlangıç zamanları (geçişlerle örtüşerek)
  let t = 0;
  const zaman = BOLUMLER.map((b, k) => { const z = t; t += b.sure - (k < BOLUMLER.length - 1 ? GECIS : 0); return z; });
  const toplam = t;

  if (testSaniyeleri) {
    for (const s of testSaniyeleri) {
      const k = zaman.findLastIndex((z) => z <= s);
      const b = BOLUMLER[k];
      const yerel = s - zaman[k];
      const dosya = join(ARA, `test-${yon}-${String(s).replace('.', '_')}.png`);
      if (b.ciz) {
        await hazirla(sayfa, yon);
        await sayfa.evaluate((html) => { document.getElementById('d').innerHTML = html; }, b.ciz(yerel, yon));
        await sayfa.screenshot({ path: dosya });
      } else {
        const v = await kayitBolumu(b, yon, sayfa);
        ffmpeg(['-ss', yerel.toFixed(2), '-i', v, '-frames:v', '1', dosya]);
      }
      console.log(`${yon} ${s} sn → bölüm ${b.ad} (${yerel.toFixed(1)} sn): ${dosya}`);
    }
    continue;
  }

  const parcalar = [];
  for (const b of BOLUMLER) {
    const t0 = Date.now();
    parcalar.push(b.ciz ? await cizimBolumu(b, yon, sayfa) : await kayitBolumu(b, yon, sayfa));
    console.log(`${yon} bölüm ${b.ad}: ${b.sure} sn hazır (${((Date.now() - t0) / 1000).toFixed(0)} sn)`);
  }

  // Birleştirme: yumuşak geçişler + müzik (sonda yavaşça kısılır)
  const fc = [];
  let onceki = '[0:v]';
  let ofset = 0;
  for (let k = 1; k < parcalar.length; k++) {
    ofset += BOLUMLER[k - 1].sure - GECIS;
    const sonraki = k === parcalar.length - 1 ? '[vx]' : `[v${k}]`;
    fc.push(`${onceki}[${k}:v]xfade=transition=fade:duration=${GECIS}:offset=${ofset.toFixed(3)}${sonraki}`);
    onceki = sonraki;
  }
  const m = parcalar.length;
  fc.push(`[${m}:a]atrim=duration=${toplam.toFixed(3)},afade=t=in:d=0.4,afade=t=out:st=${(toplam - 2.2).toFixed(3)}:d=2.2,loudnorm=I=-16:TP=-1.5,aresample=48000[ax]`);
  const hedef = join(CIKTI, `tanitim-${yon}.mp4`);
  ffmpeg([...parcalar.flatMap((p) => ['-i', p]), '-i', join(KOK, 'reklam', 'muzik.flac'),
    '-filter_complex', fc.join(';'), '-map', '[vx]', '-map', '[ax]',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-r', String(FPS),
    '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', hedef]);
  writeFileSync(join(ARA, `${yon}-zaman.json`), JSON.stringify(BOLUMLER.map((b, k) => ({ bolum: b.ad, baslangic: +zaman[k].toFixed(2), sure: b.sure })), null, 2));
  console.log(`\n${yon}: ${hedef} — ${sure(hedef).toFixed(1)} sn, ${W}×${H}`);
}
await tarayici.close();
