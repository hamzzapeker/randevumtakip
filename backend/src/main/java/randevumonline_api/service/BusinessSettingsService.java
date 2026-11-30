package randevumonline_api.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import randevumonline_api.entity.Business;
import randevumonline_api.repository.BusinessRepository;

import java.util.UUID;

// İşletmenin kendi panelinden düzenlediği bilgiler ve ayarlar.
// İşletme adı ve adresi (slug) burada değişmez; onları platform yöneticisi yönetir.
@Service
public class BusinessSettingsService {

    private final BusinessRepository businessRepository;

    public BusinessSettingsService(BusinessRepository businessRepository) {
        this.businessRepository = businessRepository;
    }

    public record SettingsInput(
            String description,
            String phone,
            String address,
            String mapUrl,
            String instagram,
            Integer customerCancelMinHours,
            // O3: boş gelirse mevcut değer korunur (eski istemciler göndermez)
            Integer maxBookingDaysAhead,
            Integer maxActiveAppointmentsPerCustomer
    ) {}

    // O3 ayarlarının sınırları (veritabanındaki CHECK kurallarıyla aynı, V21)
    public static final int MAX_BOOKING_DAYS_LIMIT = 365;
    public static final int MAX_ACTIVE_APPOINTMENTS_LIMIT = 20;

    @Transactional(readOnly = true)
    public Business get(UUID businessId) {
        return businessRepository.findById(businessId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "İşletme bulunamadı."));
    }

    @Transactional
    public Business update(UUID businessId, SettingsInput input) {
        if (input == null) {
            throw new IllegalArgumentException("Ayarlar boş olamaz.");
        }

        Business business = get(businessId);

        business.setDescription(
                cleanText(input.description(), 500, "Tanıtım yazısı"));
        business.setAddress(
                cleanText(input.address(), 300, "Adres"));
        business.setPhone(normalizeBusinessPhone(input.phone()));
        business.setMapUrl(cleanMapUrl(input.mapUrl()));
        business.setInstagram(cleanInstagram(input.instagram()));

        Integer hours = input.customerCancelMinHours();

        if (hours == null || hours < 0 || hours > 72) {
            throw new IllegalArgumentException(
                    "Online iptal süresi 0 ile 72 saat arasında olmalı.");
        }

        business.setCustomerCancelMinHours(hours);

        Integer days = input.maxBookingDaysAhead();

        if (days != null) {
            if (days < 1 || days > MAX_BOOKING_DAYS_LIMIT) {
                throw new IllegalArgumentException(
                        "İleri tarih sınırı 1 ile " + MAX_BOOKING_DAYS_LIMIT + " gün arasında olmalı.");
            }

            business.setMaxBookingDaysAhead(days);
        }

        Integer active = input.maxActiveAppointmentsPerCustomer();

        if (active != null) {
            if (active < 1 || active > MAX_ACTIVE_APPOINTMENTS_LIMIT) {
                throw new IllegalArgumentException(
                        "Müşteri başına aktif randevu sınırı 1 ile "
                                + MAX_ACTIVE_APPOINTMENTS_LIMIT + " arasında olmalı.");
            }

            business.setMaxActiveAppointmentsPerCustomer(active);
        }

        return businessRepository.save(business);
    }

    // Boşsa null, değilse kırpılmış ve uzunluğu kontrol edilmiş metin
    private static String cleanText(String value, int max, String label) {
        if (value == null || value.isBlank()) {
            return null;
        }

        String text = value.trim();

        if (text.length() > max) {
            throw new IllegalArgumentException(
                    label + " en fazla " + max + " karakter olabilir.");
        }

        return text;
    }

    // Sabit hat veya cep: "0216 123 45 67" -> "+902161234567"
    static String normalizeBusinessPhone(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }

        String digits = raw.replaceAll("\\D", "");

        if (digits.length() > 10 && digits.startsWith("90")) {
            digits = digits.substring(2);
        }

        if (digits.startsWith("0")) {
            digits = digits.substring(1);
        }

        if (!digits.matches("^[2-5]\\d{9}$")) {
            throw new IllegalArgumentException(
                    "İşletme telefonunu 10 haneli yaz (örn. 0216 123 45 67).");
        }

        return "+90" + digits;
    }

    // Yalnızca https bağlantılarını kabul et (güvenlik için)
    private static String cleanMapUrl(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }

        String url = raw.trim();

        if (!url.startsWith("https://") || url.length() > 500
                || url.contains(" ")) {
            throw new IllegalArgumentException(
                    "Harita bağlantısı https:// ile başlamalı "
                            + "(Google Haritalar'dan 'Paylaş' ile kopyalayabilirsin).");
        }

        return url;
    }

    // "@benvy.tr" veya "instagram.com/benvy.tr" -> "benvy.tr"
    private static String cleanInstagram(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }

        String name = raw.trim()
                .replaceFirst("^https?://(www\\.)?instagram\\.com/", "")
                .replaceFirst("^@", "")
                .replaceAll("/.*$", "");

        if (!name.matches("^[A-Za-z0-9._]{1,30}$")) {
            throw new IllegalArgumentException(
                    "Instagram kullanıcı adı geçersiz.");
        }

        return name;
    }
}
