
package randevumonline_api;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import randevumonline_api.entity.ServiceOffering;
import randevumonline_api.service.ServiceOfferingService;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/businesses/{businessId}/services")
@CrossOrigin(origins = {
        "http://localhost:5173",
        "http://localhost:5174"
})
public class ServiceOfferingController {

    private final ServiceOfferingService serviceOfferingService;

    public ServiceOfferingController(
            ServiceOfferingService serviceOfferingService) {
        this.serviceOfferingService = serviceOfferingService;
    }

    // HIZMET EKLEME
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ServiceResponse createService(
            @PathVariable UUID businessId,
            @RequestBody CreateServiceRequest request) {

        ServiceOffering service = serviceOfferingService.createService(
                businessId,
                request.name(),
                request.description(),
                request.durationMinutes(),
                request.price()
        );

        return toResponse(service);
    }

    // TÜM HİZMETLERİ LİSTELEME
    @GetMapping
    public List<ServiceResponse> getServices(
            @PathVariable UUID businessId) {

        return serviceOfferingService
                .getServicesByBusiness(businessId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    // YALNIZCA AKTİF HİZMETLERİ LİSTELEME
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
    public ServiceResponse updateService(
            @PathVariable UUID businessId,
            @PathVariable UUID serviceId,
            @RequestBody CreateServiceRequest request) {

        ServiceOffering service = serviceOfferingService.updateService(
                businessId,
                serviceId,
                request.name(),
                request.description(),
                request.durationMinutes(),
                request.price()
        );

        return toResponse(service);
    }

    // HİZMETİ PASİF HALE GETİRME
    @PatchMapping("/{serviceId}/deactivate")
    public ServiceResponse deactivateService(
            @PathVariable UUID businessId,
            @PathVariable UUID serviceId) {

        ServiceOffering service =
                serviceOfferingService.deactivateService(
                        businessId, serviceId);

        return toResponse(service);
    }

    // HİZMETİ YENİDEN AKTİFLEŞTİRME
    @PatchMapping("/{serviceId}/reactivate")
    public ServiceResponse reactivateService(
            @PathVariable UUID businessId,
            @PathVariable UUID serviceId) {

        ServiceOffering service =
                serviceOfferingService.reactivateService(
                        businessId, serviceId);

        return toResponse(service);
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
