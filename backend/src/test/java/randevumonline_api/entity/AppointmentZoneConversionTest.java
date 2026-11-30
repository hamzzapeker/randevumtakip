package randevumonline_api.entity;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.time.LocalDateTime;
import java.util.TimeZone;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

// K3: Randevu veritabanında zaman anı (Instant) tutar; işletmenin duvar
// saatiyle verilir ve okunur. Sonuç JVM'in saat diliminden bağımsızdır.
class AppointmentZoneConversionTest {

    private final TimeZone originalDefault = TimeZone.getDefault();

    @AfterEach
    void restore() {
        TimeZone.setDefault(originalDefault);
    }

    private static Appointment appointmentOf(String timezone) {
        Business business = new Business();
        business.setTimezone(timezone);

        Appointment appointment = new Appointment();
        appointment.setBusiness(business);
        return appointment;
    }

    @Test
    void istanbulda1030_utcDe0730Saklanir_veYine1030Okunur() {
        for (String jvmZone : new String[] {"UTC", "Europe/Istanbul", "Asia/Tokyo", "America/New_York"}) {
            TimeZone.setDefault(TimeZone.getTimeZone(jvmZone));

            Appointment appointment = appointmentOf("Europe/Istanbul");
            appointment.setStartTime(LocalDateTime.of(2026, 11, 25, 10, 30));

            assertThat(appointment.getStartAt())
                    .as("JVM %s", jvmZone)
                    .isEqualTo(Instant.parse("2026-11-25T07:30:00Z"));
            assertThat(appointment.getStartTime())
                    .as("JVM %s", jvmZone)
                    .isEqualTo(LocalDateTime.of(2026, 11, 25, 10, 30));
        }
    }

    @Test
    void ayniZamanAni_isletmeninSaatDilimiyleGosterilir() {
        Appointment tokyo = appointmentOf("Asia/Tokyo");
        tokyo.setStartAt(Instant.parse("2026-11-25T07:30:00Z"));

        assertThat(tokyo.getStartTime()).isEqualTo(LocalDateTime.of(2026, 11, 25, 16, 30));
    }

    @Test
    void gecersizSaatDilimi_varsayilanIstanbulKullanilir() {
        Appointment appointment = appointmentOf("Gecersiz/Bolge");
        appointment.setStartTime(LocalDateTime.of(2026, 11, 25, 10, 30));

        assertThat(appointment.getStartAt()).isEqualTo(Instant.parse("2026-11-25T07:30:00Z"));
    }

    @Test
    void isletmeAtanmadanSaatVerilemez() {
        assertThatThrownBy(() -> new Appointment().setStartTime(LocalDateTime.now()))
                .isInstanceOf(IllegalStateException.class);
    }
}
