package randevumonline_api.billing;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Map;
import java.util.UUID;

// Abonelik ve ödeme takibi. YALNIZCA platform yöneticisi kullanabilir.
@RestController
@RequestMapping("/api/platform-admin/billing")
public class PlatformBillingController {

    private final PlatformBillingService billingService;

    public PlatformBillingController(PlatformBillingService billingService) {
        this.billingService = billingService;
    }

    // Tüm işletmelerin abonelik durumu
    @GetMapping
    public ResponseEntity<?> overview(HttpServletRequest request) {
        if (platformAdminId(request) == null) {
            return forbidden();
        }

        return ResponseEntity.ok(billingService.overview());
    }

    // Bir işletmenin ödeme geçmişi
    @GetMapping("/{businessId}/payments")
    public ResponseEntity<?> payments(
            @PathVariable UUID businessId,
            HttpServletRequest request) {

        if (platformAdminId(request) == null) {
            return forbidden();
        }

        return ResponseEntity.ok(billingService.payments(businessId));
    }

    // Aylık ücreti belirle
    @PutMapping("/{businessId}/fee")
    public ResponseEntity<?> setFee(
            @PathVariable UUID businessId,
            @RequestBody FeeRequest body,
            HttpServletRequest request) {

        if (platformAdminId(request) == null) {
            return forbidden();
        }

        billingService.setMonthlyFee(
                businessId,
                body == null ? null : body.monthlyFee());

        return ResponseEntity.ok(Map.of("message", "Aylık ücret kaydedildi."));
    }

    // Ödeme kaydet
    @PostMapping("/{businessId}/payments")
    public ResponseEntity<?> recordPayment(
            @PathVariable UUID businessId,
            @RequestBody PaymentRequest body,
            HttpServletRequest request) {

        UUID adminId = platformAdminId(request);

        if (adminId == null) {
            return forbidden();
        }

        if (body == null) {
            throw new IllegalArgumentException("Ödeme bilgileri gerekli.");
        }

        PlatformBillingService.PaymentRow payment =
                billingService.recordPayment(
                        businessId,
                        body.amount(),
                        body.months(),
                        body.paidOn(),
                        body.method(),
                        body.note(),
                        adminId);

        return ResponseEntity.status(HttpStatus.CREATED).body(payment);
    }

    // Son ödemeyi geri al (yanlış girildiyse)
    @DeleteMapping("/{businessId}/payments/latest")
    public ResponseEntity<?> undoLatest(
            @PathVariable UUID businessId,
            HttpServletRequest request) {

        if (platformAdminId(request) == null) {
            return forbidden();
        }

        billingService.undoLatestPayment(businessId);

        return ResponseEntity.ok(Map.of("message", "Son ödeme geri alındı."));
    }

    // -----------------------------------------------------------------

    // Platform yöneticisi giriş yapmamışsa null döner
    private static UUID platformAdminId(HttpServletRequest request) {
        HttpSession session = request.getSession(false);

        if (session == null
                || !Boolean.TRUE.equals(
                        session.getAttribute("platformAdminLoggedIn"))) {
            return null;
        }

        Object userId = session.getAttribute("platformAdminUserId");

        return userId instanceof UUID id ? id : null;
    }

    private static ResponseEntity<?> forbidden() {
        return ResponseEntity.status(HttpStatus.FORBIDDEN)
                .body(Map.of(
                        "error",
                        "Bu işlem için platform yöneticisi yetkisi gerekli."));
    }

    public record FeeRequest(BigDecimal monthlyFee) {}

    public record PaymentRequest(
            BigDecimal amount,
            Integer months,
            LocalDate paidOn,
            String method,
            String note
    ) {}
}
