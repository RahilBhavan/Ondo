"""Verify an existing production build locally. Add --print to regenerate the study PDF."""
import json, os, re, socket, subprocess, sys, time
from pathlib import Path
from urllib.parse import urljoin
from playwright.sync_api import sync_playwright

site=Path('public/research')
out=Path(os.environ['RESULTS']) if 'RESULTS' in os.environ else None
axe=os.getenv('AXE','node_modules/axe-core/axe.min.js')
errors=[]
def check(ok,detail):
    if not ok:
        print('FAIL',detail,flush=True)
        errors.append(detail)

def memo(page):
    page.goto((site/'index.html').resolve().as_uri())
    page.evaluate('document.fonts.ready')
    pdf=site/'Ondo.pdf'
    if '--print' in sys.argv:
        page.pdf(path=str(pdf),prefer_css_page_size=True,print_background=True,tagged=True)
    info=subprocess.check_output(['pdfinfo',pdf],text=True)
    check(re.search(r'Pages:\s+1\b',info) and 'A4' in info and re.search(r'Tagged:\s+yes',info),'one tagged A4 page')
    text=' '.join(subprocess.check_output(['pdftotext',pdf,'-'],text=True).split())
    for v in [json.loads((site/'release.json').read_text())['version'],'+$6.74B','−$23.68B','+$35.83B','−$20.87B','Rahil Bhavan','Ethereum','CCTP']:
        check(v in text,'PDF '+v)
    visible=' '.join(page.locator('.hero section p, figure, .details').all_text_contents())
    for value in re.findall(r'[+−]?\$[\d,.]+[MBT]|[0-9.]+%',visible):
        check(value in text,'PDF amount '+value)
    for link in page.locator('.details a').evaluate_all('as=>as.map(a=>a.href)'):
        check(link.encode() in pdf.read_bytes(),'PDF link '+link)
    if out: (out/'pdf.txt').write_text(text)
    print('PDF text length',len(text),flush=True)

def verify(browser,base):
    p=browser.new_page(reduced_motion='reduce',timezone_id='Asia/Tokyo')
    p.on('pageerror',lambda error:check(False,str(error)))
    urls=set()
    for name,path in [('study','/research/index.html'),('issuance','/issuance'),('summary','/summary'),('dashboard','/'),('flows','/flows')]:
        response=p.goto(base+path,timeout=60000)
        check(response.status==200,path)
        p.evaluate('document.fonts.ready')
        p.wait_for_timeout(450)
        check(p.locator('h1').count()==1,name+' heading')
        if name in ['study','summary','issuance']:
            content=p.locator('main').inner_text()
            for value in ['+$6.74B','−$23.68B','+$35.83B','−$20.87B']:
                check(value in content,[name,value])
            check('market-maker churn' not in content,name+' attribution')
        if name=='study':
            p.keyboard.press('Tab')
            check(p.evaluate("document.activeElement.getAttribute('href')")=='Ondo.pdf','first focus')
            for el in p.locator('details summary').all():
                if el.evaluate('el => el.parentElement.open'): continue
                el.focus()
                p.keyboard.press('Enter')
            check(p.locator('details:not([open])').count()==0,'keyboard disclosures')
            for link in p.locator('a[download]').all():
                print('Download',link.get_attribute('href'),flush=True)
                p.wait_for_timeout(250)
                link.focus()
                with p.expect_download(timeout=6000) as event: p.keyboard.press('Enter')
                file=site/link.get_attribute('href')
                check(event.value.path().read_bytes()==file.read_bytes(),str(file))
        for href in p.locator('a[href]').evaluate_all('as=>as.map(a=>a.getAttribute("href"))'):
            if href.startswith('#'):
                check(p.locator(href).count()==1,name+href)
            elif urljoin(p.url,href).startswith(base): urls.add(urljoin(p.url,href))
        p.add_script_tag(path=axe)
        for w in [320,342,390,640,768,1280]:
            p.set_viewport_size(dict(width=w,height=850))
            p.wait_for_timeout(180)
            width=p.evaluate('document.documentElement.scrollWidth')
            check(width==w,[name,w,width])
            if name=='study':
                check(p.locator('nav a.primary').evaluate('a=>a.getBoundingClientRect().top+scrollY')<850,('memo visibility',w))
            if w in [390,1280]:
                p.evaluate('scrollTo(0,0)')
                if out:p.screenshot(path=str(out/f'{name}-{w}.png'),full_page=True,animations='disabled')
                results=p.evaluate("""async()=> (await axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v=>[v.id,v.nodes.length,v.nodes[0].target,v.nodes[0].failureSummary])""")
                check(not results,[name,w,results])
        if name=='summary':
            if out:
                p.pdf(path=str(out/'summary-print.pdf'),prefer_css_page_size=True,print_background=True,tagged=True)
                info=subprocess.check_output(['pdfinfo',out/'summary-print.pdf'],text=True)
                check(re.search(r'Pages:\s+1\b',info) and 'A4' in info,'summary print layout')
                p.locator('main').screenshot(path=str(out/'summary-sheet.png'))
        if name=='flows':
            for label in ['12W','All','52W']:
                el=p.get_by_role('button',name=label,exact=True)
                el.focus()
                p.keyboard.press('Enter')
                check(el.get_attribute('aria-pressed')=='true',label)
        p.emulate_media(color_scheme='dark')
        p.wait_for_timeout(100)
        dark=p.evaluate('''async()=> (await axe.run({runOnly:{type:"rule",values:["color-contrast"]}})).violations.map(v=>[v.nodes[0].target,v.nodes[0].failureSummary])''')
        check(not dark,[name,'dark',dark])
        p.emulate_media(color_scheme='light')
        print(name,'checked at six widths',flush=True)
    for url in sorted(urls):
        check(p.request.get(url).ok,url)
    response=p.request.get(base+'/api/metrics')
    data=response.json()
    check('no-store' in response.headers['cache-control'] and data['snapshotId'],'freshness')
    check(data['supply']['complete'] or data['totalTvlUsd'] is None,'coverage')
    check(data['snapshotId'] in p.request.get(base).text(),'offline dashboard and API snapshot')
    print('Local links',len(urls),'API snapshot',data['snapshotId'],flush=True)

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    if '--app-only' not in sys.argv: memo(browser.new_page())
    if '--memo-only' not in sys.argv:
        with socket.socket() as sock:
            sock.bind(('127.0.0.1',0))
            port=sock.getsockname()[1]
        env=dict(os.environ,NODE_OPTIONS='--require=./scripts/offline.cjs')
        proc=subprocess.Popen(['node_modules/.bin/next','start','-H','127.0.0.1','-p',str(port)],env=env)
        try:
            for _ in range(100):
                with socket.socket() as sock:
                    if sock.connect_ex(('127.0.0.1',port))==0: break
                time.sleep(.1)
            verify(browser,f'http://127.0.0.1:{port}')
        finally:
            proc.terminate()
            proc.wait(timeout=10)
    browser.close()
if errors: raise SystemExit(f'{len(errors)} release checks failed')
print('Release checks passed')
