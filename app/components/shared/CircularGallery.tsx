"use client";

import { Camera, Mesh, Plane, Program, Renderer, Texture, Transform } from "ogl";
import { useEffect, useRef, useState } from "react";
import { reviewedHttpsUrl } from "../../../lib/urls";

export interface CircularGalleryItem {
  id: string;
  image?: string | null;
  text: string;
  description?: string;
  subtitle?: string;
  badge?: string;
  accentColor?: string;
}

export interface CircularGalleryProps {
  items: CircularGalleryItem[];
  bend?: number;
  textColor?: string;
  borderRadius?: number;
  font?: string;
  scrollSpeed?: number;
  scrollEase?: number;
  stepRequest?: { dir: -1 | 1; seq: number } | null;
  resetSeq?: number;
  className?: string;
  onActiveChange?: (index: number) => void;
  onSelect?: (item: CircularGalleryItem, index: number) => void;
}

type GL = Renderer["gl"];

interface ScreenSize {
  width: number;
  height: number;
}

interface Viewport {
  width: number;
  height: number;
}

const POSTER_W = 700;
const POSTER_H = 900;
// Stone, warm wood, and brushed aluminum material palette
const MATERIAL_PALETTE = [
  { bg: "#E7E5E4", ink: "#1C1917", accent: "#A67B5B", subtle: "rgba(28,25,23,0.06)" }, // Warm Stone
  { bg: "#EDE6DE", ink: "#1C1917", accent: "#8C6245", subtle: "rgba(166,123,91,0.12)" }, // Walnut Mist
  { bg: "#E2E8F0", ink: "#1C1917", accent: "#475569", subtle: "rgba(28,25,23,0.06)" }, // Anodized Aluminum
  { bg: "#292524", ink: "#FAF7F5", accent: "#A67B5B", subtle: "rgba(250,247,245,0.06)" }, // Smoked Slate
  { bg: "#F5F5F4", ink: "#1C1917", accent: "#78716C", subtle: "rgba(28,25,23,0.05)" }, // Matte Chalk
  { bg: "#D6CEC5", ink: "#1C1917", accent: "#57483B", subtle: "rgba(28,25,23,0.07)" }, // Brushed Linen
];

function lerp(p1: number, p2: number, t: number): number {
  return p1 + (p2 - p1) * t;
}

function debounce<T extends (...args: never[]) => void>(func: T, wait: number) {
  let timeout = 0;
  return (...args: Parameters<T>) => {
    window.clearTimeout(timeout);
    timeout = window.setTimeout(() => func(...args), wait);
  };
}

function getFontSize(font: string): number {
  const match = font.match(/(\d+(?:\.\d+)?)px/);
  return match ? parseFloat(match[1]) : 28;
}

function truncateLabel(text: string, maxLength = 26): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLength) return clean;
  return `${clean.slice(0, maxLength - 1).trimEnd()}…`;
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.replace(/\s+/g, " ").trim().split(" ");
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (ctx.measureText(next).width <= maxWidth || !current) {
      current = next;
    } else {
      lines.push(current);
      if (lines.length === maxLines - 1) {
        current = word;
        break;
      }
      current = word;
    }
  }
  if (current) lines.push(current);
  if (lines.length > maxLines) lines.length = maxLines;
  const lastIdx = lines.length - 1;
  if (lastIdx >= 0 && words.join(" ").length > lines.join(" ").length) {
    lines[lastIdx] = `${lines[lastIdx].replace(/[.,;:!?…]+$/, "").slice(0, Math.max(1, lines[lastIdx].length - 1))}…`;
  }
  return lines;
}

