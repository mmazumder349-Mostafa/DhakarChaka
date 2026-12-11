"use client";

import { useEffect } from "react";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("Dhakar Chaka application error:", error);
  }, [error]);

  return (
    <main style={{ minHeight: "100svh", display: "grid", placeItems: "center", padding: 24, background: "#10191d", color: "#f4f7f8", fontFamily: "Arial, sans-serif" }}>
      <section style={{ width: "min(440px, 100%)", padding: 28, border: "1px solid #29424a", borderRadius: 16, background: "#14232a" }}>
        <p style={{ color: "#70d9e8", letterSpacing: 2, fontSize: 11 }}>DHAKAR CHAKA · SYSTEM NOTICE</p>
        <h1 style={{ fontSize: 25 }}>The engine needs a restart.</h1>
        <p style={{ color: "#aebdc3", lineHeight: 1.7, fontSize: 14 }}>Something interrupted the game. Try loading the simulator again. If the problem continues, switch to LOW graphics or use a browser with WebGL support.</p>
        <button onClick={() => reset()} style={{ padding: "12px 18px", border: 0, borderRadius: 8, background: "#70d9e8", color: "#08232a", fontWeight: 800, cursor: "pointer" }}>RESTART GAME</button>
      </section>
    </main>
  );
}