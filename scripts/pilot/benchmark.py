"""Run with Playwright Python and Chromium against a built, locally served public/."""
import json
import os
import statistics
import sys
from playwright.sync_api import sync_playwright

base = sys.argv[1].rstrip('/')
modes = ['canvas', 'phaser', 'fallback', 'fallback', 'phaser', 'canvas']
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv('CHROMIUM', '/usr/bin/chromium'),
                                          args=['--no-sandbox', '--enable-unsafe-swiftshader'])
    for mode in modes:
        page = browser.new_page(viewport={'width':1366,'height':768},device_scale_factor=1)
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        cdp = page.context.new_cdp_session(page)
        cdp.send('Performance.enable')
        page.add_init_script("""window.samples=[];window.latency=[];window.pendingInput=null;window.ack=[];
          addEventListener('pilot-input',({detail})=>{
            if(detail.accepted && detail.packet.x && pendingInput!==null){
              ack.push(performance.now()-pendingInput);pendingInput=null;
            }
          });
          let previous, keyAt;
          addEventListener('keydown',()=>{pendingInput=keyAt=performance.now()});
          addEventListener('pilot-frame',({detail})=>{
            const t=performance.now();samples.push(t);
            if(keyAt && previous && Math.abs(detail.x-previous.x)>0.05){
              latency.push(t-keyAt);keyAt=null;
            }
            previous=detail;
          });""")
        query = 'phaser&canvasFallback' if mode=='fallback' else mode
        page.goto(base+'/?view='+query)
        try:
            page.wait_for_function('samples.length>5',timeout=20000)
        except Exception:
            print(errors,flush=True)
            raise
        metrics=lambda:{m['name']:m['value'] for m in cdp.send('Performance.getMetrics')['metrics']}
        before=metrics()
        start=page.evaluate('samples.length')
        for n in range(8):
            key='ArrowRight' if n%2==0 else 'ArrowLeft'
            page.keyboard.down(key);page.wait_for_timeout(180)
            page.keyboard.up(key);page.wait_for_timeout(550)
        after=metrics()
        data=page.evaluate("""i=>({times:samples.slice(i),load:samples[0], latency,ack,
          bytes:performance.getEntriesByType('resource').reduce((n,r)=>n+r.encodedBodySize,0),
          backend:document.querySelector('main #arena>div').shadowRoot.querySelector('canvas').dataset.backend || 'Canvas 2D'})""",start)
        times=data.pop('times')
        gaps=sorted(b-a for a,b in zip(times,times[1:]))
        data.update(mode=mode,version=browser.version,frame95=gaps[int(.95*(len(gaps)-1))],
                    fps=1000/statistics.mean(gaps),cpu=100*(after['TaskDuration']-before['TaskDuration'])/(after['Timestamp']-before['Timestamp']),
                    heapMiB=after['JSHeapUsedSize']/2**20,errors=errors)
        print(json.dumps(data),flush=True)
        page.context.close()
    browser.close()
