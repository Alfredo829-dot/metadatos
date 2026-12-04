import asyncio, json, sys
from playwright.async_api import async_playwright
S='/workspace/metadatos/test/samples/'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/opt/google/chrome-157/chrome',args=['--no-sandbox'])
        ctx=await b.new_context(viewport={'width':360,'height':740},device_scale_factor=2,is_mobile=True,has_touch=True,accept_downloads=True)
        pg=await ctx.new_page(); errs=[]
        pg.on('console',lambda m: errs.append(('console.'+m.type,m.text)) if m.type in('error','warning') else None)
        pg.on('pageerror',lambda e: errs.append(('pageerror',str(e))))
        await pg.goto('http://localhost:8766/index.html'); 
        for f in sys.argv[1:]:
            await pg.set_input_files('#file',S+f); await pg.wait_for_function('document.querySelectorAll("#results .card").length>0 && !document.querySelector("#results .spin")',timeout=60000)
            await pg.wait_for_timeout(500)
            E=await pg.evaluate('''()=>{const E=window.__last;return {name:E.name,level:E.level,gps:E.gps,notes:E.notes,risks:E.risks.map(r=>r.txt),groups:E.groups.map(g=>[g.title,g.rows.length]),facts:Object.keys(E.facts)}}''')
            print(json.dumps(E,ensure_ascii=False)[:1800]); print()
        print('ERRS',errs)
        await b.close()
asyncio.run(main())
