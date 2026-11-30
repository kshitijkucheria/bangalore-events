import { createRoot } from "react-dom/client";
import "./lib/install"; // start listening for Chrome's install prompt right away
import App from "./App";
import "./index.css";

// No <StrictMode>: its dev-only double effects fight with the sheets' history handling
// (the Android back button closes a sheet instead of leaving the app).
createRoot(document.getElementById("root")!).render(<App />);
