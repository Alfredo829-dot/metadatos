import asyncio, base64, json, subprocess, os
from playwright.async_api import async_playwright
S='/workspace/metadatos/test/samples/'; O='/workspace/metadatos/test/out/'; os.makedirs(O,exist_ok=True)
ET=['perl','/tmp/etx/exiftool']
def ex(f,*tags): return subprocess.run(ET+['-a','-G1']+list(tags)+[f],capture_output=True,text=True).stdout.strip()
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/opt/google/chrome-157/chrome',args=['--no-sandbox'])
        ctx=await b.new_context(viewport={'width':360,'height':740},accept_downloads=True); pg=await ctx.new_page()
        errs=[]; pg.on('pageerror',lambda e: errs.append(str(e))); pg.on('console',lambda m: errs.append(m.text) if m.type=='error' else None)
        await pg.goto('http://localhost:8766/index.html')
        # UI path for JPEG
        await pg.set_input_files('#file',S+'foto.jpg'); await pg.wait_for_selector('#results .card .strip',state='attached',timeout=30000)
        await pg.wait_for_function('!document.querySelector("#results .spin")')
        await pg.evaluate('document.querySelector("#results .strip").closest("details").open=true')
        async with pg.expect_download() as d: await pg.click('#results .strip .btn.pri')
        dl=await d.value; await dl.save_as(O+'foto_limpio_UI.jpg')
        await pg.wait_for_selector('#results .res b',timeout=20000)
        print('UI verify text:',await pg.inner_text('#results .res'))
        print('--- exiftool BEFORE:\n',ex(S+'foto.jpg','-GPS*','-Make','-Model','-Artist','-SerialNumber','-Orientation'))
        print('--- exiftool AFTER (UI jpeg):\n',ex(O+'foto_limpio_UI.jpg','-GPS*','-Make','-Model','-Artist','-SerialNumber','-Orientation','-Software'))
        for name,mid in [('foto.png','png'),('foto.webp','webp'),('musica.mp3','mp3'),('video.mp4','mp4'),('informe.docx','office'),('foto.heic','canvas'),('foto.jpg','canvas')]:
            await pg.evaluate('window.__clear&&0')
            await pg.set_input_files('#file',S+name); await pg.wait_for_function('!document.querySelector("#results .spin")',timeout=60000); await pg.wait_for_timeout(300)
            try:
                r=await pg.evaluate('''async (id)=>{const E=window.__last;const r=await ST.run(id,E,{});const b=new Uint8Array(await r.blob.arrayBuffer());let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return {name:r.name,note:r.note,b64:btoa(s)}}''',mid)
            except Exception as e:
                print('###',name,mid,'ERROR',str(e)[:200]); continue
            open(O+r['name'].replace('.jpg','_'+mid+'.jpg') if mid=='canvas' else O+r['name'],'wb').write(base64.b64decode(r['b64']))
            f=O+(r['name'].replace('.jpg','_'+mid+'.jpg') if mid=='canvas' else r['name'])
            print('###',name,mid,'|',r['note'])
            print(' before:',ex(S+name,'-GPSPosition','-Make','-Artist','-Author','-Creator','-LastModifiedBy','-Title','-Artist','-Comment').replace('\n',' || ')[:300])
            print(' after :',ex(f,'-GPSPosition','-Make','-Artist','-Author','-Creator','-LastModifiedBy','-Title','-Artist','-Comment').replace('\n',' || ')[:300] or '(nada)')
        print('ERRS',errs)
        await b.close()
asyncio.run(main())
