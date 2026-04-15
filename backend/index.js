const express = require('express');
const cors = require('cors');
const Redis = require('ioredis');

const app = express();
app.use(cors());
app.use(express.json());

// Conexión a Redis (Apunta al contenedor de Docker)
const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

// Test de conexión
app.get('/api/ping', (req, res) => {
    res.json({ message: '¡Backend conectado!' });
});

// ==========================================
// PUNTO 2: Endpoint para agregar lugares
// ==========================================
app.post('/api/lugares', async (req, res) => {
    const { grupo, nombre, latitud, longitud } = req.body;

    if (!grupo || !nombre || !latitud || !longitud) {
        return res.status(400).json({ error: 'Faltan datos (grupo, nombre, latitud, longitud)' });
    }

    try {
        const key = `geo:${grupo}`;
        // GEOADD recibe LONGITUD primero y luego LATITUD
        await redis.geoadd(key, longitud, latitud, nombre);

        res.json({
            message: `Lugar '${nombre}' agregado correctamente a la categoría '${grupo}'.`
        });
    } catch (error) {
        console.error("Error guardando en Redis:", error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

// ==========================================
// PUNTO 3: Lugares a 5 km de distancia
// ==========================================
app.post('/api/lugares/cercanos', async (req, res) => {
    const { latitud, longitud } = req.body;

    if (!latitud || !longitud) {
        return res.status(400).json({ error: 'Faltan tus coordenadas (latitud, longitud)' });
    }

    const grupos = ['cervecerias', 'universidades', 'farmacias', 'emergencias', 'supermercados'];
    const resultados = {};

    try {
        for (const grupo of grupos) {
            const key = `geo:${grupo}`;

            // GEOSEARCH busca en un radio de 5km y devuelve la distancia
            const lugares = await redis.geosearch(
                key,
                'FROMLONLAT', longitud, latitud,
                'BYRADIUS', 5, 'km',
                'WITHDIST'
            );

            resultados[grupo] = lugares.map(lugar => ({
                nombre: lugar[0],
                distanciaKm: parseFloat(lugar[1])
            }));
        }

        res.json({
            mensaje: "Búsqueda exitosa a 5km a la redonda",
            ubicacion_usuario: { latitud, longitud },
            resultados
        });
    } catch (error) {
        console.error("Error buscando en Redis:", error);
        res.status(500).json({ error: 'Error calculando distancias' });
    }
});

// ==========================================
// PUNTO 4: Distancia a un punto elegido
// ==========================================
app.post('/api/lugares/distancia', async (req, res) => {
    const { latitud, longitud, grupo, nombreLugar } = req.body;

    if (!latitud || !longitud || !grupo || !nombreLugar) {
        return res.status(400).json({ error: 'Faltan datos (latitud, longitud, grupo, nombreLugar)' });
    }

    const key = `geo:${grupo}`;
    const usuarioTemp = `usuario_${Date.now()}`; // Creamos un ID temporal único

    try {
        // 1. Agregamos al usuario a la base de datos temporalmente
        await redis.geoadd(key, longitud, latitud, usuarioTemp);

        // 2. Calculamos la distancia exacta en kilómetros
        const distancia = await redis.geodist(key, usuarioTemp, nombreLugar, 'km');

        // 3. Borramos al usuario temporal usando ZREM (los índices GEO son ZSETS en Redis)
        await redis.zrem(key, usuarioTemp);

        if (!distancia) {
            return res.status(404).json({ error: 'No se pudo calcular la distancia. ¿Estás seguro de que el lugar existe?' });
        }

        res.json({
            origen: "Tu ubicación",
            destino: nombreLugar,
            categoria: grupo,
            distancia_exacta_km: parseFloat(distancia)
        });
    } catch (error) {
        console.error("Error calculando distancia exacta:", error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
    console.log(`Servidor corriendo en puerto ${PORT}`);
});