
package randevumonline_api.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import randevumonline_api.entity.Business;
import randevumonline_api.entity.Staff;
import randevumonline_api.repository.BusinessRepository;
import randevumonline_api.repository.StaffRepository;

import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
public class BusinessService {

    private static final java.util.Set<String> RESERVED_SLUGS = java.util.Set.of(
            "admin", "platform-admin", "api", "giris", "basvuru",
            "panel", "yonetim", "assets", "static", "favicon-svg");

    private final BusinessRepository businessRepository;
    private final StaffRepository staffRepository;

    public BusinessService(
            BusinessRepository businessRepository,
            StaffRepository staffRepository) {
        this.businessRepository = businessRepository;
        this.staffRepository = staffRepository;
    }

    @Transactional
    public Business createBusiness(String name, String slug) {
        name = validateName(name);
        slug = validateSlug(slug);

        if (businessRepository.existsBySlug(slug)) {
            throw new IllegalArgumentException(
                    "Bu işletme adresi daha önce alınmış."
            );
        }

        Business business = new Business();
        business.setName(name);
        business.setSlug(slug);

        Business saved = businessRepository.save(business);

        // Her yeni işletme bir varsayılan çalışanla başlar;
        // böylece hemen randevu alabilir. İşletme sonra adını değiştirir.
        Staff staff = new Staff();
        staff.setBusiness(saved);
        staff.setName(name.length() > 100 ? name.substring(0, 100) : name);
        staffRepository.save(staff);

        return saved;
    }

    @Transactional(readOnly = true)
    public Business getBusinessBySlug(String slug) {
        if (slug == null || slug.isBlank()) {
            throw new IllegalArgumentException(
                    "İşletme adresi boş olamaz."
            );
        }

        return businessRepository.findBySlug(
                slug.trim().toLowerCase(Locale.ROOT)
        ).orElseThrow(() ->
                new java.util.NoSuchElementException("İşletme bulunamadı.")
        );
    }

    @Transactional(readOnly = true)
    public List<Business> getAllBusinesses() {
        return businessRepository.findAll();
    }

    @Transactional
    public Business updateBusiness(UUID id, String name, String slug) {
        Business business = findBusinessById(id);

        name = validateName(name);
        slug = validateSlug(slug);

        businessRepository.findBySlug(slug).ifPresent(existing -> {
            if (!existing.getId().equals(id)) {
                throw new IllegalArgumentException(
                        "Bu işletme adresi başka bir işletme tarafından kullanılıyor."
                );
            }
        });

        business.setName(name);
        business.setSlug(slug);

        return businessRepository.save(business);
    }

    
@Transactional
public Business updateBusinessStatus(UUID id, String status) {
    Business business = findBusinessById(id);

    if (status == null
            || (!status.equalsIgnoreCase("ACTIVE")
            && !status.equalsIgnoreCase("SUSPENDED"))) {
        throw new IllegalArgumentException(
                "Durum ACTIVE veya SUSPENDED olmalıdır."
        );
    }

    business.setStatus(status.toUpperCase(Locale.ROOT));

    // Elle yapılan değişiklik: "ödeme yapılmadı" işareti kalkar.
    // (Ödemesi hâlâ gecikmişse sistem bir saat içinde tekrar askıya alır.)
    business.setSuspendedReason(null);

    return businessRepository.save(business);
}


    @Transactional(readOnly = true)
    public Business findBusinessById(UUID id) {
        if (id == null) {
            throw new IllegalArgumentException(
                    "İşletme kimliği gerekli."
            );
        }

        return businessRepository.findById(id)
                .orElseThrow(() ->
                        new java.util.NoSuchElementException(
                                "İşletme bulunamadı."
                        )
                );
    }

    private String validateName(String name) {
        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException(
                    "İşletme adı boş olamaz."
            );
        }

        name = name.trim();

        if (name.length() > 150) {
            throw new IllegalArgumentException(
                    "İşletme adı en fazla 150 karakter olabilir."
            );
        }

        return name;
    }

    private String validateSlug(String slug) {
        if (slug == null || slug.isBlank()) {
            throw new IllegalArgumentException(
                    "İşletme adresi boş olamaz."
            );
        }

        slug = slug.trim().toLowerCase(Locale.ROOT);

        if (slug.length() > 100
                || !slug.matches("[a-z0-9]+(-[a-z0-9]+)*")) {
            throw new IllegalArgumentException(
                    "İşletme adresi yalnızca küçük harf, rakam ve tire içerebilir; en fazla 100 karakter olabilir."
            );
        }

        // Sitenin kendi sayfalarıyla çakışan adresler kullanılamaz
        if (RESERVED_SLUGS.contains(slug)) {
            throw new IllegalArgumentException(
                    "Bu adres sistem tarafından kullanılıyor, başka bir adres seç."
            );
        }

        return slug;
    }
}
