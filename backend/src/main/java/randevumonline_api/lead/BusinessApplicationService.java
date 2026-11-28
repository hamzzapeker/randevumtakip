package randevumonline_api.lead;

import jakarta.persistence.EntityManager;
import org.springframework.jdbc.core.JdbcTemplate;
import randevumonline_api.billing.PlatformBillingService;
import randevumonline_api.entity.Business;
import randevumonline_api.service.BusinessAdminService;
import randevumonline_api.service.BusinessService;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.security.SecureRandom;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

// Tanıtım sitesinden gelen işletme başvuruları.
// Başvuru hesap AÇMAZ; platform yöneticisi inceleyip karar verir.
@Service
public class BusinessApplicationService {

    // Kötüye kullanımı önlemek için sınırlar
    private static final int MAX_PER_IP_PER_HOUR = 5;
    private static final int MAX_PER_PHONE_PER_DAY = 3;

    private static final Set<String> SECTORS =
            Set.of("BARBER", "HAIR", "BEAUTY", "HEALTH", "SPORT", "OTHER");

    private static final Set<String> STAFF_COUNTS =
            Set.of("1", "2-3", "4-6", "7+");

    private static final Set<String> STATUSES =
            Set.of("NEW", "CONTACTED", "APPROVED", "REJECTED");

    // Geçici şifre için karışmayan harfler (0/O, 1/l/I yok)
    private static final String PASSWORD_CHARS =
            "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    private static final SecureRandom RANDOM = new SecureRandom();

    private final JdbcTemplate jdbcTemplate;
    private final BusinessService businessService;
    private final BusinessAdminService businessAdminService;
    private final PlatformBillingService billingService;
    private final EntityManager entityManager;

    public BusinessApplicationService(
            JdbcTemplate jdbcTemplate,
            BusinessService businessService,
            BusinessAdminService businessAdminService,
            PlatformBillingService billingService,
            EntityManager entityManager) {

        this.jdbcTemplate = jdbcTemplate;
        this.businessService = businessService;
        this.businessAdminService = businessAdminService;
        this.billingService = billingService;
        this.entityManager = entityManager;
    }

    public record ApproveResult(
            UUID businessId,
            String businessName,
            String slug,
            String username,
            // Yalnızca bu cevapta bir kez gösterilir; veritabanında şifreli durur
            String temporaryPassword
    ) {}

    public record ApplicationInput(
            String businessName,
            String contactName,
            String phone,
            String city,
            String sector,
            String staffCount,
            String message,
            Boolean consent,
            // Botları yakalamak için gizli alan: insanlar boş bırakır
            String website
    ) {}

    public record ApplicationRow(
            UUID id,
            String businessName,
            String contactName,
            String phone,
            String city,
            String sector,
            String staffCount,
            String message,
            String status,
            String adminNote,
            Instant createdAt,
            // Hesap açıldıysa işletmenin adresi
            String businessSlug
    ) {}

