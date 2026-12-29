# PraktIQ

Peşələri brauzerdə risksiz sınamaq üçün tədris platforması. Bir ana səhifə, dörd hazır layihə. Quraşdırma lazım deyil: sayt adi HTML, CSS və JavaScript-dir.

🥈 **«İdeaton – İdeyadan məşğulluğa» layihəsinin Bakı finalında II yer** (dekabr 2026, 11 komanda arasında). Komanda: **PheoNex**, Xəzər Universiteti. Təşkilatçı: Dövlət Məşğulluq Agentliyi.

**Sayt:** https://praktiq-az.vercel.app

Telefonla açmaq üçün kodu skan edin:

<img src="qr/praktiq-qr.png" width="220" alt="QR-kod: https://praktiq-az.vercel.app">

Çap üçün A4 vərəqi: https://praktiq-az.vercel.app/qr/

## Hansı layihə hansı qovluqdadır

| Layihə | GitHub qovluğu | 2 dəqiqəyə nəyi sınamalı |
|---|---|---|
| **Stomatologiya** | [member-1-ar-clinic](member-1-ar-clinic/) | 3D modeldə dişə toxunun, sonra «Tam məşqə başla» düyməsini basın |
| **CNC dəzgahı** (CNC Operator Lab) | [member-2-praktiq](member-2-praktiq/) | «Dəzgah sahəsi»ni açın, iki təhlükəsizlik sualına cavab verin, sonra «Evə qaytar» → «AUTO» → «Başlat» düymələrini basın |
| **Elektronika** (ElektroLab) | [member-3-ar-electronics](member-3-ar-electronics/) | 10 laboratoriyadan birini açın və dövrəni yoxlayın |
| **Avtoservis** | [member-4-vr-car-service](member-4-vr-car-service/) | Qarajda birinci addımı keçin; VR dəstəyi olan cihazda VR rejimini açın |

Hər qovluqda giriş faylı `index.html`-dir. Ana səhifə kökdəki [index.html](index.html) faylıdır.

Dil: ana səhifə, Stomatologiya və Avtoservis azərbaycanca və rusca, CNC dəzgahı ilə Elektronika yalnız azərbaycancadır.

## Komanda

| Kim | Nəyə cavabdeh olub |
|---|---|
| **Hüseyn Həsənov**, komanda lideri | Avtoservis modulu, bütün modulların bir platformada birləşdirilməsi |
| **Aygül İbrahimova** | CNC dəzgahı |
| **Məryəm Süleymanova** | Stomatologiya |
| **Kamran Məmmədov** | Elektronika (ElektroLab) |

Avtoservis, Stomatologiya, ümumi nüvə və ana səhifə süni intellektin (Claude) köməyi ilə hazırlanıb. Modullar repozitoriyaya bir hesabdan yüklənib, ona görə commit tarixçəsi kimin nə etdiyini göstərmir.

## Öz kompüterinizdə işə salmaq

`index.html` faylını iki kliklə açmayın: 3D səhnələr və kamera yalnız server üzərindən işləyir. Lokal server açın:

```bash
git clone https://github.com/Lamakaka2007/peche-sim-hub.git
cd peche-sim-hub
python -m http.server 8000
```

Sonra brauzerdə `http://localhost:8000` ünvanını açın. Node.js varsa, `npx serve .` də olar.

İnternet lazımdır: Three.js, A-Frame və şriftlər CDN-dən yüklənir. Telefonda kamera və VR yalnız HTTPS ünvanında işləyir.

## shared/, qr/ və docs/

- [shared/design-system.css](shared/design-system.css): ümumi rənglər, şriftlər və düymələr.
- [shared/core.js](shared/core.js): 1 və 4-cü layihələrin ümumi nüvəsi (addımlar, ballar, sertifikat, AZ / RU).
- [shared/hub.js](shared/hub.js): ana səhifədə dil dəyişdiricisi.
- [qr/](qr/): saytın QR-kodu (SVG, PNG) və çap üçün A4 vərəqi.
- [docs/](docs/): layihənin ilkin texniki tapşırıqları. Onlarda platformanın köhnə adı PeşəSim qalıb.

2 və 3-cü layihələr ümumi nüvədən istifadə etmir, onların öz balları var.

---

Tədris platforması. Simulyasiyalar tibbi, elektrotexniki və ya avtomobil təmiri üzrə təlimat deyil. PraktIQ sertifikatı dövlət sənədi deyil.
