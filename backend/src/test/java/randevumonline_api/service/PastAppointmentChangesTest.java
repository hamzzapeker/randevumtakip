package randevumonline_api.service;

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
import randevumonline_api.notification.AppointmentEvent;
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
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

// O4 (küçük): Geçmiş randevularda işletmenin yaptığı değişiklikler.
//  * Geçmiş bir randevu iptal edildiğinde (yanlış girilmiş kaydı düzeltme)
//    müşteriye ve işletmeye hiçbir SMS / anlık bildirim gitmez.
//  * Geçmiş bir randevu ertelenemez.
//
// Saat sabit: 1 Aralık 2026 Salı 10:00 (İstanbul) = 07:00 UTC.
class PastAppointmentChangesTest {

    static final Instant NOW = Instant.parse("2026-12-01T07:00:00Z");
    static final LocalDate TODAY = LocalDate.of(2026, 12, 1);

    final UUID businessId = UUID.randomUUID();

    AppointmentRepository appointmentRepository = mock(AppointmentRepository.class);
    BusinessRepository businessRepository = mock(BusinessRepository.class);
    BusinessWorkingHoursRepository workingHoursRepository = mock(BusinessWorkingHoursRepository.class);
    ApplicationEventPublisher events = mock(ApplicationEventPublisher.class);

    Business business;
    ServiceOffering offering;
    Staff staff;
    Customer customer;
    AppointmentService service;

    @BeforeEach
    void setUp() {
        business = new Business();
        ReflectionTestUtils.setField(business, "id", businessId);
        business.setStatus("ACTIVE");
        business.setTimezone("Europe/Istanbul");

        offering = new ServiceOffering();
        ReflectionTestUtils.setField(offering, "id", UUID.randomUUID());
        offering.setStatus("ACTIVE");
        offering.setDurationMinutes(30);

        staff = new Staff();
        ReflectionTestUtils.setField(staff, "id", UUID.randomUUID());

        customer = new Customer();
        ReflectionTestUtils.setField(customer, "id", UUID.randomUUID());

        BusinessWorkingHours hours = new BusinessWorkingHours();
        hours.setOpenTime(LocalTime.of(9, 0));
        hours.setCloseTime(LocalTime.of(18, 0));
        hours.setClosed(false);

        when(businessRepository.findById(businessId)).thenReturn(Optional.of(business));
        when(businessRepository.existsById(businessId)).thenReturn(true);
        when(workingHoursRepository.findByBusiness_IdAndDayOfWeek(eq(businessId), anyInt()))
                .thenReturn(Optional.of(hours));
        when(appointmentRepository.findForDay(eq(businessId), any(), any()))
                .thenReturn(List.of());
        when(appointmentRepository.save(any(Appointment.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        service = new AppointmentService(
                appointmentRepository,
                businessRepository,
                mock(ServiceOfferingRepository.class),
                workingHoursRepository,
                mock(BusinessTimeOffRepository.class),
                mock(CustomerRepository.class),
                mock(StaffRepository.class),
                mock(StaffWorkingHoursRepository.class),
                mock(StaffTimeOffRepository.class),
                events,
                new BusinessClock(Clock.fixed(NOW, ZoneOffset.UTC), businessRepository));
    }

    // -----------------------------------------------------------------
    // İptal
    // -----------------------------------------------------------------

    @Test
    void gecmisRandevuIptalEdilince_hicBildirimGitmez() {
        Appointment past = appointment(TODAY.minusDays(1).atTime(14, 0));

        Appointment cancelled = service.cancelAppointment(businessId, past.getId());

        assertThat(cancelled.getStatus()).isEqualTo("CANCELLED");
        verify(events, never()).publishEvent(any(Object.class));
    }

    @Test
    void bugunBaslamisRandevuIptalEdilince_deBildirimGitmez() {
        // Başlangıç saati geçmiş (09:30), bitişi henüz gelmemiş olsa bile
        Appointment started = appointment(TODAY.atTime(9, 30));

        service.cancelAppointment(businessId, started.getId());

        verify(events, never()).publishEvent(any(Object.class));
    }

    @Test
    void gelecektekiRandevuIptalEdilince_musteriyeBildirimGider() {
        Appointment future = appointment(TODAY.plusDays(1).atTime(14, 0));

        service.cancelAppointment(businessId, future.getId());

        verify(events).publishEvent(argThat((Object event) ->
                event instanceof AppointmentEvent e
                        && e.kind() == AppointmentEvent.Kind.CANCELLED_BY_BUSINESS));
    }

    // -----------------------------------------------------------------
    // Erteleme
    // -----------------------------------------------------------------

    @Test
    void gecmisRandevuErtelenemez() {
        Appointment past = appointment(TODAY.minusDays(1).atTime(14, 0));

        assertThatThrownBy(() -> service.rescheduleAppointment(
                        businessId, past.getId(), TODAY.plusDays(2).atTime(10, 0)))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Geçmiş bir randevu ertelenemez");

        verify(events, never()).publishEvent(any(Object.class));
    }

    @Test
    void bugunBaslamisRandevuErtelenemez() {
        Appointment started = appointment(TODAY.atTime(9, 30));

        assertThatThrownBy(() -> service.rescheduleAppointment(
                        businessId, started.getId(), TODAY.plusDays(2).atTime(10, 0)))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Geçmiş bir randevu ertelenemez");
    }

    @Test
    void gelecektekiRandevuErtelenebilir() {
        Appointment future = appointment(TODAY.plusDays(1).atTime(14, 0));

        Appointment moved = service.rescheduleAppointment(
                businessId, future.getId(), TODAY.plusDays(2).atTime(10, 0));

        assertThat(moved.getStartTime()).isEqualTo(TODAY.plusDays(2).atTime(10, 0));
    }

    // -----------------------------------------------------------------

    private Appointment appointment(LocalDateTime start) {
        Appointment a = new Appointment();
        ReflectionTestUtils.setField(a, "id", UUID.randomUUID());
        a.setBusiness(business);
        a.setService(offering);
        a.setStaff(staff);
        a.setCustomer(customer);
        a.setStartTime(start);
        a.setEndTime(start.plusMinutes(30));
        a.setStatus("BOOKED");

        when(appointmentRepository.findById(a.getId())).thenReturn(Optional.of(a));
        when(appointmentRepository.findByBusiness_IdAndCustomer_IdOrderByStartAtDesc(
                businessId, customer.getId())).thenReturn(List.of(a));
        return a;
    }
}