    // -----------------------------------------------------------------
    // 1) Başvuru kaydet (herkese açık)
    // -----------------------------------------------------------------
    @Transactional
    public void submit(ApplicationInput input, String requestIp) {
        if (input == null) {
            throw new IllegalArgumentException("Başvuru bilgileri eksik.");
        }

        // Gizli alan doldurulmuşsa bu bir bottur: sessizce yok say
        if (input.website() != null && !input.website().isBlank()) {
            return;
        }

        String businessName = required(input.businessName(), 150, "İşletme adı");
        String contactName = required(input.contactName(), 150, "Adın ve soyadın");
        String phone = normalizePhone(input.phone());
        String city = optional(input.city(), 80, "Şehir / ilçe");
        String message = optional(input.message(), 1000, "Mesaj");

        String sector = blankToNull(input.sector());
        if (sector != null && !SECTORS.contains(sector)) {
            throw new IllegalArgumentException("Geçersiz sektör seçimi.");
        }

        String staffCount = blankToNull(input.staffCount());
        if (staffCount != null && !STAFF_COUNTS.contains(staffCount)) {
            throw new IllegalArgumentException("Geçersiz çalışan sayısı.");
        }

        if (!Boolean.TRUE.equals(input.consent())) {
            throw new IllegalArgumentException(
                    "Devam etmek için bilgilerinin başvurun için "
                            + "kullanılmasını onaylaman gerekiyor.");
        }

        Instant now = Instant.now();

        if (requestIp != null) {
            Integer ipCount = jdbcTemplate.queryForObject(
                    "SELECT count(*) FROM business_application "
                            + "WHERE request_ip = ? AND created_at > ?",
                    Integer.class,
                    requestIp,
                    Timestamp.from(now.minus(Duration.ofHours(1))));

            if (ipCount != null && ipCount >= MAX_PER_IP_PER_HOUR) {
                throw new IllegalArgumentException(
                        "Çok fazla başvuru gönderildi. "
                                + "Lütfen bir süre sonra tekrar dene.");
            }
        }

        Integer phoneCount = jdbcTemplate.queryForObject(
                "SELECT count(*) FROM business_application "
                        + "WHERE phone = ? AND created_at > ?",
                Integer.class,
                phone,
                Timestamp.from(now.minus(Duration.ofDays(1))));

        if (phoneCount != null && phoneCount >= MAX_PER_PHONE_PER_DAY) {
            throw new IllegalArgumentException(
                    "Bu numarayla başvurun zaten bize ulaştı. "
                            + "En kısa sürede seni arayacağız.");
        }

        jdbcTemplate.update(
                "INSERT INTO business_application "
                        + "(business_name, contact_name, phone, city, sector, "
                        + " staff_count, message, request_ip) "
                        + "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                businessName,
                contactName,
                phone,
                city,
                sector,
                staffCount,
                message,
                requestIp);
    }

    // -----------------------------------------------------------------
    // 2) Platform yöneticisi: başvuruları listele
    // -----------------------------------------------------------------
    @Transactional(readOnly = true)
    public List<ApplicationRow> list() {
        return jdbcTemplate.query(
                "SELECT a.id, a.business_name, a.contact_name, a.phone, a.city, "
                        + "a.sector, a.staff_count, a.message, a.status, "
                        + "a.admin_note, a.created_at, b.slug AS business_slug "
                        + "FROM business_application a "
                        + "LEFT JOIN business b ON b.id = a.business_id "
                        + "ORDER BY a.created_at DESC LIMIT 300",
                (rs, rowNum) -> new ApplicationRow(
                        rs.getObject("id", UUID.class),
                        rs.getString("business_name"),
                        rs.getString("contact_name"),
                        rs.getString("phone"),
                        rs.getString("city"),
                        rs.getString("sector"),
                        rs.getString("staff_count"),
                        rs.getString("message"),
                        rs.getString("status"),
                        rs.getString("admin_note"),
                        rs.getTimestamp("created_at").toInstant(),
                        rs.getString("business_slug")));
    }

    // -----------------------------------------------------------------
    // 3) Platform yöneticisi: durum ve not güncelle
    // -----------------------------------------------------------------
    @Transactional
    public void update(UUID id, String status, String adminNote) {
        String cleanStatus = status == null ? "" : status.trim().toUpperCase();

        if (!STATUSES.contains(cleanStatus)) {
            throw new IllegalArgumentException("Geçersiz başvuru durumu.");
        }

        List<String> current = jdbcTemplate.query(
                "SELECT status FROM business_application WHERE id = ?",
                (rs, rowNum) -> rs.getString("status"),
                id);

        if (current.isEmpty()) {
            throw new IllegalArgumentException("Başvuru bulunamadı.");
        }

        boolean wasApproved = "APPROVED".equals(current.get(0));

        // Hesabı açılmış başvurunun yalnızca notu değişebilir
        if (wasApproved && !"APPROVED".equals(cleanStatus)) {
            throw new IllegalArgumentException(
                    "Bu başvuru için hesap açıldı; durumu değiştirilemez.");
        }

        // "Hesap açıldı" durumu yalnızca onay düğmesiyle verilir
        if (!wasApproved && "APPROVED".equals(cleanStatus)) {
            throw new IllegalArgumentException(
                    "Hesap açmak için 'Onayla ve hesap aç' düğmesini kullan.");
        }

        String note = optional(adminNote, 1000, "Not");

        int updated = jdbcTemplate.update(
                "UPDATE business_application "
                        + "SET status = ?, admin_note = ?, updated_at = now() "
                        + "WHERE id = ?",
                cleanStatus,
                note,
                id);

        if (updated == 0) {
            throw new IllegalArgumentException("Başvuru bulunamadı.");
        }
    }

