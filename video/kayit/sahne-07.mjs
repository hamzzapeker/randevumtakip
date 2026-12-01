// Sahne 7 – Hizmet ekleme ve düzenleme
import { sahneBaslat, ADRES, menu } from './ortak.mjs';

const s = await sahneBaslat(7, { oturum: true });
const { page, bekle, tikla, yaz, uzerine, goster, isaretle } = s;

await page.goto(`${ADRES}/admin`);
await menu(page, 'Genel bakış').waitFor({ timeout: 15000 });
await bekle(800);
isaretle('basla');
await bekle(400);
await tikla(menu(page, 'Hizmetler'), 600);

// Yeni hizmet (seslendirmenin ilk cümlesi kısa: form hızlı doldurulur)
await yaz('input[placeholder="Örn. Saç Kesimi"]', 'Saç bakım maskesi', { hiz: 30 });
await yaz(page.locator('input[type=number]').nth(1), '600', { hiz: 40 });
await tikla(page.locator('button:visible').filter({ hasText: 'Hizmeti ekle' }), 700);
const yeni = page.getByText('Saç bakım maskesi', { exact: true }).last();
await goster(yeni, 400);
await uzerine(yeni, 500);

// Fön fiyatını güncelle
const fonSatiri = page.locator('li, article, div')
  .filter({ has: page.getByText('Fön', { exact: true }) })
  .filter({ has: page.locator('button', { hasText: 'Düzenle' }) })
  .last();
isaretle('cumle2'); // seslendirmede 2. cümlenin başladığı ekran anı
await goster(fonSatiri, 400);
await tikla(fonSatiri.locator('button').filter({ hasText: 'Düzenle' }), 800);
await yaz(page.locator('input[type=number]').nth(1), '450', { temizle: true, hiz: 70 });
await tikla(page.locator('button:visible').filter({ hasText: 'Değişiklikleri kaydet' }), 1000);
await goster(page.getByText('Fön', { exact: true }).last(), 400);
isaretle('cumle3'); // seslendirmede 3. cümlenin başladığı ekran anı
await uzerine(fonSatiri.locator('button').filter({ hasText: 'Pasife al' }), 1800);

await s.bitir();
