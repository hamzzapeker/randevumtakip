package randevumonline_api.push;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

// İşletme yöneticilerine ücretsiz anlık bildirim (web push).
// Bildirim, tarayıcının kendi bildirim sunucusu üzerinden gider
// (Chrome/Android: Google, Safari/iPhone: Apple, Firefox: Mozilla).
@Service
public class PushService {

    private static final Logger log = LoggerFactory.getLogger(PushService.class);

    // Yalnızca bilinen bildirim sunucularına istek atılır.
    // (Başka bir adrese istek attırılmasını engeller.)
    private static final List<String> ALLOWED_HOST_SUFFIXES = List.of(
            "fcm.googleapis.com",
            "push.services.mozilla.com",
            "push.apple.com",
            "notify.windows.com");

    private static final int MAX_FAILURES = 10;

    private final JdbcTemplate jdbcTemplate;
    private final PushKeyService keyService;
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    // Bildirim sunucularının bize ulaşabilmesi için iletişim adresi
    @Value("${app.push.subject:mailto:bildirim@example.com}")
    private String subject;

    public PushService(JdbcTemplate jdbcTemplate, PushKeyService keyService) {
        this.jdbcTemplate = jdbcTemplate;
        this.keyService = keyService;
    }

    public String publicKey() {
        return keyService.keys().publicKey();
    }

    // -----------------------------------------------------------------
    // Cihaz kaydı
    // -----------------------------------------------------------------

    @Transactional
    public void subscribe(
            UUID businessId,
            UUID adminId,
            String endpoint,
            String p256dh,
            String auth,
            String userAgent) {

        validateEndpoint(endpoint);

        try {
            if (WebPushCrypto.b64d(p256dh).length != 65
                    || WebPushCrypto.b64d(auth).length != 16) {
                throw new IllegalArgumentException("Geçersiz bildirim anahtarı.");
            }
        } catch (RuntimeException exception) {
            throw new IllegalArgumentException("Geçersiz bildirim anahtarı.");
        }

        String agent = userAgent == null ? null
                : userAgent.length() > 300 ? userAgent.substring(0, 300) : userAgent;

        // Aynı cihaz daha önce kaydolduysa bilgileri güncellenir
        jdbcTemplate.update(
                "INSERT INTO push_subscription "
                        + "(business_id, admin_id, endpoint, p256dh, auth, user_agent) "
                        + "VALUES (?, ?, ?, ?, ?, ?) "
                        + "ON CONFLICT (endpoint) DO UPDATE SET "
                        + "  business_id = EXCLUDED.business_id, "
                        + "  admin_id = EXCLUDED.admin_id, "
                        + "  p256dh = EXCLUDED.p256dh, "
                        + "  auth = EXCLUDED.auth, "
                        + "  user_agent = EXCLUDED.user_agent, "
                        + "  fail_count = 0",
                businessId,
                adminId,
                endpoint,
                p256dh,
                auth,
                agent);
    }

    @Transactional
    public void unsubscribe(UUID businessId, String endpoint) {
        jdbcTemplate.update(
                "DELETE FROM push_subscription WHERE business_id = ? AND endpoint = ?",
                businessId,
                endpoint);
    }

    // -----------------------------------------------------------------
    // Gönderim
    // -----------------------------------------------------------------

    // table: hangi tabloda durduğu (işletme yöneticisi ya da müşteri cihazı)
    private record Subscription(
            String table, UUID id, String endpoint, String p256dh, String auth) {}

    private static final String ADMIN_TABLE = "push_subscription";
    private static final String CUSTOMER_TABLE = "customer_push_subscription";

    // İşletmenin AKTİF yöneticilerinin bütün cihazlarına gönderir.
    // Kaç cihaza ulaştığını döner. Çağıranın işlemini (transaction) etkilemez.
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public int sendToBusiness(UUID businessId, String title, String body, String url, String tag) {
        List<Subscription> subscriptions = jdbcTemplate.query(
                "SELECT s.id, s.endpoint, s.p256dh, s.auth "
                        + "FROM push_subscription s "
                        + "JOIN business_admin a ON a.id = s.admin_id "
                        + "WHERE s.business_id = ? AND a.active = TRUE",
                (rs, rowNum) -> new Subscription(
                        ADMIN_TABLE,
                        rs.getObject("id", UUID.class),
                        rs.getString("endpoint"),
                        rs.getString("p256dh"),
                        rs.getString("auth")),
                businessId);

        return deliver(subscriptions, title, body, url, tag);
    }

