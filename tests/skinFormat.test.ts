import { describe, expect, it } from 'vitest';
import {
  createPaletteSkinTemplateJson,
  validatePaletteSkinJson,
  validateSpriteSheetMeta,
} from '../src/characters/SkinFormat';

describe('SkinFormat validation', () => {
  it('accepts the starter palette JSON template cleanly', () => {
    const template = createPaletteSkinTemplateJson();
    const res = validatePaletteSkinJson(template);
    expect(res.ok).toBe(true);
    expect(res.value?.name).toBe('MINT PHANTOM');
    expect(res.value?.type).toBe('palette');
    expect(res.value?.scarfLength).toBe(8);
  });

  it('fills omitted optional color keys from defaults and clamps scarfLength', () => {
    const raw = JSON.stringify({
      format: 'deadloop-skin',
      version: 1,
      name: 'minimal',
      scarfLength: 99,
      colors: { scarf: '#00AAFF' },
    });
    const res = validatePaletteSkinJson(raw);
    expect(res.ok).toBe(true);
    expect(res.value?.colors.scarf).toBe('#00aaff');
    expect(res.value?.scarfLength).toBe(12);
    expect(res.value?.colors.coat).toBe('#fff3e0');
  });

  it('rejects malformed hex colors, wrong format, and wrong version', () => {
    expect(
      validatePaletteSkinJson(
        JSON.stringify({ format: 'wrong', version: 1, colors: {} }),
      ).ok,
    ).toBe(false);

    expect(
      validatePaletteSkinJson(
        JSON.stringify({ format: 'deadloop-skin', version: 2, colors: {} }),
      ).ok,
    ).toBe(false);

    expect(
      validatePaletteSkinJson(
        JSON.stringify({ format: 'deadloop-skin', version: 1, colors: { hair: 'red' } }),
      ).ok,
    ).toBe(false);

    expect(validatePaletteSkinJson('{not valid json').ok).toBe(false);
  });

  it('validates custom PNG spritesheet dimensions and size limits', () => {
    expect(validateSpriteSheetMeta(192, 32, 4096, 'image/png').ok).toBe(true);
    expect(validateSpriteSheetMeta(256, 64, 16000, 'image/png').value?.frameCount).toBe(8);

    // Too small
    expect(validateSpriteSheetMeta(160, 32, 4096, 'image/png').ok).toBe(false);
    // Not multiple of 32
    expect(validateSpriteSheetMeta(200, 32, 4096, 'image/png').ok).toBe(false);
    // Too large
    expect(validateSpriteSheetMeta(1024, 32, 4096, 'image/png').ok).toBe(false);
    // File size > 512 KB
    expect(validateSpriteSheetMeta(192, 32, 600 * 1024, 'image/png').ok).toBe(false);
    // Wrong MIME
    expect(validateSpriteSheetMeta(192, 32, 4096, 'image/jpeg').ok).toBe(false);
  });
});
