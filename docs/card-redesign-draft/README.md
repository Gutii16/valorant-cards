# Borrador de Rediseño de Cartas y Modal de Lore (`valorant-cards`)

> **Estado:** Solo documentación y vistas previas locales. **No aplicado todavía** al código de producción (`src/`).

## Archivos incluidos (ábrelos directamente en tu navegador)

1. **`draft-v2-front-back-modal.html`** — Draft principal actualizado:
   - Anverso con cortes tácticos, rareza, estrellas, valor en la propia carta (`KC` / `VP`) y giro 3D.
   - Modal combinado: **Archivo de Lore · VALORANT** + Colección + Publicación + Valor y Obtención + Estado en tu álbum + economía (GC / XP) + botón desplegable **`Ver metadatos de la carta`**.
   - Eliminada la línea redundante superior encima del bloque de Lore.
2. **`draft-backs-3-styles.html`** — 3 propuestas de cambio de look para el reverso (con `public/logo.png` y diferenciación visual para las 5 rarezas: Común, Poco Común, Rara, Épica y Legendaria):
   - **Propuesta A · Escudo Táctico Foil** (malla diamante + anillo hexagonal orbital + cinta de rareza).
   - **Propuesta B · Dossier Protocolo** (carbono + haz de luz vertical + marca de agua gigante + placa inferior `EDICIÓN ...`).
   - **Propuesta C · Sello Reliquia** (rayos radiales geométricos + doble bisel metálico + cápsula luminosa de rareza).
3. **`draft-v1-initial-comparison.html`** — Primera comparativa inicial (Diseño Nuevo vs. Diseño Actual).

## Requisitos cerrados hasta ahora (para cuando decidas aplicarlo)

- **Arte oficial:** Todas las cartas seguirán usando sus imágenes HD reales de `valorant-api.com` (`card.frontImageUrl` a través de `<CardArtwork />`).
- **Valor en la carta:** Mantener la etiqueta de valor (`5.000 KC`, `1.775 VP`, etc.) visible directamente en el anverso de la carta.
- **Modal combinado:**
  - Sin la línea de descripción repetitiva arriba del bloque de Lore.
  - Bloque **Archivo de Lore · VALORANT** (cita, origen e historia cuando exista lore oficial de agentes/mapas/skins/accesorios, con fallback limpio).
  - Mantener `Colección`, `Publicación`, `Valor y Obtención en VALORANT` y `Estado en tu álbum` (copias, duplicados, fecha) + datos de reciclaje/XP.
  - **Metadatos colapsables:** Ocultos por defecto detrás del botón clicable **`Ver metadatos de la carta`**.
- **Interacción tras abrir sobre:** Permitir hacer click en cualquier carta recién abierta desde la web (o en el historial de `!pack`) para abrir directamente este modal con su Lore.
- **Reverso:** Elegir estilo definitivo (A, B, C o mezcla) manteniendo el logo actual (`public/logo.png`) e indicando claramente la rareza.

## Archivos de `src/` que se tocarán cuando lo apruebes

- `src/components/cards/collectible-card.tsx` (nuevo marco del anverso + valor)
- `src/components/cards/card-inspect-modal.tsx` (reverso elegido + modal combinado + Lore + `Ver metadatos`)
- `src/components/cards/card-visuals.ts` (estilos y variantes por rareza)
- `src/modules/packs/presentation/pack-opening-stage.tsx` (click en cartas recién abiertas → modal de Lore)
- Nuevo helper de Lore (`src/modules/cards/domain/lore.ts`) enriquecido con lore oficial de VALORANT
