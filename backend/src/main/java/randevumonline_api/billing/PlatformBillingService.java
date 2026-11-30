package randevumonline_api.billing;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Date;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.Clock;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Set;
import java.util.UUID;

// Abonelik ve ödeme takibi. Ödemeler şimdilik elle kaydedilir
// (havale, kart, elden...). Her ödeme işletmenin "ödendiği son gün"ünü
// (paid_until) ileri taşır.
@Service
public class PlatformBillingService {

    private static final ZoneId ZONE = ZoneId.of("Europe/Istanbul");

    // Bitişine bu kadar gün (veya daha az) kalınca "yaklaşıyor" sayılır
    private static final int DUE_SOON_DAYS = 7;

    private static final BigDecimal MAX_AMOUNT = new BigDecimal("1000000");

    private static final Set<String> METHODS =
            Set.of("TRANSFER", "CARD", "CASH", "OTHER");

    private final JdbcTemplate jdbcTemplate;
    private final Clock clock;

    // Ödeme günü geçtikten kaç gün sonra randevu sayfası kapansın
    @Value("${app.billing.grace-days:7}")
    private int graceDays;

    public PlatformBillingService(JdbcTemplate jdbcTemplate, Clock clock) {
        this.jdbcTemplate = jdbcTemplate;
        this.clock = clock;
    }

    // Abonelik günleri platformun saatiyle (Europe/Istanbul) sayılır
    private LocalDate today() {
        return LocalDate.ofInstant(clock.instant(), ZONE);
    }

    // -----------------------------------------------------------------
    // Görünümler
    // -----------------------------------------------------------------

    public record BusinessBillingRow(
            UUID id,
            String name,
            String slug,
            String status,
            BigDecimal monthlyFee,
            LocalDate paidUntil,
            Long daysLeft,
            // NOT_STARTED | OK | DUE_SOON | OVERDUE
            String billingState,
            // null ya da "UNPAID" (ödeme yapılmadığı için askıda)
            String suspendedReason,
            // Ödeme gelmezse randevu sayfasının kapanacağı gün
            // (aylık ücreti olmayan işletmeler hiç kapanmaz: null)
            LocalDate autoSuspendOn
    ) {}

    // İşletme panelinde gösterilen özet
    public record BusinessBilling(
            LocalDate paidUntil,
            Long daysLeft,
            String billingState,
            String suspendedReason,
            LocalDate autoSuspendOn,
            int graceDays
    ) {}

    public record PaymentRow(
            UUID id,
            BigDecimal amount,
            int months,
            LocalDate paidOn,
            LocalDate periodStart,
            LocalDate periodEnd,
            String method,
            String note
    ) {}

    // -----------------------------------------------------------------
    // 1) Tüm işletmelerin abonelik durumu
    // -----------------------------------------------------------------
    @Transactional(readOnly = true)
    public List<BusinessBillingRow> overview() {
        LocalDate today = today();

        return jdbcTemplate.query(
                "SELECT id, name, slug, status, monthly_fee, paid_until, "
                        + "suspended_reason "
                        + "FROM business ORDER BY name",
                (rs, rowNum) -> {
                    LocalDate paidUntil = toLocalDate(rs, "paid_until");
                    BigDecimal fee = rs.getBigDecimal("monthly_fee");
                    Long daysLeft = paidUntil == null
                            ? null
                            : ChronoUnit.DAYS.between(today, paidUntil);

                    return new BusinessBillingRow(
                            rs.getObject("id", UUID.class),
                            rs.getString("name"),
                            rs.getString("slug"),
                            rs.getString("status"),
                            fee,
                            paidUntil,
                            daysLeft,
                            stateOf(daysLeft),
                            rs.getString("suspended_reason"),
                            autoSuspendOn(fee, paidUntil));
                });
    }

    // -----------------------------------------------------------------
    // 1b) Tek bir işletmenin abonelik özeti (işletme paneli için)
    // -----------------------------------------------------------------
    @Transactional(readOnly = true)
    public BusinessBilling businessBilling(UUID businessId) {
        LocalDate today = today();

        List<BusinessBilling> rows = jdbcTemplate.query(
                "SELECT monthly_fee, paid_until, suspended_reason "
                        + "FROM business WHERE id = ?",
                (rs, rowNum) -> {
                    LocalDate paidUntil = toLocalDate(rs, "paid_until");
                    Long daysLeft = paidUntil == null
                            ? null
                            : ChronoUnit.DAYS.between(today, paidUntil);

                    return new BusinessBilling(
                            paidUntil,
                            daysLeft,
                            stateOf(daysLeft),
                            rs.getString("suspended_reason"),
                            autoSuspendOn(
                                    rs.getBigDecimal("monthly_fee"),
                                    paidUntil),
                            graceDays);
                },
                businessId);

        return rows.isEmpty() ? null : rows.get(0);
    }

