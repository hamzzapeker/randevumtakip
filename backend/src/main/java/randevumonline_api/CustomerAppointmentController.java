package randevumonline_api;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import randevumonline_api.service.CustomerAppointmentService;

import java.util.Map;
import java.util.UUID;

// Giriş yapmış müşterinin "Randevularım" ekranı.
@RestController
@RequestMapping("/api/businesses/{businessId}/my-appointments")
public class CustomerAppointmentController {

    private final CustomerAppointmentService customerAppointmentService;

    public CustomerAppointmentController(
            CustomerAppointmentService customerAppointmentService) {
        this.customerAppointmentService = customerAppointmentService;
    }

    // RANDEVULARIMI LİSTELE
    @GetMapping
    public ResponseEntity<?> list(
            @PathVariable UUID businessId,
            HttpServletRequest httpRequest) {

        UUID customerId = CustomerAuthController
                .currentCustomerId(httpRequest, businessId);

        if (customerId == null) {
            return unauthorized();
        }

        return ResponseEntity.ok(Map.of(
                "cancelMinHours",
                customerAppointmentService.getCancelMinHours(businessId),
                "appointments",
                customerAppointmentService.listForCustomer(
                        businessId, customerId)
        ));
    }

    // RANDEVUMU İPTAL ET
    @PatchMapping("/{appointmentId}/cancel")
    public ResponseEntity<?> cancel(
            @PathVariable UUID businessId,
            @PathVariable UUID appointmentId,
            HttpServletRequest httpRequest) {

        UUID customerId = CustomerAuthController
                .currentCustomerId(httpRequest, businessId);

        if (customerId == null) {
            return unauthorized();
        }

        return ResponseEntity.ok(
                customerAppointmentService.cancelByCustomer(
                        businessId, customerId, appointmentId));
    }

    private static ResponseEntity<Map<String, String>> unauthorized() {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .body(Map.of("error", "Lütfen telefonunla giriş yap."));
    }
}
