
package randevumonline_api;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import randevumonline_api.entity.ServiceOffering;
import randevumonline_api.service.AdminAccessService;
import randevumonline_api.service.ServiceOfferingService;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

// Hizmetler. /active herkese açıktır (müşteri sayfası);
// diğer bütün işlemler yalnızca o işletmenin yöneticisine açıktır.
// Yetki burada da kontrol edilir; yalnızca adres filtresine güvenilmez.
@RestController
@RequestMapping("/api/businesses/{businessId}/services")
@CrossOrigin(origins = {
        "http://localhost:5173",
        "http://localhost:5174"
})
public class ServiceOfferingController {

    private final ServiceOfferingService serviceOfferingService;
    private final AdminAccessService adminAccess;

    public ServiceOfferingController(
            ServiceOfferingService serviceOfferingService,
            AdminAccessService adminAccess) {
        this.serviceOfferingService = serviceOfferingService;
        this.adminAccess = adminAccess;
    }

    // HIZMET EKLEME
    @PostMapping
    public ResponseEntity<?> createService(
            @PathVariable UUID businessId,
            @RequestBody CreateServiceRequest request,
            HttpServletRequest httpRequest) {

        ResponseEntity<Map<String, String>> denied =
                adminAccess.check(httpRequest, businessId);

        if (denied != null) {
            return denied;
        }

        ServiceOffering service = serviceOfferingService.createService(
                businessId,
                request.name(),
                request.description(),
                request.durationMinutes(),
                request.price()
        );

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(toResponse(service));
    }

    // TÜM HİZMETLERİ LİSTELEME (pasifler dahil, yalnızca yönetici)
    @GetMapping
    public ResponseEntity<?> getServices(
            @PathVariable UUID businessId,
            HttpServletRequest httpRequest) {

        ResponseEntity<Map<String, String>> denied =
                adminAccess.check(httpRequest, businessId);

        if (denied != null) {
            return denied;
        }

        return ResponseEntity.ok(serviceOfferingService
                .getServicesByBusiness(businessId)
                .stream()
                .map(this::toResponse)
                .toList());
    }

    // YALNIZCA AKTİF HİZMETLERİ LİSTELEME (herkese açık)
    @GetMapping("/active")
    public List<ServiceResponse> getActiveServices(
            @PathVariable UUID businessId) {

        return serviceOfferingService
                .getActiveServicesByBusiness(businessId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    // HİZMET GÜNCELLEME
    @PutMapping("/{serviceId}")
    public ResponseEntity<?> updateService(
            @PathVariable UUID businessId,
            @PathVariable UUID serviceId,
            @RequestBody CreateServiceRequest request,
            HttpServletRequest httpRequest) {

        ResponseEntity<Map<String, String>> denied =
                adminAccess.check(httpRequest, businessId);

        if (denied != null) {
            return denied;
        }

        ServiceOffering service = serviceOfferingService.updateService(
                businessId,
                serviceId,
                request.name(),
                request.description(),
                request.durationMinutes(),
                request.price()
        );

        return ResponseEntity.ok(toResponse(service));
    }

    // HİZMETİ PASİF HALE GETİRME
    @PatchMapping("/{serviceId}/deactivate")
    public ResponseEntity<?> deactivateService(
            @PathVariable UUID businessId,
            @PathVariable UUID serviceId,
            HttpServletRequest httpRequest) {

        ResponseEntity<Map<String, String>> denied =
                adminAccess.check(httpRequest, businessId);

        if (denied != null) {
            return denied;
        }

        return ResponseEntity.ok(toResponse(
                serviceOfferingService.deactivateService(
                        businessId, serviceId)));
    }

    // HİZMETİ YENİDEN AKTİFLEŞTİRME
    @PatchMapping("/{serviceId}/reactivate")
    public ResponseEntity<?> reactivateService(
            @PathVariable UUID businessId,
            @PathVariable UUID serviceId,
            HttpServletRequest httpRequest) {

        ResponseEntity<Map<String, String>> denied =
                adminAccess.check(httpRequest, businessId);

        if (denied != null) {
            return denied;
        }

        return ResponseEntity.ok(toResponse(
                serviceOfferingService.reactivateService(
                        businessId, serviceId)));
    }

    // CEVAP NESNESİ OLUŞTURMA
    private ServiceResponse toResponse(ServiceOffering service) {
        return new ServiceResponse(
                service.getId(),
                service.getBusiness().getId(),
                service.getName(),
                service.getDescription(),
                service.getDurationMinutes(),
                service.getPrice(),
                service.getStatus()
        );
    }

    public record CreateServiceRequest(
            String name,
            String description,
            Integer durationMinutes,
            BigDecimal price
    ) {}

    public record ServiceResponse(
            UUID id,
            UUID businessId,
            String name,
            String description,
            Integer durationMinutes,
            BigDecimal price,
            String status
    ) {}
}
