package randevumonline_api.firebase;

import java.io.ByteArrayInputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.PublicKey;
import java.security.Signature;
import java.security.cert.CertificateFactory;
import java.security.cert.X509Certificate;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;
import java.util.function.Supplier;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

// Google'ın (Firebase) verdiği kimlik belgesini (ID token) doğrular.
// Yalnızca Java'nın kendi kütüphaneleri kullanılır.
//
// Kontroller (Firebase'in resmi kuralları):
// - İmza: Google'ın yayınladığı güncel anahtarlardan biriyle RS256
// - aud = proje kimliği, iss = https://securetoken.google.com/<proje>
// - Süresi dolmamış, ileri tarihli değil, sub dolu
// - Ek olarak: doğrulama son birkaç dakika içinde yapılmış olmalı
public class FirebaseTokenVerifier {

    public static final String GOOGLE_CERTS_URL =
            "https://www.googleapis.com/robot/v1/metadata/x509/"
                    + "securetoken@system.gserviceaccount.com";

    // Saat farklarına tolerans
    private static final long CLOCK_SKEW_SECONDS = 60;

    private static final Pattern MAX_AGE = Pattern.compile("max-age=(\\d+)");

    public record VerifiedPhone(String uid, String phoneNumber) {}

    public static class InvalidTokenException extends RuntimeException {
        public InvalidTokenException(String message) {
            super(message);
        }
    }

    private final String projectId;
    private final long maxAuthAgeSeconds;
    private final Supplier<Instant> clock;
    private final CertificateSource certificateSource;

    // Anahtarları nereden alacağımız (testte sahte kaynak verilebilir)
    public interface CertificateSource {
        Map<String, PublicKey> load();
    }

    public FirebaseTokenVerifier(
            String projectId,
            long maxAuthAgeSeconds,
            Supplier<Instant> clock,
            CertificateSource certificateSource) {

        this.projectId = projectId;
        this.maxAuthAgeSeconds = maxAuthAgeSeconds;
        this.clock = clock;
        this.certificateSource = certificateSource;
    }

    public VerifiedPhone verify(String idToken) {
        if (idToken == null || idToken.length() > 4096) {
            throw new InvalidTokenException("Belge eksik ya da çok uzun.");
        }

        String[] parts = idToken.split("\\.");

        if (parts.length != 3) {
            throw new InvalidTokenException("Belge biçimi hatalı.");
        }

        Map<String, Object> header = MiniJson.parseObject(decode(parts[0]));
        Map<String, Object> claims = MiniJson.parseObject(decode(parts[1]));

        if (!"RS256".equals(header.get("alg"))) {
            throw new InvalidTokenException("İmza türü geçersiz.");
        }

        Object kid = header.get("kid");
        PublicKey key = kid instanceof String id ? certificateSource.load().get(id) : null;

        if (key == null) {
            throw new InvalidTokenException("İmza anahtarı bulunamadı.");
        }

        try {
            Signature signature = Signature.getInstance("SHA256withRSA");
            signature.initVerify(key);
            signature.update((parts[0] + "." + parts[1]).getBytes(StandardCharsets.US_ASCII));

            if (!signature.verify(Base64.getUrlDecoder().decode(parts[2]))) {
                throw new InvalidTokenException("İmza geçersiz.");
            }
        } catch (InvalidTokenException exception) {
            throw exception;
        } catch (Exception exception) {
            throw new InvalidTokenException("İmza doğrulanamadı.");
        }

        long now = clock.get().getEpochSecond();

        if (!projectId.equals(claims.get("aud"))) {
            throw new InvalidTokenException("Belge bu projeye ait değil.");
        }

        if (!("https://securetoken.google.com/" + projectId).equals(claims.get("iss"))) {
            throw new InvalidTokenException("Belgeyi veren geçersiz.");
        }

        long exp = number(claims.get("exp"));
        long iat = number(claims.get("iat"));
        long authTime = number(claims.get("auth_time"));

        if (exp + CLOCK_SKEW_SECONDS < now) {
            throw new InvalidTokenException("Belgenin süresi dolmuş.");
        }

        if (iat - CLOCK_SKEW_SECONDS > now || authTime - CLOCK_SKEW_SECONDS > now) {
            throw new InvalidTokenException("Belge tarihi geçersiz.");
        }

        // Eski bir doğrulama tekrar kullanılamasın
        if (now - authTime > maxAuthAgeSeconds) {
            throw new InvalidTokenException("Doğrulama süresi geçti, lütfen yeniden kod iste.");
        }

        Object sub = claims.get("sub");
        Object phone = claims.get("phone_number");

        if (!(sub instanceof String uid) || uid.isBlank() || uid.length() > 128) {
            throw new InvalidTokenException("Belge kimliği geçersiz.");
        }

        if (!(phone instanceof String phoneNumber) || phoneNumber.isBlank()) {
            throw new InvalidTokenException("Belgede telefon numarası yok.");
        }

        return new VerifiedPhone(uid, phoneNumber);
    }

