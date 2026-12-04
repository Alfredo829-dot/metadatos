import asyncio
from playwright.async_api import async_playwright
S='/workspace/metadatos/test/samples/'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/opt/google/chrome-157/chrome',args=['--no-sandbox'])
        pg=await b.new_page(); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
        await pg.goto('http://127.0.0.1:8766/index.html')
        await pg.set_input_files('#file',[S+'foto.jpg',S+'pack.zip']); await pg.wait_for_function('document.querySelectorAll("#results .card").length>=2 && !document.querySelector("#results .spin")')
        await pg.fill('#q','serial'); await pg.wait_for_timeout(300)
        print(await pg.evaluate('[...document.querySelectorAll("#results .row:not(.hide)")].map(r=>r.dataset.q.slice(0,50))'), errs)
        print(await pg.evaluate('getComputedStyle(document.querySelector(".row.hide")).display'))
        await b.close()
asyncio.run(main())
