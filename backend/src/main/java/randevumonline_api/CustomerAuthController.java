package randevumonline_api;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import randevumonline_api.customer.CustomerRememberService;
import randevumonline_api.entity.Customer;
import randevumonline_api.firebase.FirebaseAuthService;
import randevumonline_api.firebase.FirebaseTokenVerifier;
import randevumonline_api.service.CustomerAuthService;
import randevumonline_api.service.OtpException;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

// Müşteri girişi: telefon + SMS doğrulama kodu.
// Müşteri oturumu yönetici oturumundan tamamen ayrıdır.
@RestController
@RequestMapping("/api/businesses/{businessId}/customer-auth")
public class CustomerAuthController {

    // Oturumda müşteri bilgisinin tutulduğu anahtarlar
    public static final String SESSION_CUSTOMER_ID = "customerId";
    public static final String SESSION_CUSTOMER_BUSINESS_ID =
            "customerBusinessId";

    private final CustomerAuthService customerAuthService;
    private final CustomerRememberService rememberService;
    private final FirebaseAuthService firebaseAuthService;

    public CustomerAuthController(
            CustomerAuthService customerAuthService,
            CustomerRememberService rememberService,
            FirebaseAuthService firebaseAuthService) {
        this.customerAuthService = customerAuthService;
        this.rememberService = rememberService;
        this.firebaseAuthService = firebaseAuthService;
    }

    // Güvenlik tokenı (POST/PUT isteklerinde X-XSRF-TOKEN başlığına konur)
    @GetMapping("/csrf")
    public Map<String, String> csrf(CsrfToken csrfToken) {
        return Map.of("token", csrfToken.getToken());
    }

    // 1) TELEFONA KOD GÖNDER
    @PostMapping("/request-code")
    public Map<String, Object> requestCode(
            @PathVariable UUID businessId,
            @RequestBody PhoneRequest request,
            HttpServletRequest httpRequest) {

        // Firebase açıksa kodu Google gönderir; eski yol kapalı
        if (firebaseAuthService.isEnabled()) {
            throw new OtpException(410, "Lütfen sayfayı yenileyip tekrar dene.");
        }

        CustomerAuthService.RequestCodeResult result =
                customerAuthService.requestCode(
                        businessId,
                        request == null ? null : request.phone(),
                        clientIp(httpRequest));

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("message", "Doğrulama kodu gönderildi.");
        body.put("phoneMasked", result.phoneMasked());
        body.put("expiresInSeconds", result.expiresInSeconds());
        body.put("resendInSeconds", result.resendInSeconds());
        return body;
    }

