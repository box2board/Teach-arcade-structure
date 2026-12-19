"""Run with Python, Playwright Chromium and PyMuPDF against a built site.

python tests/pdf-workspace-order.py http://localhost:8000
"""
import os
import sys

import fitz
from playwright.sync_api import sync_playwright


def check(page, url):
    page.goto(url.rstrip("/") + "/tools/pdf-workspace/", wait_until="domcontentloaded")
    page.wait_for_function('!!document.querySelector("#files")?.onchange')
    with fitz.open() as source:
        for label in ("One", "Two", "Three"):
            source.new_page().insert_text((72, 72), label)
        page.set_input_files("#files", {
            "name": "order.pdf", "mimeType": "application/pdf", "buffer": source.tobytes()
        })
    page.wait_for_selector(".page")
    page.click("#reverse")
    assert page.input_value("#range") == "3, 2, 1"
    with page.expect_download() as download:
        page.click("#download")
    with fitz.open(stream=download.value.path().read_bytes(), filetype="pdf") as doc:
        assert [p.get_text().strip() for p in doc] == ["Three", "Two", "One"]
    page.click("#undo")
    assert page.locator(".page").count() == 3 and page.input_value("#range") == ""
    page.click("#redoPacket")
    assert page.input_value("#range") == "3, 2, 1"
    page.click("#even")
    page.click("#undo")
    assert page.input_value("#range") == "3, 2, 1"
    page.fill("#range", "1, 3")
    page.click("#reverse")
    assert page.input_value("#range") == "3, 1"


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        check(browser.new_page(), sys.argv[1])
        browser.close()
        print("PDF order, selection, undo and redo passed.")
