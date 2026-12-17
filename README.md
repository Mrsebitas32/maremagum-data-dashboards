# Ecosistema Digital · Santa Catarina Pinula (Brum)

Tablero analítico para monitorear el ecosistema digital público en torno a **Santa Catarina Pinula, Guatemala** (**9 marcas** y **40 perfiles** en Facebook, Instagram, TikTok y X).

## Cobertura y estructura de datos reales

- **Instantánea estática (`public/data/ecosistema.json`):**
  - **Cobertura temporal:** **360 días** diarios cerrados en `America/Guatemala` (`2025-12-22` al `2026-12-16`).
  - **Universo:** 9 marcas, 40 perfiles deduplicados (`platform::id`), excluyendo la cuenta/proyecto padre `"Guatemala - santa catarina"` para evitar doble conteo.
  - **Muestra de publicaciones destacadas:** 775 registros individuales en el corte completo (en la ventana de 30 días, 130 piezas destacadas frente a 596 publicaciones totales registradas), identificada explícitamente en la interfaz como **Muestra de destacadas**.
  - **Métricas:** únicamente métricas públicas verificables (`engagement` reportado por origen, `likes`, `comments`, `shares`, `posts`, `followers`, y `video_views` donde existe cobertura); `reach` e `impressions` están omitidos del corte principal.
- **Modo dual en una sola aplicación (`Opción 1 · Básica` / `Opción 2 · Avanzada`):**
  - **Opción 1 · Básica (Brum):** 5 secciones ejecutivas (`Resumen`, `Tendencias`, `Canales y Marcas`, `Contenidos`, `Formatos y Temas`) con una sola lógica compartida (`src/utils/analytics.js`).
  - **Opción 2 · Avanzada (Pro):** conserva el tablero analítico heredado en `public/pro/` (con sus vistas históricas de Data Science y Lab Visual bajo un corte histórico hasta `2026-12-17`) y módulos cuantitativos integrados (`InsightsTab` / `VisualLabTab`).

## Scripts y comandos locales

```bash
npm install
npm test          # Ejecuta pruebas de aceptación aritmética y de consistencia (scripts/verify_acceptance.mjs)
npm run dev       # Servidor de desarrollo local
npm run build     # Genera dist/ (incluye Opción 1 en / y Opción 2 en /pro/)
npm run preview   # Vista previa local de dist/
```

## Reproducibilidad de `scripts/build_snapshot.mjs`

El script `scripts/build_snapshot.mjs` transforma un log de extracción JSONL al snapshot estático `public/data/ecosistema.json`. Para ejecutarse en cualquier entorno sin rutas fijas de máquina, recibe la ruta del log por argumento o variable de entorno:

```bash
node scripts/build_snapshot.mjs /ruta/al/transcript_full.jsonl
# o bien:
TRANSCRIPT_LOG_PATH=/ruta/al/transcript_full.jsonl node scripts/build_snapshot.mjs
```
