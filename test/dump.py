import asyncio, json, sys
from playwright.async_api import async_playwright
S='/workspace/metadatos/test/samples/'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/opt/google/chrome-157/chrome',args=['--no-sandbox'])
        pg=await b.new_page(); await pg.goto('http://localhost:8766/index.html')
        await pg.set_input_files('#file',S+sys.argv[1]); await pg.wait_for_function('document.querySelectorAll("#results .card").length>0 && !document.querySelector("#results .spin")',timeout=60000)
        pat=sys.argv[2] if len(sys.argv)>2 else '.'
        E=await pg.evaluate('()=>window.__last.groups.filter(g=>!g.pre).map(g=>[g.title,g.rows])')
        import re
        for t,rows in E:
            for k,v in rows:
                if re.search(pat,t+k+str(v),re.I): print(t,'|',k,'=',str(v)[:100])
        await b.close()
asyncio.run(main())
