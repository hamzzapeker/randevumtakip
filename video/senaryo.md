# Kullanım videosu – senaryo

**Hedef kitle:** RandevumTakip kullanan işletme sahipleri.

**Demo işletme:** Serenza Saç Atölyesi (`video/demo-veri.sql`). Kurgu bir işletmedir; telefonlar yalnızca 0555 ile başlar.

**Seslendirme:** işletme sahibinin kendi sesiyle, sahne sahne. Okunacak metin `seslendirme-metni.md` dosyasındadır.

**Ekran:**
- Masaüstü sahneleri 1920×1080 kaydedilir.
- Müşteri sahnesi 390×844 kaydedilir ve 1920×1080 tuvalde bir telefon çerçevesinin ortasına yerleştirilir.

**Kayıt sırasında yapılan görsel düzenlemeler** (yalnızca kayıt tarayıcısında; uygulama koduna dokunulmaz):
- Görünür imleç ve tıklama halkası eklenir.
- Genel bakıştaki yerel adres (`localhost:5173/…`) ekranda `randevumtakip.com/serenza-atolyesi` olarak gösterilir.
- İşletme ayarlarındaki "Test modu" uyarı şeridi gizlenir. Bu şerit, yerel kurulumda SMS'lerin gerçekten gönderilmediğini söyler.

> **Not:** Müşteri akışı uygulamadaki gerçek sırayla gösterilir: önce telefon doğrulaması, ardından hizmet, çalışan, gün/saat ve onay.

---

## Sahne 1 – Açılış (~8 sn)

**Ekranda:** başlık kartı. Koyu yeşil zemin üzerinde "RandevumTakip" ve "İşletmeler için kullanım rehberi" yazar. Altında demo işletmenin adı küçük harflerle görünür.

**Tıklama:** yok.

**Ekran başlığı:** *RandevumTakip – Kullanım rehberi*

**Seslendirme:** Merhaba. Bu videoda randevu sisteminizi birlikte kullanacağız. Önce müşterinizin gözünden, sonra kendi panelinizden bakalım.

## Sahne 2 – Müşteri gözünden (~30 sn)

**Ekranda:** telefon çerçevesi içinde müşteri sayfası (`/serenza-atolyesi`).

**Tıklamalar:**
1. Cep numarası kutusuna `555 010 00 11` yazılır, sonra "Doğrulama kodu gönder" düğmesine basılır.
2. 6 haneli kod yazılır; kod tamamlanınca sayfa kendiliğinden ilerler.
3. "Sana nasıl hitap edelim?" ekranında `Leyla Tan` yazılır, "Devam et" düğmesine basılır.
4. Menüden "Randevu al" seçilir.
5. "Fön" hizmeti seçilir. "Kimden almak istersin?" sorusunda "Fark etmez" seçilir, sonra "Devam et" düğmesine basılır.
6. Gün şeridinden yarın seçilir ve boş bir saate dokunulur; özet penceresi açılır.
7. Özet penceresinde "Onayla" düğmesine basılır. "Randevun oluşturuldu" ekranı görünür.
8. "Randevularımı gör" seçilir. Yaklaşan randevu ve "Randevuyu iptal et" düğmesi gösterilir; iptal edilmez.

**Ekran başlığı:** *Müşteriniz randevuyu böyle alır*

**Seslendirme:** Müşteriniz size özel sayfayı telefonundan açar, numarasına gelen kodla girer. Hizmeti, çalışanı ve boş bir saati seçip onaylar, o kadar. Sonra randevusunu buradan görebilir, gerekirse iptal de edebilir.

## Sahne 3 – Panele giriş (~10 sn)

**Ekranda:** "İşletme paneli" giriş ekranı.

**Tıklamalar:**
1. Kullanıcı adı kutusu temizlenir ve `serenza.demo` harf harf yazılır.
2. Şifre yazılır; ekranda nokta olarak görünür.
3. "Giriş yap" düğmesine basılır.

**Ekran başlığı:** *İşletme paneline giriş*

