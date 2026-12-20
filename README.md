# Optik Okuma

Telefonla optik cevap formu okuyup puanlayan, tarayıcıda çalışan ücretsiz uygulama.

- **Uygulama:** https://alierendemir.github.io/optik-okuma/
- **Cevap formları:** `optik-cevap-formu.pdf` (20 soru, büyük yuvarlaklar) ve `optik-cevap-formu-50.pdf` (50 soru). İkisi de A4, A–E, öğrenci numarası ve A/B kitapçığı alanlı. Sınav adı, kurum ve tarih basılı form uygulamanın içinden yazdırılabilir.

## Özellikler
- Telefon kamerasıyla ya da galeriden toplu okuma
- Canlı kamerada köşe rehberi: dört köşe bulunup görüntü sabitlenince kâğıt kendiliğinden okunur
- 20 ve 50 soruluk iki form, form türünü kendisi tanır
- Köşe işaretleriyle perspektif düzeltme, kâğıt kıvrımına karşı ince hizalama
- Çift işaret, silinti ve açık işaretleri ayırt edip kontrol için gösterme
- Cevap anahtarı (A/B kitapçığı), yanlış cezası, öğrenci listesiyle eşleştirme
- Excel için CSV çıktısı ve madde analizi (doğru oranı, ayırt edicilik)
- Okuma hassasiyeti ayarı, listede olmayan öğrenci için elle ad girme, sıralama
- Görüntüler cihazdan çıkmaz, sınavlar ve sonuçlar tarayıcıda saklanır, JSON yedeği alınabilir

## Dosyalar
- `omr.js`: okuma çekirdeği (form düzenleri `LAYOUTS` burada tanımlı)
- `form.js`: sınava özel formu SVG olarak çizer
- `araclar/make_form.py`: formu düzenden üretir (`python3 make_form.py layout.json form.pdf`)
- `araclar/gen_tests.py`, `run_test.js`: sentetik fotoğraflarla doğruluk testi

## Teşekkür
Sınava özel form basma, 50 soruluk form, canlı kamerada sabitlenince çekim ve hassasiyet ayarı fikirleri [LazyOMR](https://github.com/Dilshan-H/LazyOMR) (MIT lisansı, © 2026 Dilshan-H) projesinden esinlendi. Kod bu projede yeniden yazıldı, LazyOMR'dan kod alınmadı.

Geliştiren: Ali Eren Demir