    // -----------------------------------------------------------------
    // 1c) Ödemesi gecikenleri askıya al (zamanlanmış görev çağırır)
    // -----------------------------------------------------------------
    // Yalnızca aylık ücreti olan VE en az bir kez ödeme yapmış işletmeler.
    // Ücretsiz/deneme işletmeleri (ücret yok ya da hiç ödeme yok) kapanmaz.
    @Transactional
    public int suspendOverdue() {
        LocalDate lastAllowedPaidUntil =
                today().minusDays(graceDays + 1L);

        return jdbcTemplate.update(
                "UPDATE business "
                        + "SET status = 'SUSPENDED', "
                        + "    suspended_reason = 'UNPAID', "
                        + "    updated_at = now() "
                        + "WHERE status = 'ACTIVE' "
                        + "  AND monthly_fee IS NOT NULL "
                        + "  AND paid_until IS NOT NULL "
                        + "  AND paid_until <= ?",
                Date.valueOf(lastAllowedPaidUntil));
    }

    // -----------------------------------------------------------------
    // 2) Bir işletmenin ödeme geçmişi (en yeniden eskiye)
    // -----------------------------------------------------------------
    @Transactional(readOnly = true)
    public List<PaymentRow> payments(UUID businessId) {
        requireBusiness(businessId);

        return jdbcTemplate.query(
                "SELECT id, amount, months, paid_on, period_start, "
                        + "period_end, method, note "
                        + "FROM subscription_payment "
                        + "WHERE business_id = ? "
                        + "ORDER BY created_at DESC LIMIT 100",
                (rs, rowNum) -> new PaymentRow(
                        rs.getObject("id", UUID.class),
                        rs.getBigDecimal("amount"),
                        rs.getInt("months"),
                        toLocalDate(rs, "paid_on"),
                        toLocalDate(rs, "period_start"),
                        toLocalDate(rs, "period_end"),
                        rs.getString("method"),
                        rs.getString("note")),
                businessId);
    }

    // -----------------------------------------------------------------
    // 3) Aylık ücreti belirle (boş bırakılırsa ücret kaldırılır)
    // -----------------------------------------------------------------
    @Transactional
    public void setMonthlyFee(UUID businessId, BigDecimal fee) {
        BigDecimal value = fee == null ? null : checkAmount(fee, "Aylık ücret");

        int updated = jdbcTemplate.update(
                "UPDATE business SET monthly_fee = ?, updated_at = now() "
                        + "WHERE id = ?",
                value,
                businessId);

        if (updated == 0) {
            throw new IllegalArgumentException("İşletme bulunamadı.");
        }
    }

    // -----------------------------------------------------------------
    // 4) Ödeme kaydet
    // -----------------------------------------------------------------
    // Dönem nasıl hesaplanır?
    // - Ödemesi hâlâ geçerliyse: yeni dönem, eski bitişin ertesi günü başlar
    //   (müşteri erken öderse günü yanmaz).
    // - Hiç ödemesi yoksa ya da süresi geçmişse: bugün başlar.
    @Transactional
    public PaymentRow recordPayment(
            UUID businessId,
            BigDecimal amount,
            Integer months,
            LocalDate paidOn,
            String method,
            String note,
            UUID recordedBy) {

        BigDecimal cleanAmount = checkAmount(amount, "Tutar");

        if (months == null || months < 1 || months > 24) {
            throw new IllegalArgumentException(
                    "Ay sayısı 1 ile 24 arasında olmalı.");
        }

        LocalDate today = today();

        if (paidOn == null) {
            throw new IllegalArgumentException("Ödeme tarihi zorunludur.");
        }

        if (paidOn.isAfter(today)) {
            throw new IllegalArgumentException(
                    "Ödeme tarihi ileri bir tarih olamaz.");
        }

        if (paidOn.isBefore(today.minusYears(1))) {
            throw new IllegalArgumentException(
                    "Ödeme tarihi bir yıldan eski olamaz.");
        }

        String cleanMethod = method == null ? "" : method.trim().toUpperCase();

        if (!METHODS.contains(cleanMethod)) {
            throw new IllegalArgumentException("Geçersiz ödeme yöntemi.");
        }

        String cleanNote = note == null ? null : note.trim();

        if (cleanNote != null && cleanNote.isEmpty()) {
            cleanNote = null;
        }

        if (cleanNote != null && cleanNote.length() > 300) {
            throw new IllegalArgumentException(
                    "Not en fazla 300 karakter olabilir.");
        }

        // Aynı anda iki ödeme kaydedilirse dönemler karışmasın:
        // işletme satırını kilitle
        LocalDate previousPaidUntil = lockAndGetPaidUntil(businessId);

        LocalDate periodStart =
                previousPaidUntil == null || previousPaidUntil.isBefore(today)
                        ? today
                        : previousPaidUntil.plusDays(1);

        LocalDate periodEnd = periodStart.plusMonths(months).minusDays(1);

        UUID paymentId = jdbcTemplate.queryForObject(
                "INSERT INTO subscription_payment "
                        + "(business_id, amount, months, paid_on, period_start, "
                        + " period_end, previous_paid_until, method, note, "
                        + " recorded_by) "
                        + "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) "
                        + "RETURNING id",
                UUID.class,
                businessId,
                cleanAmount,
                months,
                Date.valueOf(paidOn),
                Date.valueOf(periodStart),
                Date.valueOf(periodEnd),
                previousPaidUntil == null ? null : Date.valueOf(previousPaidUntil),
                cleanMethod,
                cleanNote,
                recordedBy);

        jdbcTemplate.update(
                "UPDATE business SET paid_until = ?, updated_at = now() "
                        + "WHERE id = ?",
                Date.valueOf(periodEnd),
                businessId);

        // Ödeme yapılmadığı için kapanmışsa hemen tekrar aç.
        // (Elle askıya alınmış işletmelere dokunulmaz.)
        jdbcTemplate.update(
                "UPDATE business "
                        + "SET status = 'ACTIVE', suspended_reason = NULL, "
                        + "    updated_at = now() "
                        + "WHERE id = ? "
                        + "  AND status = 'SUSPENDED' "
                        + "  AND suspended_reason = 'UNPAID'",
                businessId);

        return new PaymentRow(
                paymentId,
                cleanAmount,
                months,
                paidOn,
                periodStart,
                periodEnd,
                cleanMethod,
                cleanNote);
    }

