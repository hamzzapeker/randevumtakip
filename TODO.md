# Yapılacaklar

## Güvenlik

- [ ] **`request-code` için istek sınırı (rate limit)**
  `POST /api/businesses/{businessId}/customer-auth/request-code` herkese açık ve her
  çağrı SMS gönderiyor (maliyet + SMS bombalama riski).
  - Bugün var olan: `CustomerAuthService.requestCode` içinde veritabanına dayalı
    sınırlar (aynı numaraya 60 sn'de bir, numara başına saatte 5, IP başına saatte 20).
    Bunlar istek veritabanına ulaştıktan sonra çalışıyor ve işletme başına değil,
    tek tek numara/IP başına sayıyor.
  - Yapılacak: istek controller'a gelmeden önce çalışan bir sınır (ör. Bucket4j veya
    Caddy/ters vekil seviyesinde), IP başına ve işletme başına günlük toplam SMS
    tavanı, aşımda `429` + `Retry-After`.
  - `verify-code` ve `firebase-login` için de IP başına deneme sınırı düşünülmeli.
  - `SecurityConfig` içinde bu yolun yanına TODO notu düşüldü.
