// Kayıt betiklerinin ortak yardımcıları.
// Görünür imleç, tıklama halkası, insan hızında hareket ve harf harf yazma burada.
// Şifreler yalnızca ortam değişkeninden okunur; hiçbir dosyaya yazılmaz.
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, rmSync, readdirSync, renameSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const VIDEO_KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
export const GECICI = join(VIDEO_KOK, '.tmp');
export const HAM = join(GECICI, 'ham');
export const OTURUM = join(GECICI, 'oturum.json');
export const ADRES = process.env.VIDEO_ADRES || 'http://localhost:5173';
export const ISLETME_SLUG = 'serenza-atolyesi';
export const KULLANICI = 'serenza.demo';

export function sifre() {
  const s = process.env.DEMO_ADMIN_PASSWORD;
  if (!s) throw new Error('DEMO_ADMIN_PASSWORD ortam değişkeni tanımlı değil.');
  return s;
}

// İşletmenin yerel saatine göre bugünden n gün sonrası, YYYY-MM-DD
export function gun(n) {
  const d = new Date(Date.now() + n * 86400000);
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' });
  return f.format(d);
}

// Bugünden itibaren n gün sonrasından başlayarak ilk Pazar olmayan gün
export function acikGun(n) {
  for (let i = n; i < n + 7; i++) {
    const [y, m, d] = gun(i).split('-').map(Number);
    if (new Date(Date.UTC(y, m - 1, d)).getUTCDay() !== 0) return gun(i);
  }
  return gun(n);
}

// Sayfaya eklenen görsel katman: imleç, tıklama halkası ve kayıt için küçük ekran düzenlemeleri
function katman({ dokunma }) {
  const kur = () => {
    if (document.getElementById('__imlec')) return;
    const stil = document.createElement('style');
    stil.textContent = `
      #__imlec{position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;transition:none;will-change:transform}
      .__halka{position:fixed;z-index:2147483646;pointer-events:none;border-radius:50%;
        border:3px solid rgba(15,118,110,.85);background:rgba(15,118,110,.18);
        width:16px;height:16px;margin:-8px 0 0 -8px;animation:__halka .55s ease-out forwards}
      @keyframes __halka{to{transform:scale(3.2);opacity:0}}
      *{caret-color:auto}
    `;
    document.documentElement.appendChild(stil);
    const imlec = document.createElement('div');
    imlec.id = '__imlec';
    imlec.innerHTML = dokunma
      ? '<div style="width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;background:rgba(40,40,40,.28);border:2px solid rgba(255,255,255,.9);box-shadow:0 1px 6px rgba(0,0,0,.25)"></div>'
      : '<svg width="28" height="28" viewBox="0 0 24 24" style="filter:drop-shadow(0 1px 2px rgba(0,0,0,.45))"><path d="M4 2.5v17.2l4.6-4.4 2.9 6.6 2.7-1.2-2.9-6.5h6.3z" fill="#111" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>';
    imlec.style.transform = 'translate(-100px,-100px)';
    document.documentElement.appendChild(imlec);
    addEventListener('mousemove', (e) => { imlec.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; }, true);
    addEventListener('mousedown', (e) => {
      const h = document.createElement('div');
      h.className = '__halka';
      h.style.left = e.clientX + 'px';
      h.style.top = e.clientY + 'px';
      document.documentElement.appendChild(h);
      setTimeout(() => h.remove(), 700);
    }, true);
  };

  // Ekran düzenlemeleri: yerel adres yerine gerçek alan adı, "Test modu" şeridi gizli
  const duzenle = () => {
    const w = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      if (n.nodeValue.includes('localhost:5173')) {
        n.nodeValue = n.nodeValue.replace(/https?:\/\/localhost:5173/g, 'randevumtakip.com').replace(/localhost:5173/g, 'randevumtakip.com');
      }
    }
    document.querySelectorAll('input').forEach((el) => {
      if (el.value && el.value.includes('localhost:5173')) {
        el.value = el.value.replace(/https?:\/\/localhost:5173/g, 'randevumtakip.com').replace(/localhost:5173/g, 'randevumtakip.com');
      }
    });
    document.querySelectorAll('.ap-notice').forEach((el) => {
      if (el.textContent.trim().startsWith('Test modu')) el.style.display = 'none';
    });
    // Kayıt tarayıcısı bildirim iznini engelli gösterir; gerçek telefonda bu uyarı çıkmaz
    document.querySelectorAll('.cb-push').forEach((el) => {
      if (el.textContent.includes('engellenmiş')) el.style.display = 'none';
    });
  };

  // Başsız tarayıcı bildirim iznini "engellendi" bildirir. Kayıtta, kullanıcının ilk
  // açışta gördüğü durum ("henüz sorulmadı") gösterilir.
  try {
    if (typeof Notification !== 'undefined') Object.defineProperty(Notification, 'permission', { get: () => 'default' });
  } catch { /* yok say */ }

  const basla = () => {
    kur();
    duzenle();
    new MutationObserver(duzenle).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
    setInterval(duzenle, 250); // kutu değerleri değişimi gözlemciye yansımaz
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', basla);
  else basla();
}

