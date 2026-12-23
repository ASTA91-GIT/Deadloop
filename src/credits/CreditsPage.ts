import './creditsStyles.css';
import { CREDITS_DATA, SocialLinkItem } from './creditsData';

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

  // 4. Footer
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
