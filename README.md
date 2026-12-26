# Wachaka multiplayer · Event based v2

Parte del HTML más reciente de Wachaka (25 de diciembre), conserva el juego y las animaciones originales. Reemplaza el mirror de pantalla por un diario de eventos.

## Actualizar tu proyecto
1. Haz una copia de tu proyecto actual.
2. En el SQL Editor de **tu mismo Supabase**, ejecuta el contenido de `supabase/schema.sql`. Es una migración de la demo anterior; agrega `wachaka_events`, funciones SQL y políticas. No borra salas antiguas. Comprueba que ambas tablas estén en la publicación Realtime.
3. En el nuevo `multiplayer.js`, copia **tu URL de proyecto y anon/public key** de tu archivo anterior (nunca la clave service_role). No venían configuradas en el ZIP original.
4. Reemplaza `index.html`, `multiplayer.js`, y agrega `timeline.js` en el mismo directorio. Publica mediante el mismo GitHub Pages que ya uses.
5. Abre la web por HTTPS, crea una **sala nueva**, entra desde otro celular con el código. Los clientes v1 no son compatibles con salas v2. No abras el HTML como `file://` porque usa módulos JavaScript.

## Cómo funciona
- El host es la única autoridad en azar, reglas, resultados y turnos.
- Cada evento tiene una secuencia creciente y tiempo relativo al reloj monotónico del host. Dado (8 caras intermedias y resultado), saltos individuales, aterrizaje, cambio de turno, sonidos, música existente, efectos, cartas y escenas se registran explícitamente. Los invitados reconstruyen el tablero según su pantalla y reproducen animaciones localmente.
- El servidor guarda eventos en orden mediante una operación idempotente, por lotes cortos. Realtime entrega los eventos y una consulta periódica recupera los pendientes si se interrumpe la conexión. Se descartan solo duplicados, no animaciones.
- El reproductor espera los eventos que faltan y usa un pequeño búfer (320 ms) para reproducir las pausas originales. Un evento tardío desplaza la cola; no elimina saltos ni cartas. No promete latencia cero entre redes distintas.
- Las escenas complejas siguen usando su HTML/CSS público original como carga de un evento independiente. Las modificaciones pequeñas se aplican por nodos, sin reemplazar el tablero ni reiniciar una escena por cambios en otra sección.
- El host no envía el mazo, controles de moderación ni atributos privados. Los invitados no ejecutan lógica de juego y sus tableros se ajustan a su propia pantalla.
- Esta versión es para una sesión activa: si el jugador recarga completamente deberá volver a entrar en una sala nueva. Un corte temporal de red sin recargar se recupera automáticamente. Si el host cierra la página se pierde el control de esa sala.

## Pruebas
- `node tests/timeline.test.mjs`: prueba secuencia, duplicados, respuesta de publicación perdida y conservación de pausas.
- `node tests/browser.cjs`: prueba integral preparada con Playwright (host, invitado móvil y escritorio, transporte simulado con retrasos y duplicados). Necesita Node, Playwright y Chromium instalados. Puedes indicar `CHROMIUM_PATH`; si no, usa el navegador de Playwright. 
- Para probar Supabase real, configura tus claves, aplica la migración y prueba dos dispositivos. No se ha verificado con tu instancia real.

## Seguridad y limpieza
Es una demo pública por código, no un producto con autenticación. Las escrituras de eventos requieren la clave del host y las de lobby son atómicas; las lecturas siguen siendo anónimas y no hay control de acceso por usuario o limpieza automática. No guardar información personal ni usar este esquema abierto para producción.

## v3.1 · Controles originales desde los celulares
En el SQL Editor de tu proyecto Supabase, ejecuta **`supabase/interaction-v3.sql`** después de haber aplicado `schema.sql`. No es necesario cambiar la clave pública ni borrar salas. La web detecta la migración; hasta que se aplique, se mantiene el modo espectador v2. Crea una sala nueva después de aplicarla.

