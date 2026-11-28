-- V8: İşletmenin müşterisi hakkında tuttuğu özel not
-- (örn. "Kısa kesim sever", "Randevuya hep geç kalır").
-- Bu not yalnızca işletme panelinde görünür, müşteri göremez.
-- Mevcut müşterilere dokunmaz; not boş başlar.

ALTER TABLE customer
    ADD COLUMN admin_note VARCHAR(1000);
