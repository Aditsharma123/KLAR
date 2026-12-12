import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

declare global {
  interface Window {
    __KLAR_MOUNTED__?: boolean;
  }
}

window.__KLAR_MOUNTED__ = true;

const rootEl = document.getElementById("root");
if (rootEl) {
  createRoot(rootEl).render(<App />);
}
