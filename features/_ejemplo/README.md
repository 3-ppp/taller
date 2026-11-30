# Feature modelo (`_ejemplo`)

Esta carpeta es un ejemplo completo y funcional para que vos y tu agente vean cómo se arma una feature dentro de `taller.puaj.club`.

Solo aparece en desarrollo local (`devOnly: true` en `manifest.json`). No la modifiques: tomala como referencia para tu carpeta en `features/<tu-feature>/`.

## Archivos

| Archivo | Quién lo escribe | Para qué sirve |
|---|---|---|
| `manifest.json` | Docente | Nombre y orden en la barra de navegación |
| `CONTRACT.md` | Persona A + Persona B | Acuerdo de endpoints y formato JSON |
| `schema.sql` | Persona A | Tablas e índices en PostgreSQL (`CREATE TABLE IF NOT EXISTS`) |
| `routes.js` | Persona A | Endpoints Express montados en `/api/f/_ejemplo` |
| `panel.js` | Persona B | Pantalla de la feature (`export async function mount(...)`) |
| `panel.css` | Persona B | Estilos opcionales (siempre bajo `[data-feature="..."]`) |
