import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/opt/google/chrome-157/chrome',args=['--no-sandbox'])
        pg=await b.new_page(); await pg.goto('http://127.0.0.1:8766/index.html')
        for u in ['https://ipwho.is/','https://ipwho.is/8.8.8.8','https://ipapi.co/json/','https://api.xposedornot.com/v1/check-email/test@example.com','https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=19.4326&lon=-99.1332','https://cloudflare-dns.com/dns-query?name=gmail.com&type=MX']:
            r=await pg.evaluate('async u=>{try{const r=await fetch(u,{headers:{accept:"application/json"}});return r.status+" "+(await r.text()).slice(0,90).replace(/\\s+/g," ")}catch(e){return "ERR "+e.message}}',u); print(u[:60],'->',r)
        await b.close()
asyncio.run(main())
