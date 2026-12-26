'use strict';
window.JellyHTvPreview = true;
window.appMode = 'android';
localStorage.setItem('layout','mobile-legacy');

(() => {
    const scrollRegion = '.jhtv-home .jhtv-menu, .jhtv-home .jhtv-track, .mainDrawer-scrollContainer';
    const regionAt = target => target instanceof Element && target.closest(scrollRegion);
    let protectedTouch = false;
    let finger;

    // Keep a scroll of the JellyH rail out of Jellyfin's legacy tab-swipe recognizer.
    document.addEventListener('touchstart', event => {
        protectedTouch = !!regionAt(event.target);
        if (protectedTouch && !regionAt(event.target).closest('.mainDrawer')) event.stopPropagation();
    }, {capture:true, passive:true});
    const endTouch = event => {
        if (protectedTouch && !regionAt(event.target)?.closest('.mainDrawer')) event.stopPropagation();
        protectedTouch = false;
    };
    document.addEventListener('touchend', endTouch, {capture:true, passive:true});
    document.addEventListener('touchcancel', endTouch, {capture:true, passive:true});

    document.addEventListener('pointerdown', event => {
        if (!event.isPrimary) return;
        const region = regionAt(event.target);
        finger = event.pointerType==='touch' && region ? {
            id:event.pointerId, x:event.clientX, y:event.clientY, target:event.target,
            left:region.scrollLeft, top:region.scrollTop, region, dragged:false
        } : undefined;
    }, true);
    const motion = event => {
        if (!finger || finger.id!==event.pointerId) return;
        finger.dragged ||= event.type==='pointercancel'
            || Math.hypot(event.clientX-finger.x, event.clientY-finger.y)>8;
    };
    for (const type of ['pointermove','pointerup','pointercancel']) document.addEventListener(type,motion,true);
    document.addEventListener('click', event => {
        if (!finger || !regionAt(event.target) || !finger.target?.contains(event.target) || event.detail===0) return;
        if (event.pointerType!=='touch' && !event.sourceCapabilities?.firesTouchEvents) return;
        const {region,left,top,dragged} = finger;
        finger = undefined;
        if (dragged || region.scrollLeft!==left || region.scrollTop!==top) {
            event.preventDefault();
            event.stopImmediatePropagation();
        }
    }, true);

    window.jellyhAndroidBack = () => {
        if (window.jellyhQcClose?.()) return 'handled';
        if (window.jellyhTabsClose?.()) return 'handled';
        const visible = selector => [...document.querySelectorAll(selector)].find(e=>e.getClientRects().length && getComputedStyle(e).visibility==='visible');
        if (visible('.mainDrawer.drawer-open')) {
            visible('.tmla-mask')?.click();
            return 'handled';
        }
        const dialog = visible('.jhtv-home-options, .jhtv-sortpanel, .jhtv-info, .jhtv-confirm, .jhtv-synopsis-overlay');
        if (dialog) {
            (dialog.querySelector(':focus') || dialog).dispatchEvent(new KeyboardEvent('keydown',{
                key:'Escape',bubbles:true,cancelable:true
            }));
            return 'handled';
        }
        const route = location.hash.replace(/^#!?/, '').split('?')[0];
        if (route==='/home' && location.hash!=='#/home' || /^\/(movies|tv|list|livetv|music|musicvideos|photos|books|search)$/.test(route)) {
            location.replace('#/home');
            return 'handled';
        }
        if (route==='/home' || route==='/selectserver') return 'root';
        return route && !/^\/(login|addserver|forgotpassword|wizard)/.test(route) ? 'content' : 'history';
    };

    const TAB_ICONS = {
        home: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="M10.7 2.8a2 2 0 0 1 2.6 0l7.5 6.4A1.5 1.5 0 0 1 19.8 11.8H19v7.7a1.5 1.5 0 0 1-1.5 1.5H14v-5.5a1 1 0 0 0-1-1h-2a1 1 0 0 0-1 1V21H6.5A1.5 1.5 0 0 1 5 19.5v-7.7h-.8a1.5 1.5 0 0 1-1-2.6l7.5-6.4Z"/></svg>',
        views: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6Zm6.2 3.1a.8.8 0 0 0-1.2.69v4.42a.8.8 0 0 0 1.2.69l3.82-2.21a.8.8 0 0 0 0-1.38L10.2 9.1Z"/></svg>',
        dl: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm1 9.59 1.88-1.88a1 1 0 1 1 1.41 1.41l-3.58 3.59a1 1 0 0 1-1.42 0l-3.58-3.59a1 1 0 0 1 1.41-1.41L11 11.59V7a1 1 0 0 1 2 0v4.59ZM8 16h8a1 1 0 0 1 0 2H8a1 1 0 0 1 0-2Z"/></svg>'
    };

    // Onglets mobiles : Accueil / Médiathèques / Téléchargements en barre basse.
    (() => {
        let tabsBar = null, viewsPanel = null, dlPanel = null, menuRef = null;
        const dlBridge = () => typeof window.JellyHDownloads !== 'undefined';
        let dlPolicy = false;
        const refreshDl = () => {
            if (!dlBridge() || !window.ApiClient) return Promise.resolve(false);
            const api = window.ApiClient;
            const read = u => { const p = u && u.Policy; return !!(p && (p.EnableContentDownloading || p.EnableContentDownload)); };
            const probe = api.getCurrentUser ? api.getCurrentUser() : api.getUser(api.getCurrentUserId());
            return Promise.resolve(probe)
                .then(u => u && u.Policy ? u : (api.getUser ? api.getUser(api.getCurrentUserId()) : null))
                .then(u => { const on = read(u); const changed = on !== dlPolicy; dlPolicy = on; return changed; })
                .catch(() => false);
        };
        const dlOn = () => dlBridge() && dlPolicy;
        window.JELLYH_DL = {
            can: item => dlOn() && !!item && ['Movie', 'Episode'].includes(item.Type),
            start: item => {
                let url = '';
                try { url = window.ApiClient.getItemDownloadUrl(item.Id); } catch (e) { url = ''; }
                if (!/^http/.test(String(url))) {
                    try { const sa = window.ApiClient.serverAddress; const base = (typeof sa === 'function' ? sa.call(window.ApiClient) : sa) || ''; url = base + '/Items/' + item.Id + '/Download'; } catch (e) { url = ''; }
                }
                try { window.JellyHDownloads.start(item.Id, item.Name, url, window.ApiClient.accessToken()); } catch (e) { /* pont indisponible */ }
            }
        };
        const makeHeader = (kicker, title) => {
            const wrap = document.createElement('div');
            const k = document.createElement('div'); k.className = 'jhtv-panel-kicker'; k.textContent = kicker;
            const t = document.createElement('h2'); t.className = 'jhtv-panel-title'; t.textContent = title;
            wrap.append(k, t);
            return wrap;
        };
        const renderDl = () => {
            if (!dlBridge() || !dlPanel) return;
            let list = [];
            try { list = JSON.parse(window.JellyHDownloads.list()); } catch (e) { return; }
            dlPanel.replaceChildren(makeHeader('HORS LIGNE', 'Téléchargements'));
            const head = document.createElement('div'); head.className = 'jhtv-dl-head';
            const folder = document.createElement('span'); folder.textContent = 'Dossier : ' + window.JellyHDownloads.folder();
            const pick = document.createElement('button'); pick.type = 'button'; pick.textContent = 'Changer…';
            pick.onclick = () => window.JellyHDownloads.pickFolder();
            head.append(folder, pick);
            dlPanel.append(head);
            if (!list.length) {
                const empty = document.createElement('div'); empty.className = 'jhtv-dl-empty';
                empty.textContent = 'Aucun téléchargement pour le moment.';
                dlPanel.append(empty);
                return;
            }
            for (const d of list) {
                const row = document.createElement('div'); row.className = 'jhtv-dl-row';
                row.setAttribute('data-state', d.state || 'error');
                const info = document.createElement('div'); info.className = 'jhtv-dl-info';
                const nm = document.createElement('div'); nm.className = 'jhtv-dl-name'; nm.textContent = d.name;
                const st = document.createElement('div'); st.className = 'jhtv-dl-state';
                st.textContent = d.state === 'done' ? 'Terminé' : d.state === 'downloading' ? (d.progress > 0 ? d.progress + ' %' : 'En cours…') : 'Erreur : ' + (d.error || 'inconnue');
                info.append(nm, st);
                if (d.state === 'downloading') {
                    const bar = document.createElement('div'); bar.className = 'jhtv-dl-bar';
                    const fill = document.createElement('i'); fill.style.width = (d.progress || 0) + '%';
                    bar.append(fill); info.append(bar);
                }
                const acts = document.createElement('div'); acts.className = 'jhtv-dl-acts';
                if (d.state === 'error') {
                    const re = document.createElement('button'); re.type = 'button'; re.textContent = 'Reprendre';
                    re.onclick = () => window.JellyHDownloads.start(d.id, d.name, d.url || '', window.ApiClient.accessToken());
                    acts.append(re);
                }
                const del = document.createElement('button'); del.type = 'button'; del.textContent = 'Supprimer';
                del.onclick = () => window.JellyHDownloads.remove(d.id);
                acts.append(del);
                row.append(info, acts);
                dlPanel.append(row);
            }
        };
        window.jellyhDlEvent = () => { if (dlPanel && !dlPanel.hidden) renderDl(); };
        const build = () => {
            tabsBar = document.createElement('nav');
            tabsBar.className = 'jhtv-tabs';
            tabsBar.setAttribute('aria-label', 'Onglets');
            viewsPanel = document.createElement('div');
            viewsPanel.className = 'jhtv-views';
            viewsPanel.hidden = true;
            viewsPanel.setAttribute('role', 'dialog');
            viewsPanel.setAttribute('aria-label', 'Médiathèques');
            dlPanel = document.createElement('div');
            dlPanel.className = 'jhtv-dl';
            dlPanel.hidden = true;
            dlPanel.setAttribute('role', 'dialog');
            dlPanel.setAttribute('aria-label', 'Téléchargements');
            document.body.append(viewsPanel, dlPanel, tabsBar);
        };
        const markActive = () => {
            if (!tabsBar) return;
            const active = menuRef?.querySelector('.jhtv-link[aria-current]')?.textContent.trim();
            const route = location.hash.replace(/^#!?/, '').split('?')[0].replace(/^\//, '');
            const isLibRoute = /^(movies|tv|list|livetv|music|musicvideos|photos|books)/.test(route);
            const dlActive = !!(dlPanel && !dlPanel.hidden);
            const libActive = !dlActive && ((viewsPanel && !viewsPanel.hidden) || isLibRoute || (active && active !== 'Accueil' && active !== 'Rechercher'));
            const homeActive = !libActive && !dlActive && (route === 'home' || route === '' || active === 'Accueil');
            [...tabsBar.children].forEach((b, i) => {
                const on = (i === 0 && homeActive) || (i === 1 && libActive) || (i === 2 && dlActive);
                if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
            });
        };
        const sync = () => {
            if (!document.body) return;
            const visibleMenus = [...document.querySelectorAll('.jhtv-menu')].filter(m => m.getClientRects().length);
            const menu = visibleMenus[visibleMenus.length - 1] || null;
            if (!menu) { document.body.classList.remove('jellyh-tabs'); menuRef = null; return; }
            if (!tabsBar) build();
            if (menuRef !== menu) {
                menuRef = menu;
                refreshDl().then(changed => { if (changed) { menuRef = null; sync(); } });
                const buttons = [...menu.querySelectorAll('.jhtv-link')];
                const named = n => buttons.find(b => b.textContent.trim() === n);
                const homeBtn = named('Accueil'), favBtn = named('Favoris');
                const views = buttons.filter(b => b !== homeBtn && b !== favBtn && !b.hasAttribute('aria-haspopup') && !['Rechercher', 'Options de l’accueil'].includes(b.textContent.trim()));
                const mk = (iconKey, label, fn) => {
                    const b = document.createElement('button');
                    b.type = 'button';
                    b.innerHTML = TAB_ICONS[iconKey];
                    const txt = document.createElement('span');
                    txt.textContent = label;
                    b.append(txt);
                    b.onclick = fn;
                    tabsBar.append(b);
                };
                tabsBar.replaceChildren();
                mk('home', 'Accueil', () => { viewsPanel.hidden = true; if (dlPanel) dlPanel.hidden = true; homeBtn?.click(); markActive(); });
                mk('views', 'Médiathèques', () => { viewsPanel.hidden = !viewsPanel.hidden; if (!viewsPanel.hidden && dlPanel) dlPanel.hidden = true; markActive(); });
                if (dlOn()) mk('dl', 'Téléchargements', () => { dlPanel.hidden = !dlPanel.hidden; if (!dlPanel.hidden) viewsPanel.hidden = true; if (!dlPanel.hidden) renderDl(); markActive(); });
                const grid = document.createElement('div');
                grid.className = 'jhtv-views-grid';
                const viewsData = window.JELLYH_VIEWS || [];
                const tile = (label, onClick, view) => {
                    const c = document.createElement('button');
                    c.type = 'button'; c.className = 'jhtv-viewtile';
                    let url = '';
                    if (view && view.ImageTags && view.ImageTags.Primary && window.ApiClient) {
                        try {
                            const sa = window.ApiClient.serverAddress; const base = typeof sa === 'function' ? sa.call(window.ApiClient) : (sa || '');
                            const tok = window.ApiClient.accessToken();
                            if (base && tok) url = base + '/Items/' + view.Id + '/Images/Primary?tag=' + encodeURIComponent(view.ImageTags.Primary) + '&maxWidth=400&quality=90&api_key=' + encodeURIComponent(tok);
                        } catch (e) { url = ''; }
                    }
                    if (url) {
                        const img = document.createElement('img');
                        img.src = url; img.alt = label; img.loading = 'lazy'; img.className = 'jhtv-viewtile-img';
                        c.append(img);
                        c.setAttribute('aria-label', label);
                    } else {
                        c.classList.add('jhtv-viewtile-plain');
                        const name = document.createElement('span');
                        name.className = 'jhtv-viewtile-name'; name.textContent = label;
                        c.append(name);
                    }
                    c.onclick = onClick;
                    grid.append(c);
                };
                for (const b of views) {
                    const name = b.textContent.trim();
                    tile(name, () => { viewsPanel.hidden = true; b.click(); }, viewsData.find(v => v.Name === name));
                }
                if (favBtn) tile(favBtn.textContent.trim(), () => { viewsPanel.hidden = true; favBtn.click(); }, null);
                viewsPanel.replaceChildren(makeHeader('VOTRE COLLECTION', 'Médiathèques'), grid);
            }
            window.jellyhQcMount?.(menu);
            document.body.classList.add('jellyh-tabs');
            markActive();
        };
        new MutationObserver(() => sync()).observe(document.documentElement, {childList: true, subtree: true});
        window.addEventListener('hashchange', () => setTimeout(sync, 0));
        window.jellyhTabsClose = () => {
            let closed = false;
            if (viewsPanel && !viewsPanel.hidden) { viewsPanel.hidden = true; closed = true; }
            if (dlPanel && !dlPanel.hidden) { dlPanel.hidden = true; closed = true; }
            if (closed) markActive();
            return closed;
        };
        sync();
    })();

    // Connexion rapide (Quick Connect) : autoriser un autre client (TV, PC…) depuis Android.
    (() => {
        let overlay = null;
        const closeQc = () => {
            if (!overlay) return false;
            overlay.remove();
            overlay = null;
            return true;
        };
        window.jellyhQcClose = closeQc;

        const openQc = () => {
            if (overlay) return;
            window.jellyhTabsClose?.();
            const api = window.ApiClient;
            if (!api || !api.accessToken?.()) return;

            overlay = document.createElement('div');
            overlay.className = 'jhtv-qc-overlay';
            overlay.addEventListener('click', event => { if (event.target === overlay) closeQc(); });

            const dialog = document.createElement('section');
            dialog.className = 'jhtv-qc';
            dialog.setAttribute('role', 'dialog');
            dialog.setAttribute('aria-modal', 'true');
            dialog.setAttribute('aria-label', 'Connexion rapide');

            const head = document.createElement('div');
            head.className = 'jhtv-qc-head';
            const titleWrap = document.createElement('div');
            const kicker = document.createElement('div');
            kicker.className = 'jhtv-panel-kicker';
            kicker.textContent = 'APPAREIL DISTANT';
            const title = document.createElement('h2');
            title.textContent = 'Connexion rapide';
            titleWrap.append(kicker, title);
            const closeBtn = document.createElement('button');
            closeBtn.type = 'button';
            closeBtn.className = 'jhtv-qc-close';
            closeBtn.setAttribute('aria-label', 'Fermer');
            closeBtn.textContent = '✕';
            closeBtn.onclick = closeQc;
            head.append(titleWrap, closeBtn);

            const desc = document.createElement('p');
            desc.className = 'jhtv-qc-desc';
            desc.textContent = 'Saisis le code affiché sur l’autre appareil (TV, ordinateur…) pour l’autoriser sur ton compte.';

            const warn = document.createElement('div');
            warn.className = 'jhtv-qc-status is-warn';
            warn.hidden = true;

            const form = document.createElement('form');
            form.className = 'jhtv-qc-form';
            form.noValidate = true;

            const userWrap = document.createElement('div');
            userWrap.className = 'jhtv-qc-field';
            userWrap.hidden = true;
            const userLabel = document.createElement('label');
            userLabel.textContent = 'Compte à autoriser';
            userLabel.htmlFor = 'jellyh-qc-user';
            const userSelect = document.createElement('select');
            userSelect.id = 'jellyh-qc-user';
            userSelect.className = 'jhtv-qc-select';
            userWrap.append(userLabel, userSelect);

            const codeWrap = document.createElement('div');
            codeWrap.className = 'jhtv-qc-field';
            const codeLabel = document.createElement('label');
            codeLabel.textContent = 'Code à 6 chiffres';
            codeLabel.htmlFor = 'jellyh-qc-code';
            const input = document.createElement('input');
            input.id = 'jellyh-qc-code';
            input.type = 'text';
            input.className = 'jhtv-qc-input';
            input.setAttribute('inputmode', 'numeric');
            input.setAttribute('autocomplete', 'one-time-code');
            input.placeholder = '123 456';
            input.maxLength = 12;
            input.required = true;
            codeWrap.append(codeLabel, input);

            const status = document.createElement('div');
            status.className = 'jhtv-qc-status';
            status.setAttribute('role', 'status');
            status.setAttribute('aria-live', 'polite');
            status.hidden = true;

            const setStatus = (kind, text) => {
                status.className = 'jhtv-qc-status' + (kind ? ' is-' + kind : '');
                status.textContent = text;
                status.hidden = !text;
            };
            input.addEventListener('input', () => {
                if (status.classList.contains('is-err')) setStatus('', '');
            });

            const actions = document.createElement('div');
            actions.className = 'jhtv-qc-actions';
            const cancelBtn = document.createElement('button');
            cancelBtn.type = 'button';
            cancelBtn.className = 'jhtv-qc-btn';
            cancelBtn.textContent = 'Fermer';
            cancelBtn.onclick = closeQc;
            const submitBtn = document.createElement('button');
            submitBtn.type = 'submit';
            submitBtn.className = 'jhtv-qc-btn jhtv-qc-submit';
            submitBtn.textContent = 'Autoriser';
            actions.append(cancelBtn, submitBtn);

            form.append(userWrap, codeWrap, status, actions);
            dialog.append(head, desc, warn, form);
            overlay.append(dialog);
            document.body.append(overlay);

            overlay.addEventListener('keydown', event => {
                if (event.key === 'Escape') {
                    event.preventDefault();
                    event.stopPropagation();
                    closeQc();
                }
            }, true);

            // Vérifie si la connexion rapide est activée côté serveur (non bloquant).
            Promise.resolve(api.ajax({
                type: 'GET',
                url: api.getUrl('QuickConnect/Enabled'),
                dataType: 'json'
            })).then(enabled => {
                if (!overlay) return;
                if (enabled === false) {
                    warn.textContent = 'La connexion rapide est désactivée sur ce serveur Jellyfin (Tableau de bord → Général → Connexion rapide).';
                    warn.hidden = false;
                }
            }).catch(() => {});

            // Si le compte est administrateur, proposer le choix du compte à autoriser.
            const uid = api.getCurrentUserId?.();
            const userProbe = api.getCurrentUser ? api.getCurrentUser() : (uid && api.getUser ? api.getUser(uid) : null);
            Promise.resolve(userProbe).then(u => {
                if (!overlay || !u?.Policy?.IsAdministrator || !api.getUsers) return;
                return Promise.resolve(api.getUsers()).then(users => {
                    if (!overlay || !Array.isArray(users)) return;
                    const active = users.filter(x => x && !x.Policy?.IsDisabled);
                    if (active.length <= 1) return;
                    userSelect.replaceChildren();
                    for (const account of active) {
                        const opt = document.createElement('option');
                        opt.value = account.Id;
                        opt.textContent = account.Name;
                        if (account.Id === uid) opt.selected = true;
                        userSelect.append(opt);
                    }
                    userWrap.hidden = false;
                });
            }).catch(() => {});

            let busy = false;
            form.addEventListener('submit', async event => {
                event.preventDefault();
                if (busy) return;
                const code = input.value.replace(/[\s-]+/g, '').trim();
                if (!/^\d{6,}$/.test(code)) {
                    setStatus('err', 'Saisis le code à 6 chiffres affiché sur l’autre appareil.');
                    input.focus();
                    return;
                }
                busy = true;
                submitBtn.disabled = true;
                submitBtn.textContent = 'Autorisation…';
                setStatus('', '');
                try {
                    const params = { code };
                    if (!userWrap.hidden && userSelect.value) params.userId = userSelect.value;
                    await api.ajax({
                        type: 'POST',
                        url: api.getUrl('QuickConnect/Authorize', params)
                    });
                    if (!overlay) return;
                    setStatus('ok', 'Appareil autorisé ! La connexion va se terminer automatiquement sur l’autre écran.');
                    input.value = '';
                } catch (err) {
                    if (!overlay) return;
                    const httpCode = err?.status || err?.response?.status || 0;
                    if (httpCode === 404 || httpCode === 400) {
                        setStatus('err', 'Code invalide ou expiré. Vérifie le code affiché sur l’appareil et réessaie.');
                    } else if (httpCode === 401 || httpCode === 403) {
                        setStatus('err', 'Autorisation refusée par le serveur pour ce compte.');
                    } else {
                        setStatus('err', 'Impossible d’autoriser ce code. Vérifie le serveur et que la connexion rapide est activée.');
                    }
                } finally {
                    busy = false;
                    if (overlay) {
                        submitBtn.disabled = false;
                        submitBtn.textContent = 'Autoriser';
                    }
                }
            });

            setTimeout(() => { if (overlay) input.focus(); }, 50);
        };
        window.jellyhOpenQuickConnect = openQc;

        window.jellyhQcMount = menu => {
            if (!menu || menu.querySelector('.jhtv-qc-trigger')) return;
            if (!window.ApiClient?.accessToken?.()) return;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'jhtv-qc-trigger';
            btn.setAttribute('aria-label', 'Connexion rapide');
            btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/></svg><span>Connexion rapide</span>';
            btn.onclick = openQc;
            const gear = menu.querySelector('.jhtv-link[aria-haspopup]');
            if (gear) menu.insertBefore(btn, gear);
            else menu.append(btn);
        };
    })();

    // Tirer vers le bas depuis le haut de n’importe quelle page recharge la vue courante (nouveautés, épisodes, état serveur).
    (() => {
        let indicator = null;
        const ptr = { startY:0, startX:0, scroller:null, pull:0, busy:false };
        const show = (pull, label) => {
            if (!indicator) {
                indicator = document.createElement('div');
                indicator.className = 'jhtv-ptr';
                document.body.append(indicator);
            }
            indicator.textContent = label || (ptr.busy ? 'Actualisation…' : pull >= 56 ? 'Relâcher pour actualiser' : 'Tirer pour actualiser');
            indicator.style.transform = `translate(-50%, ${Math.min(pull, 88) - (ptr.busy ? 0 : 46)}px)`;
            indicator.style.opacity = ptr.busy ? '1' : String(Math.min(1, pull / 40));
        };
        const scrollerFor = target => {
            let node = target instanceof Element ? target : null;
            while (node && node !== document.body) {
                const style = getComputedStyle(node);
                if (/(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight - 1) return node;
                node = node.parentElement;
            }
            return document.scrollingElement || document.documentElement;
        };
        document.addEventListener('touchstart', event => {
            if (ptr.busy || event.touches.length !== 1) return;
            if (event.target instanceof Element && event.target.closest('.jhtv-home-options, .jhtv-sortpanel, .jhtv-synopsis-overlay, .jhtv-qc-overlay, .jhtv-menu, .jhtv-views, .jhtv-tabs')) return;
            const scroller = scrollerFor(event.target);
            if (scroller.scrollTop > 0) return;
            ptr.scroller = scroller; ptr.startY = event.touches[0].clientY; ptr.startX = event.touches[0].clientX; ptr.pull = 0;
        }, {capture:true, passive:true});
        document.addEventListener('touchmove', event => {
            if (!ptr.scroller) return;
            const touch = event.touches[0];
            const dy = touch.clientY - ptr.startY, dx = touch.clientX - ptr.startX;
            if (dy <= 0 || Math.abs(dx) > dy) { ptr.scroller = null; return; }
            if (ptr.scroller.scrollTop > 0) { ptr.scroller = null; return; }
            if (dy > 12) {
                event.preventDefault();
                ptr.pull = dy;
                show(dy);
            }
        }, {capture:true, passive:false});
        const finish = () => {
            if (!ptr.scroller) return;
            const armed = ptr.pull >= 56;
            ptr.scroller = null; ptr.pull = 0;
            if (!armed) { if (indicator) indicator.style.opacity = '0'; return; }
            ptr.busy = true;
            show(88, 'Actualisation…');
            (async () => {
                try {
                    if (window.jellyhScopedRefresh) {
                        indicator.textContent = 'Analyse du serveur…';
                        await window.jellyhScopedRefresh();
                    }
                } catch (e) { /* le scan est best-effort, la page se recharge quand même */ }
                await new Promise(r => setTimeout(r, 1200));
                location.reload();
            })();
        };
        document.addEventListener('touchend', finish, {capture:true});
        document.addEventListener('touchcancel', finish, {capture:true});
    })();
})();
