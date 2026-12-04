import asyncio, os
from playwright.async_api import async_playwright
S='/workspace/metadatos/test/samples/'; BASE=os.environ.get('BASE','https://alfredo829-dot.github.io/metadatos/'); SH='/workspace/metadatos/shots/'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/opt/google/chrome-157/chrome',args=['--no-sandbox'])
        ctx=await b.new_context(viewport={'width':360,'height':740},device_scale_factor=2,is_mobile=True,has_touch=True); pg=await ctx.new_page(); errs=[]
        pg.on('pageerror',lambda e: errs.append(str(e)))
        await pg.goto(BASE+'index.html'); await pg.set_input_files('#file',[S+'foto.jpg']); await pg.wait_for_function('!document.querySelector("#results .spin") && document.querySelectorAll("#results .card").length>0'); await pg.wait_for_timeout(2500)
        await pg.evaluate('document.querySelector(".gpsbox").scrollIntoView({block:"start"}); window.scrollBy(0,-80)'); await pg.wait_for_timeout(2500)
        await pg.screenshot(path=SH+'00-MEJOR-foto-gps-mapa-live-360.png')
        await pg.evaluate('window.scrollBy(0,260)'); await pg.wait_for_timeout(500); await pg.screenshot(path=SH+'12-campos-exif-live-360.png')
        print('errs',errs,'tiles',await pg.evaluate('document.querySelectorAll(".leaflet-tile-loaded").length')); await b.close()
asyncio.run(main())
