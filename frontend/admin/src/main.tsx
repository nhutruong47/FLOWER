import React from "react";
import ReactDOM from "react-dom/client";
import "../../packages/shared/src/styles/tokens.css";
import { AdminApp } from "./AdminApp";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <AdminApp />
  </React.StrictMode>
);
