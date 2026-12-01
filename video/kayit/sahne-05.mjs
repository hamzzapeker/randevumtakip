// Sahne 5 – Randevular: görünümler, elle ekleme, erteleme, iptal
import { sahneBaslat, ADRES, menu, acikGun } from './ortak.mjs';

const s = await sahneBaslat(5, { oturum: true });
const { page, bekle, tikla, yaz, sec, uzerine, kaydir, isaretle } = s;
const dugme = (ad) => page.locator('button:visible').filter({ hasText: new RegExp(`^\s*${ad}\s*$`) }).first();

await page.goto(`${ADRES}/admin`);
await menu(page, 'Genel bakış').waitFor({ timeout: 15000 });
await bekle(800);
isaretle('basla');
await bekle(600);
await tikla(menu(page, 'Randevular'), 1200);

// Görünümler
await tikla(dugme('Günlük'), 1600);
await tikla(dugme('Takvim'), 2200);
await tikla(dugme('Liste'), 1600);

// Elle randevu ekleme
isaretle('cumle2'); // seslendirmede 2. cümlenin başladığı ekran anı
await tikla(page.locator('button:visible').filter({ hasText: 'Randevu ekle' }).first(), 1000);
const pencere = page.locator('[role=dialog]').last();
await yaz(pencere.locator('input[type=text]').first(), 'Murat Er');
await yaz(pencere.locator('input[type=tel]').first(), '05550100012');
await sec(pencere.locator('select').first(), { label: 'Kesim ve fön (45 dk)' }, 600);
const tarih = acikGun(1);
await tikla(pencere.locator('input[type=date]'), 200);
await pencere.locator('input[type=date]').fill(tarih);
await bekle(1000);
const saat = pencere.locator('button:visible').filter({ hasText: /^\d{2}:\d{2}$/ }).nth(3);
await saat.waitFor({ timeout: 10000 });
await tikla(saat, 700);
await tikla(pencere.locator('button').filter({ hasText: 'Randevuyu kaydet' }), 1800);

// Kayıttan sonra o günün listesi açılır. Satırları müşteri adıyla bul.
const satir = (ad) => page.locator('li, div')
  .filter({ hasText: ad })
  .filter({ has: page.locator('button', { hasText: /^Ertele$/ }) })
  .last();
await uzerine(page.getByText('Murat Er', { exact: true }).first(), 1200);

// Erteleme
isaretle('cumle3'); // seslendirmede 3. cümlenin başladığı ekran anı
await tikla(satir('Zeynep Arslan').locator('button').filter({ hasText: /^Ertele$/ }), 1000);
const ertele = page.locator('[role=dialog]').last();
const yeniSaat = ertele.locator('button:visible').filter({ hasText: /^\d{2}:\d{2}$/ }).nth(2);
await yeniSaat.waitFor({ timeout: 10000 });
await tikla(yeniSaat, 600);
await tikla(ertele.locator('button').filter({ hasText: 'Yeni saati kaydet' }), 1800);

// İptal
isaretle('cumle4'); // seslendirmede 4. cümlenin başladığı ekran anı
await tikla(satir('Burak Şahin').locator('button').filter({ hasText: /^İptal$/ }), 1200);
const iptal = page.locator('[role=dialog]').last();
await uzerine(iptal.getByText('Bu saat yeniden müşterilere açılacak.'), 900);
await tikla(iptal.locator('button').filter({ hasText: 'Evet, iptal et' }), 2000);

await s.bitir();
