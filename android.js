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
})();