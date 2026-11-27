import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./lib/install"; // start listening for Chrome's install prompt right away
import App from "./App";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
