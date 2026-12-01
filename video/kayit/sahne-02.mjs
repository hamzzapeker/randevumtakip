// Sahne 2 – Müşteri gözünden (telefon görünümü 390×844)
import { sahneBaslat, ADRES, ISLETME_SLUG, GECICI, dogrulamaKodu, kodSayisi } from './ortak.mjs';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

// Aynı numaraya 60 sn içinde ikinci kod istenemez: önceki denemeden beri bekle
const damga = join(GECICI, 'son-kod-istegi.txt');
if (existsSync(damga)) {
  const kalan = 62000 - (Date.now() - Number(readFileSync(damga, 'utf8')));
  if (kalan > 0) {
    console.log(`Kod bekleme süresi: ${Math.ceil(kalan / 1000)} sn`);
    await new Promise((r) => setTimeout(r, kalan));
  }
}

const s = await sahneBaslat(2, { telefon: true });
const { page, bekle, tikla, yaz, uzerine, kaydir, isaretle } = s;

await page.goto(`${ADRES}/${ISLETME_SLUG}`);
await page.locator('input[inputmode=numeric]').first().waitFor();
await bekle(600);
isaretle('basla');
await bekle(1200);

// Telefon ve doğrulama kodu
const onceki = kodSayisi();
writeFileSync(damga, String(Date.now()));
await yaz('input[inputmode=numeric]', '5550100011', { hiz: 95 });
await tikla(page.getByRole('button', { name: 'Doğrulama kodu gönder' }), 600);
const kod = await dogrulamaKodu(page, onceki);
const kodKutusu = page.locator('input[placeholder="••••••"]');
await kodKutusu.waitFor();
await bekle(500);
await yaz(kodKutusu, kod, { hiz: 140 });

// Ad
const adKutusu = page.locator('input[placeholder="Adın ve soyadın"]');
await adKutusu.waitFor({ timeout: 15000 });
await bekle(500);
await yaz(adKutusu, 'Leyla Tan');
await tikla(page.getByRole('button', { name: 'Devam et' }), 1200);

// Menü → Randevu al
isaretle('cumle2'); // seslendirmede 2. cümlenin başladığı ekran anı
await tikla(page.getByRole('button', { name: /Randevu al/ }), 800);

// Hizmet ve çalışan
await tikla(page.locator('.cb-service').filter({ hasText: /^Fön/ }), 800);
await tikla(page.locator('.cb-staff__option').filter({ hasText: 'Fark etmez' }), 700);
await tikla(page.getByRole('button', { name: 'Devam et' }), 900);

// Gün ve saat: yarın, ilk boş saat
await tikla(page.locator('.cb-day').nth(1), 900);
const bosSaat = page.locator('[aria-label$="boş, seç"]').nth(2);
await bosSaat.waitFor({ timeout: 10000 });
await uzerine(bosSaat, 300);
await tikla(bosSaat, 1100); // boş saate dokununca özet penceresi açılır

// Onay
await tikla(page.getByRole('button', { name: 'Onayla', exact: true }), 1500);

// Randevularım
isaretle('cumle3'); // seslendirmede 3. cümlenin başladığı ekran anı
await tikla(page.locator('button:visible', { hasText: 'Randevularımı gör' }).last(), 1500);
const iptal = page.locator('button:visible', { hasText: 'Randevuyu iptal et' }).first();
await uzerine(iptal, 2200);

await s.bitir();
