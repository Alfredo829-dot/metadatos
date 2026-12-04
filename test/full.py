import asyncio, json, os, subprocess
from playwright.async_api import async_playwright
S='/workspace/metadatos/test/samples/'; SH='/workspace/metadatos/shots/'; os.makedirs(SH,exist_ok=True)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/opt/google/chrome-157/chrome',args=['--no-sandbox'])
        ctx=await b.new_context(viewport={'width':360,'height':740},device_scale_factor=2,is_mobile=True,has_touch=True,accept_downloads=True)
        await ctx.grant_permissions(['clipboard-read','clipboard-write'])
        pg=await ctx.new_page(); errs=[]; reqfail=[]
        pg.on('pageerror',lambda e: errs.append('pageerror '+str(e)))
        pg.on('console',lambda m: errs.append('console.error '+m.text) if m.type=='error' else None)
        pg.on('requestfailed',lambda r: reqfail.append(r.url[:90]+' '+str(r.failure)))
        await pg.goto(os.environ.get('BASE','http://127.0.0.1:8766/')+'index.html'); await pg.wait_for_timeout(500)
        async def overflow(tag):
            r=await pg.evaluate('()=>({sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth,bw:document.body.scrollWidth})'); print('overflow',tag,r,'OK' if r['sw']<=r['cw'] else 'HORIZONTAL SCROLL!')
        await overflow('inicio'); await pg.screenshot(path=SH+'01-inicio-360.png')
        files=['foto.jpg','foto.png','foto.webp','foto.heic','foto.tif','falso.jpg','musica.mp3','musica.flac','musica.wav','video.mp4','video.webm','doc.pdf','informe.docx','pack.zip','texto.txt']
        await pg.set_input_files('#file',[S+f for f in files])
        await pg.wait_for_function('document.querySelectorAll("#results .card").length>=%d && !document.querySelector("#results .spin")'%len(files),timeout=120000)
        await pg.wait_for_timeout(2500)
        res=await pg.evaluate('''()=>S.entries.map(E=>({n:E.name,type:E.sniff.label,mismatch:E.mismatch,lvl:E.level,gps:E.gps&&[+E.gps.lat.toFixed(5),+E.gps.lon.toFixed(5)],groups:E.groups.length,rows:E.groups.reduce((a,g)=>a+g.rows.length,0),notes:E.notes,thumb:!!E.thumb,cover:!!E.cover,frame:!!E.frame,dims:E.dims}))''')
        for r in res[::-1]: print(json.dumps(r,ensure_ascii=False))
        await overflow('resultados')
        await pg.screenshot(path=SH+'02-resultados-360.png',full_page=False)
        # tarjeta JPEG con mapa
        await pg.evaluate('document.querySelector("#c-'+ (await pg.evaluate('S.entries.find(e=>e.name=="foto.jpg").id')) +'").scrollIntoView()'); await pg.wait_for_timeout(1500)
        await pg.screenshot(path=SH+'03-foto-gps-mapa-360.png')
        print('map tiles loaded:',await pg.evaluate('document.querySelectorAll(".leaflet-tile-loaded").length'),'markers:',await pg.evaluate('document.querySelectorAll(".leaflet-marker-icon").length'))
        # busqueda
        await pg.fill('#q','serial'); await pg.wait_for_timeout(300); print('search "serial" visible rows:',await pg.evaluate('[...document.querySelectorAll("#results .row:not(.hide)")].map(r=>r.dataset.q.slice(0,40))'))
        await pg.screenshot(path=SH+'04-busqueda-360.png'); await pg.fill('#q','')
        # comparar
        ids=await pg.evaluate('S.entries.filter(e=>e.name=="foto.jpg"||e.name=="foto.png").map(e=>e.id)')
        for i in ids: await pg.check('#c-%s > .cbody > .btnrow input'%i)
        await pg.click('#cmpbtn'); await pg.wait_for_timeout(400); await pg.screenshot(path=SH+'05-comparar-360.png'); print('compare rows:',await pg.evaluate('document.querySelectorAll("#sheetbody .cmp").length')); await pg.click('#sheetclose')
        # export
        for k in ['json','csv','txt']:
            async with pg.expect_download() as d: await pg.click('[data-exp=%s]'%k)
            dl=await d.value; path='/workspace/metadatos/test/out/export.'+k; await dl.save_as(path); print('export',k,os.path.getsize(path),'bytes')
        # URL (CORS)
        await pg.evaluate('document.querySelector("#urlin").closest("details").open=true')
        await pg.fill('#urlin','https://raw.githubusercontent.com/ianare/exif-samples/master/jpg/gps/DSCN0010.jpg'); await pg.click('#urlgo'); await pg.wait_for_timeout(5000); print('url remota CORS:',await pg.inner_text('#urlmsg'),'| gps:',await pg.evaluate('window.__last.name+" "+JSON.stringify(window.__last.gps)'))
        await pg.fill('#urlin',''+os.environ.get('BASE','http://127.0.0.1:8766/')+'test/samples/foto.jpg'); await pg.click('#urlgo'); await pg.wait_for_timeout(2500); print('url local:',await pg.inner_text('#urlmsg'))
        await pg.fill('#urlin','https://example.com/nada.jpg'); await pg.click('#urlgo'); await pg.wait_for_timeout(3000); print('url sin CORS:',(await pg.inner_text('#urlmsg'))[:140])
        # correo
        await pg.click('[data-tab=mail]'); await pg.set_input_files('#emlfile','/workspace/metadatos/test/sample.eml'); await pg.wait_for_selector('#mailres .card',timeout=20000); await pg.wait_for_timeout(2500)
        m=await pg.evaluate('()=>({lvl:__mail.level,flags:__mail.flags.map(f=>f.lvl+": "+f.txt),auth:[__mail.auth.spf,__mail.auth.dkim,__mail.auth.dmarc],hops:__mail.hops.map(h=>[h.n,h.from,h.by,h.delay,h.pubIp]),origin:__mail.origin,atts:__mail.atts.map(a=>[a.name,a.bytes.length]),links:__mail.links.map(l=>[l.href,l.bad])})')
        print(json.dumps(m,ensure_ascii=False,indent=1))
        await pg.screenshot(path=SH+'06-correo-analisis-360.png'); await overflow('correo')
        await pg.click('#mailres .btn:has-text("Ubicar")'); await pg.wait_for_timeout(3000); print('geoip (IP doc-range 198.51.100.23, esperado fallar):',await pg.inner_text('#mailres .addr')); print('geoip 8.8.8.8:',await pg.evaluate('EM.geoIp("8.8.8.8").then(g=>JSON.stringify(g)).catch(e=>"ERR "+e.message)'))
        await pg.evaluate('document.querySelector("#mailres .card").scrollIntoView()'); await pg.mouse.wheel(0,900); await pg.wait_for_timeout(400); await pg.screenshot(path=SH+'07-correo-saltos-360.png')
        await pg.click('#emlsample'); await pg.wait_for_selector('#mailres .card',timeout=10000); await pg.wait_for_timeout(1000); print('sample inline level:',await pg.evaluate('__mail.level'))
        # mis correos
        await pg.fill('#mine','beau@dentedreality.com.au\ntest@example.com\nnoexiste-zz9@mailinator.com\nmal-correo'); await pg.click('#minego'); await pg.wait_for_function('document.querySelectorAll("#mineres .card").length==4 && !document.querySelector("#mineres .spin")',timeout=60000); await pg.wait_for_timeout(1500)
        mr=await pg.evaluate('()=>MINE.res.map(r=>({email:r.email,valid:r.valid,mx:r.mx&&r.mx.slice(0,2),spf:r.spf&&r.spf.slice(0,50),dmarc:r.dmarc&&r.dmarc.slice(0,40),disp:r.disposable,gravatar:r.gravatar&&r.gravatar.has}))')
        for r in mr: print(json.dumps(r,ensure_ascii=False))
        pg.on('dialog',lambda d: asyncio.ensure_future(d.accept()))
        await pg.click('#minebreach'); await pg.wait_for_timeout(5000)
        print('breach:',await pg.evaluate('MINE.res.map(r=>[r.email,r.breach&&(r.breach.error||r.breach.found+":"+r.breach.names.length)])'))
        await pg.evaluate('document.querySelector("#mineres").scrollIntoView()'); await pg.screenshot(path=SH+'08-mis-correos-360.png'); await overflow('mis correos')
        # dispositivos
        await pg.click('[data-tab=dev]'); await pg.wait_for_timeout(1500); await pg.click('#devip'); await pg.wait_for_timeout(4000)
        dv=await pg.evaluate('()=>__dev.map(g=>[g.title,g.rows.length])'); print('dev groups',dv)
        print('dev ip group:',await pg.evaluate('JSON.stringify((__dev.find(g=>g.id=="ip")||{}).rows||null).slice(0,300)'))
        await pg.screenshot(path=SH+'09-aparatos-360.png',full_page=False); await overflow('aparatos')
        await pg.evaluate('document.querySelector("#devres").scrollIntoView()'); await pg.wait_for_timeout(300); await pg.screenshot(path=SH+'10-este-dispositivo-360.png')
        # cara
        await pg.click('[data-tab=face]'); await pg.set_input_files('#facefile',S+'foto.jpg'); await pg.wait_for_selector('#faceui:not([hidden])'); await pg.wait_for_timeout(1500)
        await pg.click('#facecrop'); await pg.wait_for_timeout(800); print('face blob size',await pg.evaluate('FACE.blob&&FACE.blob.size'),'FaceDetector in browser:',await pg.evaluate('"FaceDetector" in window'))
        await pg.screenshot(path=SH+'11-tu-cara-360.png'); await overflow('cara')
        print('ERRS',errs); print('REQFAIL',reqfail[:10])
        # estado SW
        await pg.wait_for_timeout(1500); print('SW:',await pg.evaluate('navigator.serviceWorker.getRegistration().then(r=>r&&r.active&&r.active.state)'),'cached:',await pg.evaluate('caches.keys().then(async k=>{const c=await caches.open(k[0]);return (await c.keys()).length})'))
        await b.close()
asyncio.run(main())