    // -----------------------------------------------------------------
    // 5) Yanlış girilen SON ödemeyi geri al
    // -----------------------------------------------------------------
    // Yalnızca en son ödeme geri alınabilir; böylece dönemler hiç bozulmaz.
    @Transactional
    public void undoLatestPayment(UUID businessId) {
        LocalDate currentPaidUntil = lockAndGetPaidUntil(businessId);

        List<Object[]> latest = jdbcTemplate.query(
                "SELECT id, period_end, previous_paid_until "
                        + "FROM subscription_payment "
                        + "WHERE business_id = ? "
                        + "ORDER BY created_at DESC LIMIT 1",
                (rs, rowNum) -> new Object[] {
                        rs.getObject("id", UUID.class),
                        toLocalDate(rs, "period_end"),
                        toLocalDate(rs, "previous_paid_until")
                },
                businessId);

        if (latest.isEmpty()) {
            throw new IllegalArgumentException(
                    "Geri alınacak ödeme bulunamadı.");
        }

        UUID paymentId = (UUID) latest.get(0)[0];
        LocalDate periodEnd = (LocalDate) latest.get(0)[1];
        LocalDate previousPaidUntil = (LocalDate) latest.get(0)[2];

        if (!periodEnd.equals(currentPaidUntil)) {
            throw new IllegalArgumentException(
                    "Son ödeme, işletmenin ödeme tarihiyle uyuşmuyor. "
                            + "Geri alma yapılamadı.");
        }

        jdbcTemplate.update(
                "DELETE FROM subscription_payment WHERE id = ?",
                paymentId);

        jdbcTemplate.update(
                "UPDATE business SET paid_until = ?, updated_at = now() "
                        + "WHERE id = ?",
                previousPaidUntil == null ? null : Date.valueOf(previousPaidUntil),
                businessId);
    }

    // -----------------------------------------------------------------
    // Yardımcılar
    // -----------------------------------------------------------------

    private LocalDate lockAndGetPaidUntil(UUID businessId) {
        List<LocalDate> rows = jdbcTemplate.query(
                "SELECT paid_until FROM business WHERE id = ? FOR UPDATE",
                (rs, rowNum) -> toLocalDate(rs, "paid_until"),
                businessId);

        if (rows.isEmpty()) {
            throw new IllegalArgumentException("İşletme bulunamadı.");
        }

        return rows.get(0);
    }

    private void requireBusiness(UUID businessId) {
        Integer count = jdbcTemplate.queryForObject(
                "SELECT count(*) FROM business WHERE id = ?",
                Integer.class,
                businessId);

        if (count == null || count == 0) {
            throw new IllegalArgumentException("İşletme bulunamadı.");
        }
    }

    private static BigDecimal checkAmount(BigDecimal amount, String label) {
        if (amount == null) {
            throw new IllegalArgumentException(label + " zorunludur.");
        }

        if (amount.signum() < 0 || amount.compareTo(MAX_AMOUNT) > 0) {
            throw new IllegalArgumentException(
                    label + " 0 ile 1.000.000 arasında olmalı.");
        }

        return amount.setScale(2, RoundingMode.HALF_UP);
    }

    private LocalDate autoSuspendOn(BigDecimal fee, LocalDate paidUntil) {
        if (fee == null || paidUntil == null) {
            return null;
        }

        return paidUntil.plusDays(graceDays + 1L);
    }

    private static String stateOf(Long daysLeft) {
        if (daysLeft == null) {
            return "NOT_STARTED";
        }

        if (daysLeft < 0) {
            return "OVERDUE";
        }

        if (daysLeft <= DUE_SOON_DAYS) {
            return "DUE_SOON";
        }

        return "OK";
    }

    private static LocalDate toLocalDate(ResultSet rs, String column)
            throws SQLException {
        Date value = rs.getDate(column);
        return value == null ? null : value.toLocalDate();
    }
}
