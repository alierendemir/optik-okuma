# Optik Okuma

Telefonla optik cevap formu okuyup puanlayan, tarayıcıda çalışan ücretsiz uygulama.

- **Uygulama:** https://alierendemir.github.io/optik-okuma/
- **Cevap formu:** `optik-cevap-formu.pdf` (A4, 20 soru, A–E, öğrenci numarası ve A/B kitapçığı)

## Özellikler
- Telefon kamerasıyla ya da galeriden toplu okuma, canlı kamera modu
- Köşe işaretleriyle perspektif düzeltme, kâğıt kıvrımına karşı ince hizalama
- Çift işaret, silinti ve açık işaretleri ayırt edip kontrol için gösterme
- Cevap anahtarı (A/B kitapçığı), yanlış cezası, öğrenci listesiyle eşleştirme
- Excel için CSV çıktısı ve madde analizi (doğru oranı, ayırt edicilik)
- Görüntüler cihazdan çıkmaz, sınavlar ve sonuçlar tarayıcıda saklanır

## Dosyalar
- `omr.js`: okuma çekirdeği (form düzeni `LAYOUT` burada tanımlı)
- `araclar/make_form.py`: formu düzenden üretir (`python3 make_form.py layout.json form.pdf`)
- `araclar/gen_tests.py`, `run_test.js`: sentetik fotoğraflarla doğruluk testi

Geliştiren: Ali Eren Demir
