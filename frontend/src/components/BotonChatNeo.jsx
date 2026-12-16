import React, { useState } from "react";
import BotonChatNeo from "./BotonChatNeo";
import asesorAvatar from "../imagenes/asesor-neo-saludo.png"; // Tu PNG o GIF recortado
import "../style/BotonChatNeo.css";

export default function WidgetChatNeo() {
  const [abierto, setAbierto] = useState(false);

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
          {/* Encabezado actualizado con la imagen del asesor */}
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
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: "50%",
                  backgroundColor: "#ffffff",
                  border: "1.5px solid #38bdf8",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  overflow: "hidden",
                  flexShrink: 0,
                }}
              >
                <img
                  src={asesorAvatar}
                  alt="NEO Asesor Virtual"
                  style={{
                    width: 34,
                    height: 34,
                    objectFit: "contain",
                  }}
                />
              </div>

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

          {/* Aquí va el cuerpo de mensajes y el input de tu chat */}
        </div>
      ) : (
        <BotonChatNeo onClick={() => setAbierto(true)} abierto={abierto} />
      )}
    </div>
  );
}