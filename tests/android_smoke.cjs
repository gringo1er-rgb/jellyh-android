const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const http = require('node:http');
const os = require('node:os');
const fs = require('node:fs');

(async () => {
    const lan = Object.values(os.networkInterfaces()).flat().find(x => x && x.family === 'IPv4' && !x.internal).address;
    const uid = 'c0d3d5ac52914241b3eeacf46e38e262';
    const sid = '95e2633f1fa7491883ef3811271bf357';
    const item = { Id:'3295a2c3dd65402384d78f7c28bcbd01', Type:'Movie', MediaType:'Video', ServerId:sid, Name:'Film de validation', Overview:'Résumé de validation.', ImageTags:{Primary:'poster'}, BackdropImageTags:['hero'], UserData:{PlaybackPositionTicks:0},RunTimeTicks:80000000, People:[
        { Name:'Ada Actrice', Id:'person-1', ItemId:'person-1', PrimaryImageTag:'face', Role:'L’héroïne', Type:'Actor' },
        { Name:'Ben SansPhoto', Id:'person-2', Role:'Le vilain', Type:'Actor' },
        { Name:'Claude Cameraman', Id:'person-3', Type:'Director' }
    ] };
    const ghost = { Id:'ghost', Type:'Movie', MediaType:'Video', ServerId:sid, Name:'Film supprime', ImageTags:{}, UserData:{Played:false} };
    const series = { Id:'series-1', Type:'Series', MediaType:'Video', ServerId:sid, Name:'Ma série', Overview:'Résumé série.', ImageTags:{Primary:'ps'}, BackdropImageTags:['hb'], RunTimeTicks:1200000000, UserData:{IsPlayed:false,PlaybackPositionTicks:0,UnplayedItemCount:0}, People:[{ Name:'Ada Actrice', Id:'person-1', ItemId:'person-1', PrimaryImageTag:'face', Role:'L’héroïne', Type:'Actor' }] };
    const season = { Id:'season-1', Type:'Season', MediaType:'Video', ServerId:sid, Name:'Saison 1', SeriesName:'Ma série', ParentId:series.Id, IndexNumber:1, ImageTags:{Primary:'sea'}, UserData:{IsPlayed:false,PlaybackPositionTicks:0,UnplayedItemCount:1} };
    const episode = { Id:'ep-1', Type:'Episode', MediaType:'Video', ServerId:sid, Name:'Épisode pilote', SeriesName:'Ma série', SeasonName:'Saison 1', SeriesId:series.Id, ParentId:season.Id, ParentIndexNumber:1, IndexNumber:1, Overview:'Résumé de l’épisode.', ImageTags:{Primary:'ep'}, RunTimeTicks:1800000000, UserData:{Played:false,PlaybackPositionTicks:0}, People:[{ Name:'Ada Actrice', Id:'person-1', ItemId:'person-1', PrimaryImageTag:'face', Role:'L’héroïne', Type:'Actor' }] };

    const user = { Id:uid, Name:'Test JellyH', ServerId:sid, Policy:{IsAdministrator:false,EnableMediaPlayback:true,EnableContentDownloading:true}, Configuration:{GroupedFolders:[],LatestItemsExcludes:[],MyMediaExcludes:[]} };
    const libItems = Array.from({length:60},(_,i)=>({ Id:`lib-item-${i+1}`, Type:'Movie', MediaType:'Video', ServerId:sid, Name:`Titre ${String(i+1).padStart(2,'0')}`, ImageTags:{Primary:'p'}, UserData:{PlaybackPositionTicks:0} }));
    const libQueries = [];
    const film = process.env.JELLYH_TEST_MP4 ? fs.readFileSync(process.env.JELLYH_TEST_MP4) : null;
    const source = { Id:item.Id, Container:'mp4', Protocol:'File', Path:'/media/fixture.mp4', RequiredHttpHeaders:[], SupportsDirectPlay:true, SupportsDirectStream:true, SupportsTranscoding:false, RunTimeTicks:80000000, Bitrate:200000, DefaultAudioStreamIndex:1, MediaStreams:[{Index:0,Type:'Video',Codec:'h264',Width:320,Height:180,IsDefault:true},{Index:1,Type:'Audio',Codec:'aac',Channels:2,IsDefault:true}], MediaAttachments:[] };
    const requests = [];
    const scans = [];
    const api = http.createServer((req,res) => {
        const p = req.url.split('?',1)[0].toLowerCase();
        const q = (req.url.split('?')[1]||'').toLowerCase();
        requests.push([req.method,p]);
        res.setHeader('Access-Control-Allow-Origin','*');
        res.setHeader('Access-Control-Allow-Methods','GET,POST,DELETE,OPTIONS');
        res.setHeader('Access-Control-Allow-Headers',req.headers['access-control-request-headers']||'*');
        res.setHeader('Access-Control-Allow-Private-Network','true');
        if (req.method==='OPTIONS') {res.writeHead(204);return res.end();}
        if (film && /\/videos\/.+\/stream/.test(p)) {
            const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'');
            const start = range ? Number(range[1]) : 0;
            const end = range && range[2] ? Math.min(Number(range[2]),film.length-1) : film.length-1;
            const headers = {'Content-Type':'video/mp4','Accept-Ranges':'bytes','Content-Length':end-start+1};
            if (range) headers['Content-Range'] = `bytes ${start}-${end}/${film.length}`;
            res.writeHead(range ? 206 : 200,headers);return res.end(film.subarray(start,end+1));
        }
        if (p.includes('/images/')) {
            res.writeHead(200,{'Content-Type':'image/png'});
            return res.end(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR2QAAAAASUVORK5CYII=','base64'));
        }
        let data = {};
        if (p.endsWith('/system/info') || p.endsWith('/system/info/public')) data={ Id:sid,ServerName:'JellyH Test',ProductName:'Jellyfin Server',Version:'12.4.0',StartupWizardCompleted:true };
        else if (p.endsWith('/users/public')) data=[];
        else if (p.endsWith('/users/authenticatebyname')) data={User:user,AccessToken:'FIXTURE_ONLY',ServerId:sid,SessionInfo:{Id:'fixture'}};
        else if (p.endsWith('/users/me') || p.endsWith(`/users/${uid}`)) data=user;
        else if (p.endsWith('/items/latest')) data=[item, series, ghost];
        else if (p.endsWith('/items/ghost')) { res.writeHead(404,{'Content-Type':'application/json'}); return res.end('{}'); }
        else if (p.endsWith(`/items/${item.Id}`)) data=item;
        else if (p.endsWith('/items/series-1')) data=series;
        else if (p.endsWith('/items/season-1')) data=season;
        else if (p.endsWith('/items/ep-1')) data=episode;
        else if (p.endsWith('/playeditems/ep-1')) { episode.UserData.Played = req.method==='POST'; data=episode; }
        else if (req.method==='POST' && (p.endsWith('/library/refresh') || /\/items\/(lib0|series-1|season-1|ep-1|3295a2c3dd65402384d78f7c28bcbd01)\/refresh$/.test(p))) { scans.push(req.url.toLowerCase()); res.writeHead(204); return res.end(); }
        else if (p.endsWith('/items') && q.includes('parentid=series-1')) data={Items:[season],TotalRecordCount:1};
        else if (p.endsWith('/items') && q.includes('parentid=season-1')) data={Items:[episode],TotalRecordCount:1};
        else if (p.endsWith('/items') && q.includes('parentid=lib0')) {
            libQueries.push(q);
            const start = Number((q.match(/startindex=(\d+)/)||[0,0])[1]);
            const limit = Number((q.match(/limit=(\d+)/)||[0,60])[1]);
            data = { Items: libItems.slice(start, start+limit), TotalRecordCount: libItems.length };
        }
        else if (p.endsWith('/download')) { const auth=req.headers['authorization']||''; if (!/^MediaBrowser /.test(auth) || !/Token="FIXTURE_ONLY"/.test(auth)) { res.writeHead(401); return res.end('{}'); } const body=Buffer.alloc(64*1024,7); res.writeHead(200,{'Content-Type':'video/mp4','Content-Length':String(body.length)}); return res.end(body); }
        else if (p.endsWith('/playbackinfo')) data={MediaSources:[source],PlaySessionId:'fixture-playback'};
        else if (p.endsWith('/thememedia')) data={ThemeSongsResult:{OwnerId:item.Id,Items:[]},ThemeVideosResult:{OwnerId:item.Id,Items:[]},SoundtrackSongsResult:{OwnerId:item.Id,Items:[]}};
        else if (p.endsWith('/system/endpoint')) data={IsLocal:true,IsInNetwork:true};
        else if (p.endsWith('/playback/bitratetest')) { res.writeHead(200,{'Content-Type':'application/octet-stream'}); return res.end(Buffer.alloc(1024*1024)); }
        else if (p.endsWith('/views') || p.endsWith('/userviews')) data={Items:[{Id:'lib0',Name:'Films',CollectionType:'movies',Type:'CollectionView',ImageTags:{Primary:'lv0'}},{Id:'lib1',Name:'Séries',CollectionType:'tvshows',Type:'CollectionView',ImageTags:{Primary:'lv1'}}],TotalRecordCount:2};
        else if (/\/(views|userviews|nextup|resume|items|similar|collections|intros)$/.test(p)) data={Items:[],TotalRecordCount:0};
        else if (p.includes('displaypreferences')) data={Id:'usersettings',CustomPrefs:{}};
        res.writeHead(200,{'Content-Type':'application/json'}); res.end(JSON.stringify(data));
    });
    await new Promise((ok,fail)=>{api.once('error',fail);api.listen(0,lan,ok);});
    const base=`http://${lan}:${api.address().port}`;
    let browser, page;
    try {
        browser=await chromium.connectOverCDP(process.env.JELLYH_CDP||'http://127.0.0.1:18805',{noDefaults:true});
        page=browser.contexts()[0].pages()[0];
        page.setDefaultTimeout(18000);
        page.on('console',m=>{ if(m.type()==='error') console.log('console',m.text().replaceAll('FIXTURE_ONLY','[fixture]')); });
        await page.goto('http://appassets.androidplatform.net/www/index.html', {waitUntil:'domcontentloaded'});
        await page.locator('a[href="#/addserver"]').click();
        await page.locator('#txtServerHost').fill(base);
        await page.locator('form button[type=submit]').first().click();
        await page.locator('#txtManualName').fill('Test JellyH');
        await page.locator('#txtManualPassword').fill('fixture');
        await page.locator('form:has(input[type=password]) button[type=submit]').first().click();
        const home = page.locator('.jhtv-home');
        await home.locator('.jhtv-title').filter({hasText:item.Name}).waitFor();
        const homeHero = await home.locator('.jhtv-hero').evaluate(e => e.getBoundingClientRect().height / innerHeight);
        assert.ok(homeHero <= 0.22, `bandeau d'accueil trop haut : ${(homeHero*100).toFixed(0)}%`);
        // Tirer vers le bas depuis le haut de l’accueil recharge la vue (nouveaux éléments).
        const latestBefore = requests.filter(r=>r[1].endsWith('/items/latest')).length;
        await page.evaluate(()=>{
            const shelf=document.querySelector('.jhtv-home .jhtv-shelf')||document.querySelector('.jhtv-home');
            const mk=(type,y)=>shelf.dispatchEvent(new TouchEvent(type,{
                touches:type==='touchend'?[]:[new Touch({identifier:7,target:shelf,clientX:200,clientY:y})],
                changedTouches:[new Touch({identifier:7,target:shelf,clientX:200,clientY:y})],
                bubbles:true,cancelable:true}));
            mk('touchstart',300); mk('touchmove',330); mk('touchmove',360); mk('touchmove',392); mk('touchend',392);
        });
        const t0=Date.now();
        while (requests.filter(r=>r[1].endsWith('/items/latest')).length <= latestBefore && Date.now()-t0 < 20000) await new Promise(r=>setTimeout(r,250));
        assert.ok(requests.filter(r=>r[1].endsWith('/items/latest')).length > latestBefore, 'le tiré-à-rafrachir n’a pas rechargé les nouveautés');
        assert.ok(scans.some(s=>s.endsWith('/library/refresh')), 'le tiré depuis l’accueil n’a pas demandé le scan complet de la médiathèque');
        await page.waitForFunction(()=>!!document.querySelector('.jhtv-home .jhtv-title'), null, {timeout:20000});
        assert.ok(requests.some(r=>r[0]==='POST'&&r[1].endsWith('/authenticatebyname')));
        assert.equal(await home.locator('.jhtv-menu').evaluate(n=>getComputedStyle(n).flexDirection),'row');
        assert.ok(await home.locator('.jhtv-card').first().evaluate(n=>n.getBoundingClientRect().width>=80));
        await home.locator('.jhtv-card img.jhtv-image-ready').first().waitFor();
        assert.ok(requests.some(r=>r[1].includes('/images/primary')));
        await home.getByRole('button',{name:'Personnaliser l’accueil'}).click();
        await page.getByRole('button',{name:'Fond d’écran dynamique'}).click();
        await page.getByRole('button',{name:'Enregistrer'}).click();
        await page.locator('.jhtv-home-solid .jhtv-shelf').waitFor();
        assert.equal(await home.evaluate(n=>getComputedStyle(n).backgroundColor),'rgb(36, 36, 36)');
        await page.reload();
        await page.locator('.jhtv-home-solid .jhtv-shelf').waitFor();
        // Onglets mobiles : barre basse, panneau Médiathèques, navigation vers une bibliothèque.
        assert.ok(await page.evaluate(()=>document.body.classList.contains('jellyh-tabs')), 'classe jellyh-tabs absente');
                        assert.equal(await page.locator('.jhtv-tabs button').count(), 3);
        assert.equal(await page.locator('.jhtv-menu .jhtv-link:not([aria-haspopup])').evaluateAll(ns=>ns.filter(n=>n.getClientRects().length).length), 0, 'liens bibliothèques encore visibles dans le menu haut');
        assert.equal((await page.locator('.jhtv-tabs button[aria-current="page"]').textContent()).trim(), 'Accueil');
        if (process.env.JELLYH_SHOTS) await page.screenshot({path:process.env.JELLYH_SHOTS+'-home.png'});
        await page.locator('.jhtv-tabs button', {hasText:'Médiathèques'}).click();
        const views = page.locator('.jhtv-views-grid button');
        assert.ok(await page.locator('.jhtv-viewtile-img').count() >= 2, 'tuiles de bibliothèques non illustrées');
        const gridTxt = await views.evaluateAll(els => els.map(e => (e.textContent || '').trim() || e.getAttribute('aria-label') || '')); assert.deepEqual(gridTxt.map(t=>t.trim()), ['Films','Séries','Favoris']);
        if (process.env.JELLYH_SHOTS) await page.screenshot({path:process.env.JELLYH_SHOTS+'-views.png'});
        await page.getByRole('button',{name:'Films',exact:true}).click();
        await page.locator('.jhtv-library').waitFor();
        assert.ok((await page.evaluate(()=>location.hash)).includes('/movies'), 'navigation vers la bibliothèque Films');
        assert.ok(await page.locator('.jhtv-views').evaluate(n=>n.hidden), 'panneau refermé après choix');
        await page.waitForFunction(()=>document.querySelector('.jhtv-tabs button[aria-current="page"]')?.textContent.trim()==='Médiathèques', null, {timeout:8000});
        await page.locator('.jhtv-tabs button', {hasText:'Accueil'}).click();
        await page.waitForFunction(()=>location.hash==='#/home');
        await page.locator('.jhtv-home .jhtv-shelf:visible').first().waitFor({timeout:10000});
        await home.getByRole('button',{name:'Ouvrir : Film supprime'}).first().click();
        await page.locator('.jhtv-details .jhtv-title').filter({hasText:'Titre indisponible'}).waitFor();
        await page.locator('.jhtv-details .jhtv-back').click();
        await page.locator('.jhtv-home .jhtv-shelf:visible').first().waitFor({timeout:10000});
        await home.getByRole('button',{name:`Ouvrir : ${item.Name}`}).first().click();
        await page.locator('.jhtv-details .jhtv-title').filter({hasText:item.Name}).waitFor();
        const cast = page.locator('.jhtv-details .jhtv-cast');
        await cast.locator('.jhtv-actor').first().waitFor();
        assert.equal(await cast.locator('.jhtv-actor').count(), 2, 'seuls les acteurs doivent apparaître');
        assert.ok(await cast.locator('.jhtv-actor').first().evaluate(n => /Ada Actrice/.test(n.textContent) && /L’héroïne/.test(n.textContent) && n.querySelector('img.jhtv-face img, .jhtv-face img')));
        assert.ok(await cast.getByText('Ben SansPhoto').evaluate(n => !!n.closest('.jhtv-actor').querySelector('.jhtv-face-initials')), 'pas d’initiales pour l’acteur sans photo');
        assert.ok(await cast.locator('.jhtv-actor img').first().evaluate(img => img.complete && img.naturalWidth > 0), 'photo acteur non chargée');
        assert.ok(!(await page.locator('.jhtv-details').innerText()).includes('Claude Cameraman'), 'le réalisateur ne doit pas être listé comme acteur');
        console.log('Android : connexion réelle à un serveur HTTP de test, accueil tactile, réglage persistant et fiche : OK');
        if (film) {
            await page.locator('.jhtv-details .jhtv-btn-play').click();
            await page.waitForFunction(()=>[...document.querySelectorAll('video')].some(v=>v.currentTime>0.5 && v.videoWidth>0),{},{timeout:20000});
            console.log('Android : lecture H.264 vérifiée sur l’émulateur.');
        }
        // Série → saisons → épisodes → fiche d’épisode (même code que la TV, validé au clavier comme la télécommande).
        // Onglet Téléchargements : téléchargement direct d'un film autorisé, liste puis suppression.
        await page.evaluate(()=>{window.__dlEv=[];const o=window.jellyhDlEvent;window.jellyhDlEvent=e=>{window.__dlEv.push(e);if(o)o(e);};});
        const dlBtn = page.locator('.jhtv-details .jhtv-btn', {hasText:'Télécharger'});
        await dlBtn.waitFor({timeout:8000});
        await dlBtn.click();
        await page.waitForFunction(()=>window.__dlEv.some(e=>e.type==='dl'&&e.state==='done'), null, {timeout:20000});
        await page.locator('.jhtv-tabs button', {hasText:'Téléchargements'}).click();
        await page.locator('.jhtv-dl-row', {hasText:item.Name}).waitFor({timeout:8000});
        assert.ok(await page.locator('.jhtv-dl-head').textContent().then(t=>t.includes('Dossier')));
        if (process.env.JELLYH_SHOTS) await page.screenshot({path:process.env.JELLYH_SHOTS+'-dl.png'});
        await page.locator('.jhtv-dl-row button', {hasText:'Supprimer'}).first().click();
        await page.waitForFunction(()=>!document.querySelector('.jhtv-dl-row'), null, {timeout:8000});
        await page.locator('.jhtv-tabs button', {hasText:'Accueil'}).click();
        await page.waitForFunction(()=>location.hash==='#/home');
        await page.goto('http://appassets.androidplatform.net/www/index.html#/home');
        const home2 = page.locator('.jhtv-home');
        await home2.locator('.jhtv-title').filter({hasText:'Film de validation'}).waitFor();
        await home2.getByRole('button',{name:'Ouvrir : Ma série'}).first().click();
        await page.locator('.jhtv-details .jhtv-card').filter({hasText:'Saison 1'}).waitFor();
        assert.equal(await page.locator('.jhtv-details:visible .jhtv-playstate').innerText(), 'Vu', 'une série dont tous les épisodes sont vus doit être marquée vue');
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Enter');
        await page.waitForURL(/details\?id=season-1/);
        await page.locator('.jhtv-details .jhtv-episode').filter({hasText:'Épisode pilote'}).waitFor();
        const seasonHero = await page.locator('.jhtv-details:visible .jhtv-hero').evaluate(e => e.getBoundingClientRect().height / innerHeight);
        assert.ok(seasonHero <= 0.35, `bandeau de saison trop haut : ${(seasonHero*100).toFixed(0)}%`);
        assert.ok(await page.locator('.jhtv-details:visible .jhtv-episode').first().evaluate(e => e.getBoundingClientRect().top < innerHeight * 0.75), 'les épisodes sont rejetés trop bas');
        assert.equal(await page.locator('.jhtv-details:visible .jhtv-playstate').innerText(), 'Non vu', 'une saison avec un épisode non vu doit être marquée non vue');
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Enter');
        await page.waitForURL(/details\?id=ep-1/);
        const det = page.locator('.jhtv-details:visible');
        await det.locator('.jhtv-title:visible').filter({hasText:'Ma série'}).waitFor();
        // Tirer sur la fiche d’un épisode doit relancer l’analyse de cet élément puis recharger la fiche.
        const epFetches = requests.filter(r=>r[1].endsWith('/items/ep-1')).length;
        await page.evaluate(()=>{
            const wrap=document.querySelector('.jhtv-details .jhtv-gridwrap');
            const mk=(type,y)=>wrap.dispatchEvent(new TouchEvent(type,{
                touches:type==='touchend'?[]:[new Touch({identifier:8,target:wrap,clientX:200,clientY:y})],
                changedTouches:[new Touch({identifier:8,target:wrap,clientX:200,clientY:y})],
                bubbles:true,cancelable:true}));
            mk('touchstart',300); mk('touchmove',330); mk('touchmove',360); mk('touchmove',392); mk('touchend',392);
        });
        const t1=Date.now();
        while (!scans.some(s=>s.includes('/items/ep-1/refresh')) && Date.now()-t1 < 40000) await new Promise(r=>setTimeout(r,250));
        assert.ok(scans.some(s=>s.includes('/items/ep-1/refresh')), 'le tiré sur la fiche épisode n’a pas demandé le scan de cet épisode');
        const epScan = scans.find(s=>s.includes('/items/ep-1/refresh')) || '';
        assert.ok(epScan.includes('metadatarefreshmode=default') && epScan.includes('imagerefreshmode=default'), `le scan de l’épisode ne demande pas la détection des fichiers nouveaux/modifiés : ${epScan}`);
        assert.ok(epScan.includes('recursive=false'), `un fichier ne doit pas être rescanné récursivement : ${epScan}`);
        const t2=Date.now();
        while (requests.filter(r=>r[1].endsWith('/items/ep-1')).length <= epFetches && Date.now()-t2 < 40000) await new Promise(r=>setTimeout(r,250));
        await page.waitForFunction(()=>!!document.querySelector('.jhtv-details .jhtv-playstate'), null, {timeout:40000});
        assert.match(await det.locator('.jhtv-meta:visible').first().innerText(), /S01E01 — Épisode pilote/);
        assert.equal(await det.locator('.jhtv-synopsis:visible').first().innerText(), 'Résumé de l’épisode.');
        assert.equal(await det.locator('.jhtv-playstate:visible').innerText(), 'Non vu');
        assert.equal(await det.locator('.jhtv-btn-play:visible').innerText(), 'Lire');
        assert.ok(await det.locator('.jhtv-cast .jhtv-actor:visible').filter({hasText:'Ada Actrice'}).count());
        // Bascule lu/non lu à la télécommande : flèche droite depuis Lecture, puis Entrée sur le badge.
        // Le badge est reconstruit après chaque bascule (relecture serveur) : on compte les clics en
        // capture sur document.body, seul nœud stable, pour vérifier « un clic par appui ».
        await page.evaluate(()=>{window.__psClicks=0;document.body.addEventListener('click',e=>{if(e.target.closest('.jhtv-playstate'))window.__psClicks++;},true);});
        // Bascule clavier (télécommande) : flèche droite depuis Lecture puis Entrée.
        await page.keyboard.press('ArrowRight');
        await page.keyboard.press('Enter');
        await det.locator('.jhtv-playstate:visible').filter({hasText:'Vu'}).waitFor();
        assert.ok(requests.some(r=>r[0]==='POST'&&r[1].endsWith('/playeditems/ep-1')), 'marquer vu n’a pas appelé le serveur');
        assert.equal(await page.evaluate(()=>window.__psClicks), 1, 'deux clics pour une touche Entrée');
        // Seconde bascule au toucher (chemin mobile), le focus clavier étant repris par le conteneur de vues après rechargement.
        await page.waitForTimeout(450);
        await det.locator('.jhtv-playstate:visible').click();
        await det.locator('.jhtv-playstate:visible').filter({hasText:'Non vu'}).waitFor();
        assert.ok(requests.some(r=>r[0]==='DELETE'&&r[1].endsWith('/playeditems/ep-1')), 'marquer non vu n’a pas appelé le serveur');
        assert.equal(await page.evaluate(()=>window.__psClicks), 2, 'deux clics pour un toucher');
        // Le badge doit refléter la valeur du serveur au rechargement.
        episode.UserData.Played = true;
        await page.reload({waitUntil:'domcontentloaded'});
        await page.locator('.jhtv-details:visible .jhtv-playstate').filter({hasText:'Vu'}).waitFor();
        episode.UserData.Played = false;
        console.log('TV/Android : saison → liste d’épisodes, épisode → fiche (résumé, état lu, bouton lecture, crédits) : OK');
        // Tirer sur la fiche d’une série doit scanner la série entière (récursif) : nouveaux épisodes, modifications.
        await page.goto('http://appassets.androidplatform.net/www/index.html#/details?id=series-1');
        await page.locator('.jhtv-details:visible .jhtv-card').filter({hasText:'Saison 1'}).waitFor();
        const scansBefore = scans.length;
        const serFetches = requests.filter(r=>r[1].endsWith('/items/series-1')).length;
        await page.evaluate(()=>{
            const wrap=document.querySelector('.jhtv-details .jhtv-gridwrap');
            const mk=(type,y)=>wrap.dispatchEvent(new TouchEvent(type,{
                touches:type==='touchend'?[]:[new Touch({identifier:9,target:wrap,clientX:200,clientY:y})],
                changedTouches:[new Touch({identifier:9,target:wrap,clientX:200,clientY:y})],
                bubbles:true,cancelable:true}));
            mk('touchstart',300); mk('touchmove',330); mk('touchmove',360); mk('touchmove',392); mk('touchend',392);
        });
        const t3=Date.now();
        while (!scans.slice(scansBefore).some(s=>s.includes('/items/series-1/refresh')) && Date.now()-t3 < 40000) await new Promise(r=>setTimeout(r,250));
        const seriesScan = scans.slice(scansBefore).find(s=>s.includes('/items/series-1/refresh')) || '';
        assert.ok(seriesScan.includes('recursive=true') && seriesScan.includes('metadatarefreshmode=default'), `le tiré sur la fiche série n’a pas lancé de scan récursif : ${seriesScan}`);
        // Attendre la fin du rechargement déclenché par le geste (1 fetch du getItem de scan + 1 du rechargement) avant de naviguer.
        const t3b=Date.now();
        while (requests.filter(r=>r[1].endsWith('/items/series-1')).length < serFetches+2 && Date.now()-t3b < 40000) await new Promise(r=>setTimeout(r,250));
        await page.locator('.jhtv-details:visible .jhtv-card').filter({hasText:'Saison 1'}).waitFor();
        // Le rechargement du geste précédent peut être encore en vol : attendre le calme réseau.
        await new Promise(r=>setTimeout(r,1800));
        // Tirer sur une médiathèque doit scanner cette médiathèque uniquement.
        await page.goto('http://appassets.androidplatform.net/www/index.html#/movies?topParentId=lib0');
        await page.locator('.jhtv-library').waitFor();
        await page.locator('.jhtv-library .jhtv-card').first().waitFor();
        const scansBefore2 = scans.length;
        // Le tir part du haut de la grille : on remet le défilement à zéro, comme un doigt posé en haut.
        await page.evaluate(()=>{ document.querySelector('.jhtv-library .jhtv-gridwrap').scrollTop = 0; });
        await page.evaluate(()=>{
            const wrap=document.querySelector('.jhtv-library .jhtv-gridwrap');
            const mk=(type,y)=>wrap.dispatchEvent(new TouchEvent(type,{
                touches:type==='touchend'?[]:[new Touch({identifier:10,target:wrap,clientX:200,clientY:y})],
                changedTouches:[new Touch({identifier:10,target:wrap,clientX:200,clientY:y})],
                bubbles:true,cancelable:true}));
            mk('touchstart',300); mk('touchmove',330); mk('touchmove',360); mk('touchmove',392); mk('touchend',392);
        });
        const t4=Date.now();
        while (!scans.slice(scansBefore2).some(s=>s.includes('/items/lib0/refresh')) && Date.now()-t4 < 40000) await new Promise(r=>setTimeout(r,250));
        const libScan = scans.slice(scansBefore2).find(s=>s.includes('/items/lib0/refresh')) || '';
        assert.ok(libScan.includes('metadatarefreshmode=default') && libScan.includes('recursive=true'), `le tiré sur la médiathèque n’a pas lancé le scan : ${libScan}`);
        // Le geste déclenche un rechargement complet : attendre la fin du redémarrage avant les assertions.
        { let last=requests.length, quiet=0; const t=Date.now(); while (quiet < 1500 && Date.now()-t < 30000) { await new Promise(r=>setTimeout(r,250)); if (requests.length===last) quiet+=250; else { quiet=0; last=requests.length; } } }
        // Pagination (bundle TV 0.4.16) : pages de 48, boutons accessibles au doigt.
        const lib = page.locator('.jhtv-library:visible');
        const cards = lib.locator('.jhtv-grid .jhtv-card');
        await cards.first().waitFor();
        assert.ok(await lib.locator('.jhtv-gridwrap').evaluate(n => n.scrollTop < 2), 'la grille ne doit pas se défiler toute seule au chargement');
        assert.equal(await cards.count(), 48, 'la première page doit contenir 48 cartes');
        assert.match(await lib.locator('.jhtv-pagestatus').textContent(), /1–48 sur 60/);
        assert.ok(libQueries.length && libQueries.every(x=>x.includes('limit=48')), `toutes les requêtes catalogue doivent demander 48 titres : ${libQueries.join(' | ')}`);
        await lib.getByRole('button', { name:'Page suivante' }).click();
        await cards.first().filter({ hasText:'Titre 49' }).waitFor();
        assert.equal(await cards.count(), 12, 'la deuxième page doit contenir les 12 titres restants');
        assert.equal(await lib.getByRole('button', { name:'Page suivante' }).isVisible(), false, 'pas de page suivante après la dernière');
        await lib.getByRole('button', { name:'Page précédente' }).click();
        await cards.first().filter({ hasText:'Titre 01' }).waitFor();
        console.log('Android : médiathèque paginée (48 + 12, boutons de page, retour page 1) : OK');
        console.log('Android : tiré-à-rafrachir = scan serveur (nouveaux fichiers + modifications) accueil, médiathèque, série, épisode : OK');
    } catch(e) {
        if (page && !page.isClosed()) { try { console.error(page.url(), (await page.locator('body').innerText({timeout:1500})).slice(0,1000)); } catch {} }
        console.error(requests.slice(-30));
        throw e;
    } finally {
        if (browser) await browser.close();
        api.closeAllConnections();
        await new Promise(r=>api.close(r));
    }
})().catch(err=>{console.error(err);process.exitCode=1;});
