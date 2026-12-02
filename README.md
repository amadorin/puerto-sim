# ⛰️ MeetKom Virtual

MeetKom Virtual: simulador de puertos de montaña y **rutas libres** para entrenar en rodillo, al estilo Zwift, pero con **la carretera real**:
imágenes de **Google Street View** que avanzan según tu velocidad, **altimetría real** y control de la
resistencia de tu rodillo inteligente (**Tacx Flux S** y cualquier rodillo **FTMS**) por **Bluetooth** desde el navegador.

Sin instalar nada: es una web estática (HTML + JavaScript).

👉 **Úsalo en [amadornieto.es/rodillo](https://amadornieto.es/rodillo/)** (también en [GitHub Pages](https://amadorin.github.io/puerto-sim/)).

## Funcionalidades

- 🔗 **Web Bluetooth**: conexión directa del navegador al rodillo
  - **FTMS** (Fitness Machine Service, estándar): Tacx Flux S con firmware reciente, Wahoo, Elite, Saris…
  - **Tacx FE-C sobre BLE** (protocolo nativo de Tacx), elegible en *Protocolo*
  - **Cycling Power** como respaldo de solo lectura (potenciómetros)
  - **Pulsómetro** BLE opcional
- 🏔️ **Modo simulación**: se envía la pendiente real al rodillo (con % de dificultad ajustable)
- 🚴 **Física realista**: la velocidad virtual sale de tu potencia, tu peso, la pendiente, el rozamiento y el aire
- 📷 **Fotos reales de Google Street View, sin clave**: la imagen va avanzando por la carretera real según tu velocidad
  (dos visores en doble buffer con fundido y zoom progresivo para dar sensación de avance continuo)
  - Con API key opcional se usa la API interactiva: panoramas cada ~10 m y transiciones más suaves
- 🛣️ **Rutas reales**: el trazado sale de OpenStreetMap (OSRM) y la altitud del DEM Copernicus (Open-Meteo). Se guardan en caché en el navegador
- 🗺️ Minimapa topográfico (OpenTopoMap) y perfil coloreado por pendiente
- 🎮 Vista **3D de respaldo** (sin clave ni cobertura de Street View), con las curvas reales de la carretera, mojones kilométricos y pancarta en la cima
- 📂 **Importación de GPX** (por ejemplo, exportado desde Strava, Komoot o Garmin)
- 🗺️ **Ruta libre**: sal de donde quieras y llega a otro sitio (ej. Sanse → Miraflores). Geocodifica los dos puntos
  (Nominatim), te pinta el **track** por carretera (OSRM) con su desnivel real y, como no hay fotos del recorrido,
  se ve **planchado en virtual** (carretera 3D con las curvas reales y minimapa)
- 💾 **Exportación TCX** con potencia, cadencia, pulso, distancia y altitud (Strava / Garmin Connect / TrainingPeaks)
- 📊 Resumen: potencia media, normalizada, IF, W/kg, **VAM**…
- 🧪 **Simulador** de rodillo para probar sin hardware (↑/↓ cambian la potencia)

### Puertos incluidos

| Puerto | Salida | Distancia | Desnivel |
|---|---|---|---|
| 🇪🇸 Puerto de la Morcuera | Miraflores de la Sierra (sur) | ~9.4 km | ~620 m |
| 🇪🇸 Puerto de la Morcuera | Rascafría (norte) | ~15 km | ~615 m |
| 🇪🇸 Puerto de Canencia | Miraflores de la Sierra (sur) | ~7.6 km | ~370 m |
| 🇪🇸 Puerto de Canencia | Canencia (norte) | ~9.3 km | ~370 m |
| 🇪🇸 Rat Penat | Port Ginesta, Sitges | ~4.7 km | ~450 m |
| 🇪🇸 Rat Penat | Plana Novella, Olivella | ~5.7 km | ~200 m |
| 🇫🇷 Alpe d'Huez | Bourg-d'Oisans | ~15 km | ~1100 m |
| 🇪🇸 L'Angliru | La Vega (Riosa) | ~12.5 km | ~1250 m |
| 🇪🇸 Lagos de Covadonga | Covadonga | ~12.4 km | ~840 m |
| 🇫🇷 Col du Tourmalet | Luz-Saint-Sauveur | ~19 km | ~1400 m |
| 🇮🇹 Passo del Mortirolo | Mazzo di Valtellina | ~11.3 km | ~1300 m |
| 🇫🇷 Mont Ventoux | Bédoin | ~21.8 km | ~1560 m |

Para añadir un puerto basta con añadir una entrada en `js/routes.js` con las coordenadas de salida y de cima
(`waypoints`). Si hace falta forzar el camino, se pueden poner puntos intermedios.

## Uso

1. Abre la web en **Google Chrome** o **Microsoft Edge** (Safari y Firefox no soportan Web Bluetooth).
2. **Cierra la app de Tacx/Zwift** y cualquier otra que esté conectada al rodillo: la Flux S solo admite una conexión Bluetooth a la vez.
3. *Conectar rodillo* → elige tu Tacx en la ventana del navegador.
4. Pon tu peso, el de la bici y la dificultad (100 % = pendiente real).
5. Deja marcada la vista **Imágenes reales**: funciona sin clave. (Opcional: pega una API key de Google Maps para que sea más fluido.)
6. Elige un puerto y dale a **¡A rodar!**

Atajos: `Espacio` pausa · `V` cambia de vista · `↑/↓` potencia del simulador.

> En macOS, la primera vez Chrome pedirá permiso de Bluetooth (Ajustes del Sistema → Privacidad → Bluetooth).

### Notas sobre la Tacx Flux S

- Actualiza el firmware con la app **Tacx Utility** para tener FTMS. Si FTMS da problemas, elige *Tacx FE-C* en *Protocolo*.
- La Flux S simula pendientes de hasta **~10 %**. En rampas más duras (Angliru, Mortirolo) el rodillo se queda en su máximo,
  pero la velocidad virtual sí sigue la pendiente real, así que irás igual de lento que en la carretera.

## Street View: sin clave o con API key

**Sin clave (por defecto)** se usa el visor incrustable de Google Maps (el mismo que genera *Compartir → Insertar mapa*).
Cada vista tarda 1,5–3 s en cargar, así que las fotos se espacian por tiempo: subiendo a 10 km/h verás una
nueva cada ~10 m; bajando rápido, cada 50–80 m. Entre foto y foto un zoom suave simula el avance.

**Con API key (opcional)** se usa la Maps JavaScript API: localiza cada panorama a lo largo de la ruta y los encadena
cada ~10 m, con transiciones más suaves. Para activarla:

1. Entra en [Google Cloud Console](https://console.cloud.google.com/), crea un proyecto y activa la facturación.
2. Activa **Maps JavaScript API**.
3. Crea una **API key** en *APIs y servicios → Credenciales* y **restríngela**:
   - *Restricción de aplicación*: sitios web → `https://amadornieto.es/rodillo/*`, `https://amadorin.github.io/*` y `http://localhost:*`
   - *Restricción de API*: solo Maps JavaScript API
4. Pégala en la pantalla de inicio. Se guarda **solo en tu navegador** (`localStorage`) y nunca se sube al repositorio.

Google Maps Platform tiene un tramo gratuito mensual por producto; un uso personal normalmente queda dentro, pero
revisa los [precios actuales](https://mapsplatform.google.com/pricing/) y configura cuotas o alertas de presupuesto.

Con clave, si un tramo no tiene cobertura de Street View la app cambia sola a la vista 3D. Sin clave no se puede
detectar la cobertura: si un tramo sale en gris, pulsa `V` para pasar a la vista 3D.

## Desarrollo local

Web Bluetooth necesita HTTPS o `localhost`:

```bash
python3 -m http.server 8000
# abre http://localhost:8000
# demo sin rodillo: http://localhost:8000/?demo=angliru&km=5
```

No hay que compilar nada ni instalar dependencias.

### Estructura

```
index.html            interfaz
css/styles.css
js/main.js            lógica de la app, bucle principal, HUD
js/physics.js         modelo de velocidad (potencia → velocidad)
js/routes.js          puertos, clase Route (altitud, pendiente, posición, rumbo)
js/geo.js             trazado real (OSRM) + altitud (Open-Meteo) con caché
js/gpx.js             importación de GPX
js/free-route.js      ruta libre: geocodificación (Nominatim) + track (OSRM) + altitud
js/recorder.js        grabación y exportación TCX
js/ble/trainer.js     selección del protocolo del rodillo
js/ble/ftms.js        FTMS (Indoor Bike Data + Control Point)
js/ble/tacx-fec.js    Tacx ANT+ FE-C sobre BLE (páginas 16, 25, 51, 55)
js/ble/cycling-power.js
js/ble/heartrate.js
js/ble/simulator.js   rodillo virtual
js/render/streetview.js        Street View con API key (doble buffer + fundido)
js/render/streetview-embed.js  Street View sin clave (iframes en doble buffer)
js/render/road3d.js      carretera pseudo-3D
js/render/profile.js     perfil de altitud
js/render/minimap.js     minimapa Leaflet
```

## Próximas ideas

- Modo ERG y entrenamientos estructurados (.zwo)
- "Fantasma" con tu mejor tiempo o con un ritmo objetivo
- Exportación FIT
- Imágenes de [Mapillary](https://www.mapillary.com/) como alternativa gratuita a Street View
- Apple Look Around (MapKit JS): hoy apenas tiene cobertura en puertos de montaña y exige cuenta de Apple Developer

## Créditos

Datos de mapas © colaboradores de OpenStreetMap · Rutas: OSRM · Altimetría: Open-Meteo / Copernicus DEM ·
Mapa: OpenTopoMap · Imágenes: Google Street View.
