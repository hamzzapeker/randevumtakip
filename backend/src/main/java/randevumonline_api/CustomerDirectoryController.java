package randevumonline_api;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import randevumonline_api.service.AdminAccessService;
import randevumonline_api.service.CustomerDirectoryService;

import java.util.Map;
import java.util.UUID;

// İşletme paneli: Müşteriler sekmesi (yalnızca o işletmenin yöneticisi)
@RestController
@RequestMapping("/api/businesses/{businessId}/customers")
public class CustomerDirectoryController {

    private final CustomerDirectoryService directoryService;
    private final AdminAccessService adminAccess;

    public CustomerDirectoryController(
            CustomerDirectoryService directoryService,
            AdminAccessService adminAccess) {

        this.directoryService = directoryService;
        this.adminAccess = adminAccess;
    }

    // MÜŞTERİ LİSTESİ (?q= ile ad veya telefona göre arama)
    @GetMapping
    public ResponseEntity<?> list(
            @PathVariable UUID businessId,
            @RequestParam(required = false) String q,
            HttpServletRequest httpRequest) {

        ResponseEntity<Map<String, String>> denied =
                adminAccess.check(httpRequest, businessId);

        if (denied != null) {
            return denied;
        }

        return ResponseEntity.ok(directoryService.list(businessId, q));
    }

    // MÜŞTERİ KARTI
    @GetMapping("/{customerId}")
    public ResponseEntity<?> detail(
            @PathVariable UUID businessId,
            @PathVariable UUID customerId,
            HttpServletRequest httpRequest) {

        ResponseEntity<Map<String, String>> denied =
                adminAccess.check(httpRequest, businessId);

        if (denied != null) {
            return denied;
        }

        return ResponseEntity.ok(
                directoryService.detail(businessId, customerId));
    }

    // MÜŞTERİ NOTU KAYDET
    @PutMapping("/{customerId}/note")
    public ResponseEntity<?> updateNote(
            @PathVariable UUID businessId,
            @PathVariable UUID customerId,
            @RequestBody NoteRequest request,
            HttpServletRequest httpRequest) {

        ResponseEntity<Map<String, String>> denied =
                adminAccess.check(httpRequest, businessId);

        if (denied != null) {
            return denied;
        }

        return ResponseEntity.ok(directoryService.updateNote(
                businessId,
                customerId,
                request == null ? null : request.note()));
    }

    public record NoteRequest(String note) {}
}
