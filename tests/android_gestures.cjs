// Reproduit deux gestes Android : dérouler la rangée de menus et appuyer sur Retour.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const http = require('node:http');
const os = require('node:os');
const { execFileSync } = require('node:child_process');

(async () => {
    const lan = Object.values(os.networkInterfaces()).flat().find(x => x && x.family === 'IPv4' && !x.internal).address;
    const sid = '95e2633f1fa7491883ef3811271bf357';
    const uid = 'c0d3d5ac52914241b3eeacf46e38e262';
    const lib = id => ({ Id:id, Type:'Collection', CollectionType:'movies', MediaType:'Video', Name:'Biblio ' + id, ServerId:sid, ImageTags:{Primary:'x'} });
    const user = { Id:uid, Name:'Test JellyH', ServerId:sid, Policy:{IsAdministrator:false,EnableMediaPlayback:true}, Configuration:{GroupedFolders:[],LatestItemsExcludes:[],MyMediaExcludes:[]} };
    const api = http.createServer((req,res) => {
        const p = req.url.split('?',1)[0].toLowerCase();
        res.setHeader('Access-Control-Allow-Origin','*');
        res.setHeader('Access-Control-Allow-Methods','GET,POST,OPTIONS');
        res.setHeader('Access-Control-Allow-Headers',req.headers['access-control-request-headers']||'*');
        res.setHeader('Access-Control-Allow-Private-Network','true');
        if (req.method==='OPTIONS') {res.writeHead(204);return res.end();}
        let data = {};
        if (p.endsWith('/system/info') || p.endsWith('/system/info/public')) data={Id:sid,ServerName:'JellyH Test',ProductName:'Jellyfin Server',Version:'12.4.0',StartupWizardCompleted:true};
        else if (p.endsWith('/users/public')) data=[];
        else if (p.endsWith('/users/authenticatebyname')) data={User:user,AccessToken:'FIXTURE_ONLY',ServerId:sid,SessionInfo:{Id:'fixture'}};
        else if (p.endsWith('/users/me') || p.endsWith(`/users/${uid}`)) data=user;
        else if (p.endsWith('/items/latest')) data=[...Array(8)].map((_,i)=>({Id:'g'+i,Type:'Movie',MediaType:'Video',Name:'Film g'+i,ServerId:sid,ImageTags:{Primary:'x'},UserData:{Played:false,IsFavorite:false}}));
        else if (/\/(views|userviews)$/.test(p)) data={Items:Array.from({length:10},(_,i)=>lib('lib'+i)),TotalRecordCount:10};
        else if (/\/(nextup|resume|items|similar|collections)$/.test(p)) data={Items:[],TotalRecordCount:0};
        else if (p.includes('displaypreferences')) data={Id:'usersettings',CustomPrefs:{}};
        res.writeHead(200,{'Content-Type':'application/json'}); res.end(JSON.stringify(data));
    });
    await new Promise((ok,fail)=>{api.once('error',fail);api.listen(0,lan,ok);});
    const base=`http://${lan}:${api.address().port}`;
    const adb = args => execFileSync('/opt/android-sdk/platform-tools/adb',['-s',process.env.JELLYH_EMULATOR || 'emulator-5564','shell',...args],{encoding:'utf8'});
    let browser, page;
    try {
        browser=await chromium.connectOverCDP(process.env.JELLYH_CDP||'http://127.0.0.1:18805',{noDefaults:true});
        page=browser.contexts()[0].pages()[0];
        page.setDefaultTimeout(20000);
        await page.goto('http://appassets.androidplatform.net/www/index.html', {waitUntil:'domcontentloaded'});
        await page.locator('a[href="#/addserver"]').click();
        await page.locator('#txtServerHost').fill(base);
        await page.locator('form button[type=submit]').first().click();
        await page.locator('#txtManualName').fill('Test JellyH');
        await page.locator('#txtManualPassword').fill('fixture');
        await page.locator('form:has(input[type=password]) button[type=submit]').first().click();
        const track = page.locator('.jhtv-home .jhtv-track').first();
        await track.locator('.jhtv-card').first().waitFor();
        await page.locator('.jhtv-tabs button', {hasText:'Médiathèques'}).waitFor();

        const cdp = await page.context().newCDPSession(page);
        const sendTouch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', {
            type, touchPoints:type==='touchEnd' ? [] : [{ x, y, id:0 }]
        });

        const mode = process.argv[2] || 'all';
        if (mode!=='back') {
            const home = page.url();
            await track.evaluate(el=>{el.scrollLeft=0;});
            // Un vrai MotionEvent Android (pas un déplacement de souris CDP).
            const density = await page.evaluate(()=>devicePixelRatio);
            const inset = adb(['dumpsys','window','displays']).match(/type=statusBars frame=\[0,0\]\[\d+,(\d+)\] visible=true/);
            assert.ok(inset,'barre d’état Android introuvable');
            // Login may still be closing the keyboard; use the settled viewport, not its first layout.
            await page.waitForTimeout(950);
            await page.waitForFunction(()=>{
                const r=document.querySelector('.jhtv-home .jhtv-track').getBoundingClientRect();
                return document.elementFromPoint(r.right-36,r.top+r.height/2)?.closest('.jhtv-track');
            });
            const box = await track.boundingBox();
            const y = box.y + box.height/2;
            const screenY = Math.round(y*density + Number(inset[1]));
            const screenX = x=>String(Math.round(x*density));
            // Sonde : la première injection tactile suivant un démarrage à froid peut se perdre ; on attend que le WebView réponde.
            for (let probe=0; probe<5; probe++) {
                await page.evaluate(()=>{window.__jellyhProbe=[];window.addEventListener('pointerdown',e=>window.__jellyhProbe.push(1),{once:true});});
                adb(['input','tap','60','250']); // zone hero neutre, jamais un lien
                await page.waitForTimeout(500);
                if (await page.evaluate(()=>window.__jellyhProbe.length)) break;
                if (probe===4) assert.fail('l’injection tactile n’atteint pas le WebView');
            }
            await track.evaluate(el=>{el.scrollLeft=0;});
            let swiped=false;
            for (let attempt=0; attempt<4 && !swiped; attempt++) {
                await page.evaluate(()=>{window.__jellyhTouchTest=[];for (const k of ['pointerdown','scroll']) window.addEventListener(k,e=>window.__jellyhTouchTest.push([k,e.target.className]),true);});
                adb(['input','swipe',screenX(box.x+box.width-60),String(screenY),screenX(box.x+36),String(screenY),'450']);
                try { await page.waitForFunction(()=>document.querySelector('.jhtv-home .jhtv-track')?.scrollLeft>40,null,{timeout:2500}); swiped=true; }
                catch { await page.waitForTimeout(600); }
            }
            if (!swiped) {
                const state = await track.evaluate(n=>({ offset:n.scrollLeft, onTop:!!document.elementFromPoint(n.clientWidth/2,n.getBoundingClientRect().top+8)?.closest('.jhtv-track') }));
                const events=await page.evaluate(()=>window.__jellyhTouchTest);
                assert.fail(`le geste Android n’a pas déroulé le menu : ${JSON.stringify({state,box,screenY,density,events})}`);
            }
            assert.equal(page.url(),home,'le défilement a ouvert une médiathèque');
            // Rejoue sur le lien le clic tardif que certains gestes remontent au WebView.
            for (const end of ['pointerup','pointercancel']) {
                const blocked = await track.locator('.jhtv-card').first().evaluate((link,end)=>{
                    const input = (type,x,y) => new PointerEvent(type,{bubbles:true,cancelable:true,pointerType:'touch',pointerId:6,isPrimary:true,clientX:x,clientY:y,detail:type==='click'?1:0});
                    link.dispatchEvent(input('pointerdown',30,20));
                    link.dispatchEvent(input('pointermove',44,30));
                    link.dispatchEvent(input(end,44,30));
                    return !link.dispatchEvent(input('click',44,30));
                },end);
                assert.equal(blocked,true,`clic tactile après ${end} non filtré`);
            }
            assert.equal(page.url(),home);
            console.log('Défilement tactile réel et clics résiduels filtrés : OK');
        }
        if (mode!=='scroll') {
            await page.evaluate(()=>{ [...document.querySelectorAll('.jhtv-tabs button')].find(b=>b.textContent==='Médiathèques').click(); });
            const card = page.locator('.jhtv-views-grid button', {hasText:'Biblio lib0'});
            await card.waitFor();
            await card.click();
            await page.waitForURL(/[#/](movies|list|tv)\?/);
            console.log('Ouverture par toucher :',new URL(page.url()).hash);
            // Simule une restauration sur la médiathèque sans entrée Accueil exploitable.
            await cdp.send('Page.resetNavigationHistory');
            assert.equal((await cdp.send('Page.getNavigationHistory')).currentIndex,0);
            adb(['input','keyevent','4']);
            await page.waitForURL(/#\/home$/,{timeout:10000});
            await page.locator('.jhtv-tabs button').first().waitFor();
            assert.match(adb(['dumpsys','activity','activities']),/topResumedActivity=.*app\.jellyh\.android/);
            console.log('Retour Android à l’accueil, même sans historique WebView : OK');
        }
    } catch(e) {
        if (page && !page.isClosed()) console.error('URL au moment de l’échec:', page.url());
        throw e;
    } finally {
        if (browser) await browser.close();
        api.closeAllConnections();
        await new Promise(r=>api.close(r));
    }
})().catch(err=>{console.error(String(err.message||err));process.exitCode=1;});