// Bir sahne kaydını başlatır. Dönen nesnede sayfa ve yardımcılar vardır.
export async function sahneBaslat(no, { telefon = false, oturum = false } = {}) {
  const ad = `sahne-${String(no).padStart(2, '0')}`;
  const klasor = join(HAM, ad);
  rmSync(klasor, { recursive: true, force: true });
  mkdirSync(klasor, { recursive: true });

  const browser = await chromium.launch();
  const boyut = telefon ? { width: 390, height: 844 } : { width: 1920, height: 1080 };
  // Playwright videoyu CSS pikseliyle kaydeder; ölçek 1 tutulur
  const videoBoyut = boyut;
  const context = await browser.newContext({
    viewport: boyut,
    deviceScaleFactor: 1,
    isMobile: telefon,
    hasTouch: false,
    locale: 'tr-TR',
    timezoneId: 'Europe/Istanbul',
    colorScheme: 'light',
    // Müşteri sayfasındaki bildirim kartı hizmet çalışanı ister; panelde gerekmez
    serviceWorkers: telefon ? 'allow' : 'block',
    permissions: ['clipboard-read', 'clipboard-write', 'notifications'],
    userAgent: telefon
      ? 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36'
      : undefined,
    storageState: oturum ? OTURUM : undefined,
    recordVideo: { dir: klasor, size: videoBoyut },
  });
  await context.addInitScript(katman, { dokunma: telefon });
  const page = await context.newPage();
  const t0 = Date.now();
  // Hata olursa son ekranı kaydet, tarayıcıyı kapat
  const hata = async (e) => {
    console.error(e);
    await page.screenshot({ path: join(GECICI, `hata-${ad}.png`) }).catch(() => {});
    await browser.close().catch(() => {});
    process.exit(1);
  };
  process.on('unhandledRejection', hata);
  process.on('uncaughtException', hata);
  const isaretler = {};
  const imlec = { x: boyut.width / 2, y: boyut.height / 2 };

  const bekle = (ms) => page.waitForTimeout(ms);

  // İnsan hızında, yumuşak hızlanıp yavaşlayan imleç hareketi.
  // Kayıt sırasında her tarayıcı çağrısı 30–60 ms sürebildiği için adımlar saate göre ilerler.
  async function git(x, y, sure) {
    const x0 = imlec.x;
    const y0 = imlec.y;
    const dx = x - x0;
    const dy = y - y0;
    const ms = sure ?? Math.min(900, 250 + Math.hypot(dx, dy) * 0.55);
    const bas = Date.now();
    for (;;) {
      const t = Math.min(1, (Date.now() - bas) / ms);
      const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      await page.mouse.move(x0 + dx * e, y0 + dy * e);
      if (t >= 1) break;
    }
    imlec.x = x;
    imlec.y = y;
  }

  async function merkez(hedef) {
    const loc = typeof hedef === 'string' ? page.locator(hedef).first() : hedef;
    await loc.waitFor({ state: 'visible', timeout: 15000 });
    await loc.scrollIntoViewIfNeeded();
    const k = await loc.boundingBox();
    return { loc, x: k.x + k.width / 2, y: k.y + k.height / 2 };
  }

  async function uzerine(hedef, bekleme = 500) {
    const { x, y } = await merkez(hedef);
    await git(x, y);
    await bekle(bekleme);
  }

  async function tikla(hedef, bekleme = 450) {
    const { x, y } = await merkez(hedef);
    await git(x, y);
    await bekle(140);
    await page.mouse.down();
    await bekle(70);
    await page.mouse.up();
    await bekle(bekleme);
  }

  // Harf harf yazma (gizli alanlarda tarayıcı noktalarla gösterir)
  async function yaz(hedef, metin, { temizle = false, hiz = 85 } = {}) {
    await tikla(hedef, 200);
    if (temizle) {
      await page.keyboard.press('Control+A');
      await page.keyboard.press('Backspace');
      await bekle(150);
    }
    for (const ch of metin) {
      const bas = Date.now();
      await page.keyboard.type(ch);
      const kalan = hiz + Math.round(Math.random() * 45) - (Date.now() - bas);
      if (kalan > 0) await bekle(kalan);
    }
    await bekle(250);
  }

  // Açılır listeler: kayıtta yerel açılır menü görünmez; imleç üstüne gider, halka çıkar, seçim yapılır
  async function sec(hedef, deger, bekleme = 500) {
    const { loc, x, y } = await merkez(hedef);
    await git(x, y);
    await bekle(150);
    await page.evaluate(([px, py]) => {
      const h = document.createElement('div');
      h.className = '__halka';
      h.style.left = px + 'px';
      h.style.top = py + 'px';
      document.documentElement.appendChild(h);
      setTimeout(() => h.remove(), 700);
    }, [x, y]);
    await bekle(250);
    await loc.selectOption(deger);
    await bekle(bekleme);
  }

  async function kaydir(dy, sure = 700) {
    // Saate göre: geçen süreye düşen kaydırma miktarı kadar tekerlek
    const bas = Date.now();
    let yapilan = 0;
    for (;;) {
      const t = Math.min(1, (Date.now() - bas) / sure);
      const hedefY = dy * t;
      await page.mouse.wheel(0, hedefY - yapilan);
      yapilan = hedefY;
      if (t >= 1) break;
    }
    await bekle(250);
  }

  // Öğeyi ekranın üst kısmına yumuşak kaydırarak getirir
  async function goster(hedef, ust = 220) {
    const loc = typeof hedef === 'string' ? page.locator(hedef).first() : hedef;
    await loc.waitFor({ state: 'visible', timeout: 15000 });
    for (let i = 0; i < 2; i++) {
      const k = await loc.boundingBox();
      const fark = k.y - ust;
      if (Math.abs(fark) < 30) break;
      await kaydir(fark, Math.min(1400, 400 + Math.abs(fark) * 0.8));
      // Sayfa sonuna/başına gelindiyse (öğe yerinden oynamadıysa) yeniden denemeye gerek yok
      const k2 = await loc.boundingBox();
      if (Math.abs(k2.y - k.y) < 5) break;
    }
  }

  function isaretle(ad) {
    isaretler[ad] = (Date.now() - t0) / 1000;
  }

  async function bitir() {
    isaretle('son');
    await bekle(300);
    const video = page.video();
    await context.close();
    await browser.close();
    const kaynak = await video.path();
    const hedef = join(klasor, `${ad}.webm`);
    if (kaynak !== hedef) renameSync(kaynak, hedef);
    writeFileSync(join(klasor, 'isaretler.json'), JSON.stringify({ ...isaretler, telefon }, null, 2));
    console.log(`${ad}: kaydedildi (${(isaretler.son - (isaretler.basla ?? 0)).toFixed(1)} sn)`);
  }

  // VIDEO_ZAMAN=1 ile her adımın süresi yazdırılır (sahne temposunu ayarlamak için)
  const zamanla = (ad, fn) => async (...a) => {
    const t = Date.now();
    const r = await fn(...a);
    if (process.env.VIDEO_ZAMAN) console.log(`  ${((t - t0) / 1000).toFixed(1).padStart(5)} sn  ${ad.padEnd(7)} ${((Date.now() - t) / 1000).toFixed(2)} sn`);
    return r;
  };
  return {
    page, context, bekle, git, imlec, isaretle, bitir,
    uzerine: zamanla('uzerine', uzerine), tikla: zamanla('tikla', tikla), yaz: zamanla('yaz', yaz),
    sec: zamanla('sec', sec), kaydir: zamanla('kaydir', kaydir), goster: zamanla('goster', goster),
  };
}

