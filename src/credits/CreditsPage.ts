import './creditsStyles.css';
import { CREDITS_DATA, SocialLinkItem, TechnologyItem } from './creditsData';

const SVG_NS = 'http://www.w3.org/2000/svg';

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function makeSvg(viewBox: string, paths: ReadonlyArray<{ d: string; fill?: string; stroke?: string; strokeWidth?: string }>): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('fill', 'none');
  for (const spec of paths) {
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', spec.d);
    p.setAttribute('fill', spec.fill ?? 'currentColor');
    if (spec.stroke) {
      p.setAttribute('stroke', spec.stroke);
      p.setAttribute('stroke-width', spec.strokeWidth ?? '1.5');
    }
    svg.appendChild(p);
  }
  return svg;
}

function buildSocialIcon(id: SocialLinkItem['id']): SVGSVGElement {
  if (id === 'github') {
    return makeSvg('0 0 24 24', [
      {
        d: 'M12 .5a12 12 0 0 0-3.79 23.39c.6.11.82-.26.82-.58v-2.05c-3.34.73-4.04-1.61-4.04-1.61-.55-1.39-1.33-1.76-1.33-1.76-1.09-.75.08-.73.08-.73 1.2.08 1.84 1.24 1.84 1.24 1.07 1.83 2.81 1.3 3.49 1 .11-.78.42-1.31.76-1.61-2.66-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.12-.3-.54-1.52.12-3.17 0 0 1.01-.32 3.3 1.23a11.4 11.4 0 0 1 6.01 0c2.29-1.55 3.3-1.23 3.3-1.23.66 1.65.24 2.87.12 3.17.77.84 1.24 1.91 1.24 3.22 0 4.61-2.81 5.62-5.48 5.92.43.37.81 1.1.81 2.22v3.29c0 .32.22.7.83.58A12 12 0 0 0 12 .5Z',
      },
    ]);
  }
  return makeSvg('0 0 24 24', [
    {
      d: 'M4.98 3.5A2.48 2.48 0 0 0 2.5 5.98 2.48 2.48 0 0 0 4.98 8.46a2.48 2.48 0 0 0 2.48-2.48A2.48 2.48 0 0 0 4.98 3.5ZM2.84 20.5h4.28V9.98H2.84V20.5ZM9.62 9.98v10.52h4.28v-5.6c0-1.48.28-2.92 2.11-2.92 1.8 0 1.83 1.69 1.83 3.01v5.51h4.28v-6.28c0-3.08-.66-5.45-4.26-5.45-1.73 0-2.89.95-3.36 1.85h-.05V9.98H9.62Z',
    },
  ]);
}

function buildTechLogo(id: TechnologyItem['id']): SVGSVGElement {
  switch (id) {
    case 'phaser':
      return makeSvg('0 0 24 24', [
        { d: 'M12 2 4 6.5v11L12 22l8-4.5v-11L12 2Zm0 2.3 5.9 3.3L12 10.9 6.1 7.6 12 4.3ZM6 9.8l5 2.8v6.1l-5-2.8V9.8Zm7 8.9v-6.1l5-2.8v6.1l-5 2.8Z' },
      ]);
    case 'typescript':
      return makeSvg('0 0 24 24', [
        { d: 'M3 3h18v18H3V3Zm10.7 13.8c.5.7 1.3 1.1 2.4 1.1 1.3 0 2.1-.7 2.1-1.7 0-1-.6-1.4-1.8-1.9l-.6-.2c-.6-.2-.9-.4-.9-.8 0-.4.3-.6.8-.6.5 0 .8.2 1.1.6l1.1-.7c-.5-.7-1.2-1.1-2.2-1.1-1.2 0-2 .7-2 1.7 0 1 .6 1.4 1.7 1.9l.6.2c.7.3 1 .5 1 .9 0 .4-.4.7-1 .7-.7 0-1.2-.3-1.5-.8l-.8.7ZM6 11.4v1.3h2.1v5.1h1.5v-5.1h2.1v-1.3H6Z' },
      ]);
    case 'vite':
      return makeSvg('0 0 24 24', [
        { d: 'M21.4 3.6 12.6 19.7a.7.7 0 0 1-1.2 0L2.6 3.6a.7.7 0 0 1 .7-1l8.6 1.6a.8.8 0 0 0 .3 0l8.5-1.6a.7.7 0 0 1 .7 1Z', fill: 'none', stroke: 'currentColor', strokeWidth: '1.6' },
        { d: 'M13.8 5.2 9.9 12.6l2.4-.5-.9 4.5 4.4-7.1-2.5.5.5-4.8Z' },
      ]);
    case 'firebase':
      return makeSvg('0 0 24 24', [
        { d: 'M5.2 18.4 7.7 3.2c.1-.5.8-.6 1-.1l2.7 5.1 4.4-4.2c.4-.4 1-.2 1.1.3L19 18.4l-6.6 3.7a1 1 0 0 1-1 0l-6.2-3.7Z' },
      ]);
    case 'crazygames':
      return makeSvg('0 0 24 24', [
        { d: 'M7.5 6.5h9A5.5 5.5 0 0 1 22 12a5.5 5.5 0 0 1-5.5 5.5h-9A5.5 5.5 0 0 1 2 12a5.5 5.5 0 0 1 5.5-5.5Zm0 2a3.5 3.5 0 1 0 0 7h9a3.5 3.5 0 1 0 0-7h-9Zm1 2h1.5v1.2h1.2V13H10v1.2H8.5V13H7.3v-1.3h1.2V10.5Zm7.8.3a1.1 1.1 0 1 1 0 2.2 1.1 1.1 0 0 1 0-2.2Zm-2.2 1.9a1.1 1.1 0 1 1 0 2.2 1.1 1.1 0 0 1 0-2.2Z' },
      ]);
  }
}

