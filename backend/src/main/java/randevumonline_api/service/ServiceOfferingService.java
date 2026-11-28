
package randevumonline_api.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import randevumonline_api.entity.Business;
import randevumonline_api.entity.ServiceOffering;
import randevumonline_api.repository.BusinessRepository;
import randevumonline_api.repository.ServiceOfferingRepository;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@Service
public class ServiceOfferingService {

    private final ServiceOfferingRepository serviceOfferingRepository;
    private final BusinessRepository businessRepository;

    public ServiceOfferingService(
            ServiceOfferingRepository serviceOfferingRepository,
            BusinessRepository businessRepository) {
        this.serviceOfferingRepository = serviceOfferingRepository;
        this.businessRepository = businessRepository;
    }

    @Transactional
    public ServiceOffering createService(
            UUID businessId,
            String name,
            String description,
            Integer durationMinutes,
            BigDecimal price) {

        if (businessId == null) {
            throw new IllegalArgumentException(
                    "İşletme ID zorunludur.");
        }

        if (name == null || name.trim().isEmpty()) {
            throw new IllegalArgumentException(
                    "Hizmet adı zorunludur.");
        }

        if (durationMinutes == null || durationMinutes <= 0) {
            throw new IllegalArgumentException(
                    "Hizmet süresi sıfırdan büyük olmalıdır.");
        }

        if (price == null || price.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException(
                    "Fiyat sıfır veya daha büyük olmalıdır.");
        }

        Business business = businessRepository.findById(businessId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "İşletme bulunamadı."));

        ServiceOffering service = new ServiceOffering();
        service.setBusiness(business);
        service.setName(name.trim());
        service.setDescription(
                description == null || description.isBlank()
                        ? null : description.trim());
        service.setDurationMinutes(durationMinutes);
        service.setPrice(price);

        return serviceOfferingRepository.save(service);
    }

    @Transactional(readOnly = true)
    public List<ServiceOffering> getServicesByBusiness(
            UUID businessId) {

        if (businessId == null
                || !businessRepository.existsById(businessId)) {
            throw new IllegalArgumentException(
                    "İşletme bulunamadı.");
        }

        return serviceOfferingRepository
                .findByBusiness_Id(businessId);
    }

    @Transactional(readOnly = true)
    public List<ServiceOffering> getActiveServicesByBusiness(
            UUID businessId) {

        if (businessId == null
                || !businessRepository.existsById(businessId)) {
            throw new IllegalArgumentException(
                    "İşletme bulunamadı.");
        }

        return serviceOfferingRepository
                .findByBusiness_IdAndStatus(
                        businessId, "ACTIVE");
    }

    @Transactional
    public ServiceOffering updateService(
            UUID businessId,
            UUID serviceId,
            String name,
            String description,
            Integer durationMinutes,
            BigDecimal price) {

        if (businessId == null || serviceId == null) {
            throw new IllegalArgumentException(
                    "İşletme ID ve hizmet ID zorunludur.");
        }

        validateServiceDetails(
                name, durationMinutes, price);

        ServiceOffering service = serviceOfferingRepository
                .findByIdAndBusiness_Id(serviceId, businessId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Bu işletmede hizmet bulunamadı."));

        service.setName(name.trim());
        service.setDescription(
                description == null || description.isBlank()
                        ? null : description.trim());
        service.setDurationMinutes(durationMinutes);
        service.setPrice(price);

        return serviceOfferingRepository.save(service);
    }

    @Transactional
    public ServiceOffering deactivateService(
            UUID businessId,
            UUID serviceId) {

        ServiceOffering service =
                findServiceForBusiness(businessId, serviceId);

        service.setStatus("INACTIVE");

        return serviceOfferingRepository.save(service);
    }

    @Transactional
    public ServiceOffering reactivateService(
            UUID businessId,
            UUID serviceId) {

        ServiceOffering service =
                findServiceForBusiness(businessId, serviceId);

        service.setStatus("ACTIVE");

        return serviceOfferingRepository.save(service);
    }

    private ServiceOffering findServiceForBusiness(
            UUID businessId,
            UUID serviceId) {

        if (businessId == null || serviceId == null) {
            throw new IllegalArgumentException(
                    "İşletme ID ve hizmet ID zorunludur.");
        }

        return serviceOfferingRepository
                .findByIdAndBusiness_Id(serviceId, businessId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Bu işletmede hizmet bulunamadı."));
    }

    private void validateServiceDetails(
            String name,
            Integer durationMinutes,
            BigDecimal price) {

        if (name == null || name.trim().isEmpty()) {
            throw new IllegalArgumentException(
                    "Hizmet adı zorunludur.");
        }

        if (durationMinutes == null || durationMinutes <= 0) {
            throw new IllegalArgumentException(
                    "Hizmet süresi sıfırdan büyük olmalıdır.");
        }

        if (price == null || price.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException(
                    "Fiyat sıfır veya daha büyük olmalıdır.");
        }
    }
}