- El jugador de turno puede tirar el dado, continuar, elegir Mayor/Menor, Verdad/Reto, opciones de eventos y repartir sorbos. Los demás no pueden ejecutar sus controles. El jugador usa los mismos botones y avatares de la escena: no existe una interfaz secundaria ni un sistema de votos. El host puede moderar como antes.
- En «Es un 10 pero…», la carta numérica se entrega únicamente al celular del jugador del turno mediante un canal privado. Los otros ven el reverso y adivinan en persona. El jugador o el host marca el resultado con los botones originales y la carta se revela recién al resolver. «2 verdades y 1 mentira» funciona como el original. Mayor/Menor conserva la carta pública.
- Las acciones y secretos no forman parte del diario público de animaciones. El servidor asigna un token privado por jugador y el host valida etapa, jugador, acción y duplicados antes de modificar el juego. El host conserva sus controles para resolver casos presenciales.
- Para probar: `node tests/interaction.test.mjs`, `node tests/rooms.test.mjs`, `node tests/timeline.test.mjs`. La prueba Playwright `tests/browser.cjs` contempla turnos y repartos con controles originales, así como cartas privadas con una red simulada.

Esta revisión utiliza la misma migración de v3: si ya la ejecutaste, no necesitas ejecutar SQL adicional.

## v3.2 · Menos latencia
- El envío agrupa durante 8 ms (antes 35 ms) y el reproductor arranca con un búfer de 65 ms (antes 320 ms).
- Las acciones de un invitado avisan al host por Realtime Broadcast antes y después de escribir; los avisos no contienen acciones, credenciales ni números secretos. El host consulta el RPC autenticado, con polling de respaldo.
- Los eventos siguen persistiendo en Supabase: los avisos aceleran la recuperación, no sustituyen el diario. El cliente reproduce en orden, deduplica, recupera huecos y vuelve a sincronizar el reloj durante pausas naturales.
- No requiere otro SQL. La latencia real depende de la conexión y la región de Supabase.

## v3.3 · Vía rápida firmada
El host transmite los eventos públicos mediante un canal Realtime firmado con una clave efímera ECDSA, en paralelo a la escritura persistente. El cliente verifica la firma y la sala antes de reproducirlos; si falla la firma, la red o el tamaño del paquete, el diario de Supabase sigue siendo el respaldo. Los jugadores registran su clave pública a través del RPC autenticado y sus acciones no textuales también pueden llegar al host sin esperar a Postgres. El host sigue validando el jugador y la etapa, deduplica la misma acción y nunca recibe secretos por el canal público. Las cartas privadas y los textos personalizados conservan sus canales autenticados. No requiere migraciones nuevas.

## v3.4 · Interfaz
Ambos tipos de reparto muestran los mismos avatares con nombre, cervezas y cantidad asignada. Seleccionar o deseleccionar mantiene las reglas originales: cantidad por persona o total a distribuir. El resumen muestra los sorbos de cada jugador. Se pulió la entrada, lobby, editor, panel de turno, cartas, controles, lista de jugadores, reglas y moderación, con ajustes compactos para móvil y tema oscuro. No cambia la arquitectura de sincronización ni requiere nuevo SQL.

## v3.5 · Reparto limpio
El selector vuelve a mostrar personajes sueltos, sin tarjetas, nombres visibles ni anillos. Al seleccionar, las cervezas aparecen a su lado con el número correspondiente. Se mantienen los nombres accesibles, ambos modos de reparto, el resumen compacto y todas las demás mejoras de interfaz.

