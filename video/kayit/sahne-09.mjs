// Sahne 9 – Çalışma saatleri ve kapalı zamanlar (bayram tatili)
import { sahneBaslat, ADRES, menu } from './ortak.mjs';

// Gösterimde eklenen tatil günü (YYYY-MM-DD); VIDEO_BAYRAM ile değiştirilebilir
const BAYRAM = process.env.VIDEO_BAYRAM || '2027-03-09';

const s = await sahneBaslat(9, { oturum: true });
const { page, bekle, tikla, yaz, uzerine, isaretle } = s;

await page.goto(`${ADRES}/admin`);
await menu(page, 'Genel bakış').waitFor({ timeout: 15000 });
await bekle(800);
isaretle('basla');
await bekle(500);
await tikla(menu(page, 'Çalışma saatleri'), 1200);
const saatler = page.locator('input[type=time]:visible');
await uzerine(saatler.nth(0), 600);
await uzerine(saatler.nth(1), 600);
await uzerine(saatler.nth(10), 600);
await uzerine(page.locator('input[type=checkbox]:visible').nth(6), 1200);

await tikla(menu(page, 'Kapalı zamanlar'), 1400);
const tarih = page.locator('input[type=date]:visible').first();
await tikla(tarih, 200);
await tarih.fill(BAYRAM);
await bekle(600);
const tumGun = page.locator('label').filter({ hasText: 'Tüm gün kapalı' }).locator('input[type=checkbox]');
if (!(await tumGun.isChecked())) await tikla(tumGun, 500);
await yaz('input[placeholder^="Örn. İzin günü"]', 'Bayram tatili');
await tikla(page.locator('button:visible').filter({ hasText: 'Kapalı zamanı ekle' }), 1500);
await uzerine(page.getByText('Bayram tatili').last(), 1800);

await s.bitir();