**Seslendirme:** Siz de kendi panelinize kullanıcı adınız ve şifrenizle girersiniz.

## Sahne 4 – Genel bakış (~15 sn)

**Ekranda:** Genel bakış ekranı. Görünenler:
- müşteri sayfası bağlantısı
- kartlar: Bugün, Bugünkü tahmini kazanç, Önümüzdeki 7 gün, Aktif hizmet
- bugünün randevu listesi ve "Sıradaki günler"

**Tıklamalar:**
1. İmleç kartların üzerinde sırayla gezinir.
2. "Bağlantıyı kopyala" düğmesine basılır.
3. Bugünün listesi gösterilir.

**Ekran başlığı:** *Genel bakış*

**Seslendirme:** İlk ekranda bugünün randevularını, tahmini kazancınızı ve önümüzdeki günleri görürsünüz. Müşteri sayfanızın bağlantısını da buradan kopyalayıp paylaşabilirsiniz.

## Sahne 5 – Randevular (~35 sn)

**Ekranda:** Randevular sekmesi.

**Tıklamalar:**
1. Sırayla "Günlük", "Takvim" (çalışan sütunları) ve "Liste" görünümleri açılır.
2. "+ Randevu ekle" düğmesine basılır ve form doldurulur:
   - Ad Soyad: `Murat Er`
   - Cep telefonu: `0555 010 00 12`
   - Hizmet: Kesim ve fön
   - Tarih: yarın
   - Çalışan: Fark etmez
   - Saat: boş bir saat seçilir
3. "Randevuyu kaydet" düğmesine basılır.
4. Listede bir randevunun "Ertele" düğmesine basılır, yeni saat seçilir ve "Yeni saati kaydet" düğmesine basılır.
5. Başka bir randevunun "İptal" düğmesine basılır. Pencerede "Bu saat yeniden müşterilere açılacak." yazar; "Evet, iptal et" düğmesine basılır.

**Ekran başlığı:** *Randevular: görüntüle, ekle, ertele, iptal et*

**Seslendirme:** Randevularınızı günlük, takvim ya da liste olarak görebilirsiniz. Telefonla arayan bir müşteriniz için randevuyu buradan siz eklersiniz. Bir randevuyu başka saate erteleyebilir ya da iptal edebilirsiniz; boşalan saat yeniden müşterilere açılır.

## Sahne 6 – Müşteriler (~15 sn)

**Ekranda:** müşteri listesi. Sütunlar: Müşteri, Gelme, Son geliş, Sıradaki randevu.

**Tıklamalar:**
1. Sıralama "En çok gelen" yapılır.
2. "Zeynep Arslan" satırına tıklanır. Müşteri kartı açılır; kartta şunlar görünür:
   - gelme ve iptal sayısı, toplam tutar
   - "Notun – yalnızca sen görürsün" alanı
   - randevu geçmişi
3. Kart × ile kapatılır.

**Ekran başlığı:** *Müşteriler ve müşteri kartı*

**Seslendirme:** Müşteriler bölümünde kimin kaç kez geldiğini ve sıradaki randevusunu görürsünüz. Bir müşteriye tıklayınca geçmişi ve yalnızca sizin gördüğünüz notunuz açılır.

## Sahne 7 – Hizmetler (~22 sn)

**Ekranda:** "Yeni hizmet ekle" formu ve hizmet listesi.

**Tıklamalar:**
1. Form doldurulur:
   - Hizmet adı: `Saç bakım maskesi`
   - Açıklama: `Nem ve parlaklık bakımı`
   - Süre: `30`
   - Fiyat: `600`
2. "Hizmeti ekle" düğmesine basılır; yeni hizmet listede görünür.
3. "Fön" satırında "Düzenle" seçilir, fiyat `450` yapılır ve "Değişiklikleri kaydet" düğmesine basılır.
4. İmleç "Pasife al" düğmesinin üzerinde durur; düğmeye basılmaz.

**Ekran başlığı:** *Hizmet ekleme ve düzenleme*

