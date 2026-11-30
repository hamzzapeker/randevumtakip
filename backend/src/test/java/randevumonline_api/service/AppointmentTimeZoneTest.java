package randevumonline_api.service;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.test.util.ReflectionTestUtils;
import randevumonline_api.entity.Appointment;
import randevumonline_api.entity.Business;
import randevumonline_api.entity.BusinessWorkingHours;
import randevumonline_api.entity.Customer;
import randevumonline_api.entity.ServiceOffering;
import randevumonline_api.entity.Staff;
import randevumonline_api.repository.AppointmentRepository;
import randevumonline_api.repository.BusinessRepository;
import randevumonline_api.repository.BusinessTimeOffRepository;
import randevumonline_api.repository.BusinessWorkingHoursRepository;
import randevumonline_api.repository.CustomerRepository;
import randevumonline_api.repository.ServiceOfferingRepository;
import randevumonline_api.repository.StaffRepository;
import randevumonline_api.repository.StaffTimeOffRepository;
import randevumonline_api.repository.StaffWorkingHoursRepository;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.TimeZone;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.junit.jupiter.api.Assumptions.assumeTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

// K3: "Şu an" sunucunun (JVM'in) saat dilimine göre değil,
// İŞLETMENİN saat dilimine (business.timezone) göre hesaplanmalı.
//
// İşletme: Europe/Istanbul. JVM'in varsayılan saat dilimi test sırasında
// değiştirilir: UTC (Docker/canlı sunucuların çoğu) ve Asia/Tokyo.
// Gerçek saat kullanılır; gece yarısına yakın saatlerde test atlanır.
class AppointmentTimeZoneTest {

    static final ZoneId ISTANBUL = ZoneId.of("Europe/Istanbul");

    final UUID businessId = UUID.randomUUID();
    final UUID serviceId = UUID.randomUUID();
    final UUID customerId = UUID.randomUUID();

    AppointmentRepository appointmentRepository = mock(AppointmentRepository.class);
    BusinessRepository businessRepository = mock(BusinessRepository.class);
    ServiceOfferingRepository serviceOfferingRepository = mock(ServiceOfferingRepository.class);
    BusinessWorkingHoursRepository workingHoursRepository = mock(BusinessWorkingHoursRepository.class);
    BusinessTimeOffRepository timeOffRepository = mock(BusinessTimeOffRepository.class);
    CustomerRepository customerRepository = mock(CustomerRepository.class);
    StaffRepository staffRepository = mock(StaffRepository.class);
    StaffWorkingHoursRepository staffHoursRepository = mock(StaffWorkingHoursRepository.class);
    StaffTimeOffRepository staffTimeOffRepository = mock(StaffTimeOffRepository.class);
    ApplicationEventPublisher events = mock(ApplicationEventPublisher.class);

    TimeZone originalDefault;
    AppointmentService service;