    // -----------------------------------------------------------------
    // Google'ın anahtarları: önbellekli, süresi dolunca yenilenir
    // -----------------------------------------------------------------

    public static class GoogleCertificateSource implements CertificateSource {

        private final HttpClient http = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .build();

        private volatile Map<String, PublicKey> keys = Map.of();
        private volatile Instant expiresAt = Instant.EPOCH;

        @Override
        public Map<String, PublicKey> load() {
            if (Instant.now().isBefore(expiresAt) && !keys.isEmpty()) {
                return keys;
            }

            synchronized (this) {
                if (Instant.now().isBefore(expiresAt) && !keys.isEmpty()) {
                    return keys;
                }

                try {
                    HttpResponse<String> response = http.send(
                            HttpRequest.newBuilder(URI.create(GOOGLE_CERTS_URL))
                                    .timeout(Duration.ofSeconds(10))
                                    .GET()
                                    .build(),
                            HttpResponse.BodyHandlers.ofString());

                    if (response.statusCode() != 200) {
                        throw new IllegalStateException("HTTP " + response.statusCode());
                    }

                    keys = parseCertificates(response.body());

                    long maxAge = response.headers().firstValue("Cache-Control")
                            .map(MAX_AGE::matcher)
                            .filter(Matcher::find)
                            .map(matcher -> Long.parseLong(matcher.group(1)))
                            .orElse(3600L);

                    expiresAt = Instant.now().plusSeconds(Math.min(maxAge, 6 * 3600));
                    return keys;

                } catch (InterruptedException exception) {
                    Thread.currentThread().interrupt();
                    throw new IllegalStateException("Google anahtarları alınamadı.");
                } catch (Exception exception) {
                    // Eski anahtarlar varsa onlarla devam et
                    if (!keys.isEmpty()) {
                        return keys;
                    }
                    throw new IllegalStateException("Google anahtarları alınamadı.");
                }
            }
        }
    }

    // {"kid": "-----BEGIN CERTIFICATE-----\n..."} -> kid -> açık anahtar
    public static Map<String, PublicKey> parseCertificates(String json) throws Exception {
        CertificateFactory factory = CertificateFactory.getInstance("X.509");
        Map<String, PublicKey> result = new HashMap<>();

        for (Map.Entry<String, Object> entry : MiniJson.parseObject(json).entrySet()) {
            if (!(entry.getValue() instanceof String pem)) {
                continue;
            }

            X509Certificate certificate = (X509Certificate) factory.generateCertificate(
                    new ByteArrayInputStream(pem.getBytes(StandardCharsets.US_ASCII)));

            result.put(entry.getKey(), certificate.getPublicKey());
        }

        return result;
    }

    private static String decode(String part) {
        try {
            return new String(Base64.getUrlDecoder().decode(part), StandardCharsets.UTF_8);
        } catch (IllegalArgumentException exception) {
            throw new InvalidTokenException("Belge biçimi hatalı.");
        }
    }

    private static long number(Object value) {
        if (value instanceof Number number) {
            return number.longValue();
        }

        throw new InvalidTokenException("Belgede tarih bilgisi eksik.");
    }
}