## v3.8 · Mesa, cartas y objetos
- El host intercambia asientos tocando dos personajes en la mesa cuadrada. El orden horario se usa para turnos y para cartas de izquierda/derecha; una instantánea autenticada comparte la disposición con los invitados y se solicita al entrar o reconectar.
- El Cuarto Rey usa las reglas actualizadas; el vaso completo tiene su contador separado de los sorbos. El ocho reparte exactamente dos entre los demás y el nueve solo ofrece Nunca Nunca.
- Pase escolar y Cuchillo aparecen en Kiosko. Se usan al comenzar el turno, en vez de tirar el dado. Pase escolar lleva a la Botillería distinta más cercana; Cuchillo activa el evento virtual de cogoteo, que ya no aparece al azar en Botillería.
- El host deja de consultar el lobby al comenzar la partida. No hace falta ejecutar SQL adicional; las salas previas y los datos históricos no se eliminan automáticamente.

## v3.9 · Luna, arena digital
La casilla Luna abre siete juegos de 22–28 segundos; el host calcula los resultados, los celulares mandan acciones autenticadas en lotes, y la arena del tablero recibe instantáneas firmadas con recuperación periódica por el diario. No se guardan todos los fotogramas. La palabra de Dibujo express y las respuestas se mantienen privadas por el RPC existente. Los mejores de una prueba individual eligen a quién asignar un sorbo; un empate en el corte comparte premio. En equipo, la derrota asigna dos sorbos por integrante; empate no asigna. Incluye mesas con vasos individuales y picoteo ilustrado. No requiere migraciones SQL.

### Pulido de Luna
Las fichas saltan escalonadamente desde su posición real del tablero, con impulso, arco, sombras y aterrizaje; en celular la arena se amplía y deja el mando debajo, sin la lista de jugadores ni el panel de turno. Micro en puerto usa cuatro flechas (también WASD o teclado, mantener pulsado), tráfico compartido y monedas. El movimiento del jugador se predice localmente, mientras el host resuelve colisiones y puntos. Los mandos envían ventanas acumulativas firmadas con confirmación de secuencia en los frames; ante pérdida se reenvían sin duplicar acciones y hay respaldo RPC con límite de frecuencia. Las respuestas privadas de Dibujo se envían solo por RPC; no se requiere SQL adicional.

### Luna · simulación local y mesa
En Micro en puerto cada celular simula los saltos entre una cuadrícula de 5 × 3 con un reloj local y un circuito sembrado; el host valida la misma simulación, reproduce las direcciones fechadas y confirma el marcador. La pista conserva sus nodos SVG y mueve sus transformaciones, sin reconstruir personajes por fotograma. Las flechas se mantienen pulsadas o se desliza el dedo entre ellas (también teclado); los demás jugadores se interpolan. Las acciones de la ronda tienen compensación limitada y una breve ventana final de sincronización. Luces reproduce sus señales localmente y deja un segundo de preparación solo antes de la primera secuencia; Semáforo usa una pista compartida con rivales transparentes en el mando y un marcador compacto; Semáforo, Equilibrio, cuerda y dibujo predicen acciones pendientes. Encuentra muestra cuatro avatares, uno distinto; cada persona pasa a su siguiente reto inmediatamente y gana quien más acierta (empates comparten). La mesa tiene sillas, posturas sentadas, textura de madera, cerámicas y vasos individuales. Sin migración SQL.

## v4.0 · La mesa viva
El mapa conserva sus 26 casillas y la única Luna. En el lobby, el host puede escoger duración libre, 5 o 10 rondas, puntos virtuales sin alcohol y una bienvenida Luna opcional (sin penalizaciones ni consumir un turno). El cierre recoge estadísticas de tiradas, votos, minijuegos, objetos e impostor, no de consumo. Cascada tiene un máximo de 3 y el Cuarto Rey es un reto opcional sin beber o cuatro puntos virtuales según el modo.