    @BeforeEach
    void setUp() {
        originalDefault = TimeZone.getDefault();

        // İşletme saatiyle gece yarısına yakınken gün değiştiği için atla
        int hour = LocalTime.now(ISTANBUL).getHour();
        assumeTrue(hour >= 2 && hour <= 20, "Gece yarısına yakın: test atlandı");

        Business business = new Business();
        ReflectionTestUtils.setField(business, "id", businessId);
        business.setStatus("ACTIVE");
        business.setTimezone("Europe/Istanbul");

        Customer customer = new Customer();
        ReflectionTestUtils.setField(customer, "id", customerId);
        customer.setFullName("Test Müşteri");
        customer.setBusiness(business);
        customer.setPhone("+905550000099");

        ServiceOffering offering = new ServiceOffering();
        ReflectionTestUtils.setField(offering, "id", serviceId);
        offering.setStatus("ACTIVE");
        offering.setDurationMinutes(30);

        Staff staff = new Staff();
        ReflectionTestUtils.setField(staff, "id", UUID.randomUUID());

        // Her gün 00:00 - 23:59 açık
        BusinessWorkingHours hours = new BusinessWorkingHours();
        hours.setOpenTime(LocalTime.MIDNIGHT);
        hours.setCloseTime(LocalTime.of(23, 59));
        hours.setClosed(false);

        when(businessRepository.findById(businessId)).thenReturn(Optional.of(business));
        when(businessRepository.existsById(businessId)).thenReturn(true);
        when(customerRepository.findByIdAndBusiness_Id(customerId, businessId))
                .thenReturn(Optional.of(customer));
        when(serviceOfferingRepository.findByIdAndBusiness_Id(serviceId, businessId))
                .thenReturn(Optional.of(offering));
        when(workingHoursRepository.findByBusiness_IdAndDayOfWeek(eq(businessId), anyInt()))
                .thenReturn(Optional.of(hours));
        when(staffRepository.findEligibleForService(businessId, serviceId))
                .thenReturn(List.of(staff));
        when(appointmentRepository.save(any(Appointment.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        service = newService();
    }

    @AfterEach
    void restoreTimeZone() {
        TimeZone.setDefault(originalDefault);
    }

    private AppointmentService newService() {
        return new AppointmentService(
                appointmentRepository,
                businessRepository,
                serviceOfferingRepository,
                workingHoursRepository,
                timeOffRepository,
                customerRepository,
                staffRepository,
                staffHoursRepository,
                staffTimeOffRepository,
                events,
                // Gerçek saat (UTC); işletmenin saat dilimine BusinessClock çevirir
                new BusinessClock(Clock.systemUTC(), businessRepository));
    }

    private static LocalDateTime istanbulNow() {
        return LocalDateTime.now(ISTANBUL).truncatedTo(ChronoUnit.MINUTES);
    }

    // -----------------------------------------------------------------

    @Test
    void sunucuUtcIken_isletmeSaatiyleGecmisBirSaatReddedilir() {
        TimeZone.setDefault(TimeZone.getTimeZone("UTC"));

        // İstanbul'da 1 saat önce = UTC'de 2 saat sonra görünür
        LocalDateTime oneHourAgoInIstanbul = istanbulNow().minusHours(1);

        assertThatThrownBy(() -> service.createAppointment(
                        businessId, serviceId, customerId, oneHourAgoInIstanbul, null, null))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("gelecekte");
    }

    @Test
    void sunucuTokyoIken_isletmeSaatiyleGelecektekiBirSaatKabulEdilir() {
        TimeZone.setDefault(TimeZone.getTimeZone("Asia/Tokyo"));

        // İstanbul'da 1 saatten sonraki ilk yarım saatlik slot
        // (= Tokyo'da 5 saat önce görünür). O3'ten beri saat bir slota
        // denk gelmeli; çalışma saati 00:00'da başladığı için :00 ve :30.
        LocalDateTime inOneHour = istanbulNow().plusHours(1);
        LocalDateTime oneHourLaterInIstanbul = inOneHour
                .withMinute(inOneHour.getMinute() < 30 ? 30 : 0)
                .plusHours(inOneHour.getMinute() < 30 ? 0 : 1);

        Appointment created = service.createAppointment(
                businessId, serviceId, customerId, oneHourLaterInIstanbul, null, null);

        assertThat(created.getStartTime()).isEqualTo(oneHourLaterInIstanbul);
    }

    @Test
    void sunucuUtcIken_gunCizelgesindeIsletmeSaatiyleGecmisSaatlerPastOlur() {
        TimeZone.setDefault(TimeZone.getTimeZone("UTC"));

        LocalDate today = istanbulNow().toLocalDate();

        // İstanbul saatiyle 1 saatten daha önce başlayan bütün slotlar geçmiştir
        LocalDateTime clearlyPast = istanbulNow().minusHours(1);

        List<AppointmentService.SlotStatus> schedule =
                service.getDaySchedule(businessId, serviceId, today, null);

        assertThat(schedule)
                .filteredOn(slot -> !slot.time().isAfter(clearlyPast))
                .isNotEmpty()
                .allSatisfy(slot -> assertThat(slot.status())
                        .as("%s İstanbul saatiyle geçmişte", slot.time())
                        .isEqualTo("PAST"));
    }

    @Test
    void sunucuUtcIken_musaitSaatlerIsletmeSaatiyleGecmisiIcermez() {
        TimeZone.setDefault(TimeZone.getTimeZone("UTC"));

        LocalDate today = istanbulNow().toLocalDate();
        LocalDateTime now = istanbulNow();

        List<LocalDateTime> slots =
                service.getAvailableSlots(businessId, serviceId, today, null);

        assertThat(slots).allSatisfy(slot -> assertThat(slot)
                .as("müsait saat İstanbul saatiyle gelecekte olmalı")
                .isAfter(now));
    }
}
