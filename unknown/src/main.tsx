import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/bodoni-moda/opsz.css";
import "@fontsource-variable/bodoni-moda/opsz-italic.css";
import "@fontsource-variable/archivo/wdth.css";
import "@fontsource/caveat/400.css";
import "@fontsource/bodoni-moda/600.css";
import "@fontsource/archivo/400.css";
import "./styles.css";
import { App } from "./App";
import { useGame } from "./game/state/store";
import { head, keys, look } from "./game/player/input";
import * as actions from "./game/state/actions";
import { interactables } from "./game/interaction/Interactable";

if (import.meta.env.DEV) Object.assign(window, { __unknown: { useGame, keys, look, head, actions, interactables } });

const ready = Promise.all([
  document.fonts.load('48px "Caveat"'),
  document.fonts.load('600 48px "Bodoni Moda"'),
  document.fonts.load('48px "Archivo"'),
  document.fonts.load('600 48px "Archivo"'),
]).catch(() => undefined);

const root = document.getElementById("root");

void ready.then(() => {
  if (root) {
    createRoot(root).render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  }
});