El dado tiene saltos intermedios rápidos y aterrizaje marcado; eventos sencillos avanzan solos después de mostrar el resultado, las decisiones y conversaciones se confirman. Kiosko ofrece dos opciones y permite sustituir un objeto al estar lleno. Boleto de micro (±1), comodín de repetir dado y duelo digital de reflejos se integran con el turno. Los objetos del inventario se autorizan por propietario, etapa y condiciones, también fuera del turno para las reacciones; una ventana breve aparece solo si alguien puede responder. Las votaciones de Podcast son privadas por RPC y revelan el conteo agregado al finalizar, empate sin penalización.

Los minijuegos mantienen predicción local; tráfico progresivo con faros y monedas de riesgo, señales audibles, dificultad progresiva de Encuentra, impulsos coordinados del equipo, física visual de Equilibrio y dibujo con pinceles, pistas y rotación. El tablero incorpora visitas y pequeñas animaciones de los propios personajes. Las preferencias de partida se comparten firmadas con la mesa y en el estado público, no requieren una migración SQL.

## v4.1 · Ciudad impredecible y mando móvil
Una bandada de palomas alza el vuelo ocasionalmente en el centro de la ciudad, sin modificar el juego. Se eliminan los peatones decorativos; se conservan las palomas y el tráfico habitual. El efecto local se suspende en minijuegos, en pestañas en segundo plano y con movimiento reducido. No genera eventos de red. Cuando una ficha cae en Kiosco o Botillería, recorre el tablero hasta la puerta real, abre el local y permanece dentro hasta terminar el turno, visible por la vitrina. En Podcast permanece sentado en el paradero. El evento de salida reproduce el regreso a su casilla antes del siguiente turno. El evento aparece después de un breve momento de entrada; la posición lógica no cambia. El desplazamiento de las fichas conserva saltos de 295 ms intermedios y 520 ms en la llegada final: el reloj local interpola posición y pose SVG cuadro a cuadro, incluso si el navegador desactiva las animaciones CSS. Con movimiento reducido se utiliza un arco más suave. El ritmo y los eventos de salto existentes se conservan en anfitrión y participantes. Los avatares viajan entre la lista de jugadores y la cabecera de turno en ambos tamaños de pantalla, con escala adaptada y una sombra suave. Mientras el avatar está en la cabecera, su retrato original no aparece en la lista.

En celulares el tablero cabe en un área flexible, sin quedar detrás del panel del turno. La lista de jugadores es horizontal y mantiene a la vista tu ficha, tus objetos y puntos; las reglas se consultan desde el botón compacto y el tablero se puede ampliar con el control de vista existente. El panel del turno tiene desplazamiento propio para escenas largas. Se conservan las 26 casillas y los mandos originales. En `mobile.html` se puede probar el juego real desde el computador con tamaños de pantalla de celular.

Las animaciones de cartas, dado, fichas, reparto y resultados se pulieron sin cambiar la secuencia ni la sincronización. El cogoteo vuelve al azar en Botillería y continúa disponible como objeto; es un evento ficticio del tablero.

### Preferencia de movimiento
El botón de la cabecera cambia entre automático (según el sistema), completo y reducido. El enlace `?motion=full` activa y guarda localmente las animaciones completas; `?motion=auto` vuelve a respetar el sistema. No cambia los ajustes de Windows ni la sala.

Cascada cuenta las vueltas físicas del jugador que cae en esa casilla (1 punto o sorbo opcional por vuelta en curso, con tope de 3 por evento), no el número de veces que se activa. Los boletos y pases actualizan el progreso por casilla; pasar y retroceder por Salida no duplica vueltas. La animación de olas se reproduce localmente con un evento visual.

### Tablero móvil estable
La altura de la zona del tablero depende del tamaño de pantalla, no de cuántos botones, tarjetas ni ítems tenga el turno. Las tarjetas crecen hacia arriba como una hoja superpuesta con desplazamiento interno; el control Tablero/Turno minimiza o recupera la hoja sin cambiar de escala. La fila de jugadores permanece fija en la parte inferior, con inventario accesible. Luna conserva su arena a pantalla completa.
