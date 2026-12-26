# MasaBaşı — Canlı Ortak Çalışma Odası (Gerçek Zamanlı)

## Arkadaşlarınla Birbirinizi Anında Görmek İçin (Ücretsiz, 1 Dakika)
Önceki sürümde veriler sadece her kullanıcının kendi tarayıcısında (`localStorage`) tutuluyordu. Bu sürümde **Firebase Realtime Database** entegredir; biri masaya oturduğunda, kalktığında veya oda kurduğunda **herkesin ekranında saniyesinde güncellenir**.

### Kurulum Adımları:
1. [Firebase Console](https://console.firebase.google.com/) adresine girip ücretsiz bir proje oluştur.
2. Sol menüden **Build → Realtime Database → Create Database** de.
3. Konum seç, güvenlik kuralı olarak **Start in test mode** seçip **Enable** de.
4. Ekranda çıkan **`https://...firebasedatabase.app`** şeklindeki linki kopyala.
5. GitHub'daki **`app.js`** dosyasını düzenle, en üstteki `const FIREBASE_DB_URL = "";` kısmına o linki yapıştır ve **Commit changes** de.
