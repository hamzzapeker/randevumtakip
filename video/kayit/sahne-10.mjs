// Sahne 10 – İşletme ayarları: kurallar, bildirimler, SMS geçmişi, bu cihazda bildirim
import { sahneBaslat, ADRES, menu } from './ortak.mjs';

const s = await sahneBaslat(10, { oturum: true });
const { page, bekle, tikla, uzerine, goster, kaydir, isaretle } = s;

await page.goto(`${ADRES}/admin`);
await menu(page, 'Genel bakış').waitFor({ timeout: 15000 });
await bekle(800);
isaretle('basla');
await bekle(500);
await tikla(menu(page, 'İşletme ayarları'), 1400);

// Randevu kuralları: online iptal süresi
await goster(page.getByText('Randevu kuralları', { exact: true }), 200);
await uzerine(page.locator('select:visible').filter({ hasText: 'Randevu saatine kadar' }).first(), 1800);

// Bildirimler ve SMS geçmişi
isaretle('cumle2'); // seslendirmede 2. cümlenin başladığı ekran anı
await goster(page.getByText('Müşteriye', { exact: true }), 200);
await uzerine(page.getByText('Randevu alınınca onay mesajı'), 700);
await uzerine(page.getByText('Randevudan önce hatırlatma'), 700);
await uzerine(page.locator('select:visible').filter({ hasText: 'Randevudan 3 saat önce' }).last(), 900);
const smsGoster = page.locator('button:visible').filter({ hasText: /^Göster$/ }).first();
isaretle('cumle3'); // seslendirmede 3. cümlenin başladığı ekran anı
await goster(smsGoster, 300);
await tikla(smsGoster, 1400);
await kaydir(380, 1000);
await bekle(1200);

// Bu cihazda bildirim al
isaretle('cumle4'); // seslendirmede 4. cümlenin başladığı ekran anı
await goster(page.getByText('Bu cihazda bildirim al', { exact: true }), 200);
await uzerine(page.locator('button:visible').filter({ hasText: 'Bildirimleri aç' }), 2200);

await s.bitir();
