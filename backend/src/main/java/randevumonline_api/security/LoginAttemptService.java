package randevumonline_api.security;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.Locale;

// Şifre tahmin saldırılarına karşı giriş sınırı.
//
// Kurallar (son 15 dakika içinde):
// - Aynı kullanıcı adıyla 5 hatalı giriş  -> o kullanıcı adı 15 dk bekler
// - Aynı internet adresinden 20 hatalı giriş -> o adres 15 dk bekler
// Doğru giriş, o kullanıcı adının sayacını sıfırlar.
//
// Kullanıcı adının var olup olmadığı belli edilmez: engel mesajı herkes için aynıdır.
@Service
public class LoginAttemptService {

    public static final String BUSINESS_ADMIN = "BUSINESS_ADMIN";
    public static final String PLATFORM_ADMIN = "PLATFORM_ADMIN";

    private static final Logger log =
            LoggerFactory.getLogger(LoginAttemptService.class);

    private final JdbcTemplate jdbcTemplate;

    @Value("${app.login.max-failures-per-name:5}")
    private int maxFailuresPerName;

    @Value("${app.login.max-failures-per-ip:20}")
    private int maxFailuresPerIp;

    @Value("${app.login.window-minutes:15}")
    private int windowMinutes;

    public LoginAttemptService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    // Engelliyse kaç dakika beklenmesi gerektiğini, değilse 0 döner
    public int blockedMinutes(String scope, String loginName, String ip) {
        Instant windowStart = Instant.now().minus(Duration.ofMinutes(windowMinutes));
        String name = normalize(loginName);

        // Kullanıcı adına göre: son doğru girişten sonraki hatalar sayılır
        Timestamp lastFailure = jdbcTemplate.queryForObject(
                "SELECT CASE WHEN count(*) >= ? THEN max(created_at) END "
                        + "FROM login_attempt f "
                        + "WHERE f.scope = ? AND f.login_name = ? "
                        + "  AND f.success = FALSE AND f.created_at > ? "
                        + "  AND f.created_at > COALESCE(("
                        + "      SELECT max(s.created_at) FROM login_attempt s "
                        + "      WHERE s.scope = f.scope "
                        + "        AND s.login_name = f.login_name "
                        + "        AND s.success = TRUE), 'epoch')",
                Timestamp.class,
                maxFailuresPerName,
                scope,
                name,
                Timestamp.from(windowStart));

        Timestamp lastIpFailure = null;

        if (ip != null) {
            lastIpFailure = jdbcTemplate.queryForObject(
                    "SELECT CASE WHEN count(*) >= ? THEN max(created_at) END "
                            + "FROM login_attempt "
                            + "WHERE scope = ? AND ip = ? "
                            + "  AND success = FALSE AND created_at > ?",
                    Timestamp.class,
                    maxFailuresPerIp,
                    scope,
                    ip,
                    Timestamp.from(windowStart));
        }

        Instant latest = latest(lastFailure, lastIpFailure);

        if (latest == null) {
            return 0;
        }

        // Son hatalı denemeden itibaren pencere süresi kadar bekle
        long seconds = Duration.between(
                Instant.now(),
                latest.plus(Duration.ofMinutes(windowMinutes))).toSeconds();

        return (int) Math.max(1, (seconds + 59) / 60);
    }

    public void record(String scope, String loginName, String ip, boolean success) {
        jdbcTemplate.update(
                "INSERT INTO login_attempt (scope, login_name, ip, success) "
                        + "VALUES (?, ?, ?, ?)",
                scope,
                normalize(loginName),
                ip,
                success);

        if (!success) {
            log.warn("Hatalı giriş denemesi: panel={}, kullanıcı={}, ip={}",
                    scope, normalize(loginName), ip);
        }
    }

    // Saatte bir: 1 günden eski kayıtları sil
    @Scheduled(initialDelay = 120_000, fixedDelay = 3_600_000)
    public void cleanup() {
        try {
            jdbcTemplate.update(
                    "DELETE FROM login_attempt "
                            + "WHERE created_at < now() - interval '1 day'");
        } catch (RuntimeException exception) {
            log.error("Eski giriş kayıtları silinemedi", exception);
        }
    }

    public static String blockedMessage(int minutes) {
        return "Çok fazla hatalı giriş denemesi yapıldı. Lütfen "
                + minutes + " dakika sonra tekrar dene.";
    }

    private static String normalize(String value) {
        String text = value == null ? "" : value.trim().toLowerCase(Locale.ROOT);
        return text.length() > 150 ? text.substring(0, 150) : text;
    }

    private static Instant latest(Timestamp a, Timestamp b) {
        if (a == null && b == null) {
            return null;
        }

        if (a == null) {
            return b.toInstant();
        }

        if (b == null) {
            return a.toInstant();
        }

        return a.after(b) ? a.toInstant() : b.toInstant();
    }
}