    // -----------------------------------------------------------------
    // Müşteri cihazları
    // -----------------------------------------------------------------

    @Transactional
    public void subscribeCustomer(
            UUID businessId,
            UUID customerId,
            String endpoint,
            String p256dh,
            String auth,
            String userAgent) {

        validateEndpoint(endpoint);
        validateKeys(p256dh, auth);

        jdbcTemplate.update(
                "INSERT INTO customer_push_subscription "
                        + "(business_id, customer_id, endpoint, p256dh, auth, user_agent) "
                        + "VALUES (?, ?, ?, ?, ?, ?) "
                        + "ON CONFLICT (business_id, endpoint) DO UPDATE SET "
                        + "  customer_id = EXCLUDED.customer_id, "
                        + "  p256dh = EXCLUDED.p256dh, "
                        + "  auth = EXCLUDED.auth, "
                        + "  user_agent = EXCLUDED.user_agent, "
                        + "  fail_count = 0",
                businessId,
                customerId,
                endpoint,
                p256dh,
                auth,
                shortAgent(userAgent));
    }

    @Transactional
    public void unsubscribeCustomer(UUID businessId, UUID customerId, String endpoint) {
        jdbcTemplate.update(
                "DELETE FROM customer_push_subscription "
                        + "WHERE business_id = ? AND customer_id = ? AND endpoint = ?",
                businessId,
                customerId,
                endpoint);
    }

    // Müşterinin bu işletmede bildirime izin verdiği bütün cihazlarına gönderir.
    // Kaç cihaza ulaştığını döner (0 ise çağıran SMS'e düşebilir).
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public int sendToCustomer(
            UUID businessId,
            UUID customerId,
            String title,
            String body,
            String url,
            String tag) {

        if (customerId == null) {
            return 0;
        }

        List<Subscription> subscriptions = jdbcTemplate.query(
                "SELECT id, endpoint, p256dh, auth FROM customer_push_subscription "
                        + "WHERE business_id = ? AND customer_id = ?",
                (rs, rowNum) -> new Subscription(
                        CUSTOMER_TABLE,
                        rs.getObject("id", UUID.class),
                        rs.getString("endpoint"),
                        rs.getString("p256dh"),
                        rs.getString("auth")),
                businessId,
                customerId);

        return deliver(subscriptions, title, body, url, tag);
    }

    private int deliver(
            List<Subscription> subscriptions,
            String title,
            String body,
            String url,
            String tag) {

        if (subscriptions.isEmpty()) {
            return 0;
        }

        byte[] payload = ("{\"title\":" + json(title)
                + ",\"body\":" + json(body)
                + ",\"url\":" + json(url)
                + ",\"tag\":" + json(tag) + "}")
                .getBytes(StandardCharsets.UTF_8);

        int delivered = 0;

        for (Subscription subscription : subscriptions) {
            if (send(subscription, payload)) {
                delivered++;
            }
        }

        return delivered;
    }

