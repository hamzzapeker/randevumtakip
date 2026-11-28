
package randevumonline_api;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import randevumonline_api.entity.Business;
import randevumonline_api.service.BusinessService;

import java.util.List;
import java.util.UUID;

@CrossOrigin(origins = {
        "http://localhost:5173",
        "http://localhost:5174"
})
@RestController
@RequestMapping("/api/businesses")
public class BusinessController {

    private final BusinessService businessService;

    public BusinessController(BusinessService businessService) {
        this.businessService = businessService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public BusinessResponse createBusiness(
            @RequestBody CreateBusinessRequest request) {

        Business business = businessService.createBusiness(
                request.name(),
                request.slug()
        );

        return toResponse(business);
    }

    @GetMapping("/slug/{slug}")
    public BusinessResponse getBusinessBySlug(
            @PathVariable String slug) {

        return toResponse(businessService.getBusinessBySlug(slug));
    }

    @GetMapping
    public List<BusinessResponse> getAllBusinesses() {
        return businessService.getAllBusinesses()
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @PutMapping("/{id}")
    public BusinessResponse updateBusiness(
            @PathVariable UUID id,
            @RequestBody UpdateBusinessRequest request) {

        Business business = businessService.updateBusiness(
                id,
                request.name(),
                request.slug()
        );

        return toResponse(business);
    }

    @PatchMapping("/{id}/status")
    public BusinessResponse updateBusinessStatus(
            @PathVariable UUID id,
            @RequestBody UpdateBusinessStatusRequest request) {

        Business business = businessService.updateBusinessStatus(
                id,
                request.status()
        );

        return toResponse(business);
    }

    private BusinessResponse toResponse(Business business) {
        return new BusinessResponse(
                business.getId(),
                business.getName(),
                business.getSlug(),
                business.getTimezone(),
                business.getStatus()
        );
    }

    public record CreateBusinessRequest(
            String name,
            String slug
    ) {}

    public record UpdateBusinessRequest(
            String name,
            String slug
    ) {}

    public record UpdateBusinessStatusRequest(
            String status
    ) {}

    public record BusinessResponse(
            UUID id,
            String name,
            String slug,
            String timezone,
            String status
    ) {}
}
