import './feedbackStyles.css';
import { PlayerProfile } from '../core/PlayerProfile';
import { firebaseAuth } from '../platform/FirebaseAuthService';
import { submitPlayerFeedback } from './feedbackClient';
import {
  FEEDBACK_CATEGORIES,
  FEEDBACK_LIMITS,
  FEEDBACK_WORLDS,
  FeedbackCategory,
  getCategoryLabel,
  RATING_LABELS,
  validateFeedbackSubmission,
} from './feedbackSchema';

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

function detectClientInfo(): string {
  if (typeof navigator === 'undefined') return '';
  const w = typeof window !== 'undefined' ? window.innerWidth : 0;
  const h = typeof window !== 'undefined' ? window.innerHeight : 0;
  const touch = typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 0 ? 'Touch' : 'Desktop';
  return `${touch} | ${w}x${h} | ${navigator.userAgent}`.slice(0, FEEDBACK_LIMITS.clientInfoMax);
}

/**
 * Mounts the public DEADLOOP Player Feedback Portal at `/feedback`.
 * Reuses existing Firebase Google Auth passively (guests submit freely).
 * Uses safe DOM creation (`textContent`) everywhere to prevent XSS.
 */
export function mountFeedbackPortal(root: HTMLElement): () => void {
  document.documentElement.classList.add('dl-fb-mode');
  document.body.classList.add('dl-fb-mode');

  const page = el('div', 'dl-fb-page');
  root.replaceChildren(page);

  // State preserved across validation & network errors.
  let selectedCategory: FeedbackCategory | '' = '';
  let selectedRating: number | null = null;
  let title = '';
  let description = '';
  let world = '';
  let levelId = '';
  let email = '';
  let actualBehavior = '';
  let expectedBehavior = '';
  let reproductionSteps = '';
  let clientInfo = detectClientInfo();
  let honeypot = '';
  let submitting = false;
  let lastSubmitError = '';
  let fieldErrors: Record<string, string> = {};
  let confirmation: { feedbackId: string; category: FeedbackCategory; createdAt: string } | null = null;
  let authProfile: PlayerProfile = firebaseAuth.profile;

  // Listen passively to existing Firebase auth (never forces login).
  firebaseAuth.listen((profile) => {
    authProfile = profile;
    updateAuthBar();
  });

  // ---- Header Nav ----
  const nav = el('header', 'dl-fb-nav');
  const navInner = el('div', 'dl-fb-nav-inner');
  const brand = el('a', 'dl-fb-brand');
  brand.href = '/';
  const mark = document.createElement('img');
  mark.src = '/assets/ui/favicon.png';
  mark.alt = 'DEADLOOP';
  mark.className = 'dl-fb-brand-mark';
  brand.append(mark, document.createTextNode('DEADLOOP'), el('span', 'dl-fb-brand-sub', 'FEEDBACK'));

  const links = el('nav', 'dl-fb-nav-links');
  links.setAttribute('aria-label', 'Primary navigation');
  const playLink = el('a', 'dl-fb-nav-link', 'PLAY GAME');
  playLink.href = '/';
  const fbLink = el('a', 'dl-fb-nav-link is-active', 'FEEDBACK');
  fbLink.href = '/feedback';
  links.append(playLink, fbLink);
  navInner.append(brand, links);
  nav.append(navInner);

  // ---- Main ----
  const main = el('main', 'dl-fb-main');
  const authBar = el('div', 'dl-fb-auth-bar');
  const contentHost = el('div');

  const updateAuthBar = (): void => {
    authBar.replaceChildren();
    const left = el('div');
    const dot = el('span', authProfile.isAuthenticated ? 'dl-fb-auth-dot is-online' : 'dl-fb-auth-dot');
    left.append(dot);
    if (authProfile.isAuthenticated) {
      left.append(
        document.createTextNode(
          `Signed in as ${authProfile.email ?? authProfile.username} — submission will be linked to your account.`,
        ),
      );
    } else {
      left.append(
        document.createTextNode(
          'Guest Mode — no sign-in required. You can submit feedback anonymously or add an optional email.',
        ),
      );
    }
    const right = el('div');
    if (authProfile.isAuthenticated) {
      const signOutBtn = el('button', 'dl-fb-btn is-small', 'SIGN OUT');
      signOutBtn.type = 'button';
      signOutBtn.addEventListener('click', () => {
        void firebaseAuth.signOutUser();
      });
      right.append(signOutBtn);
    } else {
      const signInBtn = el('button', 'dl-fb-btn is-small', 'SIGN IN WITH GOOGLE');
      signInBtn.type = 'button';
      signInBtn.addEventListener('click', () => {
        void firebaseAuth.signInWithGoogle();
      });
      right.append(signInBtn);
    }
    authBar.append(left, right);
  };

  // ---- Confirmation Screen ----
  const renderConfirmation = (info: { feedbackId: string; category: FeedbackCategory; createdAt: string }): void => {
    contentHost.replaceChildren();
    const card = el('section', 'dl-fb-panel dl-fb-confirm');
    card.append(el('div', 'dl-fb-confirm-badge', '✓'));
    card.append(el('div', 'dl-fb-eyebrow', 'STATUS // LOGGED'));
    card.append(el('h1', 'dl-fb-confirm-title', 'TRANSMISSION RECEIVED.'));
    card.append(
      el('p', 'dl-fb-hero-copy', 'Your feedback has been recorded. Thanks for helping improve DEADLOOP.'),
    );
    (card.lastChild as HTMLElement).style.margin = '0 auto';

    const refBox = el('div', 'dl-fb-ref-box');
    const mkRef = (label: string, value: string): HTMLElement => {
      const box = el('div');
      box.append(el('div', 'dl-fb-ref-label', label), el('div', 'dl-fb-ref-value', value));
      return box;
    };
    refBox.append(
      mkRef('REFERENCE ID', info.feedbackId),
      mkRef('CATEGORY', getCategoryLabel(info.category)),
      mkRef('STATUS', 'NEW — CONFIRMED'),
    );
    card.append(refBox);

    const actions = el('div', 'dl-fb-actions');
    actions.style.justifyContent = 'center';
    const backBtn = el('a', 'dl-fb-btn is-primary', 'RETURN TO GAME');
    backBtn.href = '/';
    const againBtn = el('button', 'dl-fb-btn', 'SUBMIT ANOTHER RESPONSE');
    againBtn.type = 'button';
    againBtn.addEventListener('click', () => {
      confirmation = null;
      selectedCategory = '';
      selectedRating = null;
      title = '';
      description = '';
      world = '';
      levelId = '';
      email = '';
      actualBehavior = '';
      expectedBehavior = '';
      reproductionSteps = '';
      lastSubmitError = '';
      fieldErrors = {};
      renderForm();
    });
    actions.append(backBtn, againBtn);
    card.append(actions);
    contentHost.append(card);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // ---- Form ----
  const renderForm = (): void => {
    if (confirmation) {
      renderConfirmation(confirmation);
      return;
    }
    contentHost.replaceChildren();

    const hero = el('div');
    hero.append(
      el('div', 'dl-fb-eyebrow', 'PLAYER FEEDBACK PORTAL'),
      el('h1', 'dl-fb-hero-title', 'YOUR VOICE. OUR NEXT UPDATE.'),
      el(
        'p',
        'dl-fb-hero-copy',
        'Every run, every failure and every suggestion helps make DEADLOOP better. Tell us what you think.',
      ),
      el(
        'p',
        'dl-fb-hero-sub',
        'Found a bug? Think a level is unfair? Have an idea that could improve the game? We want to hear about it.',
      ),
    );
    contentHost.append(hero);
    updateAuthBar();
    contentHost.append(authBar);

    const form = el('form', 'dl-fb-panel');
    form.noValidate = true;

    if (lastSubmitError) {
      const banner = el('div', 'dl-fb-banner', lastSubmitError);
      banner.setAttribute('role', 'alert');
      form.append(banner);
    }

    // 1. Category Selection
    const catField = el('div', 'dl-fb-field');
    const catLabel = el('span', 'dl-fb-section-label', 'SELECT CATEGORY');
    catLabel.append(el('span', 'dl-fb-req', '*'));
    catField.append(catLabel);

    const catGrid = el('div', 'dl-fb-cat-grid');
    catGrid.setAttribute('role', 'radiogroup');
    catGrid.setAttribute('aria-label', 'Feedback category');

    for (const cat of FEEDBACK_CATEGORIES) {
      const card = el('button', `dl-fb-cat-card${selectedCategory === cat.id ? ' is-selected' : ''}`);
      card.type = 'button';
      card.setAttribute('role', 'radio');
      card.setAttribute('aria-checked', String(selectedCategory === cat.id));
      const top = el('div', 'dl-fb-cat-top');
      top.append(el('span', 'dl-fb-cat-icon', cat.icon), el('span', '', cat.label));
      card.append(top, el('div', 'dl-fb-cat-desc', cat.description));
      card.addEventListener('click', () => {
        selectedCategory = cat.id;
        delete fieldErrors.category;
        renderForm();
      });
      catGrid.append(card);
    }
    catField.append(catGrid);
    if (fieldErrors.category) {
      catField.append(el('div', 'dl-fb-err', fieldErrors.category));
    }
    form.append(catField);

    // 2. Rating (1–5 stars, optional for bug reports)
    const rateField = el('div', 'dl-fb-field');
    const rateLabel = el('span', 'dl-fb-section-label', 'OVERALL GAME RATING');
    rateLabel.append(el('span', 'dl-fb-opt', '(optional)'));
    rateField.append(rateLabel);

    const rateRow = el('div', 'dl-fb-rating');
    rateRow.setAttribute('role', 'radiogroup');
    rateRow.setAttribute('aria-label', 'Game rating from 1 to 5 stars');
    for (let s = 1; s <= 5; s += 1) {
      const star = el('button', `dl-fb-star${selectedRating !== null && s <= selectedRating ? ' is-filled' : ''}`, '★');
      star.type = 'button';
      star.setAttribute('aria-label', `${s} star — ${RATING_LABELS[s]}`);
      star.setAttribute('aria-checked', String(selectedRating === s));
      star.addEventListener('click', () => {
        selectedRating = s;
        delete fieldErrors.rating;
        renderForm();
      });
      rateRow.append(star);
    }
    if (selectedRating !== null) {
      rateRow.append(el('span', 'dl-fb-rating-label', `${selectedRating} — ${RATING_LABELS[selectedRating]}`));
      const clearBtn = el('button', 'dl-fb-rating-clear', 'Clear');
      clearBtn.type = 'button';
      clearBtn.addEventListener('click', () => {
        selectedRating = null;
        renderForm();
      });
      rateRow.append(clearBtn);
    } else {
      rateRow.append(el('span', 'dl-fb-rating-label', 'Select 1–5 stars'));
    }
    rateField.append(rateRow);
    if (fieldErrors.rating) rateField.append(el('div', 'dl-fb-err', fieldErrors.rating));
    form.append(rateField);

    // 3. Title
    const titleField = el('div', 'dl-fb-field');
    const titleLbl = el('label', 'dl-fb-section-label', 'TITLE');
    titleLbl.htmlFor = 'dl-fb-title';
    titleLbl.append(el('span', 'dl-fb-req', '*'));
    const titleInput = el('input', `dl-fb-input${fieldErrors.title ? ' is-invalid' : ''}`);
    titleInput.id = 'dl-fb-title';
    titleInput.type = 'text';
    titleInput.maxLength = FEEDBACK_LIMITS.titleMax;
    titleInput.placeholder = 'Brief summary of your feedback or bug…';
    titleInput.value = title;
    const titleCount = el('span', 'dl-fb-count', `${title.length}/${FEEDBACK_LIMITS.titleMax}`);
    titleInput.addEventListener('input', () => {
      title = titleInput.value;
      titleCount.textContent = `${title.length}/${FEEDBACK_LIMITS.titleMax}`;
    });
    const titleMeta = el('div', 'dl-fb-field-meta');
    if (fieldErrors.title) titleMeta.append(el('span', 'dl-fb-err', fieldErrors.title));
    titleMeta.append(titleCount);
    titleField.append(titleLbl, titleInput, titleMeta);
    form.append(titleField);

    // 4. Description
    const descField = el('div', 'dl-fb-field');
    const descLbl = el('label', 'dl-fb-section-label', 'DETAILED DESCRIPTION');
    descLbl.htmlFor = 'dl-fb-desc';
    descLbl.append(el('span', 'dl-fb-req', '*'));
    const descInput = el('textarea', `dl-fb-textarea${fieldErrors.description ? ' is-invalid' : ''}`);
    descInput.id = 'dl-fb-desc';
    descInput.maxLength = FEEDBACK_LIMITS.descriptionMax;
    descInput.placeholder = 'Tell us what happened, how it felt, or what would make DEADLOOP sharper…';
    descInput.value = description;
    const descCount = el('span', 'dl-fb-count', `${description.length}/${FEEDBACK_LIMITS.descriptionMax}`);
    descInput.addEventListener('input', () => {
      description = descInput.value;
      descCount.textContent = `${description.length}/${FEEDBACK_LIMITS.descriptionMax}`;
    });
    const descMeta = el('div', 'dl-fb-field-meta');
    if (fieldErrors.description) descMeta.append(el('span', 'dl-fb-err', fieldErrors.description));
    descMeta.append(descCount);
    descField.append(descLbl, descInput, descMeta);
    form.append(descField);

    // 5. Optional World + Level ID
    const wlRow = el('div', 'dl-fb-row-2');
    const worldField = el('div', 'dl-fb-field');
    const worldLbl = el('label', 'dl-fb-section-label', 'WORLD');
    worldLbl.htmlFor = 'dl-fb-world';
    worldLbl.append(el('span', 'dl-fb-opt', '(optional)'));
    const worldSel = el('select', 'dl-fb-select');
    worldSel.id = 'dl-fb-world';
    const optEmpty = el('option', '', '— Not specific to one world —');
    optEmpty.value = '';
    worldSel.append(optEmpty);
    for (const w of FEEDBACK_WORLDS) {
      const opt = el('option', '', w.label);
      opt.value = w.id;
      if (world === w.id) opt.selected = true;
      worldSel.append(opt);
    }
    worldSel.addEventListener('change', () => {
      world = worldSel.value;
    });
    worldField.append(worldLbl, worldSel);

    const lvlField = el('div', 'dl-fb-field');
    const lvlLbl = el('label', 'dl-fb-section-label', 'LEVEL ID');
    lvlLbl.htmlFor = 'dl-fb-level';
    lvlLbl.append(el('span', 'dl-fb-opt', '(optional, e.g. W1-021 or L100)'));
    const lvlInput = el('input', 'dl-fb-input');
    lvlInput.id = 'dl-fb-level';
    lvlInput.type = 'text';
    lvlInput.maxLength = FEEDBACK_LIMITS.levelIdMax;
    lvlInput.placeholder = 'W4-100';
    lvlInput.value = levelId;
    lvlInput.addEventListener('input', () => {
      levelId = lvlInput.value;
    });
    lvlField.append(lvlLbl, lvlInput);
    wlRow.append(worldField, lvlField);
    form.append(wlRow);

    // 6. Conditional BUG_REPORT fields
    if (selectedCategory === 'BUG_REPORT') {
      const bugBox = el('div', 'dl-fb-bug-box');
      bugBox.append(el('div', 'dl-fb-bug-box-title', 'BUG REPORT DETAILS (OPTIONAL)'));

      const mkBugArea = (
        id: string,
        labelText: string,
        placeholder: string,
        value: string,
        onChange: (v: string) => void,
      ): HTMLElement => {
        const wrap = el('div', 'dl-fb-field');
        const lbl = el('label', 'dl-fb-section-label', labelText);
        lbl.htmlFor = id;
        const ta = el('textarea', 'dl-fb-textarea is-compact');
        ta.id = id;
        ta.maxLength = FEEDBACK_LIMITS.bugFieldMax;
        ta.placeholder = placeholder;
        ta.value = value;
        ta.addEventListener('input', () => onChange(ta.value));
        wrap.append(lbl, ta);
        return wrap;
      };

      bugBox.append(
        mkBugArea('dl-fb-actual', 'WHAT ACTUALLY HAPPENED?', 'Describe the glitch or unexpected behavior…', actualBehavior, (v) => {
          actualBehavior = v;
        }),
        mkBugArea('dl-fb-expected', 'WHAT DID YOU EXPECT?', 'Describe what should have happened…', expectedBehavior, (v) => {
          expectedBehavior = v;
        }),
        mkBugArea('dl-fb-repro', 'STEPS TO REPRODUCE', '1. Enter level…\n2. Jump toward…', reproductionSteps, (v) => {
          reproductionSteps = v;
        }),
      );

      const devWrap = el('div', 'dl-fb-field');
      const devLbl = el('label', 'dl-fb-section-label', 'BROWSER / DEVICE INFO');
      devLbl.htmlFor = 'dl-fb-device';
      const devInput = el('input', 'dl-fb-input');
      devInput.id = 'dl-fb-device';
      devInput.type = 'text';
      devInput.maxLength = FEEDBACK_LIMITS.clientInfoMax;
      devInput.value = clientInfo;
      devInput.addEventListener('input', () => {
        clientInfo = devInput.value;
      });
      devWrap.append(devLbl, devInput);
      bugBox.append(devWrap);
      form.append(bugBox);
    }

    // 7. Optional Email
    const emailField = el('div', 'dl-fb-field');
    const emailLbl = el('label', 'dl-fb-section-label', 'FOLLOW-UP EMAIL');
    emailLbl.htmlFor = 'dl-fb-email';
    emailLbl.append(el('span', 'dl-fb-opt', '(optional — never shown publicly)'));
    const emailInput = el('input', `dl-fb-input${fieldErrors.email ? ' is-invalid' : ''}`);
    emailInput.id = 'dl-fb-email';
    emailInput.type = 'email';
    emailInput.maxLength = FEEDBACK_LIMITS.emailMax;
    emailInput.placeholder = authProfile.email ?? 'player@example.com';
    emailInput.value = email;
    emailInput.addEventListener('input', () => {
      email = emailInput.value;
    });
    emailField.append(emailLbl, emailInput);
    if (fieldErrors.email) emailField.append(el('div', 'dl-fb-err', fieldErrors.email));
    form.append(emailField);

    // Hidden honeypot (bots only)
    const hpWrap = el('div', 'dl-fb-hp');
    hpWrap.setAttribute('aria-hidden', 'true');
    const hpInput = el('input');
    hpInput.type = 'text';
    hpInput.name = 'website';
    hpInput.tabIndex = -1;
    hpInput.autocomplete = 'off';
    hpInput.value = honeypot;
    hpInput.addEventListener('input', () => {
      honeypot = hpInput.value;
    });
    hpWrap.append(hpInput);
    form.append(hpWrap);

    // 8. Actions
    const actions = el('div', 'dl-fb-actions');
    const submitBtn = el('button', 'dl-fb-btn is-primary', submitting ? 'TRANSMITTING…' : 'SUBMIT FEEDBACK');
    submitBtn.type = 'submit';
    submitBtn.disabled = submitting;
    const cancelBtn = el('a', 'dl-fb-btn', 'BACK TO GAME');
    cancelBtn.href = '/';
    actions.append(submitBtn, cancelBtn);
    form.append(actions);

    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (submitting) return;
      lastSubmitError = '';

      const payload = {
        category: selectedCategory,
        rating: selectedRating,
        title,
        description,
        world: world || null,
        levelId: levelId || null,
        actualBehavior: selectedCategory === 'BUG_REPORT' ? actualBehavior : null,
        expectedBehavior: selectedCategory === 'BUG_REPORT' ? expectedBehavior : null,
        reproductionSteps: selectedCategory === 'BUG_REPORT' ? reproductionSteps : null,
        clientInfo: selectedCategory === 'BUG_REPORT' ? clientInfo : null,
        email: email || null,
        website: honeypot,
      };

      const check = validateFeedbackSubmission(payload);
      if (!check.ok || !check.data) {
        fieldErrors = check.errors;
        renderForm();
        return;
      }

      fieldErrors = {};
      submitting = true;
      renderForm();

      const res = await submitPlayerFeedback(payload);
      submitting = false;

      if (!res.ok || !res.feedbackId) {
        lastSubmitError = res.error ?? 'Failed to submit feedback. Your input has been preserved.';
        if (res.errors) fieldErrors = res.errors;
        renderForm();
        return;
      }

      confirmation = {
        feedbackId: res.feedbackId,
        category: check.data.category,
        createdAt: res.createdAt ?? new Date().toISOString(),
      };
      renderConfirmation(confirmation);
    });

    contentHost.append(form);
  };

  main.append(contentHost);

  // ---- Footer ----
  const footer = el('footer', 'dl-fb-footer');
  const fInner = el('div', 'dl-fb-footer-inner');
  fInner.append(el('span', '', 'DEADLOOP — The Last Reset  ·  Player Feedback Portal'));
  const fLinks = el('span');
  const fPlay = el('a', '', 'Play Game');
  fPlay.href = '/';
  const fFb = el('a', '', 'Feedback');
  fFb.href = '/feedback';
  const fCr = el('a', '', 'Credits');
  fCr.href = '/credits';
  fLinks.append(fPlay, fFb, fCr);
  fInner.append(fLinks);
  footer.append(fInner);

  page.append(nav, main, footer);
  renderForm();

  return () => {
    document.documentElement.classList.remove('dl-fb-mode');
    document.body.classList.remove('dl-fb-mode');
    firebaseAuth.dispose();
  };
}
