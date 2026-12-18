"use client";

/** Last resort if the whole page fails to draw: a plain screen with a reload button instead of white. */
export default function GlobalError() {
  return (
    <html lang="en"><body style={{ margin: 0, background: "#f5f5f4", fontFamily: "system-ui, sans-serif" }}>
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", textAlign: "center", padding: 24 }}>
        <div><p style={{ fontSize: 18, fontWeight: 600 }}>The app hit a problem.</p>
          <button onClick={() => location.reload()} style={{ marginTop: 14, height: 44, padding: "0 24px", borderRadius: 12, border: 0, background: "#000", color: "#fff", fontWeight: 700 }}>Reload</button></div>
      </div>
    </body></html>
  );
}
