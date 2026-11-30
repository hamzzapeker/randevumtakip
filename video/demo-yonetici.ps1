# Demo işletmesi (Serenza Saç Atölyesi) için yönetici hesabı oluşturur ya da
# şifresini günceller.
#
# Şifre HİÇBİR DOSYAYA yazılmaz: DEMO_ADMIN_PASSWORD ortam değişkeninden okunur,
# uygulamanın kendi BCrypt kütüphanesiyle (spring-security-crypto) şifrelenir,
# veritabanına yalnızca özeti (hash) yazılır.
#
# Kullanım (geliştirme veritabanı):
#   $env:DEMO_ADMIN_PASSWORD = '<şifre>'   # oturuma özel, dosyaya yazmayın
#   .\video\demo-yonetici.ps1
#
# Veritabanı şifresi DB_PASSWORD ortam değişkeninden okunur.

$ErrorActionPreference = 'Stop'

$username   = 'serenza.demo'
$businessId = 'de300000-0000-4000-8000-000000000001'

if ([string]::IsNullOrWhiteSpace($env:DEMO_ADMIN_PASSWORD)) {
    throw 'DEMO_ADMIN_PASSWORD ortam değişkeni tanımlı değil.'
}
if ([string]::IsNullOrWhiteSpace($env:DB_PASSWORD)) {
    throw 'DB_PASSWORD ortam değişkeni tanımlı değil.'
}

# BCrypt: uygulamanın kullandığı kütüphane, Maven önbelleğinden
$m2 = Join-Path $env:USERPROFILE '.m2\repository\org\springframework'
$jars = @(
    (Get-ChildItem (Join-Path $m2 'security\spring-security-crypto') -Recurse -Filter 'spring-security-crypto-*.jar' |
        Where-Object { $_.Name -notmatch 'sources|javadoc' } | Select-Object -First 1).FullName,
    (Get-ChildItem (Join-Path $m2 'spring-core') -Recurse -Filter 'spring-core-*.jar' |
        Where-Object { $_.Name -notmatch 'sources|javadoc' } | Select-Object -First 1).FullName,
    (Get-ChildItem (Join-Path $env:USERPROFILE '.m2\repository\commons-logging\commons-logging') -Recurse -Filter 'commons-logging-*.jar' |
        Where-Object { $_.Name -notmatch 'sources|javadoc' } | Sort-Object Name -Descending | Select-Object -First 1).FullName
)

$work = Join-Path ([IO.Path]::GetTempPath()) ('demo-yonetici-' + [guid]::NewGuid())
New-Item -ItemType Directory -Path $work | Out-Null

try {
    # Şifre Java'ya da ortam değişkeniyle geçer, komut satırında görünmez
    Set-Content -Path (Join-Path $work 'Hash.java') -Encoding ascii -Value @'
public class Hash {
    public static void main(String[] args) {
        String raw = System.getenv("DEMO_ADMIN_PASSWORD");
        System.out.print(new org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder().encode(raw));
    }
}
'@
    $hash = & java -cp ($jars -join ';') (Join-Path $work 'Hash.java')

    if ($LASTEXITCODE -ne 0 -or $hash -notmatch '^\$2[aby]\$') {
        throw 'Şifre özeti üretilemedi.'
    }

    $sql = @"
INSERT INTO business_admin (id, business_id, username, password_hash, active, created_at)
VALUES (gen_random_uuid(), '$businessId', '$username', :'hash', TRUE, now())
ON CONFLICT (username) DO UPDATE
    SET password_hash = EXCLUDED.password_hash,
        business_id   = EXCLUDED.business_id,
        active        = TRUE;
SELECT username, active, business_id FROM business_admin WHERE username = '$username';
"@
    Set-Content -Path (Join-Path $work 'admin.sql') -Encoding utf8 -Value $sql

    $env:PGPASSWORD = $env:DB_PASSWORD
    & 'C:\Program Files\PostgreSQL\18\bin\psql.exe' -h localhost -U postgres -d randevumonline `
        -v ON_ERROR_STOP=1 -v "hash=$hash" -q -f (Join-Path $work 'admin.sql')
}
finally {
    Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
    Remove-Item -Recurse -Force $work -ErrorAction SilentlyContinue
}
