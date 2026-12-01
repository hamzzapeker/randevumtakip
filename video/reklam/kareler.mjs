// Onay için karakter kareleri: 4 sabit kare (PNG) üretir → .tmp/reklam/kare-N.png
import { chromium } from 'playwright';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { selin, ayse, koltuktakiMusteri, salonArka, geceOdasi, sabahResepsiyon, dizustu, calanTelefon, cepTelefonu, defter, makas, kupa, logoKarti, RENK } from './cizim.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const CIKTI = join(KOK, '.tmp', 'reklam');
mkdirSync(CIKTI, { recursive: true });

// Gerçek ekran kayıtlarından birer kare (panel ve müşteri telefonu)
function kare(sahne, isaretAdi, kayma, dosya) {
  const klasor = join(KOK, '.tmp', 'ham', sahne);
  const isaret = JSON.parse(readFileSync(join(klasor, 'isaretler.json'), 'utf8'));
  const t = (isaret[isaretAdi] ?? isaret.basla) + kayma;
  const yol = join(CIKTI, dosya);
  spawnSync('ffmpeg', ['-v', 'error', '-y', '-ss', t.toFixed(2), '-i', join(klasor, `${sahne}.webm`), '-frames:v', '1', yol]);
  return `data:image/png;base64,${readFileSync(yol).toString('base64')}`;
}
const panel = kare('sahne-04', 'basla', 3, 'panel.png');
const musteriEkrani = kare('sahne-02', 'son', -0.5, 'musteri.png');

const svg = (icerik) => `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">${icerik}</svg>`;

// Büyük telefon çerçevesi: gerçek müşteri ekranı içinde
const buyukTelefon = (x, y, olcek, goruntu) => `<g transform="translate(${x},${y}) scale(${olcek})">
  <rect x="-215" y="-440" width="430" height="880" rx="56" fill="${RENK.murekkep}"/>
  <image href="${goruntu}" x="-195" y="-422" width="390" height="844" preserveAspectRatio="xMidYMid slice" clip-path="inset(0 round 40px)"/>
  <rect x="-48" y="-428" width="96" height="22" rx="11" fill="${RENK.murekkep}"/></g>`;

const kareler = {
  // 1) Salon: telefon üst üste çalıyor, Selin saç keserken defter karıştırıyor
  1: svg(`${salonArka()}
    ${koltuktakiMusteri(1230, 700)}
    ${calanTelefon(270, 470, 0.13, { calar: true, rozet: 3 })}
    <g transform="translate(830,850) scale(1.25)">${selin({
      agizAcik: 0.55, ifade: 'normal', bas: -10,
      sol: [[-62, -228], [-110, -150], [-60, -120]], solEl: defter(-60, -112, -12) + cepTelefonu(-62, -300, -28, { olcek: 1.25 }),
      sag: [[62, -228], [150, -260], [250, -300]], sagEl: makas(262, -304, -20, 0.8),
    })}</g>
    <text x="960" y="1040" font-family="Segoe UI, sans-serif" font-size="30" fill="${RENK.murekkep}" opacity=".55" text-anchor="middle">Kare 1 · "Bir saniye canım… Alo? Yarın üçe mi? Dur bakayım…"</text>`),

  // 3) Gece: Ayşe kanepede, telefondan randevu alıyor (gerçek müşteri ekranı yanda)
  3: svg(`${geceOdasi()}
    <g transform="translate(820,690) scale(1.15)">${ayse({ agizAcik: 0.25, ifade: 'mutlu', bas: 4 })}</g>
    ${buyukTelefon(1460, 560, 0.95, musteriEkrani)}
    <text x="960" y="1040" font-family="Segoe UI, sans-serif" font-size="30" fill="#ffffff" opacity=".6" text-anchor="middle">Kare 3 · "Salon kapalı ama dert değil, randevumu şimdi alırım."</text>`),

  // 4) Sabah: Selin panelde dolu randevuları görüp gülümsüyor (gerçek panel ekranı)
  4: svg(`${sabahResepsiyon()}
    <g transform="translate(1340,880) scale(1.25)">${selin({
      ifade: 'mutlu', bas: -8, bacak: false,
      sol: [[-62, -228], [-120, -140], [-150, -110]], sag: [[62, -228], [70, -140], [20, -110]],
    })}</g>
    ${dizustu(820, 712, 0.95, panel)}
    ${kupa(1500, 700, 0.4)}
    <text x="960" y="1040" font-family="Segoe UI, sans-serif" font-size="30" fill="${RENK.murekkep}" opacity=".55" text-anchor="middle">Kare 4 · Anlatıcı: "…randevuları, personeli ve izinleri tek panelden yönetirsiniz."</text>`),

  // 5) Kapanış: Selin sakin saç kesiyor, telefon sessiz, logo ve adres
  5: svg(`${salonArka()}
    ${koltuktakiMusteri(1230, 700)}
    ${calanTelefon(270, 470, 0, { calar: false })}
    <g transform="translate(830,850) scale(1.25)">${selin({
      ifade: 'mutlu', bas: 4, goz: 1,
      sol: [[-62, -228], [-20, -300], [40, -330]],
      sag: [[62, -228], [150, -250], [240, -290]], sagEl: makas(252, -294, -10, 0.3),
    })}</g>
    ${logoKarti(960, 150)}
    <text x="960" y="1040" font-family="Segoe UI, sans-serif" font-size="30" fill="${RENK.murekkep}" opacity=".55" text-anchor="middle">Kare 5 · "Artık telefonla değil, müşterimle ilgileniyorum."</text>`),
};

const tarayici = await chromium.launch();
const sayfa = await tarayici.newPage({ viewport: { width: 1920, height: 1080 } });
for (const [no, icerik] of Object.entries(kareler)) {
  await sayfa.setContent(`<!doctype html><html><body style="margin:0">${icerik}</body></html>`);
  await sayfa.screenshot({ path: join(CIKTI, `kare-${no}.png`) });
  console.log(`kare-${no}.png`);
}
await tarayici.close();
