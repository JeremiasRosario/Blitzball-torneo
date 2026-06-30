# ⚾ Torneo Draft

App para organizar un torneo con **votación de jugadores**, **capitanes automáticos** y un
**draft serpiente por tiers** en vivo (remoto, en tiempo real) para que los equipos queden lo
más equilibrados posible.

## Cómo funciona

1. **Crear torneo** → defines nombre, nº de equipos (capitanes), jugadores por equipo y pegas la
   lista de jugadores.
2. **Votación** → compartes un enlace; cada persona puntúa del 1 al 100 a todos los jugadores. La
   app promedia y saca el **overall** de cada uno.
3. **Capitanes** → los jugadores con mayor overall (tantos como equipos) se vuelven capitanes
   automáticamente.
4. **Draft en vivo** → cada capitán entra con su enlace privado y elige por turnos. En cada ronda
   se libera un **tier** de overall y cada capitán se lleva exactamente un jugador de ese tier; el
   orden se invierte cada ronda (formato serpiente). Resultado: equipos parejos por diseño.
5. **Resultado** → el tablero muestra la suma de overall (Σ) de cada equipo para ver el equilibrio.
6. **Temporada** → al terminar el draft, el torneo entra en fase `season`: calendario de partidos,
   marcador en vivo por entrada (outs/strikes/bolas, jugada a jugada), tabla de posiciones, stats
   de jugadores, reglas, anuncios, chat de la liga y galería de fotos/videos.

El acceso es por **enlaces secretos** (admin, votación y uno por capitán). No hay contraseñas. Los
mismos enlaces de admin y de cada capitán siguen funcionando durante toda la temporada.

---

## Puesta en marcha (local)

### 1. Crear el proyecto en Supabase
1. Entra a https://supabase.com y crea un proyecto (gratis).
2. Abre **SQL Editor**, pega el contenido de [`supabase/schema.sql`](supabase/schema.sql) y dale **Run**.
3. Pega también [`supabase/migrations/0002_season.sql`](supabase/migrations/0002_season.sql) y dale
   **Run** (agrega las tablas de la temporada: partidos, reglas, anuncios, chat, galería — es
   aditivo, no toca lo que ya creaste en el paso 2). Si tu proyecto ya tenía torneos en fase
   `done`, este script los pasa automáticamente a `season`.
4. Ve a **Project Settings → API** y copia:
   - `Project URL`
   - `anon public` key
   - `service_role` key (¡secreta!)

### 2. Variables de entorno
Copia `.env.local.example` a `.env.local` y rellena:

```
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...
```

### 3. Correr
```bash
npm install
npm run dev
```
Abre http://localhost:3000

---

## Desplegar en Vercel

1. Sube el repo a GitHub.
2. En https://vercel.com → **New Project** → importa el repo.
3. En **Environment Variables** agrega las 3 variables del `.env.local`.
4. Deploy. Listo: comparte la URL pública.

> El draft funciona en tiempo real gracias a **Supabase Realtime**, así que todos los capitanes ven
> los picks al instante desde sus dispositivos.

---

## Notas de diseño

- **Equilibrio:** los jugadores draftables se ordenan por overall y se parten en tiers de tamaño
  = nº de equipos. Como cada equipo toma uno de cada tier y el orden es serpiente, los totales
  quedan casi idénticos. El capitán con menor overall elige primero, para compensar.
- **Seguridad:** las claves/tokens viven en tablas sin acceso público (RLS). Toda escritura pasa
  por el servidor (`service_role`) que valida el token y el turno. El navegador solo lee datos
  públicos y se suscribe a cambios.

## Estructura

```
src/
  app/
    page.tsx                  # crear torneo
    admin/[id]/page.tsx       # panel del organizador (fases + enlaces)
    vote/[id]/page.tsx        # votación
    draft/[id]/page.tsx       # tablero del draft en vivo
    season/[id]/              # temporada: posiciones, calendario, marcador en vivo,
                               # rosters/stats, reglas, anuncios, chat, galería
    api/                      # route handlers (escrituras validadas)
  lib/
    draft.ts                  # lógica pura del snake draft por tiers
    season.ts                 # standings + lógica pura del marcador en vivo
    supabase.ts               # clientes (browser anon / server service_role)
    useTournament.ts          # hook realtime (votación/draft)
    useSeason.ts              # hook realtime (temporada)
supabase/schema.sql                    # esquema base + RLS + realtime
supabase/migrations/0002_season.sql    # esquema de la temporada (aditivo)
```
