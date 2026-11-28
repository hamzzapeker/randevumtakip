package randevumonline_api.push;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import randevumonline_api.CustomerAuthController;

import java.util.Map;
import java.util.UUID;

// Müşteri sayfası: "Hatırlatmaları bildirim olarak al" (ücretsiz).
// Yalnızca o işletmede giriş yapmış müşteri kendi cihazını kaydedebilir.
@RestController
@RequestMapping("/api/businesses/{businessId}/customer-push")
public class CustomerPushController {

    private final PushService pushService;

    public CustomerPushController(PushService pushService) {
        this.pushService = pushService;
    }

    // Açık anahtar gizli değildir; tarayıcı bildirime abone olurken kullanır
    @GetMapping("/public-key")
    public Map<String, String> publicKey() {
        return Map.of("publicKey", pushService.publicKey());
    }

    @PostMapping("/subscribe")
    public ResponseEntity<?> subscribe(
            @PathVariable UUID businessId,
            @RequestBody PushController.SubscribeRequest body,
            HttpServletRequest request) {

        UUID customerId = CustomerAuthController.currentCustomerId(request, businessId);

        if (customerId == null) {
            return unauthorized();
        }

        if (body == null || body.keys() == null) {
            throw new IllegalArgumentException("Bildirim bilgileri eksik.");
        }

        pushService.subscribeCustomer(
                businessId,
                customerId,
                body.endpoint(),
                body.keys().p256dh(),
                body.keys().auth(),
                request.getHeader("User-Agent"));

        return ResponseEntity.ok(Map.of("message", "Bildirimler açıldı."));
    }

    @PostMapping("/unsubscribe")
    public ResponseEntity<?> unsubscribe(
            @PathVariable UUID businessId,
            @RequestBody PushController.EndpointRequest body,
            HttpServletRequest request) {

        UUID customerId = CustomerAuthController.currentCustomerId(request, businessId);

        if (customerId == null) {
            return unauthorized();
        }

        if (body != null && body.endpoint() != null) {
            pushService.unsubscribeCustomer(businessId, customerId, body.endpoint());
        }

        return ResponseEntity.ok(Map.of("message", "Bildirimler kapatıldı."));
    }

    private static ResponseEntity<?> unauthorized() {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .body(Map.of("error", "Oturumun sona erdi. Lütfen tekrar giriş yap."));
    }
}
