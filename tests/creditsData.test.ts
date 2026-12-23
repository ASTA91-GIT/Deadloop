import { describe, expect, it } from 'vitest';
import { CREDITS_DATA } from '../src/credits/creditsData';

describe('BEHIND THE LOOP — Credits Data', () => {
  it('defines exact heading, subtitle, creator name, roles, and verified social URLs', () => {
    expect(CREDITS_DATA.sectionTitle).toBe('BEHIND THE LOOP');
    expect(CREDITS_DATA.sectionSubtitle).toBe('The people, creativity and technology behind DEADLOOP.');
    expect(CREDITS_DATA.creator.heading).toBe('CREATED & DEVELOPED BY');
    expect(CREDITS_DATA.creator.name).toBe('Ram Khandekar');
    expect(CREDITS_DATA.creator.roles).toBe('Game Creator · Developer · Creative Direction');

    const urls = CREDITS_DATA.creator.socials.map((s) => s.url);
    expect(urls).toEqual([
      'https://github.com/ASTA91-GIT',
      'https://www.linkedin.com/in/ram-khandekar/',
    ]);
  });

  it('includes all four development contribution areas without fake contributors', () => {
    expect(CREDITS_DATA.contributions.map((c) => c.title)).toEqual([
      'GAME DESIGN',
      'ENGINEERING',
      'ART & VISUAL DIRECTION',
      'AUDIO & EXPERIENCE',
    ]);
    for (const item of CREDITS_DATA.contributions) {
      expect(item.description.length).toBeGreaterThan(20);
    }
  });

  it('lists only verified technologies genuinely used by DEADLOOP', () => {
    expect(CREDITS_DATA.technologiesHeading).toBe('BUILT WITH');
    expect(CREDITS_DATA.technologies.map((t) => t.name)).toEqual([
      'Phaser',
      'TypeScript',
      'Vite',
      'Firebase',
      'CrazyGames SDK',
    ]);
  });

  it('matches exact footer copy and copyright', () => {
    expect(CREDITS_DATA.footer.brand).toBe('DEADLOOP');
    expect(CREDITS_DATA.footer.subtitle).toBe('AN INDEPENDENT GAME PROJECT');
    expect(CREDITS_DATA.footer.motto).toContain('Built from an idea. Refined through every failure.');
    expect(CREDITS_DATA.footer.copyright).toBe('© 2026 DEADLOOP. All rights reserved.');
  });
});
