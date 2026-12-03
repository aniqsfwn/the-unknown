export const keys = new Set<string>();

export const look = { yaw: 0, pitch: 0 };

export const PITCH_LIMIT = 1.35;

export const head = {
  x: 0,
  y: 1.6,
  z: 0,
  speed: 0,
  crouch: 0,
  bob: 0,
};

const ignore = new Set(["Tab"]);

if (typeof window !== "undefined") {
  window.addEventListener("keydown", (event) => {
    if ((event.target as HTMLElement | null)?.closest?.("input, textarea")) return;
    keys.add(event.code);
    if (ignore.has(event.key)) event.preventDefault();
  });
  window.addEventListener("keyup", (event) => keys.delete(event.code));
  window.addEventListener("blur", () => keys.clear());
}
