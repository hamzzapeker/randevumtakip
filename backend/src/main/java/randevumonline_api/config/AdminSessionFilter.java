package randevumonline_api.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import randevumonline_api.entity.BusinessAdmin;
import randevumonline_api.service.BusinessAdminService;

import java.io.IOException;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Component
public class AdminSessionFilter extends OncePerRequestFilter {
    private final BusinessAdminService businessAdminService;

public AdminSessionFilter(
        BusinessAdminService businessAdminService) {
    this.businessAdminService = businessAdminService;
}

    private static final Pattern APPOINTMENT_LIST =
        Pattern.compile(
            "^/api/businesses/([^/]+)/appointments(?:/by-date)?$"
        );

    private static final Pattern APPOINTMENT_ACTION =
        Pattern.compile(
            "^/api/businesses/([^/]+)/appointments/[^/]+/(cancel|reschedule)$"
        );

    private static final Pattern WORKING_HOURS =
        Pattern.compile(
            "^/api/businesses/([^/]+)/working-hours(?:/([1-7]))?$"
        );

    private static final Pattern TIME_OFFS =
        Pattern.compile(
            "^/api/businesses/([^/]+)/time-offs(?:/[^/]+)?$"
        );

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain)
            throws ServletException, IOException {

        String path = request.getRequestURI();
        String method = request.getMethod();
        // İşletme oluşturma ve BÜTÜN işletmeleri listeleme yalnızca
        // platform yöneticisine açık. (Tek işletme /slug/{slug} ile herkese açık.)
if (("POST".equals(method) || "GET".equals(method))
        && "/api/businesses".equals(path)) {

    HttpSession session = request.getSession(false);

    boolean platformAdminAuthenticated = session != null
        && Boolean.TRUE.equals(
            session.getAttribute("platformAdminLoggedIn")
        );

    if (!platformAdminAuthenticated) {
        sendError(
            response,
            HttpServletResponse.SC_FORBIDDEN,
            "Bu işlem için platform yöneticisi yetkisi gerekli."
        );
        return;
    }
}

// İşletme düzenleme ve durum değiştirme yalnızca platform yöneticisine açık.
boolean platformAdminBusinessAction =
        ("PUT".equals(method)
                && path.matches("^/api/businesses/[^/]+$"))
        || ("PATCH".equals(method)
                && path.matches("^/api/businesses/[^/]+/status$"));

if (platformAdminBusinessAction) {
    HttpSession session = request.getSession(false);

    boolean platformAdminAuthenticated = session != null
            && Boolean.TRUE.equals(
                    session.getAttribute("platformAdminLoggedIn")
            );

    if (!platformAdminAuthenticated) {
        sendError(
                response,
                HttpServletResponse.SC_FORBIDDEN,
                "Bu işlem için platform yöneticisi yetkisi gerekli."
        );
        return;
    }
}
        

        // Randevu işlemleri
        Matcher listMatcher = APPOINTMENT_LIST.matcher(path);
        Matcher actionMatcher = APPOINTMENT_ACTION.matcher(path);

        boolean listAppointments =
            "GET".equals(method) && listMatcher.matches();

        boolean changeAppointment =
            ("PATCH".equals(method) || "DELETE".equals(method))
            && actionMatcher.matches();

        // Hizmet yönetimi işlemleri
        // /services/active herkese açık kalır.
        boolean serviceMethodRequiresAuth =
            ("GET".equals(method)
                && path.matches(
                    "^/api/businesses/[^/]+/services$"
                ))
            || ("POST".equals(method)
                && path.matches(
                    "^/api/businesses/[^/]+/services$"
                ))
            || ("PUT".equals(method)
                && path.matches(
                    "^/api/businesses/[^/]+/services/[^/]+$"
                ))
            || ("PATCH".equals(method)
                && path.matches(
                    "^/api/businesses/[^/]+/services/[^/]+/(deactivate|reactivate)$"
                ));

        // Çalışma saatleri işlemleri
        Matcher workingHoursMatcher =
            WORKING_HOURS.matcher(path);

        boolean workingHoursRequiresAuth =
            workingHoursMatcher.matches()
            && (
                "GET".equals(method)
                || (
                    "PUT".equals(method)
                    && workingHoursMatcher.group(2) != null
                )
            );

        // Kapalı zaman işlemleri (listele, ekle, sil) yönetici girişi ister.
        boolean timeOffRequiresAuth =
            TIME_OFFS.matcher(path).matches();

        if (listAppointments
                || changeAppointment
                || serviceMethodRequiresAuth
                || workingHoursRequiresAuth
                || timeOffRequiresAuth) {

            HttpSession session = request.getSession(false);

            boolean authenticated = session != null
                && Boolean.TRUE.equals(
                    session.getAttribute("adminLoggedIn")
                );

            if (!authenticated) {
                sendError(
                    response,
                    HttpServletResponse.SC_UNAUTHORIZED,
                    "Bu işlem için yönetici girişi gerekli."
                );
                return;
            }

            Object adminUserId =
    session.getAttribute("adminUserId");

if (!(adminUserId instanceof UUID)
        || businessAdminService
            .findActiveById((UUID) adminUserId)
            .isEmpty()) {

    try {
    session.invalidate();
} catch (IllegalStateException ignored) {
    // Oturum zaten geçersiz kılınmışsa işlem yapma.
}

sendError(
    response,
    HttpServletResponse.SC_UNAUTHORIZED,
    "Yönetici hesabı aktif değil. Lütfen tekrar giriş yapın."
);
    return;
}

            String requestedBusinessId;

            if (listAppointments) {
                requestedBusinessId = listMatcher.group(1);
            } else if (changeAppointment) {
                requestedBusinessId = actionMatcher.group(1);
            } else if (workingHoursRequiresAuth) {
                requestedBusinessId = workingHoursMatcher.group(1);
            } else {
                Matcher businessMatcher = Pattern.compile(
                    "^/api/businesses/([^/]+)/"
                ).matcher(path);

                if (!businessMatcher.find()) {
                    sendError(
                        response,
                        HttpServletResponse.SC_BAD_REQUEST,
                        "İşletme ID geçersiz."
                    );
                    return;
                }

                requestedBusinessId = businessMatcher.group(1);
            }

            Object sessionBusinessId =
                session.getAttribute("adminBusinessId");

            boolean sameBusiness = false;

            try {
                UUID requestedId =
                    UUID.fromString(requestedBusinessId);

                sameBusiness =
                    sessionBusinessId instanceof UUID
                    && requestedId.equals(sessionBusinessId);

            } catch (IllegalArgumentException exception) {
                sameBusiness = false;
            }

            if (!sameBusiness) {
                sendError(
                    response,
                    HttpServletResponse.SC_FORBIDDEN,
                    "Bu işletme üzerinde işlem yapma yetkiniz yok."
                );
                return;
            }
        }

        filterChain.doFilter(request, response);
    }

    private void sendError(
            HttpServletResponse response,
            int status,
            String message) throws IOException {

        response.setStatus(status);
        response.setContentType("application/json;charset=UTF-8");
        response.getWriter().write(
            "{\"message\":\"" + message + "\"}"
        );
    }
}