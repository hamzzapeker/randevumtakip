package randevumonline_api.customer;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

// "Beni hatırla": müşteri bu cihazda belirli bir süre (varsayılan 180 gün)
// tekrar SMS kodu girmeden giriş yapmış sayılır. Her gelişinde süre yenilenir.
//
// Güvenlik notları:
// - Çerez yalnızca o işletmenin adresine gönderilir (Path), yani bir
//   işletmenin anahtarı başka bir işletmede işe yaramaz.
// - Çerez JavaScript ile okunamaz (HttpOnly).
// - Veritabanında anahtarın kendisi değil SHA-256 özeti tutulur.
@Service
public class CustomerRememberService {

    public static final String COOKIE_NAME = "CUSTOMER_REMEMBER";

    // Bir müşterinin aynı anda en fazla kaç cihazı hatırlansın
    private static final int MAX_DEVICES_PER_CUSTOMER = 10;

    private static final SecureRandom RANDOM = new SecureRandom();

    private final JdbcTemplate jdbcTemplate;

    @Value("${app.customer.remember-days:180}")
    private int rememberDays;

    // Canlıda (HTTPS) true yapılmalı: APP_COOKIE_SECURE=true
    @Value("${app.cookie.secure:false}")
    private boolean secureCookie;

    public CustomerRememberService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    // -----------------------------------------------------------------
    // 1) Kod doğrulanınca: yeni anahtar üret, kaydet, çereze yaz
    // -----------------------------------------------------------------
    @Transactional
    public void remember(
            UUID businessId,
            UUID customerId,
            HttpServletResponse response) {

        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);

        String token = Base64.getUrlEncoder()
                .withoutPadding()
                .encodeToString(bytes);

        // Süresi geçmiş eski anahtarları temizle
        jdbcTemplate.update(
                "DELETE FROM customer_remember_token "
                        + "WHERE customer_id = ? AND expires_at < now()",
                customerId);

        jdbcTemplate.update(
                "INSERT INTO customer_remember_token "
                        + "(business_id, customer_id, token_hash, expires_at) "
                        + "VALUES (?, ?, ?, ?)",
                businessId,
                customerId,
                hash(token),
                Timestamp.from(newExpiry()));

        // Çok fazla cihaz birikmesin: en yeni N tanesi kalır
        jdbcTemplate.update(
                "DELETE FROM customer_remember_token "
                        + "WHERE customer_id = ? AND id NOT IN ("
                        + "  SELECT id FROM customer_remember_token "
                        + "  WHERE customer_id = ? "
                        + "  ORDER BY created_at DESC LIMIT ?)",
                customerId,
                customerId,
                MAX_DEVICES_PER_CUSTOMER);

        writeCookie(response, businessId, token);
    }

    // -----------------------------------------------------------------
    // 2) Oturum yoksa: çerezdeki anahtar geçerli mi? Geçerliyse süresini
    //    ileri kaydır ve müşteri kimliğini döndür.
    // -----------------------------------------------------------------
    @Transactional
    public Optional<UUID> resolve(UUID businessId, String token) {
        if (token == null || token.isBlank() || token.length() > 100) {
            return Optional.empty();
        }

        List<UUID> ids = jdbcTemplate.query(
                "UPDATE customer_remember_token "
                        + "SET expires_at = ?, last_used_at = now() "
                        + "WHERE token_hash = ? "
                        + "  AND business_id = ? "
                        + "  AND expires_at > now() "
                        + "RETURNING customer_id",
                (rs, rowNum) -> rs.getObject("customer_id", UUID.class),
                Timestamp.from(newExpiry()),
                hash(token),
                businessId);

        return ids.stream().findFirst();
    }

    // -----------------------------------------------------------------
    // 3) Çıkış: anahtarı sil ve çerezi temizle
    // -----------------------------------------------------------------
    @Transactional
    public void forget(
            UUID businessId,
            HttpServletRequest request,
            HttpServletResponse response) {

        String token = readCookie(request);

        if (token != null && token.length() <= 100) {
            jdbcTemplate.update(
                    "DELETE FROM customer_remember_token "
                            + "WHERE token_hash = ? AND business_id = ?",
                    hash(token),
                    businessId);
        }

        clearCookie(response, businessId);
    }

    // -----------------------------------------------------------------
    // Çerez yardımcıları
    // -----------------------------------------------------------------

    public static String readCookie(HttpServletRequest request) {
        Cookie[] cookies = request.getCookies();

        if (cookies == null) {
            return null;
        }

        for (Cookie cookie : cookies) {
            if (COOKIE_NAME.equals(cookie.getName())) {
                return cookie.getValue();
            }
        }

        return null;
    }

    public void writeCookie(
            HttpServletResponse response,
            UUID businessId,
            String token) {

        ResponseCookie cookie = ResponseCookie.from(COOKIE_NAME, token)
                .httpOnly(true)
                .secure(secureCookie)
                .sameSite("Lax")
                .path(cookiePath(businessId))
                .maxAge(Duration.ofDays(rememberDays))
                .build();

        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }

    public void clearCookie(HttpServletResponse response, UUID businessId) {
        ResponseCookie cookie = ResponseCookie.from(COOKIE_NAME, "")
                .httpOnly(true)
                .secure(secureCookie)
                .sameSite("Lax")
                .path(cookiePath(businessId))
                .maxAge(0)
                .build();

        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }

    // Çerez yalnızca bu işletmenin API adreslerine gider
    private static String cookiePath(UUID businessId) {
        return "/api/businesses/" + businessId;
    }

    private Instant newExpiry() {
        return Instant.now().plus(Duration.ofDays(rememberDays));
    }

    private static String hash(String token) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] result = digest.digest(
                    token.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(result);
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException(exception);
        }
    }
}
