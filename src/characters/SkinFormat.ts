export const SKIN_FORMAT_VERSION = 1;
export const SKIN_FILE_EXTENSION = '.deadloop-skin.json';
export const SKIN_FRAME_SIZE = 32;
export const SKIN_REQUIRED_FRAMES = 6;
export const SKIN_MIN_PNG_WIDTH = SKIN_FRAME_SIZE * SKIN_REQUIRED_FRAMES; // 192
export const SKIN_MIN_PNG_HEIGHT = SKIN_FRAME_SIZE; // 32
export const SKIN_MAX_PNG_WIDTH = 512;
export const SKIN_MAX_PNG_HEIGHT = 512;
export const SKIN_MAX_PNG_BYTES = 512 * 1024; // 512 KB
export const SKIN_MAX_JSON_BYTES = 16 * 1024; // 16 KB
export const SKIN_MAX_CUSTOM_COUNT = 12;

export const SKIN_PNG_FRAME_GUIDE = [
  { index: 0, state: 'IDLE', description: 'Standing breathing pose' },
  { index: 1, state: 'RUN A', description: 'Stride contact frame 1' },
  { index: 2, state: 'RUN B', description: 'Stride contact frame 2' },
  { index: 3, state: 'JUMP', description: 'Upward launch pose' },
  { index: 4, state: 'FALL', description: 'Descending pose' },
  { index: 5, state: 'WALL-SLIDE', description: 'Braced against wall (facing right)' },
] as const;

export interface SkinPaletteColors {
  outline: string;
  hair: string;
  hairHighlight: string;
  skin: string;
  coat: string;
  coatTrim: string;
  coatShade: string;
  scarf: string;
  scarfAlt: string;
  pants: string;
  shoes: string;
  visor: string;
  particle: string;
}

export interface PaletteSkinDefinition {
  format: 'deadloop-skin';
  version: 1;
  type: 'palette';
  id: string;
  name: string;
  author: string;
  scarfLength: number;
  colors: SkinPaletteColors;
  createdAt: string;
}

export interface SpriteSheetSkinDefinition {
  format: 'deadloop-skin';
  version: 1;
  type: 'spritesheet';
  id: string;
  name: string;
  author: string;
  frameWidth: number;
  frameHeight: number;
  frameCount: number;
  /** Validated PNG data URL stored locally (capped by SKIN_MAX_PNG_BYTES). */
  imageDataUrl: string;
  createdAt: string;
}

export type SkinDefinition = PaletteSkinDefinition | SpriteSheetSkinDefinition;

