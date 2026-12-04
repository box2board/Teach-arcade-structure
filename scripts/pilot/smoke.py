"""Verify mixed-renderer host controls and an unattended, identical full round."""
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=os.getenv('CHROMIUM', '/usr/bin/chromium'),
        args=['--no-sandbox', '--enable-unsafe-swiftshader'])
    page = browser.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(error.message))
    page.goto(sys.argv[1].rstrip('/') + '/?view=both&magnetRenderer=phaser')
    module = Path(__file__).with_name('room-smoke.js').read_text()
    result = page.evaluate("""async source=>{
      const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
      try { return await (await import(url)).verifyRoom(); }
      finally { URL.revokeObjectURL(url); }
    }""",module)
    assert result['players'] == 30 and result['x'] > 438, result
    outcomes = []
    for frame in page.frames[1:]:
        frame.wait_for_function("document.querySelector('#finish')?.textContent.includes('Round complete')",
                                timeout=65000)
        outcomes.append(frame.locator('#finish').inner_text())
    assert len(outcomes) == 2 and outcomes[0] == outcomes[1], outcomes
    assert not errors, errors
    print(result, outcomes)
    browser.close()
