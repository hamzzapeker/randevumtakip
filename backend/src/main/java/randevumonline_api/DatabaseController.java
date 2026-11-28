
package randevumonline_api;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
public class DatabaseController {

    private final JdbcTemplate jdbcTemplate;

    public DatabaseController(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping("/api/database-check")
    public Map<String, String> checkDatabase() {
        String database = jdbcTemplate.queryForObject(
            "SELECT current_database()",
            String.class
        );

        // Sağlık kontrolü: veritabanının adı dışarıya söylenmez
        return Map.of(
            "status", database != null ? "CONNECTED" : "UNKNOWN"
        );
    }
}
