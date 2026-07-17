# 🥎 Caribe Media Wiffle League — Estadísticas (PWA)

Sistema de estadísticas mobile-first para la liga, con flujo de aprobación:
los **anotadores** cargan juegos desde el terreno, quedan en cola
(`pendiente`) y solo un **admin** los aprueba antes de que impacten el
Dashboard, las tablas de líderes o de bateo/pitcheo.

App **separada** de `Blitzball-torneo` (que es la app de draft/torneo
existente): esta liga usa autenticación real de Supabase con roles, no los
códigos fijos (`ADMIN`/`CAPITANXX`) de aquel proyecto, y el modelo de datos
es distinto (stats por juego con aprobación, no acumulación en vivo por
jugada). Vive como carpeta hermana dentro del mismo repo/checkout y **usa
el mismo proyecto de Supabase** que `Blitzball-torneo` — las tablas nuevas
(`equipos`, `jugadores`, `profiles`, `juegos`, `estadisticas_jugador_juego`)
no chocan de nombre con las suyas (`teams`, `players`, `matches`, etc.), así
que ambas conviven en la misma base de datos sin conflicto. Sigue siendo
un `npm install` / `npm run dev` aparte — no comparte `node_modules` ni
puerto con la otra app (si corres las dos a la vez, usa `npm run dev --
-p 3001` aquí para evitar el choque con el puerto 3000).

## Módulos

| Módulo | Ruta | Qué hace |
|---|---|---|
| A. Dashboard | `/` | Tabla de posiciones (PJ/G/P/PCT/CA/CP/DIF), barras G-P, métricas globales |
| B. Anotación en vivo | `/anotar/nuevo` | Boxscore mobile-first: equipos, score final, stats por jugador con contadores +/- |
| C. Estadísticas individuales | `/jugadores` | Tabla de bateo (AVG) y pitcheo (SO/JG/CP) |
| D. Líderes | `/lideres` | "Los mejores de la temporada": AVG, HR, CE, JG, SO |
| E. Admin | `/admin/juegos` | Bandeja de juegos pendientes, aprobar/rechazar |

## Puesta en marcha

### 1. Supabase (el mismo proyecto que ya usa Blitzball-torneo)
1. Abre el **SQL Editor** de ese mismo proyecto de Supabase, pega
   `supabase/migrations/0001_init_league_schema.sql` y dale **Run**.
   Es aditivo: solo agrega tablas/vistas nuevas, no toca `teams`,
   `players`, `matches` ni nada de lo que ya usa el torneo.
2. Activa **Email auth** en Authentication → Providers (el torneo no lo
   necesitaba porque usa códigos fijos; esta liga sí, para los roles
   anotador/admin).
3. Bootstrap del primer admin: crea tu cuenta desde `/login`, luego en el
   SQL Editor corre una sola vez:
   ```sql
   update public.profiles set rol = 'admin' where id = '<tu-user-id>';
   ```
   (buscas tu `id` en Authentication → Users).
4. Carga tus equipos y jugadores reales (tablas `equipos` / `jugadores`) —
   por ahora a mano vía Table Editor; un CRUD de roster queda para
   una siguiente iteración del Módulo E.

### 2. Variables de entorno
Ya viene resuelto: `.env.local` es una copia del `.env` de
`Blitzball-torneo` (mismas `NEXT_PUBLIC_SUPABASE_URL` /
`NEXT_PUBLIC_SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY`). Si esas
credenciales cambian allá, cópialas de nuevo aquí.

### 3. Correr
```bash
npm install
npm run dev
```
Abre http://localhost:3000 — desde el celular, "Agregar a inicio" para
instalarla como PWA.

## Estructura de carpetas

```
src/
  app/
    page.tsx                  # Módulo A — Dashboard / posiciones
    anotar/nuevo/page.tsx      # Módulo B — anotación en vivo (server: carga equipos)
    jugadores/page.tsx         # Módulo C — tablas de bateo/pitcheo
    lideres/page.tsx           # Módulo D — líderes de la temporada
    admin/juegos/page.tsx      # Módulo E — bandeja de aprobación
    login/page.tsx             # auth (email/password vía Supabase)
    layout.tsx                 # shell + bottom nav + PWA meta
    globals.css                # tokens de tema (oscuro + neón azul/rojo)
  components/
    ui/                        # BottomNav, Tabs — genéricos, sin lógica de negocio
    dashboard/                 # StandingsTable, RecordBars (Módulo A)
    scoring/                   # ScoreEntryForm, PlayerStatRow, StatCounter (Módulo B)
    admin/                     # PendingGamesList (Módulo E)
  lib/
    supabase/client.ts         # cliente browser (Client Components)
    supabase/server.ts         # cliente server (Server Components, cookies)
    types.ts                   # tipos manuales del esquema (ver TODO ahí)
    stats.ts                   # formatPct/formatAvg (.750 estilo béisbol)
supabase/
  migrations/0001_init_league_schema.sql   # esquema + RLS + vistas
```

Cada módulo es una carpeta de ruta independiente bajo `app/`, con sus
propios componentes en `components/<módulo>/`. Los únicos elementos
compartidos entre módulos son `components/ui/` (genéricos) y `lib/`
(datos/formato). Así un módulo se puede tocar sin arrastrar a los demás.

## Notas de diseño

- **Aprobación como única fuente de verdad para el Dashboard:** las vistas
  `vista_posiciones`, `vista_bateo` y `vista_pitcheo` filtran siempre
  `estado = 'aprobado'`. Un juego pendiente o rechazado nunca se cuela en
  standings/líderes — no hace falta ningún trigger que "recalcule" nada al
  aprobar, el filtro ya lo resuelve en cada lectura.
- **Anotadores no pueden editar/borrar:** las policies de `juegos` y
  `estadisticas_jugador_juego` solo permiten `update`/`delete` a
  `is_admin()`. Un anotador solo tiene `insert` (siempre como autor, siempre
  en estado `pendiente`) y `select` de lo suyo.
- **Rechazar ≠ borrar:** un juego rechazado (`estado = 'rechazado'`) queda
  en la tabla con `motivo_rechazo`, visible para su autor, para que se
  vuelva a anotar correctamente en vez de perder el registro.

## Pendiente para la siguiente iteración

- CRUD de equipos/jugadores desde el Módulo E (hoy es solo Table Editor).
- Registrar `service worker` real (hoy el manifest está listo pero falta
  el `sw.js` para soporte offline).
- Generar `src/lib/types.ts` desde el esquema real con
  `npx supabase gen types typescript` en vez de los tipos manuales.
- Íconos PWA reales en `public/icons/` (ver README ahí).