export interface ValidationResult<T> {
  ok: boolean;
  value?: T;
  error?: string;
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

const COLOR_KEYS: ReadonlyArray<keyof SkinPaletteColors> = [
  'outline',
  'hair',
  'hairHighlight',
  'skin',
  'coat',
  'coatTrim',
  'coatShade',
  'scarf',
  'scarfAlt',
  'pants',
  'shoes',
  'visor',
  'particle',
];

export const BUILTIN_SKINS: Readonly<Record<'male' | 'female', PaletteSkinDefinition>> = {
  male: {
    format: 'deadloop-skin',
    version: 1,
    type: 'palette',
    id: 'builtin-kai',
    name: 'KAI — SUNBURST',
    author: 'DEADLOOP',
    scarfLength: 7,
    colors: {
      outline: '#160f24',
      hair: '#ff595e',
      hairHighlight: '#ff924c',
      skin: '#ffd7ba',
      coat: '#fff3e0',
      coatTrim: '#3a86ff',
      coatShade: '#dcc4a8',
      scarf: '#ffbe0b',
      scarfAlt: '#fb8500',
      pants: '#2b2d42',
      shoes: '#ff595e',
      visor: '#72efdd',
      particle: '#ffe4b8',
    },
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  female: {
    format: 'deadloop-skin',
    version: 1,
    type: 'palette',
    id: 'builtin-nova',
    name: 'NOVA — CORAL',
    author: 'DEADLOOP',
    scarfLength: 8,
    colors: {
      outline: '#1a0e26',
      hair: '#3a0ca3',
      hairHighlight: '#7209b7',
      skin: '#f4cbb2',
      coat: '#ff4d6d',
      coatTrim: '#ffd166',
      coatShade: '#c9184a',
      scarf: '#fff8f0',
      scarfAlt: '#ffccd5',
      pants: '#241b38',
      shoes: '#ffd166',
      visor: '#ffea00',
      particle: '#ffd166',
    },
    createdAt: '2026-01-01T00:00:00.000Z',
  },
};

export function hexStringToInt(hex: string): number {
  return Number.parseInt(hex.slice(1), 16);
}

function sanitizeText(raw: unknown, fallback: string, maxLen: number): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.trim().replace(/[<>\r\n\t]/g, '').slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : fallback;
}

function makeSkinId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Strictly validates a custom `.deadloop-skin.json` palette skin payload.
 */
export function validatePaletteSkinJson(rawJson: string): ValidationResult<PaletteSkinDefinition> {
  if (rawJson.length > SKIN_MAX_JSON_BYTES) {
    return { ok: false, error: `JSON exceeds ${SKIN_MAX_JSON_BYTES / 1024} KB limit.` };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'Invalid JSON syntax. Download the starter template to compare.' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Skin file must be a JSON object.' };
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.format !== 'deadloop-skin') {
    return { ok: false, error: 'Missing or invalid "format": expected "deadloop-skin".' };
  }
  if (obj.version !== SKIN_FORMAT_VERSION) {
    return { ok: false, error: `Unsupported "version": expected ${SKIN_FORMAT_VERSION}.` };
  }
  if (obj.type !== undefined && obj.type !== 'palette') {
    return { ok: false, error: 'JSON skins must use "type": "palette". Upload .png for spritesheets.' };
  }

  const colorsRaw = obj.colors;
  if (!colorsRaw || typeof colorsRaw !== 'object' || Array.isArray(colorsRaw)) {
    return { ok: false, error: 'Missing "colors" object containing #RRGGBB hex entries.' };
  }
  const cObj = colorsRaw as Record<string, unknown>;
  const defaults = BUILTIN_SKINS.male.colors;
  const validatedColors = {} as SkinPaletteColors;

  for (const key of COLOR_KEYS) {
    const val = cObj[key];
    if (val === undefined) {
      validatedColors[key] = defaults[key];
      continue;
    }
    if (typeof val !== 'string' || !HEX_COLOR_RE.test(val)) {
      return {
        ok: false,
        error: `Color "${key}" must be a 6-digit hex code like "#ffbe0b".`,
      };
    }
    validatedColors[key] = val.toLowerCase();
  }

  const scarfRaw = typeof obj.scarfLength === 'number' && Number.isFinite(obj.scarfLength)
    ? Math.round(obj.scarfLength)
    : 7;
  const scarfLength = Math.max(3, Math.min(12, scarfRaw));

  return {
    ok: true,
    value: {
      format: 'deadloop-skin',
      version: 1,
      type: 'palette',
      id: makeSkinId('custom-pal'),
      name: sanitizeText(obj.name, 'CUSTOM SKIN', 24).toUpperCase(),
      author: sanitizeText(obj.author, 'CREATOR', 20),
      scarfLength,
      colors: validatedColors,
      createdAt: new Date().toISOString(),
    },
  };
}

/**
 * Validates PNG dimensions and metadata for a custom spritesheet skin.
 */
export function validateSpriteSheetMeta(
  width: number,
  height: number,
  byteSize: number,
  mimeType: string,
): ValidationResult<{ frameWidth: number; frameHeight: number; frameCount: number }> {
  if (mimeType && mimeType !== 'image/png') {
    return { ok: false, error: 'Spritesheet must be a PNG image (.png) with transparency.' };
  }
  if (byteSize > SKIN_MAX_PNG_BYTES) {
    return { ok: false, error: `PNG exceeds ${SKIN_MAX_PNG_BYTES / 1024} KB limit.` };
  }
  if (width > SKIN_MAX_PNG_WIDTH || height > SKIN_MAX_PNG_HEIGHT) {
    return {
      ok: false,
      error: `PNG too large (${width}x${height}). Max allowed is ${SKIN_MAX_PNG_WIDTH}x${SKIN_MAX_PNG_HEIGHT}.`,
    };
  }
  if (width < SKIN_MIN_PNG_WIDTH || height < SKIN_MIN_PNG_HEIGHT) {
    return {
      ok: false,
      error: `PNG too small (${width}x${height}). Minimum is ${SKIN_MIN_PNG_WIDTH}x${SKIN_MIN_PNG_HEIGHT} (6 frames of 32x32).`,
    };
  }
  if (width % SKIN_FRAME_SIZE !== 0 || height % SKIN_FRAME_SIZE !== 0) {
    return {
      ok: false,
      error: `Dimensions (${width}x${height}) must be multiples of ${SKIN_FRAME_SIZE}px (e.g. 192x32).`,
    };
  }

  return {
    ok: true,
    value: {
      frameWidth: SKIN_FRAME_SIZE,
      frameHeight: SKIN_FRAME_SIZE,
      frameCount: Math.floor(width / SKIN_FRAME_SIZE),
    },
  };
}

/** Builds a clean downloadable JSON starter template. */
export function createPaletteSkinTemplateJson(): string {
  const sample: Omit<PaletteSkinDefinition, 'id' | 'createdAt'> = {
    format: 'deadloop-skin',
    version: 1,
    type: 'palette',
    name: 'MINT PHANTOM',
    author: 'YOU',
    scarfLength: 8,
    colors: {
      outline: '#141224',
      hair: '#2ec4b6',
      hairHighlight: '#9bf6ff',
      skin: '#f7d6bf',
      coat: '#1e1b33',
      coatTrim: '#ffbe0b',
      coatShade: '#121024',
      scarf: '#ff4d6d',
      scarfAlt: '#ff8fa3',
      pants: '#2b2d42',
      shoes: '#9bf6ff',
      visor: '#ffd166',
      particle: '#9bf6ff',
    },
  };
  return JSON.stringify(sample, null, 2);
}

/** Generates a labeled 192x32 PNG template directly on an HTML5 canvas. */
export function createSpriteSheetTemplateDataUrl(): string {
  const canvas = document.createElement('canvas');
  canvas.width = SKIN_MIN_PNG_WIDTH;
  canvas.height = SKIN_MIN_PNG_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const frameColors = ['#3a86ff', '#2ec4b6', '#38d9a9', '#ffbe0b', '#ff6b4a', '#ff4d6d'];

  for (let i = 0; i < SKIN_REQUIRED_FRAMES; i += 1) {
    const ox = i * SKIN_FRAME_SIZE;
    // Frame guide border (subtle translucent corner ticks so creators can erase easily).
    ctx.strokeStyle = frameColors[i];
    ctx.lineWidth = 1;
    ctx.strokeRect(ox + 0.5, 0.5, SKIN_FRAME_SIZE - 1, SKIN_FRAME_SIZE - 1);

    // Reference silhouette matching 22x30 hitbox centered in 32x32 cell, feet at y=31.
    ctx.fillStyle = 'rgba(255, 243, 224, 0.85)';
    ctx.fillRect(ox + 10, 12, 12, 12); // torso
    ctx.fillStyle = frameColors[i];
    ctx.fillRect(ox + 9, 4, 14, 9); // head/hair
    ctx.fillStyle = 'rgba(43, 45, 66, 0.9)';
    const step = i === 1 ? 3 : i === 2 ? -3 : 0;
    ctx.fillRect(ox + 11 + step, 24, 4, 7);
    ctx.fillRect(ox + 17 - step, 24, 4, 7);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ox + 18, 8, 4, 2); // facing-right eye cue
  }

