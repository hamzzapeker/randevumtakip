// Kullanım videosunun montajı (ffmpeg).
//
// Girdi:
//   .tmp/ham/sahne-NN/       Playwright kayıtları (npm run kayit)
//   ses/sahne-NN.wav|m4a|mp3 sahne sahne seslendirme (yoksa o sahne sessiz, tahmini süreyle)
//   seslendirme-metni.md     altyazı metni ve tahmini süreler
//
// Çıktı (cikti/):
//   kullanim-videosu.mp4 / .srt                       tüm sesler varsa
//   kullanim-videosu-onizleme.mp4 / .srt              eksik ses varsa (sessiz önizleme)
//
// Her sahnenin süresi o sahnenin ses kaydına göre belirlenir:
//   ses uzunsa görüntü son karede bekler, kısaysa ekran kaydı en fazla EN_FAZLA_HIZ kat hızlanır.
import { chromium } from 'playwright';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASLIKLAR, ACILIS, KAPANIS, GECIS, SES_ONCE, SES_SONRA, EN_FAZLA_HIZ, EN_FAZLA_HIZ_PARCA, KART_EN_AZ } from './ayarlar.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const HAM = join(KOK, '.tmp', 'ham');
const ARA = join(KOK, '.tmp', 'montaj');
const SES = process.env.VIDEO_SES || join(KOK, 'ses');
const CIKTI = process.env.VIDEO_CIKTI || join(KOK, 'cikti');
const FFMPEG = process.env.FFMPEG || 'ffmpeg';
const FFPROBE = process.env.FFPROBE || 'ffprobe';
const W = 1920;
const H = 1080;
const FPS = 30;

// Telefon görünümü: 390×844 kayıt, çerçeve içinde büyütülür
const TEL = { olcek: 1.12, cerceve: 14, radius: 46 };
TEL.w = Math.round(390 * TEL.olcek / 2) * 2;
TEL.h = Math.round(844 * TEL.olcek / 2) * 2;
TEL.x = Math.round((W - TEL.w) / 2);
TEL.y = Math.round((H - TEL.h) / 2);

rmSync(ARA, { recursive: true, force: true });
mkdirSync(ARA, { recursive: true });
mkdirSync(CIKTI, { recursive: true });

