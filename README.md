# Ecosistema Digital · Guatemala - Santa Catarina (Socialinsider Pulse)

Dashboard interactivo SaaS para analizar el ecosistema digital del proyecto **Guatemala - santa catarina** conectado a **Socialinsider MCP**.

## Qué incluye
- **9 marcas** y **40 perfiles** (Facebook, Instagram, TikTok y X/Twitter) con series diarias de **90 días** (`2026-09-17` a `2026-12-16`).
- **5 vistas por pestañas**:
  1. **Resumen**: KPIs ejecutivos, pulso diario interactivo, peso por marca, top 4 publicaciones y mix de redes.
  2. **Tendencias**: Gráficas comparativas por día o semana (área apilada, barras apiladas y líneas), detección automática de picos, drill-down por día y exportación a CSV.
  3. **Canales y Marcas**: Tarjetas de marca y tabla ordenable de los 40 perfiles con sparklines, tasa de engagement y panel lateral de detalle.
  4. **Top Posts**: Explorador visual (tarjetas o lista) con miniaturas reales, filtros por red/formato/narrativa, búsqueda de texto y ordenamiento.
  5. **Formatos y Temas**: Comparativa por formato (Reel, Video, Carrusel, Foto, Álbum, Enlace) y clasificación automática de narrativas.
- **Modo Claro / Oscuro** persistente y diseño responsivo.

## Cómo ejecutar en local
```bash
npm install
npm run dev
```

## Cómo actualizar / re-sincronizar los datos
El archivo `public/data/ecosistema.json` se genera desde los datos vivos del MCP de Socialinsider usando `scripts/build_snapshot.mjs`.
Para refrescarlo con datos más recientes, solicita en Antigravity:
> Actualiza los datos del proyecto "Guatemala - santa catarina" desde el MCP de Socialinsider y regenera `public/data/ecosistema.json`.

Si más adelante cuentan con una **API Key de Socialinsider**, se puede conectar un endpoint `/api/sync` directamente contra `https://api.socialinsider.io/` para refrescar bajo demanda desde el navegador.
