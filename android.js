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
        const visible = selector => [...document.querySelectorAll(selector)].find(e=>e.getClientRects().length && getComputedStyle(e).visibility==='visible');
        if (visible('.mainDrawer.drawer-open')) {
            visible('.tmla-mask')?.click();
            return 'handled';
        }
        const dialog = visible('.jhtv-home-options, .jhtv-sortpanel');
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
            if (event.target instanceof Element && event.target.closest('.jhtv-home-options, .jhtv-sortpanel, .jhtv-menu')) return;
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