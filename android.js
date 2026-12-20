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
        if (window.jellyhTabsClose?.()) return 'handled';
        const visible = selector => [...document.querySelectorAll(selector)].find(e=>e.getClientRects().length && getComputedStyle(e).visibility==='visible');
        if (visible('.mainDrawer.drawer-open')) {
            visible('.tmla-mask')?.click();
            return 'handled';
        }
        const dialog = visible('.jhtv-home-options, .jhtv-sortpanel, .jhtv-info, .jhtv-confirm');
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

    // Onglets mobiles : Accueil / Médiathèques en barre basse. Mobile uniquement —
    // le bundle TV reste intact ; les bibliothèques proviennent du menu déjà construit.
    (() => {
        let tabsBar = null, viewsPanel = null, dlPanel = null, menuRef = null;
        const dlBridge = () => typeof window.JellyHDownloads !== 'undefined';
        let dlPolicy = false;
        const refreshDl = () => {
            if (!dlBridge() || !window.ApiClient) return Promise.resolve(false);
            const api = window.ApiClient;
            // Le champ officiel de la politique Jellyfin est EnableContentDownloading ; l'ancien nom reste toléré.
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
                    // Repli : reconstruction manuelle depuis l'adresse du serveur connecté.
                    try { const sa = window.ApiClient.serverAddress; const base = (typeof sa === 'function' ? sa.call(window.ApiClient) : sa) || ''; url = base + '/Items/' + item.Id + '/Download'; } catch (e) { url = ''; }
                }
                try { window.JellyHDownloads.start(item.Id, item.Name, url, window.ApiClient.accessToken()); } catch (e) { /* pont indisponible */ }
            }
        };
        const renderDl = () => {
            if (!dlBridge() || !dlPanel) return;
            let list = [];
            try { list = JSON.parse(window.JellyHDownloads.list()); } catch (e) { return; }
            dlPanel.replaceChildren();
            const head = document.createElement('div'); head.className = 'jhtv-dl-head';
            const folder = document.createElement('span'); folder.textContent = 'Dossier : ' + window.JellyHDownloads.folder();
            const pick = document.createElement('button'); pick.type = 'button'; pick.textContent = 'Changer…';
            pick.onclick = () => window.JellyHDownloads.pickFolder();
            head.append(folder, pick);
            dlPanel.append(head);
            if (!list.length) { dlPanel.append(document.createElement('div')).className = 'jhtv-dl-empty'; dlPanel.lastChild.textContent = 'Aucun téléchargement pour le moment.'; return; }
            for (const d of list) {
                const row = document.createElement('div'); row.className = 'jhtv-dl-row';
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
                if (d.state === 'error') { const re = document.createElement('button'); re.type = 'button'; re.textContent = 'Reprendre'; re.onclick = () => window.JellyHDownloads.start(d.id, d.name, d.url || '', window.ApiClient.accessToken()); acts.append(re); }
                const del = document.createElement('button'); del.type = 'button'; del.textContent = 'Supprimer'; del.onclick = () => window.JellyHDownloads.remove(d.id);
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
            if (!document.body) return; // android.js tourne dans <head> : body peut être null au départ
            // Le viewContainer conserve les vues passées : ne considérer que les menus réellement visibles.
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
                const mk = (label, fn) => {
                    const b = document.createElement('button');
                    b.type = 'button'; b.textContent = label; b.onclick = fn;
                    tabsBar.append(b);
                };
                tabsBar.replaceChildren();
                mk('Accueil', () => { viewsPanel.hidden = true; if (dlPanel) dlPanel.hidden = true; homeBtn?.click(); markActive(); });
                mk('Médiathèques', () => { viewsPanel.hidden = !viewsPanel.hidden; if (!viewsPanel.hidden && dlPanel) dlPanel.hidden = true; markActive(); });
                if (dlOn()) mk('Téléchargements', () => { dlPanel.hidden = !dlPanel.hidden; if (!dlPanel.hidden) viewsPanel.hidden = true; if (!dlPanel.hidden) renderDl(); markActive(); });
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
                        // L'image de bibliothèque porte déjà son titre : pas de nom par-dessus.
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
                viewsPanel.replaceChildren(grid);
            }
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
            if (event.target instanceof Element && event.target.closest('.jhtv-home-options, .jhtv-sortpanel, .jhtv-menu, .jhtv-views, .jhtv-tabs')) return;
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
                await new Promise(r => setTimeout(r, 1200)); // laisse le serveur indexer les petits écarts
                location.reload();
            })();
        };
        document.addEventListener('touchend', finish, {capture:true});
        document.addEventListener('touchcancel', finish, {capture:true});
    })();
})();