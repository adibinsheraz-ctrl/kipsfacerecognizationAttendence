"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  retry,
  reset,
}: {
  error: Error & { digest?: string };
  retry?: () => void;
  reset?: () => void;
}) {
  useEffect(() => {
    console.error("Global error:", error);
  }, [error]);

  const handleRetry = () => {
    if (retry) retry();
    else if (reset) reset();
  };

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#f5f7f9",
          color: "#0f1b2d",
          fontFamily: "system-ui, -apple-system, sans-serif",
          padding: "24px",
        }}
      >
        <div
          style={{
            maxWidth: 420,
            width: "100%",
            background: "#ffffff",
            border: "1px solid #e1e6eb",
            borderRadius: 12,
            padding: 32,
            textAlign: "center",
          }}
        >
          <h1 style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>
            Kips College G-9 — Error
          </h1>
          <p style={{ fontSize: 15, color: "#5b6776", marginTop: 10, lineHeight: 1.5 }}>
            A critical error occurred while rendering this page.
          </p>
          <button
            type="button"
            onClick={handleRetry}
            style={{
              marginTop: 20,
              padding: "10px 18px",
              borderRadius: 8,
              border: "none",
              background: "#1b2a4a",
              color: "#ffffff",
              fontSize: 15,
              fontWeight: 500,
              cursor: "pointer",
            }}
          >
            Reload Page
          </button>
        </div>
      </body>
    </html>
  );
}