  return canvas.toDataURL('image/png');
}

export function triggerDownload(filename: string, content: string, isDataUrl = false): void {
  const a = document.createElement('a');
  a.download = filename;
  if (isDataUrl) {
    a.href = content;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return;
  }
  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  a.href = url;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/** Opens a hidden file input allowing `.json` palette skins OR `.png` spritesheets. */
export function openSkinFilePicker(
  onResult: (result: ValidationResult<SkinDefinition>) => void,
): void {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,.png,application/json,image/png';
  input.style.display = 'none';

  input.onchange = () => {
    const file = input.files?.[0];
    document.body.removeChild(input);
    if (!file) return;

    const lower = file.name.toLowerCase();
    if (lower.endsWith('.json') || file.type === 'application/json') {
      if (file.size > SKIN_MAX_JSON_BYTES) {
        onResult({ ok: false, error: `JSON exceeds ${SKIN_MAX_JSON_BYTES / 1024} KB limit.` });
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        onResult(validatePaletteSkinJson(String(reader.result ?? '')));
      };
      reader.onerror = () => onResult({ ok: false, error: 'Failed to read JSON file.' });
      reader.readAsText(file);
      return;
    }

    if (lower.endsWith('.png') || file.type === 'image/png') {
      if (file.size > SKIN_MAX_PNG_BYTES) {
        onResult({ ok: false, error: `PNG exceeds ${SKIN_MAX_PNG_BYTES / 1024} KB limit.` });
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result ?? '');
        const img = new Image();
        img.onload = () => {
          const check = validateSpriteSheetMeta(img.width, img.height, file.size, file.type || 'image/png');
          if (!check.ok || !check.value) {
            onResult({ ok: false, error: check.error });
            return;
          }
          const cleanName = sanitizeText(file.name.replace(/\.png$/i, ''), 'PNG SKIN', 24).toUpperCase();
          onResult({
            ok: true,
            value: {
              format: 'deadloop-skin',
              version: 1,
              type: 'spritesheet',
              id: makeSkinId('custom-png'),
              name: cleanName,
              author: 'UPLOADED PNG',
              frameWidth: check.value.frameWidth,
              frameHeight: check.value.frameHeight,
              frameCount: check.value.frameCount,
              imageDataUrl: dataUrl,
              createdAt: new Date().toISOString(),
            },
          });
        };
        img.onerror = () => onResult({ ok: false, error: 'Could not decode PNG image.' });
        img.src = dataUrl;
      };
      reader.onerror = () => onResult({ ok: false, error: 'Failed to read PNG file.' });
      reader.readAsDataURL(file);
      return;
    }

    onResult({ ok: false, error: 'Unsupported file type. Upload a .deadloop-skin.json or 192x32 .png.' });
  };

  document.body.appendChild(input);
  input.click();
}
