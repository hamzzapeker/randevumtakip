package randevumonline_api.push;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import randevumonline_api.service.AdminAccessService;

import java.util.Map;
import java.util.UUID;

// İşletme paneli: "Bu cihazda bildirim al" ayarları.
// Yalnızca o işletmenin yöneticisi kullanabilir.
@RestController
@RequestMapping("/api/businesses/{businessId}/push")
public class PushController {

    private final PushService pushService;
    private final AdminAccessService adminAccessService;

    public PushController(PushService pushService, AdminAccessService adminAccessService) {
        this.pushService = pushService;
        this.adminAccessService = adminAccessService;
    }

    @GetMapping("/public-key")
    public ResponseEntity<?> publicKey(
            @PathVariable UUID businessId,
            HttpServletRequest request) {

        ResponseEntity<Map<String, String>> denied = adminAccessService.check(request, businessId);
        if (denied != null) {
            return denied;
        }

        return ResponseEntity.ok(Map.of("publicKey", pushService.publicKey()));
    }

    @PostMapping("/subscribe")
    public ResponseEntity<?> subscribe(
            @PathVariable UUID businessId,
            @RequestBody SubscribeRequest body,
            HttpServletRequest request) {

        ResponseEntity<Map<String, String>> denied = adminAccessService.check(request, businessId);
        if (denied != null) {
            return denied;
        }

        if (body == null || body.keys() == null) {
            throw new IllegalArgumentException("Bildirim bilgileri eksik.");
        }

        pushService.subscribe(
                businessId,
                adminId(request),
                body.endpoint(),
                body.keys().p256dh(),
                body.keys().auth(),
                request.getHeader("User-Agent"));

        return ResponseEntity.ok(Map.of("message", "Bu cihazda bildirimler açıldı."));
    }

    @PostMapping("/unsubscribe")
    public ResponseEntity<?> unsubscribe(
            @PathVariable UUID businessId,
            @RequestBody EndpointRequest body,
            HttpServletRequest request) {

        ResponseEntity<Map<String, String>> denied = adminAccessService.check(request, businessId);
        if (denied != null) {
            return denied;
        }

        if (body != null && body.endpoint() != null) {
            pushService.unsubscribe(businessId, body.endpoint());
        }

        return ResponseEntity.ok(Map.of("message", "Bu cihazda bildirimler kapatıldı."));
    }

    // İşletmenin kayıtlı bütün cihazlarına deneme bildirimi
    @PostMapping("/test")
    public ResponseEntity<?> test(
            @PathVariable UUID businessId,
            HttpServletRequest request) {

        ResponseEntity<Map<String, String>> denied = adminAccessService.check(request, businessId);
        if (denied != null) {
            return denied;
        }

        int delivered = pushService.sendToBusiness(
                businessId,
                "Deneme bildirimi",
                "Bildirimler çalışıyor. Yeni randevular buraya gelecek.",
                "/admin",
                "test");

        if (delivered == 0) {
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
                    .body(Map.of("error",
                            "Bildirim hiçbir cihaza ulaşmadı. Bildirimleri bu cihazda "
                                    + "kapatıp yeniden açmayı dene."));
        }

        return ResponseEntity.ok(Map.of(
                "delivered", delivered,
                "message", delivered + " cihaza deneme bildirimi gönderildi."));
    }

    private static UUID adminId(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        Object value = session == null ? null : session.getAttribute("adminUserId");

        if (value instanceof UUID id) {
            return id;
        }

        throw new IllegalArgumentException("Oturum geçersiz. Lütfen tekrar giriş yap.");
    }

    public record Keys(String p256dh, String auth) {}

    public record SubscribeRequest(String endpoint, Keys keys) {}

    public record EndpointRequest(String endpoint) {}
}
