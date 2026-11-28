package randevumonline_api.pwa;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import randevumonline_api.entity.Business;
import randevumonline_api.repository.BusinessRepository;

import java.awt.Color;
import java.io.IOException;
import java.time.Duration;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

// Müşteri sayfasının telefona "uygulama" olarak eklenebilmesi (PWA).
// Her işletme kendi adı ve baş harfleriyle ana ekrana eklenir:
//   /api/public/app/{slug}/manifest      -> uygulama kimliği
//   /api/public/app/{slug}/icon/{boyut}  -> baş harfli simge
// Herkese açıktır; yalnızca işletme adı gibi zaten açık bilgiler kullanılır.
@RestController
public class BusinessAppController {

    private static final Set<Integer> SIZES = Set.of(180, 192, 512);

    // Ana ekranda işletmeler birbirinden ayrılsın diye birkaç renk
    private static final Color[] COLORS = {
            new Color(0x0e7c66),
            new Color(0x152420),
            new Color(0x1f5fbf),
            new Color(0x9d2f6b),
            new Color(0xb45309),
            new Color(0x5b3fa8),
    };

    private final BusinessRepository businessRepository;
    private final Map<String, byte[]> iconCache = new ConcurrentHashMap<>();

    @Value("${app.public-base-url:http://localhost:5173}")
    private String publicBaseUrl;

    public BusinessAppController(BusinessRepository businessRepository) {
        this.businessRepository = businessRepository;
    }

    @GetMapping("/api/public/app/{slug}/manifest")
    public ResponseEntity<String> manifest(@PathVariable String slug) {
        Business business = find(slug);

        if (business == null) {
            return ResponseEntity.notFound().build();
        }

        String base = baseUrl();
        String page = base + "/" + business.getSlug();
        String api = apiBase(business.getSlug());

        String name = business.getName();
        String shortName = name.length() > 12 ? name.substring(0, 12).trim() : name;

        String json = "{"
                + "\"name\":" + json(name) + ","
                + "\"short_name\":" + json(shortName) + ","
                + "\"description\":" + json(name + " online randevu") + ","
                + "\"lang\":\"tr\","
                + "\"id\":" + json(page) + ","
                + "\"start_url\":" + json(page) + ","
                + "\"scope\":" + json(page) + ","
                + "\"display\":\"standalone\","
                + "\"orientation\":\"portrait\","
                + "\"background_color\":\"#ffffff\","
                + "\"theme_color\":\"#ffffff\","
                + "\"icons\":["
                + "{\"src\":" + json(api + "/icon/192") + ",\"sizes\":\"192x192\",\"type\":\"image/png\",\"purpose\":\"any\"},"
                + "{\"src\":" + json(api + "/icon/512") + ",\"sizes\":\"512x512\",\"type\":\"image/png\",\"purpose\":\"any\"},"
                + "{\"src\":" + json(api + "/icon/512?maskable=true") + ",\"sizes\":\"512x512\",\"type\":\"image/png\",\"purpose\":\"maskable\"}"
                + "]}";

        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("application/manifest+json"))
                .cacheControl(CacheControl.maxAge(Duration.ofHours(1)))
                .body(json);
    }

    @GetMapping("/api/public/app/{slug}/icon/{size}")
    public ResponseEntity<byte[]> icon(
            @PathVariable String slug,
            @PathVariable int size,
            @RequestParam(defaultValue = "false") boolean maskable) throws IOException {

        if (!SIZES.contains(size)) {
            return ResponseEntity.badRequest().build();
        }

        Business business = find(slug);

        if (business == null) {
            return ResponseEntity.notFound().build();
        }

        String initials = InitialsIcon.initials(business.getName());
        Color color = COLORS[Math.floorMod(business.getSlug().hashCode(), COLORS.length)];

        String key = business.getSlug() + "|" + initials + "|" + size + "|" + maskable;
        byte[] png = iconCache.get(key);

        if (png == null) {
            png = InitialsIcon.draw(initials, color, size, maskable);

            // Bellek şişmesin
            if (iconCache.size() > 2000) {
                iconCache.clear();
            }

            iconCache.put(key, png);
        }

        return ResponseEntity.ok()
                .contentType(MediaType.IMAGE_PNG)
                .cacheControl(CacheControl.maxAge(Duration.ofDays(1)))
                .body(png);
    }

    // -----------------------------------------------------------------

    private Business find(String slug) {
        if (slug == null || !slug.matches("[a-z0-9]+(-[a-z0-9]+)*") || slug.length() > 100) {
            return null;
        }

        return businessRepository.findBySlug(slug).orElse(null);
    }

    private String baseUrl() {
        String base = publicBaseUrl.trim();
        return base.endsWith("/") ? base.substring(0, base.length() - 1) : base;
    }

    // Simge adresleri: API sunucusunun kendisi (bu isteği karşılayan adres)
    private static String apiBase(String slug) {
        return org.springframework.web.servlet.support.ServletUriComponentsBuilder
                .fromCurrentContextPath()
                .path("/api/public/app/" + slug)
                .toUriString();
    }

    private static String json(String value) {
        StringBuilder out = new StringBuilder("\"");

        for (char ch : value.toCharArray()) {
            switch (ch) {
                case '"' -> out.append("\\\"");
                case '\\' -> out.append("\\\\");
                default -> {
                    if (ch < 0x20) {
                        out.append(String.format("\\u%04x", (int) ch));
                    } else {
                        out.append(ch);
                    }
                }
            }
        }

        return out.append('"').toString();
    }
}
