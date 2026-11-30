// Sahne 4 – Genel bakış
import { sahneBaslat, ADRES, menu } from './ortak.mjs';

const s = await sahneBaslat(4, { oturum: true });
const { page, bekle, tikla, uzerine, kaydir, isaretle } = s;

await page.goto(`${ADRES}/admin`);
await menu(page, 'Genel bakış').waitFor({ timeout: 15000 });
await page.getByText('Bugünkü tahmini kazanç').waitFor();
await bekle(800);
isaretle('basla');
await bekle(1000);

// Kartlar
for (const ad of ['Bugün', 'Bugünkü tahmini kazanç', 'Önümüzdeki 7 gün', 'Aktif hizmet']) {
  await uzerine(page.getByText(ad, { exact: true }).first(), 700);
}
// Müşteri sayfası bağlantısı
await uzerine(page.getByText('randevumtakip.com/serenza-atolyesi').first(), 700);
await tikla(page.getByRole('button', { name: 'Bağlantıyı kopyala' }), 1500);
// Bugünün listesi
await kaydir(350);
await uzerine(page.getByText('Sıradaki günler').first(), 1500);
await kaydir(-350);
await bekle(800);

await s.bitir();
