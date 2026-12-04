import asyncio, os, json, subprocess
from playwright.async_api import async_playwright
S='/workspace/metadatos/test/samples/'; BASE=os.environ.get('BASE','http://127.0.0.1:8766/')
def ej(f,*a): return json.loads(subprocess.run(['perl','/tmp/etx/exiftool','-j','-n']+list(a)+[f],capture_output=True,text=True).stdout)[0]
def fp(f): return json.loads(subprocess.run(['ffprobe','-v','error','-show_format','-show_streams','-of','json',f],capture_output=True,text=True).stdout)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/opt/google/chrome-157/chrome',args=['--no-sandbox'])
        pg=await (await b.new_context(viewport={'width':360,'height':740})).new_page(); await pg.goto(BASE+'index.html')
        async def get(f):
            await pg.click('#clear') if await pg.query_selector('#results .card') else None
            await pg.set_input_files('#file',S+f); await pg.wait_for_function('!document.querySelector("#results .spin") && document.querySelectorAll("#results .card").length>0',timeout=60000); await pg.wait_for_timeout(400)
            return await pg.evaluate('()=>{const m={};__last.groups.forEach(g=>g.rows.forEach(r=>{m[g.title+"|"+r[0]]=r[1]}));return {gps:__last.gps,m:m,facts:{dur:__last.facts.durationS}}}')
        def val(r,key): return next((v for k,v in r['m'].items() if k.endswith('|'+key)),None)
        ok=lambda c,msg: print(('PASS ' if c else 'FAIL ')+msg)
        r=await get('foto.jpg'); e=ej(S+'foto.jpg')
        ok(abs(r['gps']['lat']-e['GPSLatitude'])<1e-5 and abs(r['gps']['lon']-e['GPSLongitude'])<1e-5,f"JPEG GPS app={r['gps']['lat']:.6f},{r['gps']['lon']:.6f} exiftool={e['GPSLatitude']:.6f},{e['GPSLongitude']:.6f}")
        ok(val(r,'Make')==e['Make'] and val(r,'Model')==e['Model'],f"JPEG Make/Model {val(r,'Make')}/{val(r,'Model')} == {e['Make']}/{e['Model']}")
        ok(val(r,'DateTimeOriginal')==e['DateTimeOriginal'],f"JPEG DateTimeOriginal {val(r,'DateTimeOriginal')} == {e['DateTimeOriginal']}")
        ok(val(r,'SerialNumber')==e['SerialNumber'] and val(r,'Artist')==e['Artist'],'JPEG SerialNumber/Artist')
        import hashlib; d=open(S+'foto.jpg','rb').read()
        ok(val(r,'MD5')==hashlib.md5(d).hexdigest() and val(r,'SHA-1')==hashlib.sha1(d).hexdigest() and val(r,'SHA-256')==hashlib.sha256(d).hexdigest(),'JPEG MD5/SHA-1/SHA-256 == hashlib')
        r=await get('foto.tif'); e=ej(S+'foto.tif'); ok(abs(r['gps']['lat']-e['GPSLatitude'])<1e-5 and abs(r['gps']['lon']-e['GPSLongitude'])<1e-5,f"TIFF GPS {r['gps']} vs {e['GPSLatitude']},{e['GPSLongitude']}")
        r=await get('foto.heic'); e=ej(S+'foto.heic'); ok(abs(r['gps']['lat']-e['GPSLatitude'])<1e-5 and val(r,'Make')==e['Make'],f"HEIC GPS+Make {r['gps']} {val(r,'Make')} vs {e['GPSLatitude']} {e['Make']}")
        r=await get('foto.webp'); e=ej(S+'foto.webp'); ok(abs(r['gps']['lat']-e['GPSLatitude'])<1e-5 and val(r,'Make')==e['Make'],f"WebP GPS+Make {r['gps']} vs {e['GPSLatitude']}; XMP creator={val(r,'creator[]')}")
        r=await get('foto.png'); e=ej(S+'foto.png'); ok(abs(r['gps']['lat']-e['GPSLatitude'])<1e-5,f"PNG GPS {r['gps']} vs {e['GPSLatitude']}")
        r=await get('musica.mp3'); f=fp(S+'musica.mp3'); e=ej(S+'musica.mp3')
        ok(abs(r['facts']['dur']-float(f['format']['duration']))<0.1,f"MP3 duración app={r['facts']['dur']:.2f} ffprobe={float(f['format']['duration']):.2f}")
        ok(val(r,'title')=='Cancion Test' and val(r,'artist')=='Artista Test' and val(r,'album')=='Album Test',f"MP3 ID3 title/artist/album = {val(r,'title')}/{val(r,'artist')}/{val(r,'album')}")
        ok(str(val(r,'Bitrate')).startswith('128'),f"MP3 bitrate {val(r,'Bitrate')} (ffprobe {f['format']['bit_rate']})")
        r=await get('video.mp4'); f=fp(S+'video.mp4'); vs=[s for s in f['streams'] if s['codec_type']=='video'][0]
        ok(str(val(r,'Width'))==str(vs['width']) and str(val(r,'Height'))==str(vs['height']),f"MP4 res app={val(r,'Width')}x{val(r,'Height')} ffprobe={vs['width']}x{vs['height']}")
        ok(abs(r['facts']['dur']-float(f['format']['duration']))<0.1,f"MP4 duración app={r['facts']['dur']:.2f} ffprobe={f['format']['duration']}")
        ok(vs['codec_name']=='h264' and any(v=='AVC' for k,v in r['m'].items() if k.startswith('Video|Format')),f"MP4 códec ffprobe={vs['codec_name']}; app Format(s)={[v for k,v in r['m'].items() if k.startswith('Video|Format')][:2]}")
        ok(abs(r['gps']['lat']-19.4326)<0.001,f"MP4 GPS {r['gps']} (esperado 19.4326,-99.1332 que puse con ffmpeg)")
        ok('2026-11-20' in str(val(r,'Encoded_Date')),f"MP4 Encoded_Date {val(r,'Encoded_Date')} (ffprobe creation_time {f['format']['tags']['creation_time']})")
        r=await get('doc.pdf'); e=ej(S+'doc.pdf')
        ok(val(r,'Author')==e['Author'] and str(val(r,'Páginas'))=='1' and 'LibTest' in val(r,'Producer (programa que lo exportó)'),f"PDF author={val(r,'Author')} pages={val(r,'Páginas')} producer={val(r,'Producer (programa que lo exportó)')} | exiftool Author={e['Author']} PageCount={e.get('PageCount')}")
        r=await get('informe.docx'); import docx; cp=docx.Document(S+'informe.docx').core_properties; e={'Creator':cp.author,'LastModifiedBy':cp.last_modified_by}
        ok(val(r,'Autor (creator)')==e['Creator'] and val(r,'Última modificación por (lastModifiedBy)')==e['LastModifiedBy'],f"DOCX creator={val(r,'Autor (creator)')} lastMod={val(r,'Última modificación por (lastModifiedBy)')} | python-docx {e['Creator']}/{e['LastModifiedBy']}")
        r=await get('falso.jpg'); ok('NO coincide' in (val(r,'¿Coincide extensión con contenido?') or ''),'falso.jpg (PNG con extensión .jpg) detectado: '+str(val(r,'¿Coincide extensión con contenido?'))[:70])
        r=await get('pack.zip'); ok(sum(1 for k in r['m'] if k.startswith('Contenido del ZIP'))==2,'ZIP listado: '+', '.join(k.split('|')[1] for k in r['m'] if k.startswith('Contenido del ZIP')))
        await b.close()
asyncio.run(main())
