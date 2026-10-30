# Panel Comercial — frontend

Interfaz web del panel que usa el equipo comercial de Apprecio.
Producción: https://salvaradoh.github.io/panel-comercial/


## Reglas
- **Verificar con `npm run build`** (corre `tsc -b && vite build`). `npx tsc --noEmit` sale
  con exit 0 aunque el código no compile. No digas "listo" sin haberlo corrido.
- Instalar con `npm install --legacy-peer-deps` (obligatorio: React 19 vs peer de react-simple-maps).
- Publicar = push a `main`. El GitHub Action `publicar.yml` buildea y escribe `gh-pages`;
  nunca editar `gh-pages` a mano. Si el build falla, no se publica nada.
- Falta `.env.local` (no está versionado): pedirlo al responsable del panel por un canal privado.
- No hay backend en este repo. No inventes rutas ni campos: lee cómo los usan los hooks
  de `src/hooks/` y, si falta algo, pide el cambio al responsable del backend.

## Convenciones que no se rompen
- Acento `#0097A7`; `tabular-nums` en cifras alineadas.
- Tablas móviles: misma `<table>` con `tabla-apilable` (o `tabla-apilable-vp`); toda `<td>`
  con `data-label`, `data-titular` o `data-sin-etiqueta`. Verificar con `node scripts/verificar-tablas.cjs`.
- Nunca `100vh`: usar `.shell-alto` o `.alto-modal`.
- Los ids de los tabs no se renombran aunque cambie la etiqueta (alimentan la analítica).
- Español neutro en textos para ejecutivos, sin voseo ("puedes", no "podés").
- El panel es un sitio público en GitHub Pages: nunca poner credenciales, nombres de
  clientes ni datos internos en el código ni en los docs. Los datos llegan por la API con login.