function createMaterialPoster(
  item: CircularGalleryItem,
  index: number,
  displayFont: string,
  bodyFont: string,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = POSTER_W;
  canvas.height = POSTER_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const mat = MATERIAL_PALETTE[index % MATERIAL_PALETTE.length];

  // Calm matte gradient surface
  const grad = ctx.createLinearGradient(0, 0, POSTER_W, POSTER_H);
  grad.addColorStop(0, mat.bg);
  grad.addColorStop(1, mat.subtle === "rgba(250,247,245,0.06)" ? "#1C1917" : "#D6D3D1");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, POSTER_W, POSTER_H);

  // Subtle architectural brushed lines (material grain)
  ctx.strokeStyle = mat.subtle;
  ctx.lineWidth = 1;
  for (let y = 0; y < POSTER_H; y += 6) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(POSTER_W, y);
    ctx.stroke();
  }

  // Soft tonal circle motif
  ctx.fillStyle = mat.subtle;
  ctx.beginPath();
  ctx.arc(POSTER_W * 0.85, POSTER_H * 0.18, 220, 0, Math.PI * 2);
  ctx.fill();

  // Horizontal accent rule + eyebrow label
  ctx.fillStyle = mat.accent;
  ctx.fillRect(54, 62, 34, 2);
  ctx.font = `700 18px ${bodyFont}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText((item.badge || "BRIEFING").toUpperCase(), 102, 63, POSTER_W - 156);

  // Headline + concise summary about the news in Cabinet Grotesk / Satoshi
  const hasDesc = Boolean(item.description?.trim());
  ctx.fillStyle = mat.ink;
  ctx.font = `800 46px ${displayFont}`;
  ctx.textBaseline = "alphabetic";
  const lines = wrapLines(ctx, item.text, POSTER_W - 108, hasDesc ? 4 : 5);
  const lineHeight = 54;
  const headlineStartY = hasDesc ? 210 : POSTER_H - 150 - (lines.length - 1) * lineHeight;
  lines.forEach((line, idx) => {
    ctx.fillText(line, 54, headlineStartY + idx * lineHeight);
  });

  if (hasDesc && item.description) {
    const descStartY = headlineStartY + lines.length * lineHeight + 18;
    ctx.font = `400 26px ${bodyFont}`;
    ctx.fillStyle = mat.ink;
    ctx.globalAlpha = 0.78;
    const descLines = wrapLines(ctx, item.description, POSTER_W - 108, 6);
    descLines.forEach((line, idx) => {
      ctx.fillText(line, 54, descStartY + idx * 36);
    });
    ctx.globalAlpha = 1;
  }

  // Publisher metadata
  ctx.font = `500 22px ${bodyFont}`;
  ctx.fillStyle = mat.accent;
  ctx.fillText(item.subtitle || "Cyber Chronicle", 54, POSTER_H - 64, POSTER_W - 108);

  return canvas;
}

function createTextTexture(
  gl: GL,
  text: string,
  font: string,
  color: string,
): { texture: Texture; width: number; height: number } {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not get 2d context");
  const label = truncateLabel(text, 26);
  context.font = font;
  const metrics = context.measureText(label);
  const textWidth = Math.ceil(metrics.width);
  const fontSize = getFontSize(font);
  const textHeight = Math.ceil(fontSize * 1.25);
  canvas.width = Math.max(64, textWidth + 24);
  canvas.height = Math.max(36, textHeight + 20);
  context.font = font;
  context.fillStyle = color;
  context.textBaseline = "middle";
  context.textAlign = "center";
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillText(label, canvas.width / 2, canvas.height / 2);
  const texture = new Texture(gl, { generateMipmaps: false });
  texture.image = canvas;
  return { texture, width: canvas.width, height: canvas.height };
}

class Title {
  gl: GL;
  plane: Mesh;
  text: string;
  textColor: string;
  font: string;
  mesh!: Mesh;

  constructor({
    gl,
    plane,
    text,
    textColor,
    font,
  }: {
    gl: GL;
    plane: Mesh;
    text: string;
    textColor: string;
    font: string;
  }) {
    this.gl = gl;
    this.plane = plane;
    this.text = text;
    this.textColor = textColor;
    this.font = font;
    this.createMesh();
  }

  createMesh() {
    const { texture, width, height } = createTextTexture(this.gl, this.text, this.font, this.textColor);
    const geometry = new Plane(this.gl);
    const program = new Program(this.gl, {
      vertex: `
        attribute vec3 position;
        attribute vec2 uv;
        uniform mat4 modelViewMatrix;
        uniform mat4 projectionMatrix;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragment: `
        precision highp float;
        uniform sampler2D tMap;
        varying vec2 vUv;
        void main() {
          vec4 color = texture2D(tMap, vUv);
          if (color.a < 0.08) discard;
          gl_FragColor = color;
        }
      `,
      uniforms: { tMap: { value: texture } },
      transparent: true,
    });
    this.mesh = new Mesh(this.gl, { geometry, program });
    const aspect = width / height;
    const textHeightScaled = this.plane.scale.y * 0.13;
    const textWidthScaled = textHeightScaled * aspect;
    this.mesh.scale.set(textWidthScaled, textHeightScaled, 1);
    this.mesh.position.y = -this.plane.scale.y * 0.5 - textHeightScaled * 0.5 - 0.14;
    this.mesh.setParent(this.plane);
  }
}

