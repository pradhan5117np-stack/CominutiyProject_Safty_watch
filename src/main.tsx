import ReactDOM from "react-dom/client";
import { HashRouter } from "react-router-dom";
import "@fontsource/outfit/200.css";
import "@fontsource/outfit/400.css";
import "@fontsource/outfit/500.css";
import "@fontsource/outfit/600.css";
import "leaflet/dist/leaflet.css";
import "./styles.css";
import "./workspace.css";
import "./safety-tools.css";
import App from "./App";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <HashRouter>
    <App />
  </HashRouter>,
);
