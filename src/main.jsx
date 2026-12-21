import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import "./style/style.css";
import "@fortawesome/fontawesome-free/css/all.min.css";
import { WebsiteBrandingProvider } from "./context/WebsiteBrandingContext.jsx";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <WebsiteBrandingProvider>
      <App />
    </WebsiteBrandingProvider>
  </React.StrictMode>
);

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}