import * as THREE from "three";

type Ctx = CanvasRenderingContext2D;

const cache = new Map<string, THREE.Texture>();

const canvas = (width: number, height: number) => {
  const element = document.createElement("canvas");
  element.width = width;
  element.height = height;
  return { element, ctx: element.getContext("2d")! };
};

const rng = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

const finish = (element: HTMLCanvasElement, repeat?: [number, number], color = true) => {
  const texture = new THREE.CanvasTexture(element);
  if (color) texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  if (repeat) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(...repeat);
  }
  return texture;
};

const memo = (key: string, make: () => THREE.Texture) => {
  const hit = cache.get(key);
  if (hit) return hit;
  const texture = make();
  cache.set(key, texture);
  return texture;
};

const grain = (ctx: Ctx, width: number, height: number, amount: number, seed = 7) => {
  const random = rng(seed);
  const image = ctx.getImageData(0, 0, width, height);
  for (let index = 0; index < image.data.length; index += 4) {
    const shift = (random() - 0.5) * amount;
    image.data[index] += shift;
    image.data[index + 1] += shift;
    image.data[index + 2] += shift;
  }
  ctx.putImageData(image, 0, 0);
};

const woodLines = (ctx: Ctx, x: number, y: number, width: number, height: number, random: () => number, tone: [number, number, number]) => {
  const [r, g, b] = tone;
  const vary = (random() - 0.5) * 18;
  ctx.fillStyle = `rgb(${r + vary},${g + vary * 0.8},${b + vary * 0.6})`;
  ctx.fillRect(x, y, width, height);
  for (let line = 0; line < 46; line += 1) {
    const offset = random() * height;
    const amplitude = 2 + random() * 6;
    const frequency = 0.004 + random() * 0.01;
    const dark = random() < 0.5;
    ctx.strokeStyle = dark ? `rgba(20,10,4,${0.08 + random() * 0.16})` : `rgba(255,220,170,${0.03 + random() * 0.05})`;
    ctx.lineWidth = 0.6 + random() * 2.2;
    ctx.beginPath();
    for (let step = 0; step <= width; step += 8) {
      const yy = y + offset + Math.sin(step * frequency + line) * amplitude;
      if (step === 0) ctx.moveTo(x + step, yy);
      else ctx.lineTo(x + step, yy);
    }
    ctx.stroke();
  }
  if (random() < 0.35) {
    const kx = x + random() * width;
    const ky = y + random() * height;
    const knot = ctx.createRadialGradient(kx, ky, 1, kx, ky, 14 + random() * 10);
    knot.addColorStop(0, "rgba(30,14,6,0.6)");
    knot.addColorStop(1, "rgba(30,14,6,0)");
    ctx.fillStyle = knot;
    ctx.fillRect(kx - 30, ky - 30, 60, 60);
  }
};

export const floorTexture = () => memo("floor", () => {
  const { element, ctx } = canvas(1024, 1024);
  const random = rng(11);
  const plank = 128;
  for (let row = 0; row < 1024 / plank; row += 1) {
    let x = -random() * 400;
    while (x < 1024) {
      const length = 360 + random() * 420;
      woodLines(ctx, x, row * plank, length, plank, random, [74, 46, 28]);
      ctx.fillStyle = "rgba(10,5,2,0.85)";
      ctx.fillRect(x, row * plank, 3, plank);
      x += length;
    }
    ctx.fillStyle = "rgba(8,4,2,0.9)";
    ctx.fillRect(0, row * plank, 1024, 3);
  }
  grain(ctx, 1024, 1024, 14);
  return finish(element, [3.5, 3.5]);
});

export const woodTexture = (key = "desk", tone: [number, number, number] = [88, 52, 30]) => memo(`wood-${key}`, () => {
  const { element, ctx } = canvas(512, 512);
  woodLines(ctx, 0, 0, 512, 512, rng(key.length * 31 + tone[0]), tone);
  grain(ctx, 512, 512, 10, 3);
  return finish(element, [1, 1]);
});

