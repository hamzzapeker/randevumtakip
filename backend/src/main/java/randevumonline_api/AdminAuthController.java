
package randevumonline_api;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;
import randevumonline_api.billing.PlatformBillingService;
import randevumonline_api.entity.Business;
import randevumonline_api.entity.BusinessAdmin;
import randevumonline_api.repository.BusinessRepository;
import randevumonline_api.security.LoginAttemptService;
import randevumonline_api.service.BusinessAdminService;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/admin")
@CrossOrigin(
    origins = {"http://localhost:5173", "http://localhost:5174"},
    allowCredentials = "true"
)
public class AdminAuthController {

    private final BusinessAdminService businessAdminService;
    private final BusinessRepository businessRepository;
    private final PlatformBillingService billingService;
    private final LoginAttemptService loginAttemptService;

    public AdminAuthController(
            BusinessAdminService businessAdminService,
            BusinessRepository businessRepository,
            PlatformBillingService billingService,
            LoginAttemptService loginAttemptService) {
        this.businessAdminService = businessAdminService;
        this.businessRepository = businessRepository;
        this.billingService = billingService;
        this.loginAttemptService = loginAttemptService;
    }

    @GetMapping("/csrf")
    public Map<String, String> csrf(CsrfToken csrfToken) {
        return Map.of("token", csrfToken.getToken());
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(
            @RequestBody LoginRequest request,
            HttpServletRequest httpRequest) {

        if (request.username() == null
                || request.password() == null
                || request.username().isBlank()
                || request.password().isBlank()) {

            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .body(Map.of(
                    "message",
                    "Kullanıcı adı veya şifre hatalı."
                ));
        }

        String ip = httpRequest.getRemoteAddr();

        // Çok fazla hatalı deneme varsa şifreye hiç bakmadan reddet
        int waitMinutes = loginAttemptService.blockedMinutes(
            LoginAttemptService.BUSINESS_ADMIN, request.username(), ip);

        if (waitMinutes > 0) {
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .body(Map.of(
                    "message", LoginAttemptService.blockedMessage(waitMinutes)));
        }

        BusinessAdmin admin =
            businessAdminService
                .findActiveByUsername(request.username())
                .orElse(null);

        boolean ok = admin != null
            && businessAdminService.verifyPassword(
                request.password(),
                admin.getPasswordHash());

        loginAttemptService.record(
            LoginAttemptService.BUSINESS_ADMIN, request.username(), ip, ok);

        if (!ok) {

            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .body(Map.of(
                    "message",
                    "Kullanıcı adı veya şifre hatalı."
                ));
        }

        UUID businessId = admin.getBusiness().getId();

        HttpSession oldSession = httpRequest.getSession(false);

        if (oldSession != null) {
            oldSession.invalidate();
        }

        HttpSession session = httpRequest.getSession(true);
        session.setAttribute("adminLoggedIn", true);
        session.setAttribute("adminBusinessId", businessId);
        session.setAttribute("adminUserId", admin.getId());
        session.setMaxInactiveInterval(30 * 60);

        return ResponseEntity.ok(
            Map.of("message", "Giriş başarılı.")
        );
    }

    @GetMapping("/me")
public ResponseEntity<?> me(HttpSession session) {
    boolean loggedIn =
        Boolean.TRUE.equals(
            session.getAttribute("adminLoggedIn")
        );

    if (!loggedIn) {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
            .body(Map.of("message", "Giriş yapılmamış."));
    }

    Object businessId =
        session.getAttribute("adminBusinessId");

    if (!(businessId instanceof UUID)) {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
            .body(Map.of("message", "İşletme bilgisi bulunamadı."));
    }

    // Panelde işletme adını ve müşteri sayfası bağlantısını
    // gösterebilmek için işletmenin temel bilgilerini de döndür.
    Business business = businessRepository
        .findById((UUID) businessId)
        .orElse(null);

    if (business == null) {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
            .body(Map.of("message", "İşletme bilgisi bulunamadı."));
    }

    Map<String, Object> body = new LinkedHashMap<>();
    body.put("authenticated", true);
    body.put("businessId", businessId.toString());
    body.put("businessName", business.getName());
    body.put("businessSlug", business.getSlug());
    body.put("businessStatus", business.getStatus());

    // Abonelik durumu (panelde ödeme uyarısı göstermek için)
    body.put("billing", billingService.businessBilling((UUID) businessId));

    return ResponseEntity.ok(body);
}

    // İşletme yöneticisi kendi şifresini değiştirir.
    // Mevcut şifre 5 kez yanlış girilirse oturum kapanır (tahmin denemelerine karşı).
    @PostMapping("/change-password")
    public ResponseEntity<?> changePassword(
            @RequestBody ChangePasswordRequest request,
            HttpServletRequest httpRequest) {

        HttpSession session = httpRequest.getSession(false);

        if (session == null
                || !Boolean.TRUE.equals(session.getAttribute("adminLoggedIn"))
                || !(session.getAttribute("adminUserId") instanceof UUID adminId)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .body(Map.of("error", "Oturum sona erdi. Lütfen yeniden giriş yap."));
        }

        if (request == null) {
            return ResponseEntity.badRequest()
                .body(Map.of("error", "Şifre bilgileri eksik."));
        }

        try {
            businessAdminService.changePassword(
                adminId,
                request.currentPassword(),
                request.newPassword());

        } catch (BusinessAdminService.WrongPasswordException wrong) {
            Object countValue = session.getAttribute("passwordFailCount");
            int count = (countValue instanceof Integer value ? value : 0) + 1;

            if (count >= 5) {
                session.invalidate();
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of(
                        "error",
                        "Çok fazla hatalı deneme. Güvenliğin için oturumun kapatıldı."));
            }

            session.setAttribute("passwordFailCount", count);

            return ResponseEntity.badRequest()
                .body(Map.of("error", wrong.getMessage()));
        }

        session.removeAttribute("passwordFailCount");

        // Oturum kimliğini yenile
        httpRequest.changeSessionId();

        return ResponseEntity.ok(Map.of("message", "Şifren değiştirildi."));
    }

    public record ChangePasswordRequest(
        String currentPassword,
        String newPassword
    ) {}

    @PostMapping("/logout")
    public ResponseEntity<?> logout(HttpSession session) {
        session.invalidate();

        return ResponseEntity.ok(
            Map.of("message", "Çıkış yapıldı.")
        );
    }

    public record LoginRequest(
        String username,
        String password
    ) {}
}
