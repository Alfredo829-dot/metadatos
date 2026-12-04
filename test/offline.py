import asyncio, os, json
from playwright.async_api import async_playwright
S='/workspace/metadatos/test/samples/'; BASE=os.environ.get('BASE','http://127.0.0.1:8766/')
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/opt/google/chrome-157/chrome',args=['--no-sandbox'])
        ctx=await b.new_context(viewport={'width':360,'height':740},device_scale_factor=2,is_mobile=True,has_touch=True); pg=await ctx.new_page(); errs=[]
        pg.on('pageerror',lambda e: errs.append(str(e)))
        await pg.goto(BASE+'index.html'); await pg.evaluate('navigator.serviceWorker.ready.then(()=>1)'); await pg.wait_for_timeout(6000)
        print('cache entries',await pg.evaluate('caches.keys().then(async k=>{const c=await caches.open(k[0]);return (await c.keys()).length})'))
        await ctx.set_offline(True); await pg.reload(); await pg.wait_for_timeout(1500)
        print('offline title:',await pg.title())
        for f in ['foto.jpg','video.mp4','doc.pdf','musica.mp3','informe.docx']:
            await pg.set_input_files('#file',S+f); await pg.wait_for_function('!document.querySelector("#results .spin") && document.querySelectorAll("#results .card").length>0',timeout=60000); await pg.wait_for_timeout(500)
            print('OFFLINE',f,await pg.evaluate('({rows:__last.groups.reduce((a,g)=>a+g.rows.length,0),notes:__last.notes,gps:!!__last.gps})'))
            await pg.click('#clear')
        print('ERRS',errs); await b.close()
asyncio.run(main())
