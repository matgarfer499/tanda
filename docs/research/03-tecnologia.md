# 03 · Tecnología de la app de recetas

> **Partly superseded.** The PWA choice stands. The transport does not: instead of an encrypted
> static file, the app reads and writes through a Workers API with D1 and a bearer token.

Fecha: 2026-12-09. Alcance: elegir la tecnología de la app móvil y el transporte PC → móvil del
*week bundle* definido en `00-contrato-datos-v0.md`. No se ha tocado `ai-personal-coach` ni su
carpeta `data/`.

Convención de fuentes: **[P]** = leído en la página primaria (Apple, WebKit, Expo, Capacitor,
Tauri, Playwright); **[R]** = solo visto en el resumen de un buscador o en fuentes secundarias, no
confirmado en la página oficial. Fecha consultada en todos los casos: 2026-12-09.

---

## 1. Resumen y recomendación

**Elección: una PWA (web app instalada en la pantalla de inicio del iPhone), con su código y el
bundle semanal servidos como ficheros estáticos desde Cloudflare (Workers Static Assets, plan
gratuito). El `week.json` va cifrado en el PC con AES-GCM y la clave llega una sola vez al móvil.**

Por qué gana aquí, y no por costumbre:

- **No hay Mac.** Cualquier app nativa (Swift, Expo, Flutter, KMP, Capacitor, Tauri) necesita
  Xcode en macOS o un Mac en la nube para compilar y firmar, y además 99 USD/año o reinstalar cada
  7 días. La PWA no pasa por Apple: se instala desde Safari en dos toques.
- **La cocina va bien con una web en 2026.** Desde iOS 18.4 el Screen Wake Lock funciona dentro
  de las web apps de la pantalla de inicio [P]. Offline con service worker, almacenamiento propio
  sin el borrado de 7 días de Safari [P] y `navigator.storage.persist()` [P].
- **Claude Code puede construirla y verificarla casi entera desde WSL.** Puede levantarla en
  local, pasarle Playwright con emulación de iPhone, probarla sin red (`setOffline`) y hacer
  capturas: interfaz, offline, estado y actualización de semana. Playwright 1.65.2 y Chromium ya
  están instalados en este WSL. Lo que depende de iOS (wake lock instalado, aislamiento de
  almacenamiento, «Añadir a pantalla de inicio») solo se comprueba en el iPhone (R27, §7). Con una
  app nativa no puede ni lo primero: no hay simulador de iOS en Linux.
- **Pasos que solo puede hacer el propietario:** crear la cuenta de Cloudflare y autenticar `wrangler`
  una vez, escanear el QR o pegar la clave, «Añadir a pantalla de inicio» y crear el atajo del
  temporizador.
- **Coste 0 € y casi nada que mantener.** Son ficheros estáticos, sin servidor, sin base de datos
  y sin certificados que caduquen.

**Su punto débil, que hay que asumir:** una web no puede avisar con un temporizador cuando el
móvil está bloqueado o la app está en segundo plano. iOS no ofrece notificaciones locales
programadas a la web, y Web Push necesita un servidor que envíe el aviso [R]. En la cocina se
compensa así:

1. La pantalla se mantiene encendida con wake lock.
2. El temporizador se calcula con marcas de tiempo, así que sigue bien al volver a la app.
3. Un botón «Pon este temporizador en el reloj» abre `shortcuts://run-shortcut?name=…&input=text&text=360`
   [P] y lanza un atajo que arranca el temporizador del sistema, que sí aparece en la pantalla
   bloqueada. Que esto funcione desde una web app instalada **no está verificado**: es el punto 4
   de la prueba técnica.

**Segunda opción: Expo (React Native) con dev build y EAS Build en la nube, más el Apple
Developer Program (99 USD/año) para distribuir por TestFlight o ad hoc.** Es la mejor app nativa
sin Mac: EAS compila y firma iOS en la nube desde Windows/WSL. Además, `expo-widgets` es estable
desde el SDK 56 e incluye Live Activities [R, blog de Expo de 2026-06-18], y `expo-notifications`
permite notificaciones locales programadas (esto último no se ha consultado hoy).

**Qué cambiaría la elección:**

| Si… | Entonces |
|---|---|
| Tras 2-3 semanas cocinando, echa de menos avisos con el móvil bloqueado y el atajo del punto 4 no funciona | Pasar a Expo (segunda opción). Mientras tanto, el bundle y el diseño se reutilizan tal cual. |
| El móvil está en una versión anterior a iOS 18.4 y no se puede actualizar | No hay wake lock en la web app instalada. Habría que actualizar el móvil o ir a nativo. |
| Quiere widgets, Siri/App Intents o Live Activities de verdad | Expo, o SwiftUI compilado en la nube si acepta el ciclo de verificación lento. |
| El móvil fuera Android | La PWA sigue siendo válida (Chrome la instala y soporta Wake Lock; versión exacta no verificada). Pero lo nativo es barato: APK por `adb` o con la cuenta *hobbyist* (hasta 20 dispositivos, sin cuota [R]), sin pagar a nadie y con emulador. Expo pasa a ser una opción muy seria. |
| Decide que la escritura de vuelta (valoraciones, «cocinado», ticks) es imprescindible y sincronizada | No cambia la elección. Se añade un endpoint mínimo (Worker + KV) al mismo despliegue (ver §4). |

