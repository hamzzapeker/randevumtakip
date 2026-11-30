# Kullanım videosu

İşletme sahipleri için "nasıl kullanılır" videosunun kayıt ve montaj betikleri. Uygulama koduna dokunmaz; yalnızca yerel geliştirme veritabanı ve demo işletme (Serenza Saç Atölyesi) kullanılır.

| Dosya | Ne işe yarar |
|---|---|
| `senaryo.md` | Sahne sahne ekran, tıklamalar, seslendirme ve ekran başlığı |
| `seslendirme-metni.md` | Okunacak metin ve tahmini süreler |
| `demo-veri.sql` | Demo işletmeyi kurar ya da ilk haline döndürür (tekrar çalıştırılabilir) |
| `demo-yonetici.ps1` | Demo yönetici hesabını (`serenza.demo`) kurar; şifreyi `DEMO_ADMIN_PASSWORD` ortam değişkeninden alır |
| `kayit/` | Playwright sahne kayıtları; şifreler yalnızca ortam değişkeninden okunur |
| `montaj/` | ffmpeg montajı; başlıklar ve iletişim satırı `montaj/ayarlar.mjs` içindedir |
| `ses/` | Sizin ses kayıtlarınız (`sahne-01.wav` … `sahne-11.wav`) |

## Kurulum (bir kez)

```powershell
cd video
npm install
npx playwright install chromium
```

ffmpeg'in PATH'te olması gerekir.

## Kayıt

1. Arka ucu `dev` profiliyle başlatın. Günlüğünü `video/.tmp/backend.log` dosyasına yazdırın, çünkü doğrulama kodu buradan okunur.
2. Ön yüzü Firebase değişkenleri boş olarak başlatın.
3. Kayıt komutunu çalıştırın:

   ```powershell
   $env:DEMO_ADMIN_PASSWORD = '...'; $env:DB_PASSWORD = '...'
   npm run kayit          # tüm sahneler; tek sahne için: node kayit/tum-sahneler.mjs 5
   ```

Kayıt öncesinde ve sonrasında demo verisi otomatik sıfırlanır.

## Montaj

```powershell
npm run montaj
```

- Bütün sesler `ses/` klasöründeyse çıktı `cikti/kullanim-videosu.mp4` ve `.srt` olur.
- Eksik ses varsa çıktı sessiz önizleme olarak `cikti/kullanim-videosu-onizleme.mp4` adıyla yazılır.

Her sahnenin süresi ses kaydının uzunluğuna göre ayarlanır:
- Kaydın başındaki ve sonundaki sessizlik kırpılır, ses düzeyi eşitlenir.
- Ekran kaydı sese yetişmek için en fazla 1,5 kat hızlanır.
- Ses daha uzunsa görüntü son karede bekler.
