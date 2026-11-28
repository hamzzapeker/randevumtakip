package randevumonline_api.service;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;

import java.util.Map;
import java.util.UUID;

// İşletme paneli istekleri için ortak yetki kontrolü.
// Kullanım: denied = adminAccess.check(request, businessId);
//           if (denied != null) return denied;
@Service
public class AdminAccessService {

    private final BusinessAdminService businessAdminService;

    public AdminAccessService(BusinessAdminService businessAdminService) {
        this.businessAdminService = businessAdminService;
    }

    // Sorun yoksa null; giriş yoksa 401, başka işletmeyse 403 döner
    public ResponseEntity<Map<String, String>> check(
            HttpServletRequest httpRequest,
            UUID businessId) {

        HttpSession session = httpRequest.getSession(false);

        boolean loggedIn = session != null
                && Boolean.TRUE.equals(
                        session.getAttribute("adminLoggedIn"));

        if (!loggedIn) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of(
                            "error", "Bu işlem için yönetici girişi gerekli."));
        }

        Object adminUserId = session.getAttribute("adminUserId");

        if (!(adminUserId instanceof UUID id)
                || businessAdminService.findActiveById(id).isEmpty()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of(
                            "error",
                            "Yönetici hesabı aktif değil. Lütfen tekrar giriş yapın."));
        }

        if (businessId == null
                || !businessId.equals(session.getAttribute("adminBusinessId"))) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("error", "Bu işletme için yetkin yok."));
        }

        return null;
    }
}
