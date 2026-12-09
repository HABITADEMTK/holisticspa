# Punto de Control (Checkpoint) - Plataforma Brenda Hernández v2.5

- **Fecha:** 8 de noviembre de 2026
- **Commit Git Local:** `2f6f345`
- **Dominio de Producción:** [https://brendah.online](https://brendah.online)
- **Repositorio Remoto:** `github.com/HABITADEMTK/Brendah2` (rama: `main`)

---

## 1. Estado Actual del Proyecto

El proyecto está 100% operativo tanto en el **entorno de desarrollo local/AI Studio** como en el **entorno de producción de Hostinger**:

1. **Entorno de Desarrollo (AI Studio / Vite HMR):**
   - Servidor Express en `server.ts` con middleware dinámico de Vite (`vite.middlewares` y `transformIndexHtml`).
   - Carga instantánea de componentes React, Tailwind CSS y tipografías editoriales (`font-display-gemini`, `font-script-gemini`, `font-sans-gemini`).
   - Sin pantallas en blanco ni conflictos de caché.

2. **Entorno de Producción (Hostinger):**
   - Corre con `app.js` (Express runner de Hostinger).
   - `findDistPath()` y `findPublicPath()` resuelven automáticamente la carpeta `dist/` e imágenes sin generar errores 404 ("No encontrado").
   - `devDependencies.esbuild` sincronizado en `^0.28.0` para evitar fallos de resolución `ERESOLVE` en `npm install`.
   - Manejo de excepciones `EADDRINUSE` para proxies inversos y supervisores de procesos de Hostinger.

---

## 2. Componentes y Funcionalidades Incluidas

- **Portada Editorial de Revista (`MagazineHero.tsx`):**
  - Fotografía principal en alta resolución (`hero_brenda_fullscreen_1794111279047.jpg`).
  - Badge "Issue 01 · Colección Íntima & Moda".
  - Logotipo tipográfico `Brenda Hernández + íntimo · Exclusive Lounge`.
  - Botones de acción directa: "Explorar Galerías", "Chat VIP", "Propina Directa".

- **Barra de Redes Sociales Verificadas (`SocialBar.tsx`):**
  - Enlaces oficiales con contadores de fans: Instagram (1.4M Fans), TikTok (980K), Twitter/X (VIP Clips), Telegram (Diario), OnlyFans (Contenido Pro).
  - Acceso directo a propina voluntaria.

- **Carrusel de Producciones de Autor (`SessionCarousel.tsx`):**
  - Atardecer Dorado en Tulum (Swimwear).
  - Champagne Satin & Alta Costura (Haute Couture).
  - Noche en Polanco (Lifestyle).

- **Feed de Colecciones & Galerías (`GalleriesFeed.tsx`):**
  - Filtros: TODAS, EDITORIAL, SWIMWEAR, LIFESTYLE, BACKSTAGE.
  - Indicadores de precio en USD, badges de GRATIS / DESBLOQUEADO, contador de fotos 4K y likes interactivos.

- **Interacción & Pagos:**
  - **Chat VIP con Brenda (`VipChatModal.tsx`):** Impulsado por Gemini con tono cálido, carismático y exclusivo.
  - **Pasarela de Pago (`PaymentModal.tsx`):** Tarjeta (Stripe Checkout), Transferencia Bancaria Directa (SPEI BBVA México con CLABE) y confirmación vía WhatsApp.
  - **Modal de Propinas (`TipModal.tsx`):** Montos predefinidos ($5, $15, $30, $50) o personalizados con dedicatoria.
  - **Visor de Galerías Fullscreen (`GalleryViewerModal.tsx`):** Lightbox en alta definición sin marcas de agua.
  - **Panel de Administración Secreto (`AdminCrmModal.tsx` / `SecretAdminTrigger.tsx`):** CRM de usuarios, ingresos, configuración de precios y subida de nuevas galerías.

---

## 3. Comandos Útiles

- **Iniciar en desarrollo:** `npm run dev`
- **Compilar para producción:** `npm run build`
- **Verificar TypeScript:** `npm run lint`
- **Sincronizar con GitHub para Hostinger:**
  ```bash
  git push origin master:main
  ```
