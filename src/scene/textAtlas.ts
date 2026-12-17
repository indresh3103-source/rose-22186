import * as THREE from 'three';
import { PHRASES, type Phrase } from '../data/phrases';

export const ATLAS_COLS = 8;
export const ATLAS_ROWS = 15;
export const TILE_W = 512;
export const TILE_H = 128;
export const ATLAS_W = ATLAS_COLS * TILE_W;
export const ATLAS_H = ATLAS_ROWS * TILE_H;

const SCRIPT_STACK =
  '"Cormorant Garamond", "Noto Serif", "Nirmala UI", "Ebrima", "Segoe UI", ' +
  '"Microsoft YaHei", "PingFang SC", "Yu Gothic", "Malgun Gothic", ' +
  '"Leelawadee UI", "Myanmar Text", "Khmer UI", "Kailasa", "Noto Sans", ' +
  '"Arial Unicode MS", Georgia, serif';

const MONO_STACK = '"JetBrains Mono", "Cascadia Mono", Consolas, monospace';

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  startSize: number,
  minSize: number,
  weight = 500,
): number {
  let size = startSize;
  while (size > minSize) {
    ctx.font = `${weight} ${size}px ${SCRIPT_STACK}`;
    if (ctx.measureText(text).width <= maxWidth) break;
    size -= 2;
  }
  return size;
}

/**
 * Renders all 117 translations into one texture atlas.
 * Every particle samples a 512×128 cell: the phrase, plus its language name.
 */
export function buildPhraseAtlas(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_W;
  canvas.height = ATLAS_H;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, ATLAS_W, ATLAS_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';

  PHRASES.forEach((phrase, index) => {
    const col = index % ATLAS_COLS;
    const row = Math.floor(index / ATLAS_COLS);
    const cx = col * TILE_W + TILE_W / 2;
    const cy = row * TILE_H;

    ctx.save();
    ctx.direction = phrase.rtl ? 'rtl' : 'ltr';
    ctx.globalAlpha = 1;
    const size = fitText(ctx, phrase.text, TILE_W - 52, 44, 21, 500);
    ctx.font = `500 ${size}px ${SCRIPT_STACK}`;
    ctx.fillText(phrase.text, cx, cy + 50, TILE_W - 52);
    ctx.restore();

    ctx.save();
    ctx.direction = 'ltr';
    ctx.globalAlpha = 0.58;
    ctx.font = `500 15px ${MONO_STACK}`;
    const label = `${phrase.code.toUpperCase()} — ${phrase.language.toUpperCase()}`;
    ctx.fillText(label, cx, cy + 103, TILE_W - 52);
    ctx.restore();
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = false;
  texture.colorSpace = THREE.NoColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

export function buildMessageTexture(text: string, language: string): THREE.CanvasTexture {
  const W = 1024;
  const H = 320;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';

  const fontFor = (size: number) =>
    `italic 400 ${size}px "Cormorant Garamond", ${SCRIPT_STACK}`;

  // Grow short phrases until they command the billboard; shrink long ones
  // until they fit comfortably inside it.
  const target = W - 96;
  let size = 208;
  while (size > 44) {
    ctx.font = fontFor(size);
    if (ctx.measureText(text).width <= target) break;
    size -= 4;
  }
  ctx.font = fontFor(size);
  ctx.fillText(text, W / 2, 122, W - 72);

  ctx.globalAlpha = 0.46;
  ctx.fillRect(W / 2 - 46, 244, 92, 2);

  ctx.globalAlpha = 0.86;
  ctx.font = `500 30px ${MONO_STACK}`;
  const spaced = language.toUpperCase().split('').join('\u200a');
  ctx.fillText(spaced, W / 2, 282);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function phraseIndexFor(i: number): number {
  return i % PHRASES.length;
}

export type { Phrase };