export const wallpaperTexture = () => memo("wallpaper", () => {
  const { element, ctx } = canvas(512, 512);
  ctx.fillStyle = "#1d2a2a";
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = "rgba(170,150,105,0.11)";
  ctx.lineWidth = 2;
  for (let x = 0; x <= 512; x += 64) {
    for (let y = 0; y <= 512; y += 96) {
      const ox = (y / 96) % 2 ? 32 : 0;
      ctx.beginPath();
      ctx.moveTo(x + ox, y - 30);
      ctx.bezierCurveTo(x + ox + 22, y - 10, x + ox + 22, y + 10, x + ox, y + 30);
      ctx.bezierCurveTo(x + ox - 22, y + 10, x + ox - 22, y - 10, x + ox, y - 30);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + ox, y, 4, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.fillStyle = "rgba(0,0,0,0.12)";
  for (let x = 0; x < 512; x += 128) ctx.fillRect(x, 0, 2, 512);
  grain(ctx, 512, 512, 10, 5);
  return finish(element, [6, 2]);
});

export const panelTexture = () => memo("panel", () => {
  const { element, ctx } = canvas(512, 256);
  woodLines(ctx, 0, 0, 512, 256, rng(77), [52, 33, 22]);
  ctx.strokeStyle = "rgba(0,0,0,0.55)";
  ctx.lineWidth = 6;
  ctx.strokeRect(30, 30, 452, 196);
  ctx.strokeStyle = "rgba(255,210,160,0.08)";
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, 440, 184);
  grain(ctx, 512, 256, 10, 9);
  return finish(element, [9, 1]);
});

export const corkTexture = () => memo("cork", () => {
  const { element, ctx } = canvas(512, 512);
  ctx.fillStyle = "#8a6540";
  ctx.fillRect(0, 0, 512, 512);
  const random = rng(21);
  for (let index = 0; index < 9000; index += 1) {
    const light = random() < 0.5;
    ctx.fillStyle = light ? `rgba(190,150,100,${random() * 0.5})` : `rgba(60,35,18,${random() * 0.55})`;
    ctx.fillRect(random() * 512, random() * 512, 1 + random() * 3, 1 + random() * 3);
  }
  return finish(element, [2, 1.2]);
});

export const noiseRoughness = (key: string, base = 160, spread = 70) => memo(`rough-${key}`, () => {
  const { element, ctx } = canvas(256, 256);
  ctx.fillStyle = `rgb(${base},${base},${base})`;
  ctx.fillRect(0, 0, 256, 256);
  grain(ctx, 256, 256, spread, key.length);
  return finish(element, [4, 4], false);
});

const wrap = (ctx: Ctx, text: string, x: number, y: number, maxWidth: number, lineHeight: number) => {
  for (const paragraph of text.split("\n")) {
    if (!paragraph.trim()) {
      y += lineHeight * 0.6;
      continue;
    }
    let line = "";
    for (const word of paragraph.split(" ")) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, x, y);
        line = word;
        y += lineHeight;
      } else line = test;
    }
    ctx.fillText(line, x, y);
    y += lineHeight;
  }
  return y;
};

const paperBase = (ctx: Ctx, width: number, height: number, seed: number, tint = "#e8e0cc") => {
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, width, height);
  const random = rng(seed);
  for (let index = 0; index < 5; index += 1) {
    const x = random() * width;
    const y = random() * height;
    const stain = ctx.createRadialGradient(x, y, 2, x, y, 40 + random() * 90);
    stain.addColorStop(0, "rgba(150,110,60,0.12)");
    stain.addColorStop(1, "rgba(150,110,60,0)");
    ctx.fillStyle = stain;
    ctx.fillRect(0, 0, width, height);
  }
  grain(ctx, width, height, 16, seed);
};