/**
 * Mounts the editorial DEADLOOP "BEHIND THE LOOP" credits page at `/credits`.
 * Data-driven from `CREDITS_DATA`; zero fake contributors or cinematic bloat.
 */
export function mountCreditsPage(root: HTMLElement): () => void {
  document.documentElement.classList.add('dl-cr-mode');
  document.body.classList.add('dl-cr-mode');

  const page = el('div', 'dl-cr-page');
  root.replaceChildren(page);

  // Header
  const nav = el('header', 'dl-cr-nav');
  const navInner = el('div', 'dl-cr-nav-inner');
  const brand = el('a', 'dl-cr-brand');
  brand.href = '/';
  const logo = document.createElement('img');
  logo.src = '/assets/ui/favicon.png';
  logo.alt = 'DEADLOOP';
  brand.append(logo, document.createTextNode('DEADLOOP'));

  const links = el('nav', 'dl-cr-nav-links');
  links.setAttribute('aria-label', 'Credits navigation');
  const play = el('a', 'dl-cr-nav-link', 'PLAY GAME');
  play.href = '/';
  const fb = el('a', 'dl-cr-nav-link', 'FEEDBACK');
  fb.href = '/feedback';
  const cr = el('a', 'dl-cr-nav-link is-active', 'CREDITS');
  cr.href = '/credits';
  links.append(play, fb, cr);
  navInner.append(brand, links);
  nav.append(navInner);

  // Main Editorial Content
  const main = el('main', 'dl-cr-main');

  // 1. Section Title
  const header = el('section', 'dl-cr-header');
  header.append(
    el('div', 'dl-cr-eyebrow', 'DEADLOOP  ·  PROJECT CREDITS'),
    el('h1', 'dl-cr-title', CREDITS_DATA.sectionTitle),
    el('p', 'dl-cr-subtitle', CREDITS_DATA.sectionSubtitle),
    el('div', 'dl-cr-rule'),
  );
  main.append(header);

  // 2. Creator Spotlight
  const creator = el('section', 'dl-cr-creator');
  creator.append(
    el('div', 'dl-cr-creator-heading', CREDITS_DATA.creator.heading),
    el('h2', 'dl-cr-creator-name', CREDITS_DATA.creator.name),
    el('p', 'dl-cr-creator-roles', CREDITS_DATA.creator.roles),
  );
  const socials = el('div', 'dl-cr-socials');
  for (const s of CREDITS_DATA.creator.socials) {
    const a = el('a', 'dl-cr-social-link');
    a.href = s.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.append(
      buildSocialIcon(s.id),
      el('span', '', s.label),
      el('span', 'dl-cr-social-handle', `@${s.handle}`),
    );
    socials.append(a);
  }
  creator.append(socials);
  main.append(creator);

  // 3. Development Contributions
  const contrib = el('section', 'dl-cr-contrib-grid');
  contrib.setAttribute('aria-label', 'Development contributions');
  for (const item of CREDITS_DATA.contributions) {
    const box = el('article', 'dl-cr-contrib-item');
    box.append(
      el('div', 'dl-cr-contrib-num', item.index),
      el('h3', 'dl-cr-contrib-title', item.title),
      el('p', 'dl-cr-contrib-desc', item.description),
    );
    contrib.append(box);
  }
  main.append(contrib);

  // 4. Built With
  const tech = el('section', 'dl-cr-tech-section');
  tech.append(el('div', 'dl-cr-section-kicker', CREDITS_DATA.technologiesHeading));
  const techRow = el('div', 'dl-cr-tech-row');
  for (const t of CREDITS_DATA.technologies) {
    const card = el('a', 'dl-cr-tech-item');
    card.href = t.url;
    card.target = '_blank';
    card.rel = 'noopener noreferrer';
    card.style.setProperty('--tech-accent', t.accent);
    const logoWrap = el('span', 'dl-cr-tech-logo');
    logoWrap.append(buildTechLogo(t.id));
    card.append(
      logoWrap,
      el('span', 'dl-cr-tech-name', t.name),
      el('span', 'dl-cr-tech-role', t.role),
    );
    techRow.append(card);
  }
  tech.append(techRow);
  main.append(tech);

  // 5. Footer
  const footer = el('footer', 'dl-cr-footer');
  footer.append(
    el('div', 'dl-cr-footer-brand', CREDITS_DATA.footer.brand),
    el('div', 'dl-cr-footer-sub', CREDITS_DATA.footer.subtitle),
    el('p', 'dl-cr-footer-motto', CREDITS_DATA.footer.motto),
    el('div', 'dl-cr-footer-copy', CREDITS_DATA.footer.copyright),
  );

  page.append(nav, main, footer);

  return () => {
    document.documentElement.classList.remove('dl-cr-mode');
    document.body.classList.remove('dl-cr-mode');
  };
}
