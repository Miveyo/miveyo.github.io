/*
 * Miveyo shared favicon.
 * This script is loaded by every root-level page, so the favicon is fixed centrally.
 */
/*
 * Shared Miveyo theme bootstrap.
 * Keep this before the existing favicon and OAuth code.
 */
(function bootstrapMiveyoTheme() {
    let saved = null;

    try {
        saved = localStorage.getItem('miveyo.theme.preference.v1');
    } catch (_) {
        // Storage may be blocked.
    }

    const systemDark = !!(
        window.matchMedia &&
        window.matchMedia('(prefers-color-scheme: dark)').matches
    );

    document.documentElement.dataset.theme =
        saved === 'dark' || saved === 'light'
            ? saved
            : (systemDark ? 'dark' : 'light');

    if (!document.querySelector('script[data-miveyo-theme-controller]')) {
        const script = document.createElement('script');

        script.src = '/assets/js/miveyo-theme.js?v=20261209';
        script.dataset.miveyoThemeController = 'true';

        document.head.appendChild(script);
    }
})();
(function enforceMiveyoFavicon() {
  const applyMiveyoFavicon = () => {
    const faviconUrl = '/assets/images/logo_notext_small.png?v=20261209';
    document.head
      .querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"]')
      .forEach(link => link.remove());

    const favicon = document.createElement('link');
    favicon.rel = 'icon';
    favicon.type = 'image/png';
    favicon.href = faviconUrl;
    document.head.appendChild(favicon);

    const appleTouchIcon = document.createElement('link');
    appleTouchIcon.rel = 'apple-touch-icon';
    appleTouchIcon.href = faviconUrl;
    document.head.appendChild(appleTouchIcon);
  };

  if (document.head) applyMiveyoFavicon();
  else document.addEventListener('DOMContentLoaded', applyMiveyoFavicon, { once: true });
})();

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('a[target="_blank"]').forEach(a => {
    const rel = new Set((a.getAttribute('rel') || '').split(/\s+/).filter(Boolean));
    rel.add('noopener'); rel.add('noreferrer'); a.setAttribute('rel', [...rel].join(' '));
  });

  const menu = document.querySelector('.mobile-menu');
  if (menu) {
    menu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => menu.removeAttribute('open')));
  }

  // Miveyo Website OAuth client settings. Replace the Client ID after registering
  // this website as a Public OAuth app in Supabase. Never add a client secret here.
  const AUTH_BASE = 'https://drgxwhrlwicukoekxuvp.supabase.co/auth/v1';
  const OAUTH_CLIENT_ID = '751a8b29-1082-4fc0-95cf-2ccd59ec8829';
  const OAUTH_REDIRECT_URI = 'https://miveyo.github.io/auth-callback.html';
  const ACCOUNT_DASHBOARD_URL = 'https://miveyo.github.io/accounts/dashboard';
  const SESSION_KEY = 'miveyo.website.oauth.session.v1';
  const ACCOUNTS_SESSION_KEY = 'sb-drgxwhrlwicukoekxuvp-auth-token';
  const FLOW_KEY = 'miveyo.website.oauth.flow.v1';
  const NOTICE_KEY = 'miveyo.website.oauth.notice.v1';

  // Move the previous per-tab website OAuth session into persistent same-origin storage.
  function migrateLegacyWebsiteSession() {
    try {
      if (!localStorage.getItem(SESSION_KEY)) {
        const legacySession = sessionStorage.getItem(SESSION_KEY);
        if (legacySession) localStorage.setItem(SESSION_KEY, legacySession);
      }
      if (!localStorage.getItem('miveyo.website.oauth.userinfo.v1')) {
        const legacyUser = sessionStorage.getItem('miveyo.website.oauth.userinfo.v1');
        if (legacyUser) localStorage.setItem('miveyo.website.oauth.userinfo.v1', legacyUser);
      }
      sessionStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem('miveyo.website.oauth.userinfo.v1');
    } catch (error) {
      console.warn('[Miveyo Accounts] Unable to migrate the previous tab session:', error);
    }
  }
  migrateLegacyWebsiteSession();

  const styleLink = document.createElement('link');
  styleLink.rel = 'stylesheet';
  styleLink.href = 'assets/css/miveyo-account.css';
  document.head.appendChild(styleLink);

  function base64Url(bytes) {
    let binary = '';
    bytes.forEach(byte => { binary += String.fromCharCode(byte); });
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }

  function randomToken() {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    return base64Url(bytes);
  }

  async function createCodeChallenge(verifier) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
    return base64Url(new Uint8Array(digest));
  }

  function safeReturnPath(value) {
    if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return '/';
    try {
      const url = new URL(value, window.location.origin);
      if (url.origin !== window.location.origin || url.pathname === '/auth-callback.html') return '/';
      return `${url.pathname}${url.search}${url.hash}`;
    } catch (_) {
      return '/';
    }
  }

  function saveSession(session) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }

  function readSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed.access_token !== 'string' || typeof parsed.refresh_token !== 'string') return null;
      return parsed;
    } catch (_) {
      return null;
    }
  }

  function clearSession() {
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem('miveyo.website.oauth.userinfo.v1');
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem('miveyo.website.oauth.userinfo.v1');
  }

  async function postToken(parameters) {
    const response = await fetch(`${AUTH_BASE}/oauth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(parameters)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.error_description || data.msg || data.message || `Token request failed (${response.status}).`);
    }
    return data;
  }

  async function fetchUserInfo(accessToken) {
    const response = await fetch(`${AUTH_BASE}/oauth/userinfo`, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || data.msg || `Could not verify the Miveyo session (${response.status}).`);
    return data;
  }

  async function refreshSessionIfNeeded(force = false) {
    const session = readSession();
    if (!session) return null;
    const expiresAt = Number(session.expires_at || 0);
    if (!force && expiresAt > Date.now() + 60000) return session;

    try {
      const refreshed = await postToken({
        grant_type: 'refresh_token',
        refresh_token: session.refresh_token,
        client_id: OAUTH_CLIENT_ID
      });
      const updated = {
        access_token: refreshed.access_token,
        refresh_token: refreshed.refresh_token || session.refresh_token,
        token_type: refreshed.token_type || 'bearer',
        expires_at: Date.now() + (Number(refreshed.expires_in) || 3600) * 1000
      };
      saveSession(updated);
      return updated;
    } catch (error) {
      clearSession();
      console.warn('[Miveyo Accounts] Session refresh failed:', error);
      return null;
    }
  }

  // The Accounts portal and the main website share this origin. If the user
  // already has a valid Accounts portal session, reuse it for the account link.
  function getAccountsPortalUser() {
    try {
      const raw = localStorage.getItem(ACCOUNTS_SESSION_KEY);
      if (!raw) return null;
      const stored = JSON.parse(raw);
      const session = stored?.currentSession || stored?.session || stored;
      const account = session?.user;
      if (!session?.access_token || !account?.id) return null;
      const expiresAt = Number(session.expires_at || 0);
      if (expiresAt && expiresAt * 1000 <= Date.now()) return null;
      const email = typeof account.email === 'string' ? account.email : '';
      const metadata = account.user_metadata || {};
      const name = metadata.display_name || metadata.full_name || metadata.name || email.split('@')[0] || 'Miveyo user';
      return { id: account.id, email, name, __miveyoSource: 'accounts-session' };
    } catch (error) {
      console.warn('[Miveyo Accounts] Unable to read the shared account session:', error);
      return null;
    }
  }

  async function getSignedInUser() {
    const accountsUser = getAccountsPortalUser();
    let session = await refreshSessionIfNeeded(false);
    if (!session) return accountsUser;
    try {
      const user = await fetchUserInfo(session.access_token);
      localStorage.setItem('miveyo.website.oauth.userinfo.v1', JSON.stringify(user));
      return { ...user, __miveyoSource: 'website-oauth' };
    } catch (error) {
      session = await refreshSessionIfNeeded(true);
      if (!session) return accountsUser;
      try {
        const user = await fetchUserInfo(session.access_token);
        localStorage.setItem('miveyo.website.oauth.userinfo.v1', JSON.stringify(user));
        return { ...user, __miveyoSource: 'website-oauth' };
      } catch (retryError) {
        clearSession();
        console.warn('[Miveyo Accounts] UserInfo validation failed:', retryError);
        return accountsUser;
      }
    }
  }

  async function beginMiveyoSignIn() {
    if (OAUTH_CLIENT_ID === 'PASTE_MIVEYO_WEBSITE_CLIENT_ID_HERE') {
      window.alert('Miveyo Website OAuth is not configured yet. Register the website as a Public OAuth client and add its Client ID to assets/js/site.js.');
      return;
    }
    try {
      if (!window.crypto || !crypto.subtle) throw new Error('Secure browser cryptography is unavailable. Open the website over HTTPS.');
      const verifier = randomToken();
      const state = randomToken();
      const challenge = await createCodeChallenge(verifier);
      const flow = {
        state,
        verifier,
        returnTo: safeReturnPath(`${window.location.pathname}${window.location.search}${window.location.hash}`),
        createdAt: Date.now()
      };
      sessionStorage.setItem(FLOW_KEY, JSON.stringify(flow));

      const authorizeUrl = new URL(`${AUTH_BASE}/oauth/authorize`);
      authorizeUrl.search = new URLSearchParams({
        response_type: 'code',
        client_id: OAUTH_CLIENT_ID,
        redirect_uri: OAUTH_REDIRECT_URI,
        scope: 'email profile',
        state,
        code_challenge: challenge,
        code_challenge_method: 'S256'
      }).toString();
      window.location.assign(authorizeUrl.toString());
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Unable to start Miveyo sign-in.');
    }
  }

  async function handleOAuthCallback() {
    const status = document.getElementById('miveyo-callback-status');
    const params = new URLSearchParams(window.location.search);
    let flow = null;
    try { flow = JSON.parse(sessionStorage.getItem(FLOW_KEY) || 'null'); } catch (_) { flow = null; }

    const returnedState = params.get('state');
    if (!flow || !flow.state || !flow.verifier || Date.now() - Number(flow.createdAt || 0) > 10 * 60 * 1000 || returnedState !== flow.state) {
      if (status) status.textContent = 'This sign-in request expired or could not be verified. Return to the Miveyo website and try again.';
      sessionStorage.removeItem(FLOW_KEY);
      return;
    }

    const authError = params.get('error_description') || params.get('error');
    if (authError) {
      sessionStorage.setItem(NOTICE_KEY, JSON.stringify({ kind: 'error', text: `Miveyo sign-in was not completed: ${authError}` }));
      sessionStorage.removeItem(FLOW_KEY);
      window.location.replace(safeReturnPath(flow.returnTo));
      return;
    }

    const code = params.get('code');
    if (!code) {
      if (status) status.textContent = 'Supabase did not return an authorization code. Please start again from the Miveyo website.';
      return;
    }

    try {
      if (status) status.textContent = 'Exchanging the secure sign-in code…';
      const tokens = await postToken({
        grant_type: 'authorization_code',
        code,
        redirect_uri: OAUTH_REDIRECT_URI,
        client_id: OAUTH_CLIENT_ID,
        code_verifier: flow.verifier
      });
      if (!tokens.access_token || !tokens.refresh_token) throw new Error('Supabase returned an incomplete token response.');

      const session = {
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
        token_type: tokens.token_type || 'bearer',
        expires_at: Date.now() + (Number(tokens.expires_in) || 3600) * 1000
      };
      saveSession(session);

      if (status) status.textContent = 'Verifying your Miveyo account…';
      const user = await fetchUserInfo(session.access_token);
      localStorage.setItem('miveyo.website.oauth.userinfo.v1', JSON.stringify(user));
      sessionStorage.setItem(NOTICE_KEY, JSON.stringify({ kind: 'success', text: `Signed in to Miveyo as ${user.email || user.name || 'your account'}.` }));
      sessionStorage.removeItem(FLOW_KEY);
      window.location.replace(safeReturnPath(flow.returnTo));
    } catch (error) {
      clearSession();
      if (status) status.textContent = error instanceof Error ? error.message : 'Miveyo sign-in failed. Please try again.';
    }
  }

  function showAuthNotice() {
    let notice;
    try { notice = JSON.parse(sessionStorage.getItem(NOTICE_KEY) || 'null'); } catch (_) { notice = null; }
    if (!notice || !notice.text) return;
    sessionStorage.removeItem(NOTICE_KEY);
    const bar = document.createElement('div');
    bar.className = `miveyo-auth-toast ${notice.kind === 'error' ? 'is-error' : 'is-success'}`;
    bar.setAttribute('role', 'status');
    bar.textContent = notice.text;
    document.body.appendChild(bar);
    window.setTimeout(() => bar.classList.add('is-visible'), 30);
    window.setTimeout(() => { bar.classList.remove('is-visible'); window.setTimeout(() => bar.remove(), 250); }, 5200);
  }

  function buildDesktopAccountControl(user) {
    const nav = document.querySelector('.nav');
    if (!nav || nav.querySelector('.miveyo-account-wrap')) return;
    const wrap = document.createElement('div');
    wrap.className = 'miveyo-account-wrap';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'miveyo-account-trigger';
    button.setAttribute('aria-expanded', 'false');
    const label = user ? (user.name || user.email || 'My account') : 'Sign in';
    button.innerHTML = `<span class="miveyo-account-avatar">${escapeHtml((label.trim()[0] || 'M').toUpperCase())}</span><span class="miveyo-account-label">${escapeHtml(user ? 'My account' : 'Sign in')}</span>`;

    const panel = document.createElement('div');
    panel.className = 'miveyo-account-menu';
    panel.hidden = true;
    if (user) {
      const signedIn = document.createElement('div');
      signedIn.className = 'miveyo-account-signed-in';
      signedIn.innerHTML = `<strong>${escapeHtml(user.name || 'Miveyo account')}</strong><small>${escapeHtml(user.email || '')}</small>`;
      const manage = document.createElement('a');
      manage.href = ACCOUNT_DASHBOARD_URL;
      manage.target = '_blank';
      manage.rel = 'noopener noreferrer';
      manage.textContent = 'Manage Miveyo account ↗';
      panel.append(signedIn, manage);
    } else {
      const hint = document.createElement('p');
      hint.className = 'miveyo-account-menu-hint';
      hint.textContent = 'Use your Miveyo identity across Miveyo products.';
      const signIn = document.createElement('button');
      signIn.type = 'button';
      signIn.className = 'miveyo-menu-signin';
      signIn.textContent = 'Continue with Miveyo';
      signIn.addEventListener('click', beginMiveyoSignIn);
      panel.append(hint, signIn);
    }

    button.addEventListener('click', () => {
      if (!user) { void beginMiveyoSignIn(); return; }
      panel.hidden = !panel.hidden;
      button.setAttribute('aria-expanded', String(!panel.hidden));
    });
    document.addEventListener('click', event => {
      if (!wrap.contains(event.target)) {
        panel.hidden = true;
        button.setAttribute('aria-expanded', 'false');
      }
    });
    wrap.append(button, panel);
    nav.appendChild(wrap);
  }

  function buildMobileAccountControl(user) {
    const links = document.querySelector('.mobile-menu .mobile-links');
    if (!links || links.querySelector('.miveyo-mobile-account-link')) return;
    const link = document.createElement('a');
    link.href = user ? ACCOUNT_DASHBOARD_URL : '#miveyo-signin';
    link.className = 'miveyo-mobile-account-link';
    link.textContent = user ? `My Miveyo account (${user.name || user.email || 'Signed in'})` : 'Sign in with Miveyo';
    if (user) {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    } else {
      link.addEventListener('click', event => {
        event.preventDefault();
        if (menu) menu.removeAttribute('open');
        void beginMiveyoSignIn();
      });
    }
    links.appendChild(link);
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  }

  async function initializeAccountControl() {
    const user = await getSignedInUser();
    document.querySelector('.nav .miveyo-account-wrap')?.remove();
    document.querySelector('.mobile-menu .miveyo-mobile-account-link')?.remove();
    buildDesktopAccountControl(user);
    buildMobileAccountControl(user);
    showAuthNotice();
  }

  // Update already-open Miveyo tabs when Accounts signs in or out elsewhere.
  window.addEventListener('storage', event => {
    if (event.key === SESSION_KEY || event.key === ACCOUNTS_SESSION_KEY || event.key === null) {
      void initializeAccountControl();
    }
  });

  if (window.location.pathname.endsWith('/auth-callback.html')) {
    void handleOAuthCallback();
  } else {
    void initializeAccountControl();
  }
});