class Media {
  extra = 0;
  geometry: Plane;
  gl: GL;
  item: CircularGalleryItem;
  index: number;
  baseIndex: number;
  length: number;
  scene: Transform;
  screen: ScreenSize;
  viewport: Viewport;
  bend: number;
  textColor: string;
  borderRadius: number;
  font: string;
  displayFont: string;
  bodyFont: string;
  program!: Program;
  plane!: Mesh;
  title!: Title;
  scale = 1;
  padding = 2;
  width = 0;
  widthTotal = 0;
  x = 0;
  speed = 0;
  isBefore = false;
  isAfter = false;
  imageEl: HTMLImageElement | null = null;
  destroyed = false;

  constructor({
    geometry,
    gl,
    item,
    index,
    baseIndex,
    length,
    scene,
    screen,
    viewport,
    bend,
    textColor,
    borderRadius,
    font,
    displayFont,
    bodyFont,
  }: {
    geometry: Plane;
    gl: GL;
    item: CircularGalleryItem;
    index: number;
    baseIndex: number;
    length: number;
    scene: Transform;
    screen: ScreenSize;
    viewport: Viewport;
    bend: number;
    textColor: string;
    borderRadius: number;
    font: string;
    displayFont: string;
    bodyFont: string;
  }) {
    this.geometry = geometry;
    this.gl = gl;
    this.item = item;
    this.index = index;
    this.baseIndex = baseIndex;
    this.length = length;
    this.scene = scene;
    this.screen = screen;
    this.viewport = viewport;
    this.bend = bend;
    this.textColor = textColor;
    this.borderRadius = borderRadius;
    this.font = font;
    this.displayFont = displayFont;
    this.bodyFont = bodyFont;
    this.createShader();
    this.createMesh();
    this.onResize();
    this.createTitle();
  }

