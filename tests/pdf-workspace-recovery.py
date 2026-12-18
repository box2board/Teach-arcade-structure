"""Run with Python, Playwright Chromium and PyMuPDF against a built preview.

python tests/pdf-workspace-recovery.py http://localhost:8000
"""

import os
import sys

import fitz
from playwright.sync_api import sync_playwright


def check(page, site):
    page.goto(site.rstrip("/") + "/tools/pdf-workspace/", wait_until="domcontentloaded")
    page.wait_for_function('!!document.querySelector("#files")?.onchange')

    def upload(name, mime, data):
        page.set_input_files("#files", {"name": name, "mimeType": mime, "buffer": data})
        page.wait_for_selector(".page")

    def saved_text():
        with page.expect_download() as download:
            page.click("#download")
        data = download.value.path().read_bytes()
        with fitz.open(stream=data, filetype="pdf") as doc:
            return [pg.get_text().strip() for pg in doc]

    with fitz.open() as doc:
        for label in ["First", "Second"]:
            doc.new_page().insert_text((72, 72), label)
        damaged = doc.tobytes().split(b"\nxref\n")[0] + b"\n%%EOF"
    upload("damaged.pdf", "application/pdf", damaged)
    assert saved_text() == ["First", "Second"]

    page.click("#clear")
    upload(
        "mixed.html",
        "text/html",
        "<script>hidden</script><p>Lesson notes</p><p>中文</p>".encode(),
    )
    assert saved_text() == ["Lesson notes"]

    # Force a nonresponsive model without relying on the browser's installed languages.
    page.evaluate("""Object.defineProperty(window, 'Translator', {
        configurable: true, value: {availability: () => new Promise(() => {})}
    })""")
    page.click("#catalog")
    page.locator("#choices strong").get_by_text("Translate PDF", exact=True).click()
    page.select_option("#readingEngine", "native")
    page.click("#read")
    page.wait_for_function(
        "document.querySelector('#status').textContent.includes('Checking browser')"
    )
    page.click("#stopExport")
    page.wait_for_function(
        "document.querySelector('#status').textContent.includes('cancelled')"
    )
    assert saved_text() == ["Lesson notes"]

    page.click("#read")
    page.wait_for_function(
        "document.querySelector('#status').textContent.includes('translation unavailable')",
        timeout=15000,
    )
    assert saved_text() == ["Lesson notes"]


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        check(browser.new_page(), sys.argv[1])
        browser.close()
        print("PDF repair, mixed text, cancellation and availability timeout passed.")