    private boolean send(Subscription subscription, byte[] payload) {
        try {
            validateEndpoint(subscription.endpoint());

            byte[] encrypted = WebPushCrypto.encrypt(
                    payload, subscription.p256dh(), subscription.auth());

            String authorization = WebPushCrypto.vapidAuthorization(
                    subscription.endpoint(),
                    subject,
                    keyService.keys(),
                    System.currentTimeMillis() / 1000);

            HttpRequest request = HttpRequest.newBuilder(URI.create(subscription.endpoint()))
                    .timeout(Duration.ofSeconds(15))
                    .header("TTL", "86400")
                    .header("Urgency", "high")
                    .header("Content-Encoding", "aes128gcm")
                    .header("Content-Type", "application/octet-stream")
                    .header("Authorization", authorization)
                    .POST(HttpRequest.BodyPublishers.ofByteArray(encrypted))
                    .build();

            HttpResponse<String> response =
                    httpClient.send(request, HttpResponse.BodyHandlers.ofString());

            int status = response.statusCode();

            if (status >= 200 && status < 300) {
                jdbcTemplate.update(
                        "UPDATE " + subscription.table()
                                + " SET last_success_at = now(), fail_count = 0 WHERE id = ?",
                        subscription.id());
                return true;
            }

            // Cihaz bildirimi kapatmış ya da uygulamayı silmiş: kaydı sil
            if (status == 404 || status == 410) {
                jdbcTemplate.update(
                        "DELETE FROM " + subscription.table() + " WHERE id = ?",
                        subscription.id());
                log.info("Geçersiz bildirim aboneliği silindi (HTTP {}).", status);
                return false;
            }

            log.warn("Bildirim gönderilemedi: HTTP {} {}", status, shorten(response.body()));
            markFailure(subscription);
            return false;

        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            return false;
        } catch (Exception exception) {
            log.warn("Bildirim gönderilemedi: {}", exception.getMessage());
            markFailure(subscription);
            return false;
        }
    }

    // Tablo adı yalnızca bu sınıftaki iki sabitten gelir (dışarıdan gelmez)
    private void markFailure(Subscription subscription) {
        jdbcTemplate.update(
                "UPDATE " + subscription.table()
                        + " SET fail_count = fail_count + 1 WHERE id = ?",
                subscription.id());

        // Sürekli hata veren cihazı listeden çıkar
        jdbcTemplate.update(
                "DELETE FROM " + subscription.table() + " WHERE id = ? AND fail_count >= ?",
                subscription.id(),
                MAX_FAILURES);
    }

    private static void validateKeys(String p256dh, String auth) {
        try {
            if (WebPushCrypto.b64d(p256dh).length != 65
                    || WebPushCrypto.b64d(auth).length != 16) {
                throw new IllegalArgumentException("Geçersiz bildirim anahtarı.");
            }
        } catch (RuntimeException exception) {
            throw new IllegalArgumentException("Geçersiz bildirim anahtarı.");
        }
    }

    private static String shortAgent(String userAgent) {
        if (userAgent == null) {
            return null;
        }

        return userAgent.length() > 300 ? userAgent.substring(0, 300) : userAgent;
    }

    // -----------------------------------------------------------------
    // Yardımcılar
    // -----------------------------------------------------------------

    private static void validateEndpoint(String endpoint) {
        if (endpoint == null || endpoint.length() > 1000) {
            throw new IllegalArgumentException("Geçersiz bildirim adresi.");
        }

        URI uri;

        try {
            uri = URI.create(endpoint);
        } catch (IllegalArgumentException exception) {
            throw new IllegalArgumentException("Geçersiz bildirim adresi.");
        }

        String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase(Locale.ROOT);

        boolean allowed = "https".equalsIgnoreCase(uri.getScheme())
                && ALLOWED_HOST_SUFFIXES.stream()
                        .anyMatch(suffix -> host.equals(suffix) || host.endsWith("." + suffix));

        if (!allowed) {
            throw new IllegalArgumentException(
                    "Bu tarayıcının bildirim servisi desteklenmiyor.");
        }
    }

    private static String json(String value) {
        if (value == null) {
            return "null";
        }

        StringBuilder out = new StringBuilder("\"");

        for (char ch : value.toCharArray()) {
            switch (ch) {
                case '"' -> out.append("\\\"");
                case '\\' -> out.append("\\\\");
                case '\n' -> out.append("\\n");
                case '\r' -> out.append("\\r");
                case '\t' -> out.append("\\t");
                default -> {
                    if (ch < 0x20) {
                        out.append(String.format("\\u%04x", (int) ch));
                    } else {
                        out.append(ch);
                    }
                }
            }
        }

        return out.append('"').toString();
    }

    private static String shorten(String text) {
        if (text == null) {
            return "";
        }

        String clean = text.replaceAll("\\s+", " ").trim();
        return clean.length() > 200 ? clean.substring(0, 200) : clean;
    }
}