function calistir(prog, args, cwd = ARA) {
  const r = spawnSync(prog, args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.error) throw new Error(`${prog} çalıştırılamadı: ${r.error.message}`);
  if (r.status !== 0) throw new Error(`${prog} hata verdi:\n${(r.stderr || '').slice(-3000)}`);
  return r;
}
const ffmpeg = (args) => calistir(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', ...args]);
const sure = (dosya) => Number(calistir(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', dosya]).stdout.trim());
const iki = (n) => String(n).padStart(2, '0');

// ---- 1) Seslendirme metni: cümleler ve tahmini süreler ----
const metin = readFileSync(join(KOK, 'seslendirme-metni.md'), 'utf8');
const sahneler = [];
for (const m of metin.matchAll(/\*\*Sahne (\d+) – ([^*]+)\*\* · ~(\d+) sn[^\n]*\n> ([^\n]+)/g)) {
  sahneler.push({ no: Number(m[1]), ad: m[2].trim(), tahmin: Number(m[3]), metin: m[4].trim() });
}
if (sahneler.length !== 11) throw new Error(`seslendirme-metni.md içinde 11 sahne bekleniyordu, ${sahneler.length} bulundu.`);

// ---- 2) Ses dosyaları: sessizlik kırpma, hafif gürültü süzgeci, ses düzeyi eşitleme ----
let eksikSes = 0;
for (const s of sahneler) {
  // Windows uzantıyı gizlediğinde "sahne-01.m4a.mp4" gibi çift uzantılı adlar oluşabilir; onlar da kabul edilir
  const kaynak = ['wav', 'm4a', 'mp3', 'mp4', 'm4a.mp4', 'wav.mp4', 'm4a.m4a']
    .map((u) => join(SES, `sahne-${iki(s.no)}.${u}`)).find(existsSync);
  if (!kaynak) {
    eksikSes++;
    s.ses = null;
    s.konusma = s.tahmin;
    continue;
  }
  s.ses = join(ARA, `ses-${iki(s.no)}.wav`);
  const sinir = konusmaSiniri(kaynak);
  s.kirpma = sinir;
  // Konuşmanın 0,15 sn öncesinden 0,3 sn sonrasına kadar al; hafif gürültü süzgeci ve ses düzeyi eşitleme
  ffmpeg(['-i', kaynak, '-af',
    `atrim=start=${sinir.bas.toFixed(3)}:end=${sinir.son.toFixed(3)},asetpts=PTS-STARTPTS,` +
    'afade=t=in:d=0.05,highpass=f=70,loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000,' +
    `areverse,afade=t=in:d=0.08,areverse`,
    '-ac', '2', '-ar', '48000', s.ses]);
  s.konusma = sure(s.ses);
  // Altyazıları cümle aralarına oturtmak için işlenmiş sestedeki duraklar
  s.duraklar = sesParcalari(s.ses, -38, 0.4).sessizlik.filter((d) => d.bas > 0.3 && d.son < s.konusma - 0.3);
}

// Sesteki sessiz ve sesli bölümler (silencedetect)
function sesParcalari(dosya, esik, enAz) {
  const e = spawnSync(FFMPEG, ['-hide_banner', '-nostats', '-i', dosya, '-af', `silencedetect=noise=${esik}dB:d=${enAz}`, '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  const toplam = sure(dosya);
  const sessizlik = [];
  let acik = null;
  for (const m of e.matchAll(/silence_(start|end): (-?[\d.]+)/g)) {
    if (m[1] === 'start') acik = Math.max(0, Number(m[2]));
    else { sessizlik.push({ bas: acik ?? 0, son: Number(m[2]) }); acik = null; }
  }
  if (acik !== null) sessizlik.push({ bas: acik, son: toplam });
  const sesli = [];
  let t = 0;
  for (const s of sessizlik) { if (s.bas > t) sesli.push({ bas: t, son: s.bas }); t = s.son; }
  if (t < toplam) sesli.push({ bas: t, son: toplam });
  return { toplam, sessizlik, sesli };
}

// Konuşmanın başı ve sonu: kayıt tuşu tıkı ya da nefes gibi uçlardaki kısa sesler atlanır
// (uzun bir sessizlikle konuşmadan ayrılmış, 0,9 sn'den kısa parçalar)
function konusmaSiniri(dosya) {
  const { toplam, sesli } = sesParcalari(dosya, -38, 0.3);
  if (sesli.length === 0) return { bas: 0, son: toplam, atlanan: [] };
  const atlanan = [];
  let i = 0;
  let j = sesli.length - 1;
  while (i < j && sesli[i].son - sesli[i].bas < 0.9 && sesli[i + 1].bas - sesli[i].son >= 1.0) atlanan.push({ ...sesli[i++], yer: 'baş' });
  while (j > i && sesli[j].son - sesli[j].bas < 0.9 && sesli[j].bas - sesli[j - 1].son >= 1.0) atlanan.push({ ...sesli[j--], yer: 'son' });
  return { bas: Math.max(0, sesli[i].bas - 0.15), son: Math.min(toplam, sesli[j].son + 0.3), atlanan };
}
const onizleme = eksikSes > 0;
// VIDEO_ALTYAZI=0: altyazı videoya gömülmez (web sitesinde .vtt olarak ayrıca verilir)
const GOMULU_ALTYAZI = process.env.VIDEO_ALTYAZI !== '0';
const AD = (onizleme ? 'kullanim-videosu-onizleme' : 'kullanim-videosu') + (GOMULU_ALTYAZI ? '' : '-altyazisiz');

// ---- 3) Görsel parçalar (Playwright ile HTML'den PNG) ----
const FONT = `'Segoe UI', 'Segoe UI Variable', system-ui, sans-serif`;
const tarayici = await chromium.launch();
const sayfa = await tarayici.newPage({ viewport: { width: W, height: H } });
async function png(dosya, govde, seffaf = false) {
  await sayfa.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>
    *{box-sizing:border-box;margin:0}html,body{width:${W}px;height:${H}px;overflow:hidden;font-family:${FONT};
    ${seffaf ? 'background:transparent' : 'background:#0f3d38'}}
  </style></head><body>${govde}</body></html>`);
  await sayfa.screenshot({ path: join(ARA, dosya), omitBackground: seffaf });
}
const zemin = 'background:radial-gradient(1200px 700px at 30% 20%,#1d6b61 0%,#0f3d38 55%,#0a2b28 100%)';
const logo = (px) => `<div style="width:${px}px;height:${px}px;border-radius:${px * 0.24}px;background:#e9f5f2;color:#0f5f56;
  display:flex;align-items:center;justify-content:center;font-weight:800;font-size:${px * 0.38}px;letter-spacing:-1px">RT</div>`;

await png('acilis.png', `<div style="width:100%;height:100%;${zemin};display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;gap:28px">
  <div style="display:flex;align-items:center;gap:26px">${logo(112)}<div style="font-size:84px;font-weight:700;letter-spacing:-1.5px">${ACILIS.marka}</div></div>
  <div style="font-size:52px;font-weight:600;opacity:.95">${ACILIS.baslik}</div>
  <div style="margin-top:18px;font-size:30px;opacity:.7">${ACILIS.alt}</div></div>`);

await png('kapanis.png', `<div style="width:100%;height:100%;${zemin};display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;gap:30px">
  ${logo(96)}
  <div style="font-size:60px;font-weight:700;letter-spacing:-1px">${KAPANIS.baslik}</div>
  <div style="font-size:48px;font-weight:600;padding:18px 44px;border-radius:999px;background:rgba(255,255,255,.12);border:2px solid rgba(255,255,255,.25)">${KAPANIS.iletisim}</div>
  <div style="margin-top:12px;font-size:30px;opacity:.7">${ACILIS.marka}</div></div>`);

// Telefon sahnesi: arka plan (alt katman) ve çerçeve (üst katman, ekran kısmı saydam)
await png('tel-zemin.png', `<div style="width:100%;height:100%;background:linear-gradient(135deg,#e8f1ef,#d5e6e2)">
  <div style="position:absolute;left:${TEL.x - TEL.cerceve}px;top:${TEL.y - TEL.cerceve}px;width:${TEL.w + 2 * TEL.cerceve}px;height:${TEL.h + 2 * TEL.cerceve}px;
    border-radius:${TEL.radius + TEL.cerceve}px;box-shadow:0 40px 90px rgba(10,43,40,.35),0 8px 24px rgba(10,43,40,.25);background:#111"></div></div>`);
// Dış kutu yuvarlak köşeli ve taşmayı keser; içteki yuvarlak ekran deliğinin çevresi gölgeyle doldurulur
await png('tel-cerceve.png', `<div style="position:absolute;left:${TEL.x - TEL.cerceve}px;top:${TEL.y - TEL.cerceve}px;width:${TEL.w + 2 * TEL.cerceve}px;height:${TEL.h + 2 * TEL.cerceve}px;
    border-radius:${TEL.radius + TEL.cerceve}px;overflow:hidden">
    <div style="position:absolute;inset:${TEL.cerceve}px;border-radius:${TEL.radius}px;box-shadow:0 0 0 200px #111,inset 0 0 0 1px rgba(255,255,255,.08)"></div>
    <div style="position:absolute;left:50%;top:${TEL.cerceve + 10}px;width:96px;height:26px;margin-left:-48px;border-radius:13px;background:#111"></div></div>`, true);

// Sahne başlıkları: masaüstünde üst ortada, telefon sahnesinde solda
for (const [no, yazi] of Object.entries(BASLIKLAR)) {
  const telefon = Number(no) === 2;
  const konum = telefon
    ? `left:0;width:${TEL.x - TEL.cerceve}px;top:0;height:100%;display:flex;align-items:center;justify-content:center;padding:0 60px`
    : 'left:0;right:0;top:22px;display:flex;justify-content:center';
  await png(`baslik-${iki(no)}.png`, `<div style="position:absolute;${konum}">
    <div style="background:rgba(12,52,48,.92);color:#fff;font-weight:600;font-size:${telefon ? 44 : 38}px;line-height:1.25;
      padding:${telefon ? '26px 34px' : '14px 34px'};border-radius:${telefon ? 28 : 999}px;box-shadow:0 10px 30px rgba(0,0,0,.25);
      ${telefon ? 'max-width:560px' : 'white-space:nowrap'}">${yazi}</div></div>`, true);
}
await tarayici.close();

// ---- 4) Sahne sürelerinin hesabı ve tek tek kodlanması ----
const parcalar = [];
for (const s of sahneler) {
  s.liste = cumleler(s.metin);
  s.zaman = cumleZamanlari(s);
  s.parcalar = null;
  const hedef = SES_ONCE + s.konusma + SES_SONRA;
  const cikis = join(ARA, `parca-${iki(s.no)}.mp4`);
  const vf = [];
  const girdiler = [];
  let sureSahne;

  if (s.no === 1 || s.no === 11) {
    sureSahne = Math.max(KART_EN_AZ, hedef);
    girdiler.push('-loop', '1', '-framerate', String(FPS), '-t', sureSahne.toFixed(3), '-i', join(ARA, s.no === 1 ? 'acilis.png' : 'kapanis.png'));
    vf.push(`[0:v]format=yuv420p,setsar=1[v]`);
  } else {
    const klasor = join(HAM, `sahne-${iki(s.no)}`);
    const isaret = JSON.parse(readFileSync(join(klasor, 'isaretler.json'), 'utf8'));
    const ham = isaret.son - isaret.basla;
    girdiler.push('-ss', isaret.basla.toFixed(3), '-t', ham.toFixed(3), '-i', join(klasor, `sahne-${iki(s.no)}.webm`));

    // Cümle işaretleri varsa (cumle2, cumle3 …) her cümle kendi ekran parçasına oturtulur
    const isaretler = s.liste.slice(1).map((_, k) => isaret[`cumle${k + 2}`]);
    const parcali = s.ses && s.zaman.hepsiDurakta && isaretler.length > 0 && isaretler.every((m) => typeof m === 'number');
    if (s.ses && isaretler.some((m) => typeof m === 'number') && !parcali) {
      console.warn(`Sahne ${iki(s.no)}: cümle işaretleri var ama cümle araları seste bulunamadı; sahne tek parça eşlendi.`);
    }
    if (parcali) {
      const v = [0, ...isaretler.map((m) => m - isaret.basla), ham];
      const c = s.zaman.kesim; // ses kesim noktaları: 0, cümle araları, konuşma sonu
      const N = s.liste.length;
      s.parcalar = [];
      let t = 0;
      for (let k = 0; k < N; k++) {
        const L = c[k + 1] - c[k];
        const hedefK = L + (k === 0 ? SES_ONCE : 0) + (k === N - 1 ? SES_SONRA : 0);
        const R = Math.max(0.05, v[k + 1] - v[k]);
        const seg = Math.max(hedefK, R / EN_FAZLA_HIZ_PARCA);
        const hizK = Math.max(1, R / seg);
        s.parcalar.push({ bas: t, sure: seg, hiz: hizK, vBas: v[k], vSon: v[k + 1], aBas: c[k], aSon: c[k + 1] });
        t += seg;
      }
      sureSahne = t;
      s.hiz = Math.max(...s.parcalar.map((x) => x.hiz));
      vf.push(`[0:v]fps=${FPS},split=${N}${s.parcalar.map((_, k) => `[vs${k}]`).join('')}`);
      s.parcalar.forEach((x, k) => {
        const kayit = (x.vSon - x.vBas) / x.hiz;
        vf.push(`[vs${k}]trim=start=${x.vBas.toFixed(3)}:end=${x.vSon.toFixed(3)},setpts=(PTS-STARTPTS)/${x.hiz.toFixed(4)},` +
          `tpad=stop_mode=clone:stop_duration=${Math.max(0, x.sure - kayit + 0.2).toFixed(3)},trim=duration=${x.sure.toFixed(3)},setpts=PTS-STARTPTS[vp${k}]`);
      });
      vf.push(`${s.parcalar.map((_, k) => `[vp${k}]`).join('')}concat=n=${N}:v=1:a=0,setpts=PTS-STARTPTS[kay]`);
    } else {
      const hiz = Math.min(EN_FAZLA_HIZ, Math.max(1, ham / hedef));
      const kayit = ham / hiz;
      sureSahne = Math.max(hedef, kayit);
      s.hiz = hiz;
      const dondur = Math.max(0, sureSahne - kayit + 0.2).toFixed(3);
      vf.push(`[0:v]fps=${FPS},setpts=(PTS-STARTPTS)/${hiz.toFixed(4)},tpad=stop_mode=clone:stop_duration=${dondur},trim=duration=${sureSahne.toFixed(3)},setpts=PTS-STARTPTS[kay]`);
    }

    let n = 1;
    if (isaret.telefon) {
      girdiler.push('-loop', '1', '-i', join(ARA, 'tel-zemin.png'), '-loop', '1', '-i', join(ARA, 'tel-cerceve.png'));
      vf.push(`[kay]scale=${TEL.w}:${TEL.h}:flags=lanczos[ekran]`);
      vf.push(`[1:v][ekran]overlay=${TEL.x}:${TEL.y}:shortest=1[a1]`);
      vf.push(`[a1][2:v]overlay=0:0:shortest=1[a2]`);
      n = 3;
    } else {
      vf.push(`[kay]scale=${W}:${H}:flags=lanczos,setsar=1[a2]`);
    }
    // Başlık: 0,3 sn'de belirir, 4 sn sonra kaybolur
    girdiler.push('-loop', '1', '-t', sureSahne.toFixed(3), '-i', join(ARA, `baslik-${iki(s.no)}.png`));
    vf.push(`[${n}:v]format=rgba,fade=in:st=0.3:d=0.4:alpha=1,fade=out:st=4.0:d=0.5:alpha=1[bas]`);
    vf.push(`[a2][bas]overlay=0:0:shortest=1,format=yuv420p[v]`);
  }

  // Ses: seslendirme SES_ONCE gecikmeyle; parçalı sahnede her cümle kendi ekran parçasının başına yerleşir
  const sesNo = girdiler.filter((g) => g === '-i').length;
  const ms = Math.round(SES_ONCE * 1000);
  if (s.ses && s.parcalar) {
    girdiler.push('-i', s.ses);
    const N = s.parcalar.length;
    vf.push(`[${sesNo}:a]asplit=${N}${s.parcalar.map((_, k) => `[as${k}]`).join('')}`);
    s.parcalar.forEach((x, k) => {
      vf.push(`[as${k}]atrim=start=${x.aBas.toFixed(3)}:end=${x.aSon.toFixed(3)},asetpts=PTS-STARTPTS,` +
        `${k === 0 ? `adelay=${ms}|${ms},` : ''}apad,atrim=duration=${x.sure.toFixed(3)}[ap${k}]`);
    });
    vf.push(`${s.parcalar.map((_, k) => `[ap${k}]`).join('')}concat=n=${N}:v=0:a=1[ses]`);
  } else if (s.ses) {
    girdiler.push('-i', s.ses);
    vf.push(`[${sesNo}:a]adelay=${ms}|${ms},apad,atrim=duration=${sureSahne.toFixed(3)}[ses]`);
  } else {
    girdiler.push('-f', 'lavfi', '-t', sureSahne.toFixed(3), '-i', 'anullsrc=r=48000:cl=stereo');
    vf.push(`[${sesNo}:a]anull[ses]`);
  }

  ffmpeg([...girdiler, '-filter_complex', vf.join(';'), '-map', '[v]', '-map', '[ses]',
    '-t', sureSahne.toFixed(3), '-r', String(FPS), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '14',
    '-pix_fmt', 'yuv420p', '-c:a', 'pcm_s16le', '-ar', '48000', '-ac', '2', cikis.replace('.mp4', '.mov')]);
  s.sure = sure(cikis.replace('.mp4', '.mov'));
  s.dosya = cikis.replace('.mp4', '.mov');
  parcalar.push(s);
  console.log(`Sahne ${iki(s.no)}: ${s.sure.toFixed(1)} sn${s.parcalar ? ` (${s.parcalar.length} cümle ayrı eşlendi)` : ''}${s.hiz && s.hiz > 1.001 ? ` (kayıt en çok ${s.hiz.toFixed(2)}× hızlı)` : ''}${s.ses ? '' : ' – ses yok'}${s.kirpma?.atlanan.length ? ` – uçta atlanan kısa ses: ${s.kirpma.atlanan.map((a) => `${a.yer} ${a.bas.toFixed(2)}–${a.son.toFixed(2)} sn`).join(', ')}` : ''}`);
}

// ---- 5) Altyazı (SRT teslim için, ASS videoya gömmek için) ----
function cumleler(yazi) {
  // Cümlelere, uzun cümleleri de noktalı virgül/virgülden ikiye böl
  const parca = yazi.match(/[^.!?]+[.!?]+["”]?/g) || [yazi];
  const sonuc = [];
  for (let c of parca.map((x) => x.trim())) {
    if (c.length > 90) {
      const i = c.lastIndexOf(';', 80) > 30 ? c.lastIndexOf(';', 80) : c.lastIndexOf(',', 80);
      if (i > 30) { sonuc.push(c.slice(0, i + 1).trim()); c = c.slice(i + 1).trim(); }
    }
    sonuc.push(c);
  }
  return sonuc;
}
function satirla(c, en = 46) {
  if (c.length <= en) return c;
  // Tırnak içindeki ifadeler bölünmesin
  const korunan = c.replace(/"[^"]*"/g, (m) => m.replace(/ /g, ' '));
  if (korunan !== c) return satirla(korunan, en).replace(/ /g, ' ');
  const orta = Math.floor(c.length / 2);
  let i = c.lastIndexOf(' ', orta);
  const j = c.indexOf(' ', orta);
  if (i < 0 || (j > 0 && j - orta < orta - i)) i = j;
  return `${c.slice(0, i)}\n${c.slice(i + 1)}`;
}
const zamanSrt = (t) => {
  const ms = Math.round(t * 1000);
  const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, sn = Math.floor(ms / 1000) % 60;
  return `${iki(h)}:${iki(m)}:${iki(sn)},${String(ms % 1000).padStart(3, '0')}`;
};
const zamanAss = (t) => {
  const cs = Math.round(t * 100);
  return `${Math.floor(cs / 360000)}:${iki(Math.floor(cs / 6000) % 60)}:${iki(Math.floor(cs / 100) % 60)}.${iki(cs % 100)}`;
};

// Cümlelerin ses içindeki zamanları. Önce metin uzunluğuna göre orantılı sınırlar,
// ses varsa her sınır en yakın cümle arası duraklamaya oturtulur.
function cumleZamanlari(s) {
  const liste = s.liste;
  const agirlik = (c) => Math.max(c.length, 28); // kısa cümleler de okunabilecek kadar kalsın
  const toplam = liste.reduce((a, c) => a + agirlik(c), 0);
  const sinirlar = [];
  let birikim = 0;
  for (const c of liste.slice(0, -1)) {
    birikim += agirlik(c);
    const t = s.konusma * birikim / toplam;
    sinirlar.push({ son: t, bas: t, kesim: t, durakta: false });
  }
  let kullanilan = -1;
  for (const sn of sinirlar) {
    let enIyi = null;
    (s.duraklar || []).forEach((d, i) => {
      if (i <= kullanilan) return;
      const orta = (d.bas + d.son) / 2;
      const puan = Math.abs(orta - sn.son) - 0.8 * (d.son - d.bas);
      if (Math.abs(orta - sn.son) <= 2.5 && (!enIyi || puan < enIyi.puan)) enIyi = { i, d, puan };
    });
    if (enIyi) {
      kullanilan = enIyi.i;
      Object.assign(sn, { son: enIyi.d.bas + 0.1, bas: enIyi.d.son - 0.05, kesim: (enIyi.d.bas + enIyi.d.son) / 2, durakta: true });
    }
  }
  const sesBas = s.ses ? 0.1 : 0;
  const zam = liste.map((_, n) => ({
    t0: n === 0 ? sesBas : sinirlar[n - 1].bas,
    t1: n === liste.length - 1 ? s.konusma - 0.1 : sinirlar[n].son,
  }));
  return { zam, kesim: [0, ...sinirlar.map((x) => x.kesim), s.konusma], hepsiDurakta: sinirlar.every((x) => x.durakta) };
}

const ipuclari = [];
let bas = 0;
for (const [k, s] of parcalar.entries()) {
  s.baslangic = bas;
  for (const [n, c] of s.liste.entries()) {
    const z = s.zaman.zam[n];
    // Parçalı sahnede cümle, kendi ekran parçasının başlangıcına göre konumlanır
    const kayma = s.parcalar ? s.parcalar[n].bas + (n === 0 ? SES_ONCE : 0) - s.zaman.kesim[n] : SES_ONCE;
    ipuclari.push({ bas: bas + kayma + z.t0, son: Math.min(bas + kayma + z.t1, bas + s.sure - GECIS) - 0.05, yazi: satirla(c) });
  }
  bas += s.sure - (k < parcalar.length - 1 ? GECIS : 0);
}
const toplamSure = bas;

writeFileSync(join(CIKTI, `${AD}.srt`),
  ipuclari.map((p, i) => `${i + 1}\n${zamanSrt(p.bas)} --> ${zamanSrt(p.son)}\n${p.yazi}\n`).join('\n'), 'utf8');
writeFileSync(join(ARA, 'altyazi.ass'), `\ufeff[Script Info]
ScriptType: v4.00+
PlayResX: ${W}
PlayResY: ${H}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Alt,Segoe UI Semibold,44,&H00FFFFFF,&H00FFFFFF,&H40201A12,&H00000000,0,0,0,0,100,100,0,0,3,14,0,2,260,260,46,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
${ipuclari.map((p) => `Dialogue: 0,${zamanAss(p.bas)},${zamanAss(p.son)},Alt,,0,0,0,,${p.yazi.replace(/\n/g, '\\N')}`).join('\n')}
`, 'utf8');

// ---- 6) Birleştirme: yumuşak geçişler, gömülü altyazı, 1080p H.264 + AAC ----
const girdi = parcalar.flatMap((s) => ['-i', s.dosya]);
const fc = [];
let vOnce = '[0:v]';
let aOnce = '[0:a]';
let ofset = 0;
for (let i = 1; i < parcalar.length; i++) {
  ofset += parcalar[i - 1].sure - GECIS;
  const vSon = i === parcalar.length - 1 ? '[vx]' : `[v${i}]`;
  const aSon = i === parcalar.length - 1 ? '[ax]' : `[a${i}]`;
  fc.push(`${vOnce}[${i}:v]xfade=transition=fade:duration=${GECIS}:offset=${ofset.toFixed(3)}${vSon}`);
  fc.push(`${aOnce}[${i}:a]acrossfade=d=${GECIS}:c1=tri:c2=tri${aSon}`);
  vOnce = vSon;
  aOnce = aSon;
}
fc.push(GOMULU_ALTYAZI ? `[vx]ass=altyazi.ass,format=yuv420p[vout]` : `[vx]format=yuv420p[vout]`);
fc.push(`[ax]aresample=48000[aout]`);
const hedefVideo = join(CIKTI, `${AD}.mp4`);
ffmpeg([...girdi, '-filter_complex', fc.join(';'), '-map', '[vout]', '-map', '[aout]',
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-r', String(FPS),
  '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', hedefVideo]);

const gercek = sure(hedefVideo);
writeFileSync(join(ARA, 'ozet.json'), JSON.stringify(parcalar.map((s) => ({ sahne: s.no, ad: s.ad, baslangic: +s.baslangic.toFixed(2), sure: +s.sure.toFixed(2), ses: Boolean(s.ses), hiz: s.hiz ? +s.hiz.toFixed(2) : 1, parcalar: s.parcalar, kirpma: s.kirpma || null, duraklar: s.duraklar || [] })), null, 2));
console.log(`\n${onizleme ? `ÖNİZLEME (${eksikSes} sahnenin sesi yok)` : 'Tamam'}: ${hedefVideo}`);
console.log(`Süre: ${Math.floor(gercek / 60)} dk ${Math.round(gercek % 60)} sn (hesaplanan ${toplamSure.toFixed(1)} sn)`);
