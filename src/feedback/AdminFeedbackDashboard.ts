import './feedbackStyles.css';
import { PlayerProfile } from '../core/PlayerProfile';
import { firebaseAuth } from '../platform/FirebaseAuthService';
import {
  fetchAdminFeedbackDetail,
  fetchAdminFeedbackList,
  patchAdminFeedbackStatus,
} from './feedbackClient';
import {
  FEEDBACK_CATEGORIES,
  FEEDBACK_STATUSES,
  FEEDBACK_WORLDS,
  FeedbackDocument,
  FeedbackStats,
  FeedbackStatus,
  FeedbackStatusHistoryEntry,
  getCategoryLabel,
  getWorldLabel,
  RATING_LABELS,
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

function fmtDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Private Developer Feedback Dashboard at `/admin/feedback`.
 * Reuses existing Firebase Google Authentication. Access is strictly enforced
 * server-side by `/api/admin/feedback` (401/403). Never trusts client booleans.
 */
export function mountAdminFeedbackDashboard(root: HTMLElement): () => void {
  document.documentElement.classList.add('dl-fb-mode');
  document.body.classList.add('dl-fb-mode');

  const page = el('div', 'dl-fb-page');
  root.replaceChildren(page);

  let profile: PlayerProfile = firebaseAuth.profile;
  let authReady = false;
  let loading = false;
  let errorMsg = '';
  let errorCode = '';
  let stats: FeedbackStats | null = null;
  let items: FeedbackDocument[] = [];
  let pageNum = 1;
  let totalPages = 1;
  let totalFiltered = 0;

  // Filters
  let fSearch = '';
  let fCategory = 'ALL';
  let fWorld = 'ALL';
  let fStatus = 'ALL';
  let fRating = 'ALL';
  let fDateFrom = '';
  let fDateTo = '';

  // Detail drawer state
  let activeDetail: FeedbackDocument | null = null;
  let activeHistory: FeedbackStatusHistoryEntry[] = [];
  let detailLoading = false;
  let detailError = '';
  let statusSaving = false;

  // Header
  const nav = el('header', 'dl-fb-nav');
  const navInner = el('div', 'dl-fb-nav-inner');
  const brand = el('a', 'dl-fb-brand');
  brand.href = '/';
  const mark = document.createElement('img');
  mark.src = '/assets/ui/favicon.png';
  mark.alt = 'DEADLOOP';
  mark.className = 'dl-fb-brand-mark';
  brand.append(mark, document.createTextNode('DEADLOOP'), el('span', 'dl-fb-brand-sub', 'DEV CONSOLE'));

  const navLinks = el('nav', 'dl-fb-nav-links');
  const gameLink = el('a', 'dl-fb-nav-link', 'PLAY GAME');
  gameLink.href = '/';
  const pubLink = el('a', 'dl-fb-nav-link', 'PUBLIC FORM');
  pubLink.href = '/feedback';
  const admLink = el('a', 'dl-fb-nav-link is-active', 'ADMIN FEEDBACK');
  admLink.href = '/admin/feedback';
  navLinks.append(gameLink, pubLink, admLink);
  navInner.append(brand, navLinks);
  nav.append(navInner);

  const main = el('main', 'dl-fb-main is-wide');
  const host = el('div');
  const drawerHost = el('div');
  main.append(host);
  page.append(nav, main, drawerHost);

  const loadList = async (): Promise<void> => {
    if (!profile.isAuthenticated) {
      render();
      return;
    }
    loading = true;
    errorMsg = '';
    errorCode = '';
    render();

    const res = await fetchAdminFeedbackList({
      category: fCategory,
      world: fWorld,
      status: fStatus,
      rating: fRating,
      q: fSearch,
      dateFrom: fDateFrom,
      dateTo: fDateTo,
      page: pageNum,
      pageSize: 15,
    });
    loading = false;

    if (!res.ok) {
      errorMsg = res.error ?? 'Failed to load feedback.';
      errorCode = res.code ?? (res.httpStatus === 403 ? 'FORBIDDEN' : '');
      stats = null;
      items = [];
      render();
      return;
    }

    stats = res.stats ?? null;
    items = res.items ?? [];
    totalPages = res.pagination?.totalPages ?? 1;
    totalFiltered = res.pagination?.total ?? items.length;
    pageNum = res.pagination?.page ?? pageNum;
    render();
  };

  const openDetail = async (feedbackId: string): Promise<void> => {
    detailLoading = true;
    detailError = '';
    activeDetail = items.find((i) => i.feedbackId === feedbackId) ?? null;
    activeHistory = [];
    renderDrawer();

    const res = await fetchAdminFeedbackDetail(feedbackId);
    detailLoading = false;
    if (!res.ok || !res.item) {
      detailError = res.error ?? 'Unable to load submission detail.';
      renderDrawer();
      return;
    }
    activeDetail = res.item;
    activeHistory = res.history ?? [];
    renderDrawer();
  };

  const closeDetail = (): void => {
    activeDetail = null;
    activeHistory = [];
    detailError = '';
    drawerHost.replaceChildren();
  };

  const renderDrawer = (): void => {
    drawerHost.replaceChildren();
    if (!activeDetail) return;
    const item = activeDetail;

    const bg = el('div', 'dl-adm-modal-bg');
    bg.addEventListener('click', (ev) => {
      if (ev.target === bg) closeDetail();
    });

    const drawer = el('aside', 'dl-adm-drawer');
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-label', `Feedback detail ${item.feedbackId}`);

    const top = el('div');
    top.style.display = 'flex';
    top.style.justifyContent = 'space-between';
    top.style.alignItems = 'center';
    const idCol = el('div');
    idCol.append(el('div', 'dl-fb-eyebrow', item.feedbackId));
    const closeBtn = el('button', 'dl-fb-btn is-small', 'CLOSE');
    closeBtn.type = 'button';
    closeBtn.addEventListener('click', closeDetail);
    top.append(idCol, closeBtn);
    drawer.append(top);

    const h2 = el('h2', '', item.title);
    h2.style.margin = '0';
    h2.style.fontSize = '20px';
    drawer.append(h2);

    if (detailError) drawer.append(el('div', 'dl-fb-banner', detailError));

    const kv = el('div', 'dl-adm-kv');
    const mkKv = (label: string, val: string): HTMLElement => {
      const box = el('div');
      box.append(el('div', 'dl-fb-ref-label', label));
      const v = el('div', '', val);
      v.style.fontWeight = '700';
      v.style.marginTop = '2px';
      box.append(v);
      return box;
    };
    kv.append(
      mkKv('CATEGORY', getCategoryLabel(item.category)),
      mkKv('STATUS', item.status),
      mkKv('WORLD', getWorldLabel(item.world)),
      mkKv('LEVEL ID', item.levelId || '—'),
      mkKv('RATING', item.rating ? `${item.rating}/5 — ${RATING_LABELS[item.rating] ?? ''}` : 'Not rated'),
      mkKv('SUBMITTED', fmtDate(item.createdAt)),
      mkKv('EMAIL', item.email || 'Not provided'),
      mkKv('AUTH IDENTITY', item.userId ? `Google UID: ${item.userId}` : 'Guest'),
    );
    drawer.append(kv);

    drawer.append(el('div', 'dl-fb-section-label', 'DESCRIPTION'));
    drawer.append(el('div', 'dl-adm-block', item.description));

    if (item.category === 'BUG_REPORT') {
      if (item.actualBehavior) {
        drawer.append(el('div', 'dl-fb-section-label', 'ACTUAL BEHAVIOR'));
        drawer.append(el('div', 'dl-adm-block', item.actualBehavior));
      }
      if (item.expectedBehavior) {
        drawer.append(el('div', 'dl-fb-section-label', 'EXPECTED BEHAVIOR'));
        drawer.append(el('div', 'dl-adm-block', item.expectedBehavior));
      }
      if (item.reproductionSteps) {
        drawer.append(el('div', 'dl-fb-section-label', 'STEPS TO REPRODUCE'));
        drawer.append(el('div', 'dl-adm-block', item.reproductionSteps));
      }
      if (item.clientInfo) {
        drawer.append(el('div', 'dl-fb-section-label', 'BROWSER / DEVICE'));
        drawer.append(el('div', 'dl-adm-block', item.clientInfo));
      }
    }

    // Status management
    drawer.append(el('div', 'dl-fb-section-label', 'UPDATE STATUS'));
    const statusRow = el('div', 'dl-fb-actions');
    const sel = el('select', 'dl-fb-select');
    sel.style.maxWidth = '200px';
    for (const st of FEEDBACK_STATUSES) {
      const opt = el('option', '', st);
      opt.value = st;
      if (item.status === st) opt.selected = true;
      sel.append(opt);
    }
    const saveBtn = el('button', 'dl-fb-btn is-primary is-small', statusSaving ? 'SAVING…' : 'SAVE STATUS');
    saveBtn.type = 'button';
    saveBtn.disabled = statusSaving;
    saveBtn.addEventListener('click', async () => {
      const next = sel.value as FeedbackStatus;
      if (next === item.status || statusSaving) return;
      statusSaving = true;
      detailError = '';
      renderDrawer();
      const res = await patchAdminFeedbackStatus(item.feedbackId, next);
      statusSaving = false;
      if (!res.ok || !res.item) {
        detailError = res.error ?? 'Failed to update status.';
        renderDrawer();
        return;
      }
      activeDetail = res.item;
      activeHistory = res.history ?? activeHistory;
      await loadList();
      renderDrawer();
    });
    statusRow.append(sel, saveBtn);
    drawer.append(statusRow);

    // Status history
    drawer.append(el('div', 'dl-fb-section-label', 'STATUS HISTORY'));
    if (detailLoading) {
      drawer.append(el('div', 'dl-adm-skeleton'));
    } else if (activeHistory.length === 0) {
      drawer.append(el('div', 'dl-adm-empty', 'No status changes recorded yet.'));
    } else {
      for (const h of activeHistory) {
        const hi = el(
          'div',
          'dl-adm-hist-item',
          `${h.previousStatus} → ${h.newStatus}  ·  ${fmtDate(h.updatedAt)}  ·  dev: ${h.developerUid}`,
        );
        drawer.append(hi);
      }
    }

    bg.append(drawer);
    drawerHost.append(bg);
  };

  const render = (): void => {
    host.replaceChildren();

    const header = el('div', 'dl-adm-header');
    const hLeft = el('div');
    hLeft.append(
      el('div', 'dl-fb-eyebrow', 'OPS // INTERNAL FEEDBACK CONSOLE'),
      el('h1', 'dl-fb-hero-title', 'DEVELOPER FEEDBACK DASHBOARD'),
    );
    header.append(hLeft);

    if (profile.isAuthenticated) {
      const hRight = el('div', 'dl-fb-actions');
      hRight.append(el('span', '', profile.email ?? profile.id));
      const refreshBtn = el('button', 'dl-fb-btn is-small', 'REFRESH');
      refreshBtn.type = 'button';
      refreshBtn.addEventListener('click', () => void loadList());
      const outBtn = el('button', 'dl-fb-btn is-small', 'SIGN OUT');
      outBtn.type = 'button';
      outBtn.addEventListener('click', () => {
        closeDetail();
        void firebaseAuth.signOutUser();
      });
      hRight.append(refreshBtn, outBtn);
      header.append(hRight);
    }
    host.append(header);

    if (!authReady) {
      const p = el('div', 'dl-fb-panel');
      p.append(el('div', 'dl-adm-skeleton'));
      host.append(p);
      return;
    }

    if (!profile.isAuthenticated) {
      const gate = el('div', 'dl-fb-panel dl-fb-confirm');
      gate.append(
        el('div', 'dl-fb-eyebrow', 'RESTRICTED ACCESS'),
        el('h2', 'dl-fb-confirm-title', 'DEVELOPER AUTH REQUIRED'),
        el(
          'p',
          'dl-fb-hero-copy',
          'Sign in with an authorized DEADLOOP developer Google account. Access is verified server-side.',
        ),
      );
      (gate.lastChild as HTMLElement).style.margin = '0 auto 20px';
      const inBtn = el('button', 'dl-fb-btn is-primary', 'SIGN IN WITH GOOGLE');
      inBtn.type = 'button';
      inBtn.addEventListener('click', () => {
        void firebaseAuth.signInWithGoogle();
      });
      gate.append(inBtn);
      host.append(gate);
      return;
    }

    if (errorCode === 'FORBIDDEN') {
      const denied = el('div', 'dl-fb-panel dl-fb-confirm');
      denied.append(
        el('div', 'dl-fb-eyebrow', 'HTTP 403 // FORBIDDEN'),
        el('h2', 'dl-fb-confirm-title', 'ACCESS DENIED'),
        el('p', 'dl-fb-hero-copy', errorMsg),
      );
      (denied.lastChild as HTMLElement).style.margin = '0 auto 20px';
      const back = el('a', 'dl-fb-btn is-primary', 'RETURN TO GAME');
      back.href = '/';
      denied.append(back);
      host.append(denied);
      return;
    }

    if (errorMsg) {
      host.append(el('div', 'dl-fb-banner is-warn', errorMsg));
    }

    // Metrics strip (real DB-derived only)
    const metrics = el('div', 'dl-adm-metrics');
    const mkMetric = (label: string, val: string): HTMLElement => {
      const c = el('div', 'dl-adm-metric');
      c.append(el('div', 'dl-adm-metric-label', label), el('div', 'dl-adm-metric-val', val));
      return c;
    };
    metrics.append(
      mkMetric('TOTAL', stats ? String(stats.total) : '—'),
      mkMetric('NEW', stats ? String(stats.byStatus.NEW) : '—'),
      mkMetric('REVIEWING', stats ? String(stats.byStatus.REVIEWING) : '—'),
      mkMetric('PLANNED', stats ? String(stats.byStatus.PLANNED) : '—'),
      mkMetric('FIXED', stats ? String(stats.byStatus.FIXED) : '—'),
      mkMetric('REJECTED', stats ? String(stats.byStatus.REJECTED) : '—'),
      mkMetric('AVG RATING', stats?.avgRating != null ? `${stats.avgRating} ★` : '—'),
    );
    host.append(metrics);

    // Filters bar
    const filters = el('div', 'dl-adm-filters');
    const searchInput = el('input', 'dl-fb-input');
    searchInput.type = 'search';
    searchInput.placeholder = 'Search ID, title, level, email…';
    searchInput.value = fSearch;
    searchInput.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') {
        fSearch = searchInput.value;
        pageNum = 1;
        void loadList();
      }
    });
    searchInput.addEventListener('change', () => {
      fSearch = searchInput.value;
      pageNum = 1;
      void loadList();
    });

    const mkSelect = (
      opts: ReadonlyArray<{ value: string; label: string }>,
      current: string,
      onChange: (v: string) => void,
    ): HTMLSelectElement => {
      const s = el('select', 'dl-fb-select');
      for (const o of opts) {
        const opt = el('option', '', o.label);
        opt.value = o.value;
        if (o.value === current) opt.selected = true;
        s.append(opt);
      }
      s.addEventListener('change', () => {
        onChange(s.value);
        pageNum = 1;
        void loadList();
      });
      return s;
    };

    const dateFrom = el('input', 'dl-fb-input');
    dateFrom.type = 'date';
    dateFrom.value = fDateFrom;
    dateFrom.title = 'From date';
    dateFrom.addEventListener('change', () => {
      fDateFrom = dateFrom.value;
      pageNum = 1;
      void loadList();
    });

    const dateTo = el('input', 'dl-fb-input');
    dateTo.type = 'date';
    dateTo.value = fDateTo;
    dateTo.title = 'To date';
    dateTo.addEventListener('change', () => {
      fDateTo = dateTo.value;
      pageNum = 1;
      void loadList();
    });

    filters.append(
      searchInput,
      mkSelect(
        [{ value: 'ALL', label: 'All Categories' }, ...FEEDBACK_CATEGORIES.map((c) => ({ value: c.id, label: c.label }))],
        fCategory,
        (v) => { fCategory = v; },
      ),
      mkSelect(
        [{ value: 'ALL', label: 'All Worlds' }, ...FEEDBACK_WORLDS.map((w) => ({ value: w.id, label: w.label }))],
        fWorld,
        (v) => { fWorld = v; },
      ),
      mkSelect(
        [{ value: 'ALL', label: 'All Statuses' }, ...FEEDBACK_STATUSES.map((st) => ({ value: st, label: st }))],
        fStatus,
        (v) => { fStatus = v; },
      ),
      mkSelect(
        [
          { value: 'ALL', label: 'All Ratings' },
          { value: '5', label: '5 Stars' },
          { value: '4', label: '4 Stars' },
          { value: '3', label: '3 Stars' },
          { value: '2', label: '2 Stars' },
          { value: '1', label: '1 Star' },
        ],
        fRating,
        (v) => { fRating = v; },
      ),
      dateFrom,
      dateTo,
    );
    host.append(filters);

    // Table
    const wrap = el('div', 'dl-adm-table-wrap');
    if (loading) {
      const sk = el('div');
      sk.style.padding = '18px';
      sk.style.display = 'grid';
      sk.style.gap = '10px';
      for (let i = 0; i < 6; i += 1) sk.append(el('div', 'dl-adm-skeleton'));
      wrap.append(sk);
    } else if (items.length === 0) {
      wrap.append(el('div', 'dl-adm-empty', 'No feedback submissions match the current filters.'));
    } else {
      const table = el('table', 'dl-adm-table');
      const thead = el('thead');
      const hRow = el('tr');
      for (const h of ['Feedback ID', 'Category', 'Title', 'World', 'Level ID', 'Rating', 'Date', 'Status', 'Action']) {
        hRow.append(el('th', '', h));
      }
      thead.append(hRow);
      table.append(thead);

      const tbody = el('tbody');
      for (const row of items) {
        const tr = el('tr');
        tr.append(
          el('td', '', row.feedbackId),
          el('td', '', getCategoryLabel(row.category)),
          el('td', '', row.title),
          el('td', '', getWorldLabel(row.world)),
          el('td', '', row.levelId || '—'),
          el('td', '', row.rating ? `${row.rating} ★` : '—'),
          el('td', '', fmtDate(row.createdAt)),
        );
        const stTd = el('td');
        stTd.append(el('span', `dl-status-pill dl-status-${row.status}`, row.status));
        const actTd = el('td');
        const viewBtn = el('button', 'dl-fb-btn is-small', 'VIEW');
        viewBtn.type = 'button';
        viewBtn.addEventListener('click', () => void openDetail(row.feedbackId));
        actTd.append(viewBtn);
        tr.append(stTd, actTd);
        tbody.append(tr);
      }
      table.append(tbody);
      wrap.append(table);
    }
    host.append(wrap);

    // Pagination
    const pager = el('div', 'dl-adm-pager');
    pager.append(el('span', '', `Showing page ${pageNum} of ${totalPages}  (${totalFiltered} matching)`));
    const pBtns = el('div', 'dl-fb-actions');
    pBtns.style.marginTop = '0';
    const prevBtn = el('button', 'dl-fb-btn is-small', '← PREV');
    prevBtn.type = 'button';
    prevBtn.disabled = pageNum <= 1 || loading;
    prevBtn.addEventListener('click', () => {
      pageNum = Math.max(1, pageNum - 1);
      void loadList();
    });
    const nextBtn = el('button', 'dl-fb-btn is-small', 'NEXT →');
    nextBtn.type = 'button';
    nextBtn.disabled = pageNum >= totalPages || loading;
    nextBtn.addEventListener('click', () => {
      pageNum = Math.min(totalPages, pageNum + 1);
      void loadList();
    });
    pBtns.append(prevBtn, nextBtn);
    pager.append(pBtns);
    host.append(pager);
  };

  firebaseAuth.listen((nextProfile) => {
    const uidChanged = nextProfile.id !== profile.id;
    profile = nextProfile;
    authReady = true;
    if (profile.isAuthenticated && (uidChanged || !stats)) {
      void loadList();
    } else {
      render();
    }
  });

  render();

  return () => {
    closeDetail();
    document.documentElement.classList.remove('dl-fb-mode');
    document.body.classList.remove('dl-fb-mode');
    firebaseAuth.dispose();
  };
}
