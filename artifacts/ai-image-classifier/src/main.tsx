import { createRoot } from "react-dom/client";
import { setBaseUrl } from "@workspace/api-client-react";
import App from "./App";
import "./index.css";

// In the Replit per-artifact preview, the classifier is served at a dedicated
// port (e.g. :3000) where `/api/*` doesn't exist — only the main router origin
// (port-stripped) routes `/api/*` to the API server artifact. Strip the port
// so all generated API calls resolve to the right place. In production, the
// origin already has no port so this is a no-op.
// NOTE: When running locally with Vite proxy, we want to keep the port so
// requests go through the proxy to the API server on port 5000.
if (typeof window !== "undefined") {
  const origin = window.location.origin;
  const url = new URL(origin);
  // Only strip port in production (when there's no proxy) or when explicitly needed
  const isDev = import.meta.env.DEV;
  if (!isDev && url.port !== "" && url.port !== "80" && url.port !== "443") {
    url.port = "";
    setBaseUrl(url.origin);
  } else if (isDev) {
    // In development, keep the port so requests go through Vite proxy
    setBaseUrl(url.origin);
  }
}

createRoot(document.getElementById("root")!).render(<App />);
