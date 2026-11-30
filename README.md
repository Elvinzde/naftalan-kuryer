# Naftalan Kuryer — Git-based auto-deploy

Bu repozitoriya iki panelin statik demo kodudur.

- `site/` — yayımlanan sayt kodu
- `site/` → müştəri paneli
- `site/kuryer/` → İlkinin paneli
- `site/venues-data.js` → market, restoran, aptek və digər obyektlər
- `netlify.toml` → Netlify-nin avtomatik yerləşdirmə ayarları

## Netlify ilə bir dəfəlik quruluş
1. Bu kodları yeni GitHub repozitoriyasının `main` branch-ına əlavə edin.
2. Netlify-də **Add new project > Import an existing project** seçin.
3. GitHub repozitoriyasını seçin.
4. Build command: **boş**; publish directory: **site**; branch: **main**.
5. Deploy edin. Sonrakı hər `main` yeniləməsi avtomatik yayımlanır.

## Bundan sonrakı dəyişikliklər
`site/app.js`, `site/styles.css`, `site/venues-data.js` və lazım olan digər
faylları GitHub üzərində dəyişdirin və commit edin. Netlify özü deploy edir;
ZIP yükləmək lazım deyil.

## Hazırkı məhdudiyyətlər
Bu hələ front-end demodur: sifarişlər localStorage-da, yəni eyni brauzerdə
saxlanılır. Ayrı telefonlarda sinxronlaşma, təhlükəsiz giriş və real sifariş
çatdırılması üçün backend, verilənlər bazası və autentifikasiya tələb olunur.
Kuryer linki hələ şifrəli deyil. Həqiqi qonaq və müştəri məlumatları ilə
istifadə etməyin.
