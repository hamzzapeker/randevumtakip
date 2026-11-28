
package randevumonline_api.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import randevumonline_api.entity.Business;
import randevumonline_api.entity.BusinessWorkingHours;
import randevumonline_api.repository.BusinessRepository;
import randevumonline_api.repository.BusinessWorkingHoursRepository;

import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

@Service
public class BusinessWorkingHoursService {

    private final BusinessWorkingHoursRepository workingHoursRepository;
    private final BusinessRepository businessRepository;

    public BusinessWorkingHoursService(
            BusinessWorkingHoursRepository workingHoursRepository,
            BusinessRepository businessRepository) {
        this.workingHoursRepository = workingHoursRepository;
        this.businessRepository = businessRepository;
    }

    @Transactional(readOnly = true)
    public List<BusinessWorkingHours> getWorkingHours(UUID businessId) {
        if (!businessRepository.existsById(businessId)) {
            throw new IllegalArgumentException("İşletme bulunamadı.");
        }

        return workingHoursRepository
                .findByBusiness_IdOrderByDayOfWeekAsc(businessId);
    }

    @Transactional
    public BusinessWorkingHours saveWorkingHours(
            UUID businessId,
            Integer dayOfWeek,
            LocalTime openTime,
            LocalTime closeTime,
            boolean closed) {

        if (dayOfWeek == null || dayOfWeek < 1 || dayOfWeek > 7) {
            throw new IllegalArgumentException(
                    "Haftanın günü 1 ile 7 arasında olmalıdır.");
        }

        Business business = businessRepository.findById(businessId)
                .orElseThrow(() ->
                        new IllegalArgumentException("İşletme bulunamadı."));

        if (!closed) {
            if (openTime == null || closeTime == null) {
                throw new IllegalArgumentException(
                        "Açık günler için açılış ve kapanış saati gereklidir.");
            }

            if (!closeTime.isAfter(openTime)) {
                throw new IllegalArgumentException(
                        "Kapanış saati açılış saatinden sonra olmalıdır.");
            }
        } else {
            openTime = null;
            closeTime = null;
        }

        BusinessWorkingHours hours = workingHoursRepository
                .findByBusiness_IdAndDayOfWeek(businessId, dayOfWeek)
                .orElseGet(BusinessWorkingHours::new);

        hours.setBusiness(business);
        hours.setDayOfWeek(dayOfWeek);
        hours.setOpenTime(openTime);
        hours.setCloseTime(closeTime);
        hours.setClosed(closed);

        return workingHoursRepository.save(hours);
    }
}
