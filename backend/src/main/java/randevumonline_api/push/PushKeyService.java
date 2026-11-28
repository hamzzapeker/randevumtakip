package randevumonline_api.push;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.List;

// Bildirimleri imzalamak için kullanılan VAPID anahtarları.
//
// Öncelik sırası:
// 1) Çevre değişkenleri: APP_PUSH_PUBLIC_KEY ve APP_PUSH_PRIVATE_KEY (canlı için önerilen)
// 2) Veritabanı (app_setting tablosu): yoksa ilk açılışta otomatik üretilir
//
// Anahtar değişirse daha önce bildirime izin vermiş cihazların
// izni yeniden alınmalıdır; bu yüzden anahtarlar bir kez üretilir ve saklanır.
@Service
public class PushKeyService {

    private static final Logger log = LoggerFactory.getLogger(PushKeyService.class);

    private static final String PUBLIC_KEY = "VAPID_PUBLIC_KEY";
    private static final String PRIVATE_KEY = "VAPID_PRIVATE_KEY";

    private final JdbcTemplate jdbcTemplate;

    @Value("${app.push.public-key:}")
    private String envPublicKey;

    @Value("${app.push.private-key:}")
    private String envPrivateKey;

    private volatile WebPushCrypto.VapidKeys cached;

    public PushKeyService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public WebPushCrypto.VapidKeys keys() {
        WebPushCrypto.VapidKeys keys = cached;

        if (keys != null) {
            return keys;
        }

        synchronized (this) {
            if (cached != null) {
                return cached;
            }

            if (!envPublicKey.isBlank() && !envPrivateKey.isBlank()) {
                cached = new WebPushCrypto.VapidKeys(envPublicKey.trim(), envPrivateKey.trim());
                return cached;
            }

            String publicKey = read(PUBLIC_KEY);
            String privateKey = read(PRIVATE_KEY);

            if (publicKey == null || privateKey == null) {
                WebPushCrypto.VapidKeys generated = WebPushCrypto.generateVapidKeys();

                // Aynı anda iki istek gelirse yalnızca biri yazar
                write(PUBLIC_KEY, generated.publicKey());
                write(PRIVATE_KEY, generated.privateKey());

                publicKey = read(PUBLIC_KEY);
                privateKey = read(PRIVATE_KEY);

                log.info("Bildirim anahtarları üretildi ve veritabanına kaydedildi.");
            }

            cached = new WebPushCrypto.VapidKeys(publicKey, privateKey);
            return cached;
        }
    }

    private String read(String key) {
        List<String> values = jdbcTemplate.query(
                "SELECT setting_value FROM app_setting WHERE setting_key = ?",
                (rs, rowNum) -> rs.getString(1),
                key);

        return values.isEmpty() ? null : values.get(0);
    }

    private void write(String key, String value) {
        jdbcTemplate.update(
                "INSERT INTO app_setting (setting_key, setting_value) VALUES (?, ?) "
                        + "ON CONFLICT (setting_key) DO NOTHING",
                key,
                value);
    }
}