    // 2) KODU DOĞRULA VE GİRİŞ YAP
    @PostMapping("/verify-code")
    public CustomerResponse verifyCode(
            @PathVariable UUID businessId,
            @RequestBody VerifyRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {

        if (request == null) {
            throw new OtpException(400, "Telefon ve kod zorunludur.");
        }

        Customer customer = customerAuthService.verifyCode(
                businessId,
                request.phone(),
                request.code());

        return startSession(businessId, customer, httpRequest, httpResponse);
    }

    // 2b) FIREBASE İLE GİRİŞ
    // Tarayıcı kodu Google'a doğrulatır, aldığı kimlik belgesini buraya yollar.
    // Belge imzası ve süresi burada kontrol edilir; telefon belgeden okunur.
    @PostMapping("/firebase-login")
    public CustomerResponse firebaseLogin(
            @PathVariable UUID businessId,
            @RequestBody FirebaseLoginRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {

        if (!firebaseAuthService.isEnabled()) {
            throw new OtpException(503, "Telefon doğrulaması şu anda kullanılamıyor.");
        }

        if (request == null || request.idToken() == null || request.idToken().isBlank()) {
            throw new OtpException(400, "Doğrulama bilgisi eksik.");
        }

        FirebaseTokenVerifier.VerifiedPhone verified;

        try {
            verified = firebaseAuthService.verify(request.idToken());
        } catch (FirebaseTokenVerifier.InvalidTokenException exception) {
            throw new OtpException(401, exception.getMessage());
        } catch (IllegalStateException exception) {
            throw new OtpException(503, "Doğrulama şu anda yapılamadı. Lütfen biraz sonra tekrar dene.");
        }

        Customer customer = customerAuthService.loginVerifiedPhone(
                businessId,
                verified.phoneNumber());

        return startSession(businessId, customer, httpRequest, httpResponse);
    }

    // Giriş yapan müşteri için oturum aç ve cihazı hatırla
    private CustomerResponse startSession(
            UUID businessId,
            Customer customer,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {

        // Oturum kimliğini yenile (oturum sabitleme saldırısına karşı)
        httpRequest.getSession(true);
        httpRequest.changeSessionId();

        HttpSession session = httpRequest.getSession();
        session.setAttribute(SESSION_CUSTOMER_ID, customer.getId());
        session.setAttribute(SESSION_CUSTOMER_BUSINESS_ID, businessId);

        // Bu cihazı hatırla: bir dahaki gelişte kod istenmesin
        rememberService.remember(businessId, customer.getId(), httpResponse);

        return toResponse(customer);
    }

    // 3) GİRİŞ YAPMIŞ MÜŞTERİNİN BİLGİLERİ
    @GetMapping("/me")
    public CustomerResponse me(
            @PathVariable UUID businessId,
            HttpServletRequest httpRequest) {

        UUID customerId = requireCustomerId(httpRequest, businessId);

        Customer customer = customerAuthService
                .findCustomer(businessId, customerId)
                .orElseThrow(() -> new OtpException(
                        401, "Oturumun sona erdi. Lütfen tekrar giriş yap."));

        return toResponse(customer);
    }

    // 4) AD SOYAD KAYDET / DEĞİŞTİR
    @PutMapping("/me")
    public CustomerResponse updateMe(
            @PathVariable UUID businessId,
            @RequestBody UpdateNameRequest request,
            HttpServletRequest httpRequest) {

        UUID customerId = requireCustomerId(httpRequest, businessId);

        Customer customer = customerAuthService.updateName(
                businessId,
                customerId,
                request == null ? null : request.fullName());

        return toResponse(customer);
    }

    // 5) ÇIKIŞ (yalnızca müşteri bilgisini siler)
    // Bu cihazın "hatırla" anahtarı da silinir; bir dahaki girişte kod istenir.
    @PostMapping("/logout")
    public Map<String, String> logout(
            @PathVariable UUID businessId,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {

        rememberService.forget(businessId, httpRequest, httpResponse);

        HttpSession session = httpRequest.getSession(false);

        if (session != null) {
            session.removeAttribute(SESSION_CUSTOMER_ID);
            session.removeAttribute(SESSION_CUSTOMER_BUSINESS_ID);
        }

        return Map.of("message", "Çıkış yapıldı.");
    }

    // Bu sınıftaki doğrulama hatalarını müşteriye uygun biçimde döndürür
    @ExceptionHandler(OtpException.class)
    public ResponseEntity<Map<String, Object>> handleOtpException(
            OtpException exception) {

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("error", exception.getMessage());

        ResponseEntity.BodyBuilder response =
                ResponseEntity.status(exception.getStatus());

        if (exception.getRetryAfterSeconds() != null) {
            body.put("retryAfterSeconds", exception.getRetryAfterSeconds());
            response.header(
                    HttpHeaders.RETRY_AFTER,
                    String.valueOf(exception.getRetryAfterSeconds()));
        }

        return response.body(body);
    }

    // -----------------------------------------------------------------
    // Yardımcılar
    // -----------------------------------------------------------------

    // Oturumdaki müşteri bu işletmeye ait değilse 401 döner
    public static UUID currentCustomerId(
            HttpServletRequest httpRequest,
            UUID businessId) {

        HttpSession session = httpRequest.getSession(false);

        if (session == null) {
            return null;
        }

        Object customerId = session.getAttribute(SESSION_CUSTOMER_ID);
        Object sessionBusinessId =
                session.getAttribute(SESSION_CUSTOMER_BUSINESS_ID);

        if (customerId instanceof UUID id
                && businessId != null
                && businessId.equals(sessionBusinessId)) {
            return id;
        }

        return null;
    }

    private static UUID requireCustomerId(
            HttpServletRequest httpRequest,
            UUID businessId) {

        UUID customerId = currentCustomerId(httpRequest, businessId);

        if (customerId == null) {
            throw new OtpException(401, "Lütfen telefonunla giriş yap.");
        }

        return customerId;
    }

    private static String clientIp(HttpServletRequest httpRequest) {
        String ip = httpRequest.getRemoteAddr();

        if (ip == null) {
            return null;
        }

        return ip.length() > 64 ? ip.substring(0, 64) : ip;
    }

    private static CustomerResponse toResponse(Customer customer) {
        return new CustomerResponse(
                customer.getId(),
                customer.getFullName(),
                customer.getPhone(),
                CustomerAuthService.maskPhone(customer.getPhone()),
                customer.getFullName() == null);
    }

    public record PhoneRequest(String phone) {}

    public record VerifyRequest(String phone, String code) {}

    public record FirebaseLoginRequest(String idToken) {}

    public record UpdateNameRequest(String fullName) {}

    public record CustomerResponse(
            UUID id,
            String fullName,
            String phone,
            String phoneMasked,
            boolean needsName
    ) {}
}
