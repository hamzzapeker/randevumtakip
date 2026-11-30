// Sahne 3 – Panele giriş (şifre ortam değişkeninden okunur, ekranda noktalarla görünür)
import { sahneBaslat, ADRES, KULLANICI, sifre, menu } from './ortak.mjs';

const s = await sahneBaslat(3);
const { page, bekle, tikla, yaz, isaretle } = s;

await page.goto(`${ADRES}/admin`);
await page.locator('input[type=password]').waitFor();
await bekle(500);
isaretle('basla');
await bekle(1200);
await yaz(page.locator('input[type=text]').first(), KULLANICI, { temizle: true });
await yaz(page.locator('input[type=password]'), sifre(), { hiz: 70 });
await tikla(page.locator('button[type=submit]'), 300);
await menu(page, 'Genel bakış').waitFor({ timeout: 15000 });
await bekle(2500);

await s.bitir();
