// Sahne 8 – Personel, program ve izinler
import { sahneBaslat, ADRES, menu, acikGun } from './ortak.mjs';

const s = await sahneBaslat(8, { oturum: true });
const { page, bekle, tikla, yaz, uzerine, isaretle } = s;

await page.goto(`${ADRES}/admin`);
await menu(page, 'Genel bakış').waitFor({ timeout: 15000 });
await bekle(800);
isaretle('basla');
await bekle(500);
await tikla(menu(page, 'Personel'), 1200);
for (const ad of ['Defne Aksoy', 'Elif Karaca', 'Mert Yalçın']) {
  await uzerine(page.getByText(ad, { exact: true }).first(), 700);
}
await tikla(page.locator('button:visible').filter({ hasText: 'Program ve izinler' }).nth(2), 1300);
const pencere = page.locator('[role=dialog]').last();
await uzerine(pencere.getByText('Haftalık program', { exact: true }), 600);
await uzerine(pencere.locator('select').nth(5), 900);
await uzerine(pencere.getByText('Yaklaşan izinler').first(), 700);
await tikla(pencere.locator('input[type=date]'), 200);
await pencere.locator('input[type=date]').fill(acikGun(14));
await bekle(600);
await yaz(pencere.locator('input[placeholder^="Örn. Yıllık izin"]'), 'Doktor randevusu');
await tikla(pencere.locator('button').filter({ hasText: 'İzin ekle' }), 1800);
await tikla(pencere.locator('button').filter({ hasText: /^×$/ }).first(), 900);

await s.bitir();
