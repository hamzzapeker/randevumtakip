// Sahne 6 – Müşteriler ve müşteri kartı
import { sahneBaslat, ADRES, menu } from './ortak.mjs';

const s = await sahneBaslat(6, { oturum: true });
const { page, bekle, tikla, sec, uzerine, isaretle } = s;

await page.goto(`${ADRES}/admin`);
await menu(page, 'Genel bakış').waitFor({ timeout: 15000 });
await bekle(800);
isaretle('basla');
await bekle(500);
await tikla(menu(page, 'Müşteriler'), 1400);
await sec(page.locator('select:visible').first(), { label: 'En çok gelen' }, 1200);
await uzerine(page.getByText('Gelme', { exact: true }).first(), 600);
await uzerine(page.getByText('Sıradaki randevu', { exact: true }).first(), 900);
await tikla(page.locator('button:visible').filter({ hasText: 'Zeynep Arslan' }).first(), 1400);
const kart = page.locator('[role=dialog]').last();
await uzerine(kart.locator('textarea'), 1500);
await uzerine(kart.getByText('Randevu geçmişi').first(), 1800);
await tikla(kart.locator('button').filter({ hasText: /^×$/ }).first(), 900);

await s.bitir();