export type PaperSpec = { title: string; body: string; hand?: boolean; stamp?: string; seed?: number; width?: number; height?: number };

export const paperTexture = (spec: PaperSpec) => memo(`paper-${spec.title}-${spec.body.length}-${spec.body.slice(0, 40)}-${spec.stamp ?? ""}`, () => {
  const width = spec.width ?? 768;
  const height = spec.height ?? 1024;
  const { element, ctx } = canvas(width, height);
  paperBase(ctx, width, height, spec.seed ?? spec.body.length);
  ctx.fillStyle = "#1a1612";
  if (spec.hand) {
    ctx.font = `${Math.round(width * 0.075)}px Caveat, cursive`;
    wrap(ctx, spec.body, width * 0.1, height * 0.16, width * 0.8, width * 0.09);
  } else {
    ctx.font = `600 ${Math.round(width * 0.06)}px "Bodoni Moda", serif`;
    ctx.fillText(spec.title, width * 0.09, height * 0.1);
    ctx.fillRect(width * 0.09, height * 0.125, width * 0.82, 2);
    ctx.font = `${Math.round(width * 0.033)}px Archivo, sans-serif`;
    wrap(ctx, spec.body, width * 0.09, height * 0.19, width * 0.82, width * 0.05);
  }
  if (spec.stamp) {
    ctx.save();
    ctx.translate(width * 0.7, height * 0.86);
    ctx.rotate(-0.18);
    ctx.strokeStyle = "rgba(160,30,25,0.75)";
    ctx.fillStyle = "rgba(160,30,25,0.75)";
    ctx.lineWidth = 5;
    ctx.font = `600 ${Math.round(width * 0.05)}px Archivo, sans-serif`;
    const measure = ctx.measureText(spec.stamp).width;
    ctx.strokeRect(-measure / 2 - 16, -42, measure + 32, 60);
    ctx.fillText(spec.stamp, -measure / 2, 2);
    ctx.restore();
  }
  return finish(element);
});

const drapedShape = (ctx: Ctx, cx: number, base: number, width: number, height: number) => {
  const body = ctx.createLinearGradient(cx - width / 2, 0, cx + width / 2, 0);
  body.addColorStop(0, "#6e6e6e");
  body.addColorStop(0.45, "#c9c9c9");
  body.addColorStop(1, "#5a5a5a");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(cx - width / 2, base);
  ctx.bezierCurveTo(cx - width / 2.2, base - height * 0.6, cx - width / 4, base - height, cx, base - height);
  ctx.bezierCurveTo(cx + width / 4, base - height, cx + width / 2.1, base - height * 0.55, cx + width / 2, base);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(40,40,40,0.5)";
  ctx.lineWidth = 2;
  for (let fold = -2; fold <= 2; fold += 1) {
    ctx.beginPath();
    ctx.moveTo(cx + fold * width * 0.12, base);
    ctx.quadraticCurveTo(cx + fold * width * 0.08, base - height * 0.5, cx + fold * width * 0.03, base - height * 0.9);
    ctx.stroke();
  }
};

export const intakePhotoTexture = () => memo("intake-photo", () => {
  const { element, ctx } = canvas(768, 900);
  ctx.fillStyle = "#ece6d6";
  ctx.fillRect(0, 0, 768, 900);
  const scene = ctx.createLinearGradient(0, 40, 0, 700);
  scene.addColorStop(0, "#2a2a2a");
  scene.addColorStop(1, "#101010");
  ctx.fillStyle = scene;
  ctx.fillRect(40, 40, 688, 660);
  ctx.fillStyle = "#1c1c1c";
  ctx.fillRect(40, 560, 688, 140);
  drapedShape(ctx, 384, 600, 360, 330);
  ctx.fillStyle = "#d8c97a";
  ctx.fillRect(110, 640, 548, 26);
  ctx.fillStyle = "#222";
  for (let tick = 0; tick <= 20; tick += 1) ctx.fillRect(112 + tick * 27, 640, 2, tick % 5 ? 10 : 18);
  grain(ctx, 768, 900, 40, 4);
  ctx.fillStyle = "#1f2a44";
  ctx.font = "54px Caveat, cursive";
  ctx.fillText("Intake, ref. K-47", 60, 800);
  ctx.font = "38px Caveat, cursive";
  ctx.fillText("scale: see ruler", 60, 850);
  return finish(element);
});

