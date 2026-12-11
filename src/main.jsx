import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "../style.css";

document.documentElement.classList.add("js-enabled");

createRoot(document.getElementById("root")).render(
    <React.StrictMode>
        <App />
    </React.StrictMode>
);