**Supuesto:** el iPhone tiene iOS 18.4 o posterior; lo razonable en diciembre de 2026 es iOS 26.x.
No se ha comprobado.

---

## 2. Restricciones verificadas

| # | Hecho | Fuente | Fecha de la fuente | Tipo |
|---|---|---|---|---|
| R1 | El Screen Wake Lock funciona en las web apps de la pantalla de inicio **desde iOS/iPadOS 18.4**. Un supuesto fallo en 26.1 resultó ser un error del detector de navegador del que lo reportó. | [WebKit bug 254545](https://bugs.webkit.org/show_bug.cgi?id=254545), comentarios 65 y 68-70 | 2025-03-31 y 2025-12-04 | P |
| R2 | En iOS 26, **todo sitio añadido a la pantalla de inicio se abre como web app por defecto**, sin necesidad de manifest. Si hay manifest, se aplican sus iconos y ajustes. | [WebKit Features in Safari 26.0](https://webkit.org/blog/17333/webkit-features-in-safari-26-0/) | 2025 (Safari 26.0) | P |
| R3 | El tope de 7 días de ITP sobre el almacenamiento escrito por scripts **no se aplica** al dominio de una web app de la pantalla de inicio. Sus datos están **aislados de Safari**. | [WebKit: CNAME Cloaking and Bounce Tracking Defense](https://webkit.org/blog/11338/cname-cloaking-and-web-privacy/) | 2020-11-12 | P (antiguo; hay bugs de cookies borradas, p. ej. [237350](https://bugs.webkit.org/show_bug.cgi?id=237350): probarlo) |
| R4 | Una web app de la pantalla de inicio tiene la misma cuota que el navegador (hasta el 60 % del disco por origen). El borrado es LRU por origen. `navigator.storage.persist()` está soportado desde Safari 17, y WebKit concede la persistencia con heurísticas, una de ellas que el sitio esté abierto como web app de la pantalla de inicio. | [WebKit: Updates to Storage Policy](https://webkit.org/blog/14403/updates-to-storage-policy/) | 2023-08-10 | P |
| R5 | La web no tiene notificaciones locales programadas. Para avisar a una hora hace falta Web Push desde un servidor. Las web apps de iOS reciben push aunque no estén abiertas. | [Apple Developer Forums 735402](https://developer.apple.com/forums/thread/735402); [Declarative Web Push](https://webkit.org/?p=16535) | sin fecha / 2025 | R |
| R6 | En la UE, Apple anunció que quitaba las web apps de la pantalla de inicio con iOS 17.4 y dio marcha atrás antes de publicarlo. Siguen funcionando. | [MacRumors](https://www.macrumors.com/2024/03/01/apple-walks-back-decision-to-disable-eu-web-apps/), [TechCrunch](https://techcrunch.com/2024/03/01/apple-reverses-decision-about-blocking-web-apps-on-iphones-in-the-eu/) (citan el comunicado de Apple) | 2024-03-01 | R (prensa que cita a Apple) |
| R7 | Una cuenta de Apple gratuita (Personal Team) permite 10 App IDs, 3 dispositivos y **3 apps por dispositivo**. Los perfiles **caducan a los 7 días** y hay que recompilar y reinstalar. | [Apple: Compare memberships](https://developer.apple.com/support/compare-memberships/) | vigente | P |
| R8 | El Apple Developer Program cuesta **99 USD por año** de membresía, «o en moneda local». Incluye Xcode Cloud con **25 horas de cómputo al mes**. | [Apple: What's included](https://developer.apple.com/programs/whats-included/) | vigente | P (que sean 99 € en España solo consta en un hilo del foro [R]) |
| R9 | TestFlight: un build se puede probar **90 días**. Admite hasta 100 testers internos, y la revisión solo se menciona para testers externos. | [App Store Connect: TestFlight overview](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/) | vigente | P |
| R10 | Web Distribution en la UE exige ser una organización con criterios como 1 M de instalaciones, D&B, bolsa o carta de crédito de 1 M USD. Exige también notarización y un dominio registrado. **No se puede usar como particular.** | [Apple: Web Distribution EU](https://developer.apple.com/support/web-distribution-eu/) | vigente | P |
| R11 | Las condiciones de la UE se cambiaron en agosto de 2026: una Core Technology Commission del 5 % para apps fuera de la App Store y requisitos de elegibilidad algo más flexibles. Que un particular pueda distribuir su propia app por un marketplace alternativo **no está confirmado** y no tiene sentido para un solo usuario. | [Apple Newsroom 2026-08](https://www.apple.com/uk/newsroom/2026/08/apple-announces-changes-for-apps-in-the-european-union/), [MacRumors](https://www.macrumors.com/2026/08/18/eu-app-store-fee-change/) | 2026-08-18 | R |
| R12 | Las builds de EAS para dispositivo iOS (ad hoc o internas) requieren **cuenta de pago**. Con cuenta gratuita solo hay firma de desarrollo de 7 días. Las builds para simulador no necesitan cuenta. | [Expo: Apple Developer Program explained](https://expo.dev/blog/apple-developer-program-explained-free-vs-paid), [Expo: internal distribution](https://docs.expo.dev/build/internal-distribution/) | 2025-2026 | R |
| R13 | El plan gratuito de EAS incluye **15 builds iOS al mes** en cola de baja prioridad. | [expo.dev/pricing](https://expo.dev/pricing) | 2026 | R |
| R14 | `expo-widgets` (widgets y Live Activities) salió en alfa con el SDK 55 (2026-03-04) y es estable desde el SDK 56 (2026-06-18). No funciona en Expo Go: necesita dev build. | [Expo blog](https://expo.dev/blog/home-screen-widgets-and-live-activities-in-expo), [docs](https://docs.expo.dev/versions/latest/sdk/widgets/) | 2026 | R |
| R15 | **AlarmKit** (iOS 26) da a las apps nativas temporizadores y alarmas en la pantalla bloqueada, la Dynamic Island y StandBy, y suenan aunque el móvil esté en silencio. Hay quejas de fiabilidad con varias cuentas atrás a la vez. | [WWDC25 sesión 230](https://developer.apple.com/videos/play/wwdc2025/230/), [AlarmKit docs](https://developer.apple.com/documentation/alarmkit), [foro 825427](https://developer.apple.com/forums/thread/825427) | 2025-06 / 2026 | R |
| R16 | Xcode Cloud: **la primera configuración se hace desde Xcode** (en un Mac). Después, los workflows se editan en App Store Connect. | [Xcode Cloud workflow reference](https://developer.apple.com/documentation/xcode/xcode-cloud-workflow-reference) | vigente | R |
| R17 | Capacitor: «To build iOS apps, you will need macOS», y Capacitor 9 pide Xcode 27. | [Capacitor environment setup](https://capacitorjs.com/docs/getting-started/environment-setup) | vigente | P |
| R18 | Tauri: «iOS development requires Xcode and is only available on macOS». | [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) | vigente | P |
| R19 | Flutter necesita Xcode en macOS para compilar para iOS. Compose Multiplatform también, según sus plantillas (no se ha leído la doc oficial de JetBrains). | [Flutter iOS setup](https://docs.flutter.dev/get-started/install/macos/mobile-ios) | vigente | R |
| R20 | GitHub Actions: los minutos de macOS cuentan **×10** (Free trae 2.000 min/mes, unos 200 de macOS). Hay un cambio a franquicia en dólares (2026-10) que no se ha confirmado. | [GitHub billing docs](https://docs.github.com/en/billing/managing-billing-for-github-actions/about-billing-for-github-actions) | 2026 | R |
| R21 | Codemagic gratuito: 500 minutos de macOS M2 al mes en cuentas individuales. | [docs.codemagic.io/billing/pricing](https://docs.codemagic.io/billing/pricing/) | 2026 | R |
| R22 | En GitHub Pages, la **visibilidad privada solo existe con GitHub Enterprise Cloud**. Desde un repo privado en Pro o Team, el sitio publicado sigue siendo público. | [GitHub Docs: privately published Pages](https://docs.github.com/en/enterprise-cloud@latest/pages/getting-started-with-github-pages/about-privately-published-github-pages-sites) | vigente | R |
| R23 | Cloudflare Zero Trust (Access) es gratuito hasta 50 usuarios. | [Cloudflare SASE plans](https://www.cloudflare.com/plans/sase-zero-trust/) | 2026 | R |
| R24 | Cloudflare recomienda **Workers Static Assets** para proyectos nuevos. Pages sigue funcionando, y las peticiones a estáticos son gratis e ilimitadas. | [Cloudflare: Workers vs Pages](https://developers.cloudflare.com/workers/static-assets/compatibility-matrix) | 2025-2026 | R |
| R25 | AltStore y SideStore renuevan apps firmadas con cuenta gratuita cada 7 días. SideStore con LiveContainer sortea el límite de 3 apps y funciona en iOS 26. En septiembre de 2026 hubo una caída del inicio de sesión con Apple ID; no se sabe si está resuelta. | [SideStore GitHub](https://github.com/SideStore/SideStore), [techora 2026-09-07](https://techora.ru/news/altstore-i-sidestore-na-iphone-perestali-2026-09-07) | 2026 | R |
| R26 | Android: el registro de desarrollador será obligatorio desde 2026-09-30 en BR, ID, SG y TH, y se extenderá globalmente en 2027. `adb install` queda exento, y la cuenta *hobbyist* permite hasta 20 dispositivos sin cuota. | [Android Developers Blog 2026-06](https://android-developers.googleblog.com/2026/06/android-developer-verification.html) | 2026-06 | R |
| R27 | Playwright usa WebKit compilado desde el *main* de WebKit, **no Safari**, y en Linux algunas funciones dependientes de la plataforma varían. Emula «Mobile Safari» (viewport, user agent, táctil) y permite poner el contexto sin red (`setOffline`). | [playwright.dev/docs/browsers](https://playwright.dev/docs/browsers), [emulation](https://playwright.dev/docs/emulation) | vigente | P (vía Context7) |
| R28 | Este WSL tiene Node 22.21.0, Playwright 1.65.2 y Chromium. **WebKit no está instalado** (haría falta `npx playwright install --with-deps webkit`; no se ha hecho). | comprobación local de solo lectura | 2026-12-09 | P |
| R29 | Esquema de URL de Atajos: `shortcuts://run-shortcut?name=…&input=text&text=…`. | [Apple: Run a shortcut from a URL](https://support.apple.com/guide/shortcuts/apd624386f42/ios) | vigente | P |

**Sin verificar, y que importa:**

- Si iOS deja que una web app reciba ficheros desde la hoja de compartir (Web Share *Target*):
  no hay ninguna prueba de que lo soporte, así que se asume que **no**.
- Si `shortcuts://` se abre desde una web app instalada.
- Si `navigator.vibrate` funciona en iOS. Se asume que no.
- Cuánto dura un certificado de distribución o un perfil ad hoc con cuenta de pago.
  Habitualmente es un año, pero no se ha leído en una página de Apple.
- Cómo previsualiza Archivos un HTML local (si ejecuta JS o no).
- Desde qué versión de Chrome hay Wake Lock en Android.
- Que `expo-notifications` programe notificaciones locales en la versión actual del SDK
  (conocido, no consultado hoy).
- El emulador de Android dentro de WSL2.
- Precios de Macs alquilados en la nube.

---

## 3. Matriz de opciones

Puntuación de 1 (malo) a 5 (bueno). Criterios:

- **T**: tiempo hasta una v1 usable.
- **UX**: experiencia en la cocina: wake lock, temporizador con el móvil bloqueado, offline.
- **Dist**: fricción para instalarla en su iPhone sin Mac.
- **Mant**: mantenimiento a 2 años o más.
- **€**: coste.
- **Auto**: cuánto puede construir y verificar Claude Code solo desde WSL.

| Opción | T | UX | Dist | Mant | € | Auto | Nota clave |
|---|---|---|---|---|---|---|---|
| **PWA estática (Cloudflare) + bundle cifrado** | 5 | 3 | 5 | 4 | 5 | 5 | Wake lock y offline sí; temporizador con el móvil bloqueado no (como mucho, el atajo). El 5 de Auto cubre interfaz, offline y estado en Chromium/WebKit de Playwright; lo propio de iOS va a la prueba en el móvil. |
| HTML estático generado en el PC y abierto desde Archivos o iCloud | 5 | 1 | 4 | 5 | 5 | 4 | No es una web app: fuera de Safari o de una web app instalada no hay wake lock ni almacenamiento propio, así que no hay ticks (no verificado cómo previsualiza Archivos un HTML con JS). Sirve como emergencia, no como app. |
| HTML estático pre-renderizado en el PC, servido desde el mismo hosting y añadido a la pantalla de inicio | 5 | 3 | 5 | 4 | 5 | 5 | Es la misma elección con otra pila por dentro: páginas generadas en el PC en vez de una SPA que lee `week.json`. Con R2 ni siquiera hace falta manifest. Válido, pero el cifrado del bundle obliga a descifrar en el cliente, así que una SPA pequeña sale más sencilla. |
| PWA servida desde el PC por Tailscale Serve | 4 | 3 | 4 | 3 | 5 | 4 | Los datos no salen de sus dispositivos, pero el PC con Windows/WSL tiene que estar encendido para sincronizar y el móvil necesita la VPN. |
| SwiftUI nativo compilado en un Mac en la nube (GitHub Actions o Codemagic) | 2 | 5 | 2 | 3 | 2 | 1 | Lo nativo de verdad: AlarmKit, Live Activities, App Intents y widgets. Pero son 99 USD/año (o reinstalar cada 7 días), Xcode Cloud exige un Mac para configurarse, y Claude solo ve el resultado a través del CI. |
| SwiftUI en un Mac alquilado (MacinCloud, Scaleway Mac mini, AWS EC2 Mac, etc.) | 2 | 5 | 3 | 2 | 1 | 2 | Desbloquea la configuración inicial de Xcode Cloud (R16) y permite el simulador por escritorio remoto, pero es una máquina más que pagar y mantener. Precios no verificados. |
| **Expo/RN + EAS Build + dev build** | 3 | 5 | 3 | 3 | 3 | 3 | EAS firma iOS en la nube desde WSL, y tiene `expo-widgets` (Live Activities) y notificaciones locales. Exige 99 USD/año. La parte de UI se puede probar en la web con Playwright, pero lo nativo no se ve. |
| Flutter | 3 | 4 | 2 | 3 | 2 | 2 | Necesita macOS → CI (Codemagic, 500 min). Para Live Activities y AlarmKit hay que escribir Swift. Su versión web no se parece al DOM de una web normal (no verificado en detalle), así que Playwright aporta poco más que capturas. |
| Kotlin / Compose Multiplatform | 2 | 4 | 2 | 3 | 2 | 1 | El mismo cuello de botella del Mac, y la integración con lo nativo de iOS hay que escribirla en Swift. Encaja mejor si fuera Android. |
| Capacitor (envolviendo la PWA) | 3 | 4 | 2 | 3 | 2 | 4 | Reutiliza la PWA y añade notificaciones locales y Live Activities con plugins. Pero necesita macOS (R17) y la firma la gestiona uno mismo en el CI. |
| Tauri mobile | 2 | 3 | 2 | 2 | 2 | 3 | iOS solo desde macOS (R18). Su soporte móvil es menos maduro. |
| Lynx (ByteDance) / Valdi (Snap) | 1 | 3 | 2 | 2 | 2 | 1 | Valdi está en beta desde 2025-11; Lynx está activo, con la 3.9 en 2026-08. Hay poco ecosistema y menos conocimiento de Claude. El problema del Mac sigue ahí. |
| *Variante Android:* PWA | 5 | 3 | 5 | 4 | 5 | 5 | Igual que en iOS, y con una instalación más completa. |
| *Variante Android:* Expo o Kotlin nativo | 3 | 5 | 5 | 3 | 5 | 3 | APK por `adb`, gratis, sin caducidad. Probar en el dispositivo por `adb` desde Windows; el emulador de Android dentro de WSL2 no se ha verificado. |

Cómo se repartiría su peso entre los criterios: **Auto** y **Dist** deciden, porque los construye
un bucle autónomo en WSL y no hay Mac. **UX** solo inclina la balanza en el caso del temporizador
con el móvil bloqueado.

---

## 4. Transporte PC → móvil

Hay que transportar el `week.json` (decenas de KB) y unas 10-20 imágenes (con WebP a 1200 px,
1-3 MB en total). Se hace una vez por semana, y los datos personales de dieta tienen que llegar en
privado.

| Opción | Privacidad | Mantenimiento | Coste | Encaje con la PWA | Veredicto |
|---|---|---|---|---|---|
| Git + GitHub Pages | Mala: el sitio es público salvo con Enterprise Cloud (R22) | Bajo | 0-4 USD/mes | Bueno | Solo si se cifra; con Cloudflare se gana lo mismo con menos fricción. |
| **Cloudflare Workers Static Assets + `week.json` cifrado** | Buena: Cloudflare solo guarda texto cifrado, y la clave nunca pasa por el servidor | Muy bajo: un `wrangler deploy` desde WSL | 0 € | Nativo: el service worker lo descarga | **Elegida.** |
| Cloudflare + Access (OTP por correo) | Buena: autenticación real | Bajo | 0 € (≤50 usuarios, R23) | **Dudoso**: el login dentro de la web app instalada, la sesión caducada cuando el service worker pide la semana nueva, y el manifest o los iconos detrás del login | Alternativa que se compara en la prueba de 1 día. Si funciona sin roces, se puede añadir encima del cifrado. |
| Carpeta de iCloud Drive u OneDrive | Buena | Bajo | 0 € | Una PWA **no puede leer una carpeta** por su cuenta. Solo vale con selector de ficheros manual | Plan B manual. |
| Syncthing (Möbius Sync, Sync Anything) o LocalSend en la LAN | Excelente | Medio: app extra y sincronización en segundo plano limitada en iOS | 0-5 € | Igual: los ficheros acaban en Archivos y hay que importarlos con el selector | No compensa. |
| Tailscale (PC → móvil) | Excelente | Medio: el PC encendido y la VPN activa | 0 € | Bueno | Interesante si no quiere ningún dato en la nube. |
| Endpoint serverless propio | Buena con token | Bajo-medio | 0 € | Bueno | Innecesario solo para bajar datos; útil para la escritura de vuelta. |
| Código QR | — | — | — | El bundle no cabe en un QR | Solo sirve para pasar la **URL y la clave** una vez. |
| Importar un .zip desde la hoja de compartir | Excelente | Bajo | 0 € | Web Share Target **no consta** en iOS. Con `<input type=file>` sí se puede, a mano | Es el plan B anterior. |

**Elección:**

1. El paso de exportación cifra `week.json` con AES-256-GCM y publica el resultado con
   `wrangler deploy`.
2. Las imágenes van sin cifrar y con nombre por hash. Son fotos de recetas, no datos de salud;
   si se quisiera, se cifran igual.
3. La clave, de 32 bytes aleatorios, se genera una vez en el PC.
4. La clave llega al móvil una sola vez, por QR o pegándola, en el fragmento de la URL (`#k=…`),
   que el navegador nunca envía al servidor.
5. La app la guarda en IndexedDB y descifra con WebCrypto.

Ojo con un detalle de iOS: el almacenamiento de la web app instalada está **aislado del de
Safari** (R3). Por eso la clave hay que meterla **dentro** de la app ya instalada, o comprobar que
el fragmento `#k=` sobrevive al «Añadir a pantalla de inicio» (prueba técnica, punto 3).

**Camino de vuelta (si se decide escribir):**

- **v1: sin escritura.** Los ticks de la compra, «cocinado» y las valoraciones se guardan en
  local, en IndexedDB y por `week_id`.
- **v1.5: exportación manual.** Un botón «Exportar valoraciones» que genera un JSON y lo comparte
  con `navigator.share({files})`, que Safari soporta para enviar ficheros [R]. Se manda a AirDrop
  o a iCloud Drive y el PC lo lee en el siguiente `/menu`. Cero infraestructura.
- **v2: sincronizado.** Un Worker en el mismo proyecto con un `POST /events`, protegido con un
  token *bearer* guardado en la app, que guarda los eventos en KV o D1. El PC los descarga con
  `curl` al exportar la semana siguiente. Son unas 30 líneas, gratis, y el cuerpo puede ir cifrado
  con la misma clave.

---

## 5. Arquitectura recomendada

```
PC (Windows + WSL2)                                   Cloudflare (gratis)              iPhone
──────────────────                                    ───────────────────              ──────
Claude Code /menu
  └─ coach CLI → data/menus/<fecha>.yaml (no se toca)
  └─ paso export (contrato §3) ──► bundle/
        week.json (validado con JSON Schema)
        img/<hash>.webp (redimensionadas)
     └─ seal: week.json → week.<sha8>.enc (AES-GCM)
     └─ manifest.json {schema, week_id, sha, generated_at, file}
     └─ wrangler deploy  ───────────────────────────► Workers Static Assets
                                                       /index.html, /app.*.js, /sw.js
                                                       /manifest.webmanifest, iconos
                                                       /data/manifest.json (sin caché)
                                                       /data/week.<sha8>.enc
                                                       /img/<hash>.webp
                                                                         ◄── fetch ──  PWA (pantalla de inicio)
                                                                                         service worker:
                                                                                          · precarga shell
                                                                                          · manifest: network-first
                                                                                          · .enc/img: cache-first (nombres inmutables)
                                                                                         IndexedDB:
                                                                                          · clave AES
                                                                                          · semanas descifradas (últimas 3)
                                                                                          · estado local por week_id
                                                                                         storage.persist()
```

**Componentes:**

1. **Paso de exportación.** Su ubicación la decide el contrato; vive fuera de `ai-personal-coach`
   o donde diga la sesión principal. Hace esto, en orden:
   1. Valida el JSON contra un esquema y falla si hay algo raro.
   2. Redimensiona las imágenes.
   3. Calcula el sha256 del `week.json` canónico.
   4. Cifra.
   5. Escribe `manifest.json`.
   6. Despliega.

   Es un script Python con `cryptography` y Pillow, o Node, más `wrangler`. Necesita una prueba
   que descifre lo cifrado y compare.
2. **PWA.** Vite + TypeScript y la librería de UI que prefiera; React con Tailwind encaja con su
   stack habitual. El service worker es pequeño y escrito a mano, o con `vite-plugin-pwa` si
   compensa. No hace falta backend. Pantallas:
   - Semana.
   - Hoy.
   - Receta: imagen, ingredientes y pasos.
   - Modo cocina: un paso por pantalla, texto grande, wake lock al entrar y liberarlo al salir,
     temporizador por paso a partir de `timer_s` y botón del atajo de Atajos.
   - Compra: agrupada por cadena, con ticks.
3. **Temporizadores en la web.** Se guarda `fin = Date.now() + timer_s*1000` y se recalcula en
   `visibilitychange`. El aviso es sonoro, con un AudioContext desbloqueado al tocar «Empezar».
   Además está el botón opcional que abre `shortcuts://run-shortcut?name=Temporizador&input=text&text=<s>`.
   El atajo lo crea él una vez: «Iniciar temporizador» con la entrada en segundos.
4. **Verificación autónoma en WSL:**
   - Playwright con el dispositivo `iPhone 15` en Chromium (ya instalado) y en WebKit (habría que
     instalarlo).
   - Escenarios con capturas: cargar la semana; cortar la red y recargar, que debe seguir
     funcionando; marcar la compra y comprobar que el tick persiste; recibir una semana nueva que
     sustituye a la anterior sin perder los ticks de la vieja; que la clave equivocada dé un error
     claro.
   - Lo que **no** se puede verificar en WSL va a la prueba manual en el iPhone (§7).

**Almacenamiento en el móvil.** IndexedDB guarda la clave, `weeks[week_id]` con el JSON
descifrado y su sha, y `state[week_id]` con ticks, cocinados y valoraciones. La caché del service
worker guarda la shell, las imágenes y los `.enc`. Se conservan las últimas 3 semanas y se borra
el resto. Se pide `navigator.storage.persist()` al arrancar y el resultado se muestra en Ajustes.

**Versionado del bundle:**

- `schema` (entero) indica la versión del formato. Si la app no conoce ese `schema`, muestra
  «actualiza la app» y no rompe nada.
- `week_id` (primera fecha) es la clave lógica de la semana.
- `sha` (sha256 del `week.json` en claro) identifica el contenido. Si Claude regenera la misma
  semana, el `sha` cambia y la app lo sustituye conservando el estado local, porque el estado se
  guarda por `week_id` y por ids estables.
- Los nombres de los ficheros llevan el hash, así que las cachés nunca sirven contenido viejo. El
  único fichero sin hash es `manifest.json`, que la app pide con `fetch(url, {cache: 'no-store'})`
  y el service worker nunca guarda en caché. No se depende de cabeceras propias, que en Workers
  Static Assets no se pueden poner sin un Worker delante (R24).
- La propia app (la shell) se versiona con el hash de Vite. El service worker se actualiza con el
  patrón «nueva versión disponible → recargar».

### Cambios al contrato (propuesta; decide la sesión principal)

1. **Nuevo `manifest.json` junto a `week.json`:**
   `{ "schema": 1, "week_id": "...", "sha256": "...", "generated_at": "...", "file": "week.<sha8>.enc" }`.
   El sobre de `week.json` no cambia.
2. **`shopping[].id` estable**, por ejemplo un slug de `chain + line`. Sin él, los ticks de la
   compra no sobreviven a una regeneración de la semana.
3. **`recipe.image.file` con nombre por hash** (`img/<sha8>.webp`) y, si se puede, `width` y
   `height` para que la maqueta no salte al cargar.
4. **Opcional:** un `id` estable por comida (`days[].meals[].id`) si se van a guardar «cocinado» o
   valoraciones por comida y no por receta.

---

## 6. Riesgos

| Riesgo | Prob. | Impacto | Mitigación |
|---|---|---|---|
| No hay temporizador con el móvil bloqueado (límite de la web) | Seguro | Medio | Wake lock, temporizador por marcas de tiempo y atajo de Atajos. Si no basta, migrar a Expo (§1). |
| Apple rompe o recorta algo de las web apps (ya lo intentó en la UE en 2024, R6) | Baja | Alto | Bundle y diseño independientes de la plataforma: la migración a nativo reutiliza el contrato. |
| Borrado de datos locales pese a la exención (bugs de cookies, R3) | Baja | Bajo | Los datos de la semana se vuelven a descargar. Lo único que se perdería son los ticks, que son poco valiosos. Usar `persist()`. |
| La clave se pierde al reinstalar la web app | Media | Bajo | Volver a escanear el QR (la clave está en el PC). |
| Fuga del bundle | Baja | Medio | Está cifrado y la clave no sale de sus dispositivos. La URL de workers.dev no revela nada útil. |
| Playwright con WebKit en Linux no es Safari de iOS (R27) | Seguro | Medio | La prueba de 1 día en el dispositivo y una lista corta de comprobación manual tras cada cambio de iOS. |
| Una actualización de iOS rompe el wake lock en web apps (ya pasó una falsa alarma, R1) | Baja | Medio | Indicador visible de «pantalla bloqueada sí/no» en el modo cocina. |
| Cloudflare cambia el plan gratuito o lo de Pages/Workers | Baja | Bajo | Son estáticos: se mueven a cualquier hosting en una hora, porque el cifrado no depende del host. |
| Si se fuera a nativo: membresía de 99 USD/año, renovación de certificados, actualizaciones de SDK de Expo | — | — | No aplica a la elección. |

---

## 7. Qué tendría que verificar una prueba técnica de 1 día

En el iPhone real, con su versión de iOS anotada:

1. **Instalación:** abrir la URL en Safari → «Añadir a pantalla de inicio» → abre a pantalla
   completa con el icono y el nombre correctos.
2. **Wake lock en la web app instalada:** el modo cocina, con el bloqueo automático a 30 s, no se
   apaga en 10 minutos. Se libera al salir del modo.
3. **La clave llega a la web app instalada:** comprobar si el fragmento `#k=` del QR sobrevive al
   «Añadir a pantalla de inicio» o si hay que pegarla dentro. Confirmar que lo guardado en Safari
   no se ve en la app instalada (aislamiento).
4. **Puente de Atajos:** desde la web app instalada, el botón abre
   `shortcuts://run-shortcut?...`, el temporizador del sistema arranca con los segundos correctos
   y aparece en la pantalla bloqueada. Medir cuántos toques hacen falta y si al volver se recupera
   el estado. **Si falla y él quiere esos avisos, aquí se decide pasar a Expo.**
5. **Offline:** con el modo avión, cerrar la app del todo y abrirla: se ven la semana, las
   recetas, las imágenes y la compra.
6. **Actualización semanal:** publicar la semana N+1 → al abrir con red aparece, y los ticks de
   la semana N siguen allí. Regenerar la misma semana (cambia el `sha`) conserva los ticks por id.
7. **Persistencia:** qué devuelve `navigator.storage.persist()`. Dejar la app 8-10 días sin
   abrirla y comprobar que los datos siguen; esto se cierra fuera del día de prueba.
8. **Sonido del temporizador** con el móvil en silencio o no, y con la app en primer plano.
   Comprobar si `navigator.vibrate` existe; probablemente no.
9. **Alternativa con Access (comparativa):** el mismo despliegue detrás de Cloudflare Access. El
   login con OTP dentro de la web app instalada, qué pasa al caducar la sesión cuando el service
   worker pide `manifest.json` (¿redirección HTML que rompe el parseo?), y si el manifest y los
   iconos cargan detrás del login. Si algo falla, se queda solo el cifrado.
10. **Autonomía en WSL:** que Claude Code ejecute la suite de Playwright con un dispositivo iPhone
    en Chromium, y en WebKit si se instala, con offline y capturas, sin intervención.

Criterio de salida: los puntos 1, 2, 5 y 6 en verde → PWA confirmada. Si el punto 4 falla, se
apunta como limitación conocida y se decide con él si importa.

---

## 8. Fuentes

Todas consultadas el 2026-12-09.

- WebKit bug 254545 (Wake Lock en web apps de la pantalla de inicio): https://bugs.webkit.org/show_bug.cgi?id=254545
- WebKit, Features in Safari 26.0 (2025): https://webkit.org/blog/17333/webkit-features-in-safari-26-0/
- WebKit, CNAME Cloaking and Bounce Tracking Defense (2020-11): https://webkit.org/blog/11338/cname-cloaking-and-web-privacy/
- WebKit, Updates to Storage Policy (2023-08-10): https://webkit.org/blog/14403/updates-to-storage-policy/
- WebKit bug 237350 (cookies borradas en web app): https://bugs.webkit.org/show_bug.cgi?id=237350
- WebKit, Meet Declarative Web Push: https://webkit.org/?p=16535
- Apple Developer Forums 735402 (notificaciones programadas en PWA): https://developer.apple.com/forums/thread/735402
- MacRumors, Apple walks back EU web apps (2024-03-01): https://www.macrumors.com/2024/03/01/apple-walks-back-decision-to-disable-eu-web-apps/
- TechCrunch, misma noticia (2024-03-01): https://techcrunch.com/2024/03/01/apple-reverses-decision-about-blocking-web-apps-on-iphones-in-the-eu/
- Apple, Compare memberships: https://developer.apple.com/support/compare-memberships/
- Apple, What's included: https://developer.apple.com/programs/whats-included/
- Apple, TestFlight overview: https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/
- Apple, Web Distribution EU: https://developer.apple.com/support/web-distribution-eu/
- Apple Newsroom, cambios en la UE (2026-08): https://www.apple.com/uk/newsroom/2026/08/apple-announces-changes-for-apps-in-the-european-union/
- MacRumors, tarifas de la UE (2026-08-18): https://www.macrumors.com/2026/08/18/eu-app-store-fee-change/
- Apple, Xcode Cloud workflow reference: https://developer.apple.com/documentation/xcode/xcode-cloud-workflow-reference
- Apple, AlarmKit y WWDC25 sesión 230: https://developer.apple.com/documentation/alarmkit · https://developer.apple.com/videos/play/wwdc2025/230/
- Apple Developer Forums 825427 (fiabilidad de AlarmKit): https://developer.apple.com/forums/thread/825427
- Apple, Run a shortcut from a URL: https://support.apple.com/guide/shortcuts/apd624386f42/ios
- Expo, Apple Developer Program explained: https://expo.dev/blog/apple-developer-program-explained-free-vs-paid
- Expo, internal distribution: https://docs.expo.dev/build/internal-distribution/
- Expo, pricing: https://expo.dev/pricing
- Expo, widgets y Live Activities: https://expo.dev/blog/home-screen-widgets-and-live-activities-in-expo · https://docs.expo.dev/versions/latest/sdk/widgets/
- Capacitor, environment setup: https://capacitorjs.com/docs/getting-started/environment-setup
- Tauri, prerequisites: https://v2.tauri.app/start/prerequisites/
- Flutter, iOS setup: https://docs.flutter.dev/get-started/install/macos/mobile-ios
- GitHub, billing de Actions: https://docs.github.com/en/billing/managing-billing-for-github-actions/about-billing-for-github-actions
- GitHub, Pages privadas: https://docs.github.com/en/enterprise-cloud@latest/pages/getting-started-with-github-pages/about-privately-published-github-pages-sites
- Codemagic, pricing: https://docs.codemagic.io/billing/pricing/
- Cloudflare, Zero Trust plans: https://www.cloudflare.com/plans/sase-zero-trust/
- Cloudflare, Workers vs Pages: https://developers.cloudflare.com/workers/static-assets/compatibility-matrix
- SideStore: https://github.com/SideStore/SideStore · caída de 2026-09: https://techora.ru/news/altstore-i-sidestore-na-iphone-perestali-2026-09-07
- Möbius Sync (Syncthing en iOS): https://apps.apple.com/app/id1539203216
- Lynx, roadmap 2026: https://lynxjs.org/blog/lynx-open-source-roadmap-2026 · Valdi: https://github.com/snapchat/valdi
- Android developer verification (2026-06): https://android-developers.googleblog.com/2026/06/android-developer-verification.html
- Playwright, browsers y emulation: https://playwright.dev/docs/browsers · https://playwright.dev/docs/emulation
