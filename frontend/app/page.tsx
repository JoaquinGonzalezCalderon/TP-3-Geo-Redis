"use client";
import { useState, FormEvent } from "react";

// 1. Definimos los "tipos" para que TypeScript no se queje
interface Lugar {
  grupo: string;
  nombre: string;
  latitud: number | "";
  longitud: number | "";
}

interface Ubicacion {
  latitud: number | "";
  longitud: number | "";
}

interface ResultadoLugar {
  nombre: string;
  distanciaKm: number;
}

export default function Home() {
  // 2. Le avisamos a los estados qué tipo de datos van a manejar
  const [nuevoLugar, setNuevoLugar] = useState<Lugar>({
    grupo: "cervecerias",
    nombre: "",
    latitud: "",
    longitud: ""
  });

  const [miUbicacion, setMiUbicacion] = useState<Ubicacion>({ latitud: "", longitud: "" });
  const [resultados, setResultados] = useState<Record<string, ResultadoLugar[]> | null>(null);
  const [distanciaExacta, setDistanciaExacta] = useState<string | null>(null);

  // PUNTO 2: Agregar lugar
  const handleAgregar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const res = await fetch("http://localhost:3001/api/lugares", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(nuevoLugar),
    });
    const data = await res.json();
    alert(data.message || data.error);
  };

  // PUNTO 3: Obtener ubicación y buscar cercanos
  const buscarCercanos = () => {
    if (!navigator.geolocation) {
      alert("Tu navegador no soporta geolocalización");
      return;
    }

    navigator.geolocation.getCurrentPosition(async (pos) => {
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      setMiUbicacion({ latitud: lat, longitud: lng });

      const res = await fetch("http://localhost:3001/api/lugares/cercanos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ latitud: lat, longitud: lng }),
      });
      const data = await res.json();
      setResultados(data.resultados);
    }, () => {
      alert("Por favor habilita los permisos de ubicación en tu navegador.");
    });
  };

  // PUNTO 4: Calcular distancia a un lugar elegido
  const calcularDistancia = async (grupo: string, nombreLugar: string) => {
    const res = await fetch("http://localhost:3001/api/lugares/distancia", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        latitud: miUbicacion.latitud,
        longitud: miUbicacion.longitud,
        grupo,
        nombreLugar
      }),
    });
    const data = await res.json();
    if (data.distancia_exacta_km) {
      setDistanciaExacta(`Estás a ${data.distancia_exacta_km.toFixed(2)} km de ${data.destino}`);
    }
  };

  return (
    <div style={{ padding: "2rem", fontFamily: "sans-serif", maxWidth: "800px", margin: "0 auto" }}>
      <h1>API Turismo - Práctica #3</h1>

      {/* SECCIÓN 1: Agregar Lugar */}
      <section style={{ border: "1px solid #ccc", padding: "1rem", margin: "1rem 0" }}>
        <h2>1. Agregar Punto de Interés</h2>
        <form onSubmit={handleAgregar} style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <select
            value={nuevoLugar.grupo}
            onChange={(e) => setNuevoLugar({ ...nuevoLugar, grupo: e.target.value })}
          >
            <option value="cervecerias">Cervecería</option>
            <option value="universidades">Universidad</option>
            <option value="farmacias">Farmacia</option>
            <option value="emergencias">Emergencias</option>
            <option value="supermercados">Supermercado</option>
          </select>
          <input
            type="text" placeholder="Nombre (ej. Supermercado El Supremo)" required
            value={nuevoLugar.nombre} onChange={(e) => setNuevoLugar({ ...nuevoLugar, nombre: e.target.value })}
          />
          <input
            type="number" step="any" placeholder="Latitud" required
            value={nuevoLugar.latitud} onChange={(e) => setNuevoLugar({ ...nuevoLugar, latitud: parseFloat(e.target.value) })}
          />
          <input
            type="number" step="any" placeholder="Longitud" required
            value={nuevoLugar.longitud} onChange={(e) => setNuevoLugar({ ...nuevoLugar, longitud: parseFloat(e.target.value) })}
          />
          <button type="submit">Guardar en Redis</button>
        </form>
      </section>

      {/* SECCIÓN 2: Buscar Cercanos */}
      <section style={{ border: "1px solid #ccc", padding: "1rem", margin: "1rem 0" }}>
        <h2>2. Lugares a menos de 5km</h2>
        <button onClick={buscarCercanos} style={{ padding: "0.5rem 1rem", background: "blue", color: "white", cursor: "pointer", border: "none", borderRadius: "5px" }}>
          Usar mi ubicación actual y buscar
        </button>

        {miUbicacion.latitud && (
          <p>Tus coordenadas: {miUbicacion.latitud}, {miUbicacion.longitud}</p>
        )}

        {resultados && Object.entries(resultados).map(([grupo, lugares]) => (
          <div key={grupo}>
            <h3 style={{ textTransform: "capitalize", borderBottom: "1px solid #eee", paddingBottom: "5px" }}>{grupo}</h3>
            {lugares.length === 0 ? <p style={{ color: "#666" }}>No hay lugares cerca.</p> : (
              <ul style={{ listStyleType: "none", padding: 0 }}>
                {lugares.map((lugar, idx) => (
                  <li key={idx} style={{ margin: "10px 0", background: "#f9f9f9", padding: "10px", borderRadius: "5px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span>
                      <strong>{lugar.nombre}</strong> <br />
                      <small style={{ color: "#555" }}>(Aprox. {lugar.distanciaKm} km)</small>
                    </span>
                    <button
                      onClick={() => calcularDistancia(grupo, lugar.nombre)}
                      style={{ padding: "5px 10px", cursor: "pointer", borderRadius: "3px", border: "1px solid #ccc" }}
                    >
                      Distancia exacta
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </section>

      {/* SECCIÓN 3: Resultado de Distancia */}
      {distanciaExacta && (
        <div style={{ background: "#e0f7fa", padding: "1rem", marginTop: "1rem", border: "1px solid #00acc1", borderRadius: "5px" }}>
          <strong>Cálculo GEODIST: </strong> {distanciaExacta}
        </div>
      )}
    </div>
  );
}