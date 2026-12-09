(() => {
    'use strict';

    const STORAGE_KEY = 'miveyo.theme.preference.v1';
    const root = document.documentElement;
    const media = window.matchMedia
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;

    function readPreference() {
        try {
            const value = localStorage.getItem(STORAGE_KEY);
            return value === 'dark' || value === 'light' ? value : null;
        } catch {
            return null;
        }
    }

    let preference = readPreference();

    function currentTheme() {
        return preference || (media?.matches ? 'dark' : 'light');
    }

    function updateMetaColor(theme) {
        let meta = document.querySelector('meta[name="theme-color"]');

        if (!meta) {
            meta = document.createElement('meta');
            meta.name = 'theme-color';
            document.head.appendChild(meta);
        }

        meta.content = theme === 'dark' ? '#0c131c' : '#ffffff';
    }

    function applyTheme() {
        const theme = currentTheme();

        root.dataset.theme = theme;
        root.style.colorScheme = theme;

        updateMetaColor(theme);

        document.querySelectorAll('.miveyo-theme-toggle')
            .forEach(updateToggle);
    }

    function loadThemeStyles() {
        if (document.querySelector('[data-miveyo-theme-styles]')) return;

        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = '/assets/css/miveyo-theme.css?v=20261209';
        link.dataset.miveyoThemeStyles = 'true';

        document.head.appendChild(link);
    }

    const moonIcon = `
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M20.9 13.1A8.5 8.5 0 0 1 10.9 3.1
            8.7 8.7 0 1 0 20.9 13.1Z"></path>
        </svg>`;

    const sunIcon = `
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="4"></circle>
            <path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42
            M17.65 17.65l1.42 1.42M2 12h2M20 12h2
            M4.93 19.07l1.42-1.42M17.65 6.35l1.42-1.42"></path>
        </svg>`;

    function updateToggle(button) {
        const dark = currentTheme() === 'dark';
        const target = dark ? 'light' : 'dark';

        button.innerHTML = dark ? sunIcon : moonIcon;
        button.title = `Switch to ${target} mode`;
        button.setAttribute('aria-label', `Switch to ${target} mode`);
        button.setAttribute('aria-pressed', String(dark));
    }

    function createToggle() {
        const button = document.createElement('button');

        button.type = 'button';
        button.className = 'miveyo-theme-toggle';

        button.addEventListener('click', () => {
            preference = currentTheme() === 'dark' ? 'light' : 'dark';

            try {
                localStorage.setItem(STORAGE_KEY, preference);
            } catch {
                // The current page can still change theme if storage is unavailable.
            }

            applyTheme();
        });

        updateToggle(button);
        return button;
    }

    function mountToggle() {
        if (document.querySelector('.miveyo-theme-toggle')) return true;

        // Main website navigation.
        const siteHeader = document.querySelector('.header-inner');

        if (siteHeader) {
            const mobileMenu = siteHeader.querySelector('.mobile-menu');

            siteHeader.insertBefore(createToggle(), mobileMenu || null);
            return true;
        }

        // Miveyo Accounts headers.
        const accountsHeader = document.querySelector(
            '.topbar, .auth-top, .dashboard-top'
        );

        if (accountsHeader) {
            const actions = accountsHeader.querySelector(
                '.top-actions, .dashboard-user-actions'
            );

            if (actions) {
                actions.insertBefore(createToggle(), actions.firstChild);
            } else {
                accountsHeader.appendChild(createToggle());
            }

            return true;
        }

        // Standalone pages without navigation.
        if (
            document.body?.classList.contains('miveyo-not-found') ||
            document.querySelector('.miveyo-callback-page')
        ) {
            const button = createToggle();
            button.classList.add('miveyo-theme-toggle-floating');
            document.body.appendChild(button);
            return true;
        }

        return false;
    }

    function initialize() {
        loadThemeStyles();
        applyTheme();

        if (mountToggle()) return;

        // Accounts uses React, so its header might appear after this script.
        const observer = new MutationObserver(() => {
            if (mountToggle()) observer.disconnect();
        });

        observer.observe(document.documentElement, {
            childList: true,
            subtree: true
        });

        window.addEventListener('pagehide', () => observer.disconnect(), {
            once: true
        });
    }

    // Apply the preference as early as possible.
    applyTheme();

    // Follow system changes until the visitor manually chooses a theme.
    if (media) {
        const onSystemChange = () => {
            if (!preference) applyTheme();
        };

        if (media.addEventListener) {
            media.addEventListener('change', onSystemChange);
        } else {
            media.addListener(onSystemChange);
        }
    }

    // Keep already-open Miveyo pages synchronized.
    window.addEventListener('storage', event => {
        if (event.key === STORAGE_KEY || event.key === null) {
            preference = readPreference();
            applyTheme();
        }
    });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initialize, {
            once: true
        });
    } else {
        initialize();
    }
})();