"""Exercise real CPU inference with native browser AI disabled.
Run python tests/pdf-workspace-reading.py <site-root> with Playwright Chromium
and PyMuPDF. Requires the built site and access to the pinned public weights.
"""

import os, sys, time, fitz
from playwright.sync_api import sync_playwright


def check(p, site):
    url = site.rstrip("/") + "/tools/pdf-workspace/"
    p.goto(url, wait_until="domcontentloaded", timeout=60000)
    p.wait_for_function('!!document.querySelector("#files")?.onchange', timeout=45000)

    def click(id):
        p.click("#" + id)

    def status():
        return p.inner_text("#status")

    def wait():
        p.wait_for_function('!document.querySelector("#add").disabled', timeout=185000)

    def select(i):
        click("catalog")
        p.locator("#choices strong").get_by_text(
            ["PDF Summarizer", "Chat with PDF", "Translate PDF"][i], exact=True
        ).click()

    p.evaluate(
        "for(const k of ['LanguageModel','Translator','Summarizer']) Object.defineProperty(window,k,{configurable:true,value:undefined})"
    )
    events = []
    p.on("request", lambda r: events.append((r.method, r.url)))
    p.on(
        "console",
        lambda m: (
            print("NOTE", m.text[:125])
            if "Reading model unavailable" in m.text
            else None
        ),
    )
    lesson = "The town of Maple Creek built a wind farm in 2017 to reduce pollution and provide clean electricity to local households. It has six turbines. The school district invested $50,000 to teach students about renewable energy. Students visit the wind farm every spring to learn how wind energy is converted into electricity. The wind farm supplies power to over 1200 homes."
    d = fitz.open()
    for txt in ["The students read a book in the library. The sun is shining.", lesson]:
        pg = d.new_page(width=612, height=792)
        pg.insert_textbox(fitz.Rect(40, 40, 550, 750), txt, fontsize=14)

    def upload(doc):
        p.set_input_files(
            "#files",
            dict(name="lesson.pdf", mimeType="application/pdf", buffer=doc.tobytes()),
        )
        wait()

    upload(d)

    def rangef(value):
        p.eval_on_selector("#range", 'e=>e.closest("details").open=true')
        p.fill("#range", value)

    def result():
        t = time.monotonic()
        wait()
        assert p.locator("#result[open]").count(), status()
        v = p.inner_text("#answer")
        print(p.inner_text("#sourceNote"), round(time.monotonic() - t, 2), v[-390:])
        return v

    def save():
        with p.expect_download() as d:
            click("saveReading")
        doc = fitz.open(stream=d.value.path().read_bytes(), filetype="pdf")
        assert len(doc) > 0 and doc[0].get_text().strip()
        with p.expect_download() as d:
            click("saveText")
        assert d.value.path().read_text() == p.text_content("#answer")

    def follow(q):
        p.fill("#follow", q)
        p.press("#follow", "Enter")
        return result()

    rangef("2")
    select(1)
    p.fill("#prompt", "When was the wind farm built?")
    click("read")
    assert "2017" in result() and "DistilBERT" in p.inner_text("#sourceNote")
    assert "six" in follow("How many turbines does it have?").split("Q.")[-1].lower()
    assert "couldn’t find" in follow("Who is the principal?").split("Q.")[-1]
    save()
    click("closeResult")
    select(0)
    click("read")
    a = result()
    assert (
        "wind" in a.lower()
        and "Page 2" in a
        and "Page 1" not in a
        and "T5" in p.inner_text("#sourceNote")
        and len(a) < len(lesson)
    )
    save()
    click("closeResult")
    rangef("1")
    select(2)
    for lang, word in [
        ("es", "biblioteca"),
        ("fr", "bibliothèque"),
        ("it", "biblioteca"),
        ("pt", "biblioteca"),
    ]:
        p.select_option("#targetLanguage", lang)
        click("read")
        assert word in result().lower()
        save()
        click("closeResult")
    print("model requests", len([x for x in events if "huggingface.co" in x[1]]))
    assert all(
        "Maple" not in u and "turbines" not in u and m == "GET"
        for m, u in events
        if u.startswith("https:") and not u.startswith(url)
    )
    print("PASS no prompts or document uploads")
    # Evict the active worker and block further model transfers. Reuse cached weights.
    p.context.route("https://huggingface.co/**", lambda route: route.abort())
    p.context.route("**/assets/ai/runtime/es/**", lambda route: route.abort())
    select(1)
    p.fill("#prompt", "Where do the students read a book?")
    click("read")
    assert "library" in result().lower() and "DistilBERT" in p.inner_text("#sourceNote")
    click("closeResult")
    select(0)
    p.select_option("#summaryLength", "detailed")
    click("read")
    assert "T5" in (result() and p.inner_text("#sourceNote"))
    click("closeResult")
    click("clear")
    scan = fitz.open()
    scan.new_page(width=612, height=792).insert_image(
        d[0].rect, pixmap=d[0].get_pixmap(matrix=fitz.Matrix(2, 2))
    )
    upload(scan)
    select(2)
    p.check("#readScans")
    click("read")
    assert "biblioteca" in result().lower()
    print("PASS cached models and scanned Spanish translation")


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        check(browser.new_page(), sys.argv[1])
        browser.close()