    // -----------------------------------------------------------------
    // 4) Platform yöneticisi: başvuruyu onayla ve hesabı aç
    // -----------------------------------------------------------------
    // Hepsi tek işlemde yapılır: işletme, varsayılan çalışan, yönetici hesabı,
    // (varsa) aylık ücret ve başvurunun durumu. Bir adım hata verirse
    // HİÇBİRİ kaydedilmez (yarım hesap oluşmaz).
    @Transactional
    public ApproveResult approve(
            UUID applicationId,
            String businessName,
            String slug,
            String username,
            BigDecimal monthlyFee) {

        // Aynı başvuru iki kez onaylanmasın: satırı kilitle
        List<String> statuses = jdbcTemplate.query(
                "SELECT status FROM business_application "
                        + "WHERE id = ? FOR UPDATE",
                (rs, rowNum) -> rs.getString("status"),
                applicationId);

        if (statuses.isEmpty()) {
            throw new IllegalArgumentException("Başvuru bulunamadı.");
        }

        if ("APPROVED".equals(statuses.get(0))) {
            throw new IllegalArgumentException(
                    "Bu başvuru için hesap zaten açılmış.");
        }

        if (businessAdminService.usernameExists(username)) {
            throw new IllegalArgumentException(
                    "Bu kullanıcı adı zaten kullanılıyor.");
        }

        Business business = businessService.createBusiness(businessName, slug);

        String password = generatePassword();

        businessAdminService.createForBusiness(
                business.getId(),
                username,
                password);

        // JPA yeni kayıtları hemen veritabanına yazmaz, işlem sonunu bekler.
        // Aşağıdaki SQL komutları işletmeyi görebilsin diye şimdi yazdırıyoruz.
        // (Hâlâ aynı işlemdeyiz: hata olursa yine hepsi geri alınır.)
        entityManager.flush();

        if (monthlyFee != null) {
            billingService.setMonthlyFee(business.getId(), monthlyFee);
        }

        jdbcTemplate.update(
                "UPDATE business_application "
                        + "SET status = 'APPROVED', business_id = ?, "
                        + "    updated_at = now() "
                        + "WHERE id = ?",
                business.getId(),
                applicationId);

        return new ApproveResult(
                business.getId(),
                business.getName(),
                business.getSlug(),
                username.trim(),
                password);
    }

    private static String generatePassword() {
        StringBuilder builder = new StringBuilder();

        for (int i = 0; i < 10; i++) {
            builder.append(PASSWORD_CHARS.charAt(
                    RANDOM.nextInt(PASSWORD_CHARS.length())));
        }

        return builder.toString();
    }

    // -----------------------------------------------------------------
    // Yardımcılar
    // -----------------------------------------------------------------

    // "0532 123 45 67" ya da "0216 123 45 67" -> "+905321234567"
    static String normalizePhone(String raw) {
        String digits = raw == null ? "" : raw.replaceAll("\\D", "");

        if (digits.length() > 10 && digits.startsWith("90")) {
            digits = digits.substring(2);
        }

        if (digits.startsWith("0")) {
            digits = digits.substring(1);
        }

        if (!digits.matches("^[2-5]\\d{9}$")) {
            throw new IllegalArgumentException(
                    "Telefon numaranı 10 haneli yaz (örn. 0532 123 45 67).");
        }

        return "+90" + digits;
    }

    private static String required(String value, int max, String label) {
        String text = blankToNull(value);

        if (text == null) {
            throw new IllegalArgumentException(label + " zorunludur.");
        }

        return limit(text, max, label);
    }

    private static String optional(String value, int max, String label) {
        String text = blankToNull(value);
        return text == null ? null : limit(text, max, label);
    }

    private static String limit(String text, int max, String label) {
        if (text.length() > max) {
            throw new IllegalArgumentException(
                    label + " en fazla " + max + " karakter olabilir.");
        }

        return text;
    }

    private static String blankToNull(String value) {
        if (value == null) {
            return null;
        }

        String text = value.trim().replaceAll("[ \\t]+", " ");
        return text.isEmpty() ? null : text;
    }
}