export const stillTexture = (id: string, time: string, index: number) => memo(`still-${id}`, () => {
  const { element, ctx } = canvas(640, 520);
  ctx.fillStyle = "#e9e3d3";
  ctx.fillRect(0, 0, 640, 520);
  ctx.fillStyle = "#0d1110";
  ctx.fillRect(30, 30, 580, 400);
  ctx.strokeStyle = "rgba(140,170,160,0.5)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(320, 380, 140, 30, 0, 0, Math.PI * 2);
  ctx.moveTo(180, 380);
  ctx.lineTo(180, 110);
  ctx.moveTo(460, 380);
  ctx.lineTo(460, 110);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(320, 110, 140, 26, 0, 0, Math.PI * 2);
  ctx.stroke();
  const shift = [-40, 10, 40, -10][index] ?? 0;
  const blob = ctx.createRadialGradient(320 + shift, 270, 10, 320 + shift, 270, 110);
  blob.addColorStop(0, "rgba(200,210,205,0.55)");
  blob.addColorStop(1, "rgba(200,210,205,0)");
  ctx.fillStyle = blob;
  ctx.fillRect(30, 30, 580, 400);
  for (let line = 30; line < 430; line += 4) {
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.fillRect(30, line, 580, 1);
  }
  grain(ctx, 640, 520, 46, index + 3);
  ctx.fillStyle = "#e8f0c8";
  ctx.font = "600 30px Archivo, sans-serif";
  ctx.fillText(`CAM 2   ${time}`, 50, 410);
  ctx.fillStyle = "#24304a";
  ctx.font = "44px Caveat, cursive";
  ctx.fillText(`still ${id}`, 40, 490);
  return finish(element);
});

export const labelTexture = (text: string, options: { width?: number; height?: number; color?: string; background?: string; font?: string } = {}) =>
  memo(`label-${text}-${options.background ?? ""}`, () => {
    const width = options.width ?? 512;
    const height = options.height ?? 128;
    const { element, ctx } = canvas(width, height);
    ctx.fillStyle = options.background ?? "#e6dcc4";
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = options.color ?? "#1a1612";
    ctx.font = options.font ?? `600 ${Math.round(height * 0.42)}px Archivo, sans-serif`;
    ctx.textBaseline = "middle";
    ctx.fillText(text, width * 0.08, height / 2);
    return finish(element);
  });

export const clockFaceTexture = () => memo("clock", () => {
  const { element, ctx } = canvas(512, 512);
  const face = ctx.createRadialGradient(256, 236, 20, 256, 256, 256);
  face.addColorStop(0, "#efe7d2");
  face.addColorStop(1, "#c9bc9c");
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.arc(256, 256, 250, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1b1712";
  ctx.font = "600 52px \"Bodoni Moda\", serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let hour = 1; hour <= 12; hour += 1) {
    const angle = (hour / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.fillText(String(hour), 256 + Math.cos(angle) * 190, 256 + Math.sin(angle) * 190);
  }
  for (let tick = 0; tick < 60; tick += 1) {
    const angle = (tick / 60) * Math.PI * 2;
    ctx.fillRect(256 + Math.cos(angle) * 228 - 1, 256 + Math.sin(angle) * 228 - 1, tick % 5 ? 3 : 6, tick % 5 ? 3 : 6);
  }
  grain(ctx, 512, 512, 12, 2);
  return finish(element);
});