// Panele giriş yapar ve oturumu geçici dosyaya kaydeder (kayıt edilmez).
export async function oturumHazirla() {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, serviceWorkers: 'block' });
  const page = await context.newPage();
  await page.goto(`${ADRES}/admin`);
  await page.locator('input[type=text]').first().fill(KULLANICI);
  await page.locator('input[type=password]').fill(sifre());
  await page.locator('button[type=submit]').click();
  await page.locator('nav button, aside button').filter({ hasText: 'Genel bakış' }).first().waitFor({ timeout: 15000 });
  await context.storageState({ path: OTURUM });
  await browser.close();
}

export function oturumuSil() {
  rmSync(OTURUM, { force: true });
}

// Arka uç günlüğünden en son doğrulama kodunu okur.
export async function dogrulamaKodu(page, oncekiSayi) {
  const gunluk = join(GECICI, 'backend.log');
  for (let i = 0; i < 60; i++) {
    const kodlar = [...readFileSync(gunluk, 'utf8').matchAll(/dogrulama kodunuz: (\d{6})/g)];
    if (kodlar.length > oncekiSayi) return kodlar.at(-1)[1];
    await page.waitForTimeout(250);
  }
  throw new Error('Doğrulama kodu günlükte bulunamadı.');
}

export function kodSayisi() {
  const gunluk = join(GECICI, 'backend.log');
  if (!existsSync(gunluk)) return 0;
  return [...readFileSync(gunluk, 'utf8').matchAll(/dogrulama kodunuz: (\d{6})/g)].length;
}

export function menu(page, ad) {
  return page.locator('nav button, aside button').filter({ hasText: ad }).first();
}

export { readdirSync };