**Seslendirme:** Hizmetlerinizi süresi ve fiyatıyla eklersiniz. Fiyat ya da süre değişirse "Düzenle"ye basıp güncellemeniz yeterli. Bir hizmeti bir süre vermeyecekseniz "Pasife al"ı seçin, müşteri sayfasından kalkar.

## Sahne 8 – Personel, program ve izinler (~20 sn)

**Ekranda:** üç çalışan kartı; her kartta verdiği hizmetler yazılıdır.

**Tıklamalar:**
1. "Mert Yalçın" kartında "Program ve izinler" açılır. Haftalık program ve yaklaşan izin görünür.
2. Yeni izin eklenir:
   - Tarih: iki hafta sonrası
   - Tüm gün
   - Açıklama: `Doktor randevusu`
3. "+ İzin ekle" düğmesine basılır, ardından pencere kapatılır.

**Ekran başlığı:** *Personel, program ve izinler*

**Seslendirme:** Her çalışanınızın hangi hizmetleri verdiğini, haftalık programını ve izinlerini burada ayarlarsınız. İzinli olduğu gün o kişi için müşterilere saat açılmaz.

## Sahne 9 – Çalışma saatleri ve kapalı zamanlar (~20 sn)

**Ekranda:** önce Çalışma saatleri, sonra Kapalı zamanlar.

**Tıklamalar:**
1. Çalışma saatlerinde günlere göre açılış ve kapanış saatleri gösterilir. Pazar günü "Kapalı" olarak işaretlidir.
2. "Kapalı zamanlar" sekmesine geçilir. Ay takvimi görünür.
3. Bir bayram günü eklenir:
   - Tarih: bayram günü
   - "Tüm gün kapalı" işaretlenir
   - Açıklama: `Bayram tatili`
4. "Kapalı zamanı ekle" düğmesine basılır; gün listede görünür.

**Ekran başlığı:** *Çalışma saatleri ve tatil günleri*

**Seslendirme:** Çalışma saatlerinde her gün için açılış ve kapanış saatinizi belirlersiniz. Bayram tatili gibi kapalı olacağınız günleri de buradan eklersiniz; o gün kimse randevu alamaz.

## Sahne 10 – İşletme ayarları (~25 sn)

**Ekranda:** İşletme ayarları.

**Tıklamalar:**
1. "Randevu kuralları" kartına gelinir. "Müşteri online iptali" seçeneği gösterilir; şu an "Randevudan en geç 6 saat önce" seçilidir.
2. "Bildirimler" kartında müşteriye giden mesaj anahtarları ve hatırlatma zamanı gösterilir.
3. "SMS geçmişi"nde "Göster" düğmesine basılır; gönderilen onay ve hatırlatma mesajları listelenir.
4. "Bu cihazda bildirim al" kartı ve "Bildirimleri aç" düğmesi gösterilir. Düğmeye basılmaz, çünkü demoda bildirim altyapısı kapalıdır.

**Ekran başlığı:** *İşletme ayarları ve bildirimler*

**Seslendirme:** Ayarlarda müşterinin randevusunu en geç ne zamana kadar iptal edebileceğini seçersiniz. Müşterinize hangi mesajların gideceğini belirler, gönderilenleri mesaj geçmişinde görürsünüz. "Bu cihazda bildirim al"ı açarsanız yeni randevular telefonunuza da bildirim olarak gelir.

## Sahne 11 – Kapanış (~8 sn)

**Ekranda:** kapanış kartı. "Bilgi ve kurulum için:" başlığının altında iletişim satırı yer alır. Bu satır şimdilik `[iletişim bilgisi]` yer tutucusudur ve `montaj/ayarlar.mjs` içinden değiştirilir.

**Tıklama:** yok.

**Ekran başlığı:** *Bilgi ve kurulum için*

**Seslendirme:** Hepsi bu kadar. Kurulum ya da sorularınız için ekrandaki bilgilerden bize ulaşabilirsiniz.