  createShader() {
    const posterCanvas = createMaterialPoster(this.item, this.baseIndex, this.displayFont, this.bodyFont);
    const texture = new Texture(this.gl, {
      generateMipmaps: false,
      minFilter: this.gl.LINEAR,
      magFilter: this.gl.LINEAR,
    });
    texture.image = posterCanvas;

    this.program = new Program(this.gl, {
      depthTest: false,
      depthWrite: false,
      vertex: `
        precision highp float;
        attribute vec3 position;
        attribute vec2 uv;
        uniform mat4 modelViewMatrix;
        uniform mat4 projectionMatrix;
        uniform float uTime;
        uniform float uSpeed;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position;
          p.z = (sin(p.x * 4.0 + uTime) * 1.5 + cos(p.y * 2.0 + uTime) * 1.5) * (0.08 + abs(uSpeed) * 0.45);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragment: `
        precision highp float;
        uniform vec2 uImageSizes;
        uniform vec2 uPlaneSizes;
        uniform sampler2D tMap;
        uniform float uBorderRadius;
        varying vec2 vUv;

        float roundedBoxSDF(vec2 p, vec2 b, float r) {
          vec2 d = abs(p) - b;
          return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0) - r;
        }

        void main() {
          vec2 ratio = vec2(
            min((uPlaneSizes.x / uPlaneSizes.y) / (uImageSizes.x / uImageSizes.y), 1.0),
            min((uPlaneSizes.y / uPlaneSizes.x) / (uImageSizes.y / uImageSizes.x), 1.0)
          );
          vec2 uv = vec2(
            vUv.x * ratio.x + (1.0 - ratio.x) * 0.5,
            vUv.y * ratio.y + (1.0 - ratio.y) * 0.5
          );
          vec4 color = texture2D(tMap, uv);

          float d = roundedBoxSDF(vUv - 0.5, vec2(0.5 - uBorderRadius), uBorderRadius);
          float edgeSmooth = 0.0025;
          float alpha = 1.0 - smoothstep(-edgeSmooth, edgeSmooth, d);

          gl_FragColor = vec4(color.rgb, alpha);
        }
      `,
      uniforms: {
        tMap: { value: texture },
        uPlaneSizes: { value: [POSTER_W, POSTER_H] },
        uImageSizes: { value: [POSTER_W, POSTER_H] },
        uSpeed: { value: 0 },
        uTime: { value: 100 * Math.random() },
        uBorderRadius: { value: this.borderRadius },
      },
      transparent: true,
    });

    const safeUrl = reviewedHttpsUrl(this.item.image)?.href;
    if (safeUrl) {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.decoding = "async";
      img.onload = () => {
        if (this.destroyed || img.naturalWidth === 0 || img.naturalHeight === 0) return;
        texture.image = img;
        texture.needsUpdate = true;
        this.program.uniforms.uImageSizes.value = [img.naturalWidth, img.naturalHeight];
      };
      img.onerror = () => {
        // Material stone poster canvas stays visible gracefully when CORS is blocked.
      };
      img.src = safeUrl;
      this.imageEl = img;
    }
  }

  createMesh() {
    this.plane = new Mesh(this.gl, {
      geometry: this.geometry,
      program: this.program,
    });
    this.plane.setParent(this.scene);
  }

  createTitle() {
    this.title = new Title({
      gl: this.gl,
      plane: this.plane,
      text: this.item.text,
      textColor: this.textColor,
      font: this.font,
    });
  }

  update(scroll: { current: number; last: number }, direction: "right" | "left") {
    this.plane.position.x = this.x - scroll.current - this.extra;
    const x = this.plane.position.x;
    const H = this.viewport.width / 2;
    if (this.bend === 0) {
      this.plane.position.y = 0;
      this.plane.rotation.z = 0;
    } else {
      const bAbs = Math.abs(this.bend);
      const R = (H * H + bAbs * bAbs) / (2 * bAbs);
      const effectiveX = Math.min(Math.abs(x), H);
      const arc = R - Math.sqrt(Math.max(0, R * R - effectiveX * effectiveX));
      if (this.bend > 0) {
        this.plane.position.y = -arc;
        this.plane.rotation.z = -Math.sign(x) * Math.asin(Math.min(1, effectiveX / R));
      } else {
        this.plane.position.y = arc;
        this.plane.rotation.z = Math.sign(x) * Math.asin(Math.min(1, effectiveX / R));
      }
    }
    this.speed = scroll.current - scroll.last;
    this.program.uniforms.uTime.value += 0.035;
    this.program.uniforms.uSpeed.value = Math.max(-2, Math.min(2, this.speed));
    const planeOffset = this.plane.scale.x / 2;
    const viewportOffset = this.viewport.width / 2;
    this.isBefore = this.plane.position.x + planeOffset < -viewportOffset;
    this.isAfter = this.plane.position.x - planeOffset > viewportOffset;
    if (direction === "right" && this.isBefore) {
      this.extra -= this.widthTotal;
      this.isBefore = this.isAfter = false;
    }
    if (direction === "left" && this.isAfter) {
      this.extra += this.widthTotal;
      this.isBefore = this.isAfter = false;
    }
  }

  onResize({ screen, viewport }: { screen?: ScreenSize; viewport?: Viewport } = {}) {
    if (screen) this.screen = screen;
    if (viewport) this.viewport = viewport;
    const baseScale = this.screen.height / 1400;
    this.scale = this.screen.width < 520 ? Math.max(baseScale, 0.34) : baseScale;
    this.plane.scale.y = (this.viewport.height * (860 * this.scale)) / Math.max(1, this.screen.height);
    this.plane.scale.x = (this.viewport.width * (680 * this.scale)) / Math.max(1, this.screen.width);
    this.plane.program.uniforms.uPlaneSizes.value = [this.plane.scale.x, this.plane.scale.y];
    this.padding = this.screen.width < 520 ? 1.4 : 2;
    this.width = this.plane.scale.x + this.padding;
    this.widthTotal = this.width * this.length;
    this.x = this.width * this.index;
  }

  destroy() {
    this.destroyed = true;
    if (this.imageEl) {
      this.imageEl.onload = null;
      this.imageEl.onerror = null;
      this.imageEl = null;
    }
  }
}

class GalleryEngine {
  container: HTMLElement;
  items: CircularGalleryItem[];
  scrollSpeed: number;
  scroll: { ease: number; current: number; target: number; last: number; position: number };
  onCheckDebounce: () => void;
  onActiveChange?: (index: number) => void;
  onSelect?: (item: CircularGalleryItem, index: number) => void;
  renderer: Renderer;
  gl: GL;
  camera: Camera;
  scene: Transform;
  planeGeometry: Plane;
  medias: Media[] = [];
  screen: ScreenSize = { width: 1, height: 1 };
  viewport: Viewport = { width: 1, height: 1 };
  raf = 0;
  isDown = false;
  dragMoved = 0;
  startX = 0;
  lastActiveIndex = -1;
  boundOnResize: () => void;
  boundOnWheel: (e: WheelEvent) => void;
  boundOnMouseDown: (e: MouseEvent) => void;
  boundOnMouseMove: (e: MouseEvent) => void;
  boundOnMouseUp: (e: MouseEvent) => void;
  boundOnTouchStart: (e: TouchEvent) => void;
  boundOnTouchMove: (e: TouchEvent) => void;
  boundOnTouchEnd: (e: TouchEvent) => void;

  constructor(
    container: HTMLElement,
    options: {
      items: CircularGalleryItem[];
      bend: number;
      textColor: string;
      borderRadius: number;
      font: string;
      displayFont: string;
      bodyFont: string;
      scrollSpeed: number;
      scrollEase: number;
      onActiveChange?: (index: number) => void;
      onSelect?: (item: CircularGalleryItem, index: number) => void;
    },
  ) {
    this.container = container;
    this.items = options.items;
    this.scrollSpeed = options.scrollSpeed;
    this.scroll = { ease: options.scrollEase, current: 0, target: 0, last: 0, position: 0 };
    this.onActiveChange = options.onActiveChange;
    this.onSelect = options.onSelect;
    this.onCheckDebounce = debounce(() => this.onCheck(), 200);

    this.renderer = new Renderer({
      alpha: true,
      antialias: true,
      dpr: Math.min(window.devicePixelRatio || 1, 2),
    });
    this.gl = this.renderer.gl;
    this.gl.clearColor(0, 0, 0, 0);
    const canvas = this.renderer.gl.canvas as HTMLCanvasElement;
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.display = "block";
    this.container.appendChild(canvas);

    this.camera = new Camera(this.gl);
    this.camera.fov = 45;
    this.camera.position.z = 20;
    this.scene = new Transform();
    this.planeGeometry = new Plane(this.gl, { heightSegments: 50, widthSegments: 100 });

    this.onResize();
    const duplicated = options.items.concat(options.items);
    this.medias = duplicated.map(
      (item, index) =>
        new Media({
          geometry: this.planeGeometry,
          gl: this.gl,
          item,
          index,
          baseIndex: index % options.items.length,
          length: duplicated.length,
          scene: this.scene,
          screen: this.screen,
          viewport: this.viewport,
          bend: options.bend,
          textColor: options.textColor,
          borderRadius: options.borderRadius,
          font: options.font,
          displayFont: options.displayFont,
          bodyFont: options.bodyFont,
        }),
    );

    this.boundOnResize = () => this.onResize();
    this.boundOnWheel = (e) => this.onWheel(e);
    this.boundOnMouseDown = (e) => this.onPointerStart(e.clientX);
    this.boundOnMouseMove = (e) => this.onPointerMove(e.clientX);
    this.boundOnMouseUp = (e) => this.onPointerEnd(e.clientX);
    this.boundOnTouchStart = (e) => {
      if (e.touches[0]) this.onPointerStart(e.touches[0].clientX);
    };
    this.boundOnTouchMove = (e) => {
      if (e.touches[0]) this.onPointerMove(e.touches[0].clientX);
    };
    this.boundOnTouchEnd = (e) => {
      this.onPointerEnd(e.changedTouches[0]?.clientX ?? this.startX);
    };

    window.addEventListener("resize", this.boundOnResize);
    this.container.addEventListener("wheel", this.boundOnWheel, { passive: false });
    this.container.addEventListener("mousedown", this.boundOnMouseDown);
    this.container.addEventListener("touchstart", this.boundOnTouchStart, { passive: true });

    this.update();
  }

  step(direction: -1 | 1) {
    if (!this.medias[0]) return;
    this.scroll.target += direction * this.medias[0].width;
    this.onCheck();
  }

  reset() {
    this.scroll.target = 0;
    this.onCheck();
  }

  onPointerStart(clientX: number) {
    this.isDown = true;
    this.dragMoved = 0;
    this.scroll.position = this.scroll.current;
    this.startX = clientX;
    window.addEventListener("mousemove", this.boundOnMouseMove);
    window.addEventListener("mouseup", this.boundOnMouseUp);
    window.addEventListener("touchmove", this.boundOnTouchMove, { passive: true });
    window.addEventListener("touchend", this.boundOnTouchEnd);
  }

  onPointerMove(clientX: number) {
    if (!this.isDown) return;
    const distance = (this.startX - clientX) * (this.scrollSpeed * 0.025);
    this.dragMoved = Math.max(this.dragMoved, Math.abs(this.startX - clientX));
    this.scroll.target = this.scroll.position + distance;
  }

  onPointerEnd(clientX: number) {
    if (!this.isDown) return;
    this.isDown = false;
    window.removeEventListener("mousemove", this.boundOnMouseMove);
    window.removeEventListener("mouseup", this.boundOnMouseUp);
    window.removeEventListener("touchmove", this.boundOnTouchMove);
    window.removeEventListener("touchend", this.boundOnTouchEnd);

    if (this.dragMoved < 8 && this.onSelect) {
      const rect = this.container.getBoundingClientRect();
      const clickNdc = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const worldClickX = clickNdc * (this.viewport.width / 2);
      let closest: Media | null = null;
      let minDist = Infinity;
      for (const media of this.medias) {
        const dist = Math.abs(media.plane.position.x - worldClickX);
        if (dist < minDist) {
          minDist = dist;
          closest = media;
        }
      }
      if (closest && minDist <= closest.plane.scale.x * 0.65) {
        this.onSelect(closest.item, closest.baseIndex);
      }
    }
    this.onCheck();
  }

  onWheel(e: WheelEvent) {
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (!delta) return;
    e.preventDefault();
    this.scroll.target += (delta > 0 ? this.scrollSpeed : -this.scrollSpeed) * 0.28;
    this.onCheckDebounce();
  }

  onCheck() {
    if (!this.medias[0]) return;
    const width = this.medias[0].width;
    const itemIndex = Math.round(this.scroll.target / width);
    this.scroll.target = itemIndex * width;
  }

  onResize() {
    this.screen = {
      width: Math.max(1, this.container.clientWidth),
      height: Math.max(1, this.container.clientHeight),
    };
    this.renderer.setSize(this.screen.width, this.screen.height);
    this.camera.perspective({ aspect: this.screen.width / this.screen.height });
    const fov = (this.camera.fov * Math.PI) / 180;
    const height = 2 * Math.tan(fov / 2) * this.camera.position.z;
    const width = height * this.camera.aspect;
    this.viewport = { width, height };
    this.medias.forEach((media) => media.onResize({ screen: this.screen, viewport: this.viewport }));
  }

  update() {
    this.scroll.current = lerp(this.scroll.current, this.scroll.target, this.scroll.ease);
    const direction = this.scroll.current >= this.scroll.last ? "right" : "left";
    this.medias.forEach((media) => media.update(this.scroll, direction));

    if (this.onActiveChange && this.medias.length > 0) {
      let activeMedia = this.medias[0];
      let minAbs = Infinity;
      for (const media of this.medias) {
        const d = Math.abs(media.plane.position.x);
        if (d < minAbs) {
          minAbs = d;
          activeMedia = media;
        }
      }
      if (activeMedia.baseIndex !== this.lastActiveIndex) {
        this.lastActiveIndex = activeMedia.baseIndex;
        this.onActiveChange(activeMedia.baseIndex);
      }
    }

    this.renderer.render({ scene: this.scene, camera: this.camera });
    this.scroll.last = this.scroll.current;
    this.raf = window.requestAnimationFrame(() => this.update());
  }

  destroy() {
    window.cancelAnimationFrame(this.raf);
    window.removeEventListener("resize", this.boundOnResize);
    this.container.removeEventListener("wheel", this.boundOnWheel);
    this.container.removeEventListener("mousedown", this.boundOnMouseDown);
    this.container.removeEventListener("touchstart", this.boundOnTouchStart);
    window.removeEventListener("mousemove", this.boundOnMouseMove);
    window.removeEventListener("mouseup", this.boundOnMouseUp);
    window.removeEventListener("touchmove", this.boundOnTouchMove);
    window.removeEventListener("touchend", this.boundOnTouchEnd);
    this.medias.forEach((media) => media.destroy());
    const canvas = this.renderer.gl.canvas as HTMLCanvasElement;
    if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}

export function CircularGallery({
  items,
  bend = 3.5,
  textColor = "#1C1917",
  borderRadius = 0.08,
  font,
  scrollSpeed = 2.5,
  scrollEase = 0.03,
  stepRequest = null,
  resetSeq = 0,
  className = "",
  onActiveChange,
  onSelect,
}: CircularGalleryProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GalleryEngine | null>(null);
  const onSelectRef = useRef(onSelect);
  const onActiveChangeRef = useRef(onActiveChange);
  const [fallbackMode, setFallbackMode] = useState(false);

  useEffect(() => {
    onSelectRef.current = onSelect;
    onActiveChangeRef.current = onActiveChange;
  }, [onSelect, onActiveChange]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !items.length) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) {
      const timer = window.setTimeout(() => setFallbackMode(true), 0);
      return () => window.clearTimeout(timer);
    }

    const styles = getComputedStyle(container);
    const displayFont = styles.getPropertyValue("--font-display").trim() || "Cabinet Grotesk, system-ui, sans-serif";
    const bodyFont = styles.getPropertyValue("--font-body").trim() || "Satoshi, system-ui, sans-serif";
    const resolvedLabelFont = font || `700 28px ${bodyFont}`;

    let cancelled = false;
    let engine: GalleryEngine | null = null;

    const mount = () => {
      if (cancelled) return;
      try {
        engine = new GalleryEngine(container, {
          items,
          bend,
          textColor,
          borderRadius,
          font: resolvedLabelFont,
          displayFont,
          bodyFont,
          scrollSpeed,
          scrollEase,
          onActiveChange: (index) => onActiveChangeRef.current?.(index),
          onSelect: (item, index) => onSelectRef.current?.(item, index),
        });
        engineRef.current = engine;
        setFallbackMode(false);
      } catch {
        setFallbackMode(true);
      }
    };

    if ("fonts" in document) {
      void document.fonts.ready.then(mount, mount);
    } else {
      mount();
    }

    return () => {
      cancelled = true;
      engine?.destroy();
      engineRef.current = null;
    };
  }, [items, bend, textColor, borderRadius, font, scrollSpeed, scrollEase]);

  useEffect(() => {
    if (stepRequest && engineRef.current) {
      engineRef.current.step(stepRequest.dir);
    }
  }, [stepRequest]);

  useEffect(() => {
    if (resetSeq > 0 && engineRef.current) {
      engineRef.current.reset();
    }
  }, [resetSeq]);

  if (fallbackMode) {
    return (
      <div className={`circular-gallery-fallback ${className}`} role="region" aria-label="Featured intelligence gallery">
        {items.map((item, idx) => (
          <button
            key={item.id}
            type="button"
            className="circular-gallery-fallback-card"
            onClick={() => onSelect?.(item, idx)}
          >
            <span className="showroom-chip">{item.badge || "Briefing"}</span>
            <strong>{item.text}</strong>
            <small>{item.subtitle || "Cyber Chronicle"}</small>
          </button>
        ))}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`circular-gallery-canvas ${className}`}
      role="region"
      aria-label="Interactive WebGL circular gallery. Scroll or drag inside to browse briefings, or click a card to read."
    />
  );
}

export default CircularGallery;
