# Wachaka — demo multijugador (base)

## Arquitectura
- `index.html`: juego original, sin alterar.
- GitHub Pages: publica la web.
- Supabase: salas, estado persistente y actualizaciones en tiempo real.
- No requiere misma red Wi-Fi: se entra con código de sala.

## Configuración mínima
1. Crea un proyecto en https://supabase.com/.
2. En SQL Editor ejecuta `supabase/schema.sql`.
3. En Project Settings → API copia Project URL y anon/public key.
4. Pega ambos valores en `multiplayer.js`.
5. Sube todo el contenido del proyecto a un repositorio GitHub.
6. En Settings → Pages activa Deploy from branch → `main` → `/root`.

## Importante: esto es el esqueleto de red, no el multijugador terminado
El HTML original sigue funcionando como juego local. Para completar la demo hay que conectar sus funciones existentes con `multiplayer.js`:
- `S` / editor de personaje: conservar el personaje creado por cada invitado antes de unirse.
- `PL` y `addPlayer()`: importar al lobby los personajes de la sala.
- `startGame()` y objeto global `G`: el host inicia y publica el estado inicial.
- `roll()`, `resolve()`, `nextTurn()`, `drink()`, `drinkAll()` y acciones del host: después de cada cambio, publicar el estado.
- Los invitados reciben cambios con `watchRoom()` y solo renderizan; no ejecutan acciones de host.
- Añadir una vista móvil de espectador y filtrar contenido privado (respuestas/pistas ocultas) antes de publicar eventos.

## Seguridad
La política SQL está abierta para facilitar una demo rápida. Cualquier persona con acceso al proyecto podría leer/modificar salas. No usar con datos personales ni publicar como producto real. Para producción, implementar autenticación y políticas RLS que validen host/jugador del lado servidor.
