import React, { useState, useRef, useEffect } from "react";
import pose1 from "../imagenes/asesor-neo-saludo.png";
import pose2 from "../imagenes/asesor-neo-saludo1.png";
import "../style/BotonChatNeo.css";

const API_BASE =
  process.env.REACT_APP_API_URL || "http://localhost:5000";

export function AvatarSaludoAlternado({ size = 54, animado = false }) {
  const [frame, setFrame] = useState(0);
  const poses = [pose1, pose2];

  useEffect(() => {
    const timer = setInterval(() => {
      setFrame((prev) => (prev === 0 ? 1 : 0));
    }, 500);
    return () => clearInterval(timer);
  }, []);

  return (
    <img
      src={poses[frame]}
      alt="Asesor virtual de Neoconstrucciones saludando"
      className={animado ? "neo-chat-avatar" : undefined}
      style={{
        width: size,
        height: size,
        objectFit: "contain",
        borderRadius: "50%",
        backgroundColor: "#ffffff",
        padding: 3,
        display: "block",
        flexShrink: 0,
      }}
    />
  );
}

export default function ChatAsesor() {
  const [abierto, setAbierto] = useState(false);
  const [input, setInput] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [sessionId] = useState(
    () => `neo_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
  );
  const [mensajes, setMensajes] = useState([
    {
      role: "assistant",
      content:
        "¡Hola! Soy el asesor virtual de Neoconstrucciones. Puedes consultarme por servicios, materiales, estimados por cantidad o agendar una visita técnica.",
    },
  ]);

  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [mensajes, enviando]);

  const handleEnviar = async (e) => {
    e.preventDefault();
    const texto = input.trim();
    if (!texto || enviando) return;

    setMensajes((prev) => [...prev, { role: "user", content: texto }]);
    setInput("");
    setEnviando(true);

    try {
      const resp = await fetch(`${API_BASE}/api/chat-agente`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: texto,
          sessionId,
        }),
      });

      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}`);
      }

      const data = await resp.json();
      setMensajes((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data.reply || "No recibí respuesta del servidor.",
        },
      ]);
    } catch (err) {
      console.error("Error conectando con /api/chat-agente:", err);
      setMensajes((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            "En este momento no pude conectarme con el servidor. Verifica que el backend esté encendido o intenta de nuevo.",
        },
      ]);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div style={{ position: "fixed", bottom: 20, right: 20, zIndex: 9999 }}>
      {abierto ? (
        <div
          style={{
            width: 350,
            maxWidth: "calc(100vw - 32px)",
            height: 450,
            backgroundColor: "#ffffff",
            borderRadius: 12,
            boxShadow: "0 10px 25px rgba(0, 0, 0, 0.2)",
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            border: "1px solid #e2e8f0",
          }}
        >
          {/* Encabezado */}
          <div
            style={{
              background: "linear-gradient(135deg, #0f172a 0%, #1d70b8 100%)",
              color: "#ffffff",
              padding: "12px 16px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <AvatarSaludoAlternado size={36} animado={false} />
              <div>
                <div style={{ fontWeight: 700, fontSize: 14 }}>NEO · Asesor</div>
                <div style={{ fontSize: 11, color: "#bae6fd" }}>
                  Servicios · Cotización · Visitas
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setAbierto(false)}
              aria-label="Cerrar chat"
              style={{
                background: "transparent",
                border: "none",
                color: "#ffffff",
                fontSize: 18,
                cursor: "pointer",
                lineHeight: 1,
              }}
            >
              ✕
            </button>
          </div>

          {/* Mensajes */}
          <div
            style={{
              flex: 1,
              padding: 12,
              overflowY: "auto",
              display: "flex",
              flexDirection: "column",
              gap: 8,
              backgroundColor: "#f8fafc",
            }}
          >
            {mensajes.map((msg, i) => {
              const esUsuario = msg.role === "user";
              return (
                <div
                  key={i}
                  style={{
                    alignSelf: esUsuario ? "flex-end" : "flex-start",
                    backgroundColor: esUsuario ? "#1d70b8" : "#ffffff",
                    color: esUsuario ? "#ffffff" : "#0f172a",
                    border: esUsuario ? "none" : "1px solid #e2e8f0",
                    padding: "9px 12px",
                    borderRadius: 10,
                    maxWidth: "85%",
                    fontSize: 13.5,
                    lineHeight: 1.45,
                    whiteSpace: "pre-line",
                  }}
                >
                  {msg.content}
                </div>
              );
            })}

            {enviando && (
              <div
                style={{
                  alignSelf: "flex-start",
                  fontSize: 12,
                  color: "#64748b",
                  paddingLeft: 4,
                }}
              >
                Consultando información...
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Formulario */}
          <form
            onSubmit={handleEnviar}
            style={{
              display: "flex",
              padding: 8,
              gap: 6,
              borderTop: "1px solid #e2e8f0",
              backgroundColor: "#ffffff",
            }}
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Escribe tu consulta..."
              disabled={enviando}
              style={{
                flex: 1,
                padding: "8px 10px",
                borderRadius: 8,
                border: "1px solid #cbd5e1",
                fontSize: 13.5,
                outline: "none",
              }}
            />
            <button
              type="submit"
              disabled={enviando || !input.trim()}
              style={{
                backgroundColor: "#1d70b8",
                color: "#ffffff",
                border: "none",
                borderRadius: 8,
                padding: "0 14px",
                fontWeight: 600,
                fontSize: 13,
                cursor: enviando ? "not-allowed" : "pointer",
              }}
            >
              Enviar
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setAbierto(true)}
          aria-label="Abrir chat de Neoconstrucciones"
          className="neo-chat-btn"
        >
          <span className="neo-chat-pulso" aria-hidden="true" />
          <AvatarSaludoAlternado size={68} animado={true} />
        </button>
      )}
    </div>
  );
}