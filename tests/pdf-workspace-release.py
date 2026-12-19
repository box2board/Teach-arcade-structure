"""Run against a built site root with Python Playwright, PyMuPDF, Pillow,
python-docx, openpyxl and python-pptx. Uses generated sample data only.
Optional second argument names a directory to retain downloads for veraPDF.
"""

import io, os, sys, zipfile
from pathlib import Path
import fitz, docx, pptx, openpyxl
from PIL import Image
from playwright.sync_api import sync_playwright


def fixture():
    doc = fitz.open()
    pic = io.BytesIO()
    Image.new("RGB", (72, 45), "blue").save(pic, "PNG")
    for i in range(2):
        page = doc.new_page()
        page.insert_text((45, 50), f"Science Lab {i+1}", fontsize=21)
        for y, row in enumerate(
            [
                ["Code", "Count", "Result"],
                ["0012", "47", "8.25"],
                ["0013", "", "-12"],
                ["0014", "94", "=A1"],
            ]
        ):
            for x, cell in enumerate(row):
                if cell:
                    page.insert_text((45 + x * 150, 110 + y * 30), cell, fontsize=14)
        page.insert_image(fitz.Rect(50, 270, 122, 315), stream=pic.getvalue())
    return doc.tobytes()


def check(p, site, out=None):
    errors = []

    def page_error(e):
        print("Browser error", e.stack[:500])
        errors.append(str(e))

    p.on("pageerror", page_error)
    p.on(
        "console",
        lambda m: print("Console", m.text[:175]) if m.type == "error" else None,
    )
    p.goto(
        site.rstrip("/") + "/tools/pdf-workspace/",
        wait_until="domcontentloaded",
        timeout=65000,
    )
    p.wait_for_function('!!document.querySelector("#files")?.onchange', timeout=60000)

    def wait():
        p.wait_for_function('!document.querySelector("#add").disabled', timeout=200000)
        return p.inner_text("#status")

    def upload(name, data):
        if p.locator(".page").count():
            p.click("#clear")
        p.set_input_files(
            "#files", dict(name=name, mimeType="application/octet-stream", buffer=data)
        )
        assert wait().startswith(("1 page", "2 pages", "3 pages")), p.inner_text(
            "#status"
        )

    def save(fmt=None):
        if fmt:
            p.eval_on_selector("#format", 'el=>el.closest("details").open=true')
            p.select_option("#format", fmt)
        with p.expect_download(timeout=200000) as event:
            p.click("#convert" if fmt else "#download")
            status = wait()
            assert "Ready" in status, status
        d = event.value
        data = d.path().read_bytes()
        assert data
        if out:
            out.mkdir(parents=True, exist_ok=True)
            (out / (str(fmt) + "-" + d.suggested_filename)).write_bytes(data)
        print("PASS", fmt, d.suggested_filename, len(data))
        return data

    # Check all menu actions without allowing the synthetic clicks to open
    # system file dialogs. Actual files are exercised below.
    p.click("#catalog")
    for level, n in [
        ("Limited", 39),
        ("Available", 51),
        ("Experimental", 7),
        ("Device dependent", 1),
    ]:
        p.select_option("#availability", level)
        assert p.locator("#choices button").count() == n
    p.click("#closeTools")
    count = p.evaluate("""async()=>{
      const $=id=>document.getElementById(id);
      const tools=await (await fetch('tools.json')).json();
      const skip=e=>e.preventDefault();
      $('files').addEventListener('click',skip);
      for (const [i,t] of tools.entries()) {
        await $('catalog').onclick();
        const btn=$('choices').children[i];
        if(btn.querySelector('strong').textContent!==t.name)throw Error(t.name);
        if(t.action==='blank'){$('closeTools').click();continue;}
        btn.click();
        const [key,value]=t.action.split(':');
        if(value && $(key).value!==value)throw Error(t.name+' selection');
        if($(key).type==='checkbox'&&!$(key).checked)throw Error(t.name+' checkbox');
        if($('directory').open || !$('status').textContent.includes(t.status))throw Error(t.name+' status');
        if(key==='add' || key==='pen'||key==='viewer')$('files').dispatchEvent(new Event('cancel'));
      }
      $('files').removeEventListener('click',skip);
      return tools.length;
    }""")
    assert count == 98
    p.click("#catalog")
    p.get_by_text("Create PDF", exact=True).click()
    p.wait_for_selector(".page")
    p.click("#clear")
    print("PASS 98 menu actions and four support filters")
    for w, h in [(390, 844), (1366, 768)]:
        p.set_viewport_size({"width": w, "height": h})
        assert p.evaluate("document.documentElement.scrollWidth") <= w
        p.click("#catalog")
        assert p.eval_on_selector("#directory", "el=>el.scrollWidth<=el.clientWidth")
        p.click("#closeTools")
    # Synthetic worksheet containing a missing B column and both cached
    # and uncalculated expressions. The source formula must never join its result.
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        z.writestr(
            "xl/worksheets/sheet1.xml",
            '<worksheet><sheetData><row><c r="A1"><v>25</v></c><c r="C1"><f>A1*2</f><v>50</v></c><c r="D1"><f>A1+3</f></c></row></sheetData></worksheet>',
        )
    upload("cells.xlsx", buf.getvalue())
    with fitz.open(stream=save(), filetype="pdf") as d:
        text = d[0].get_text()
        assert "25      50   =A1+3" in text, repr(text)
    p.eval_on_selector("#skipDigital", "el=>el.checked=true")
    assert b"50" in save("ocr")
    assert p.inner_text("#status").endswith("KB") and ".txt" in p.inner_text("#status")
    sample = fixture()
    upload("packet.pdf", sample)
    outputs = {}
    for fmt in [
        "pdfa",
        "docx",
        "xlsx",
        "pptx",
        "csv",
        "txt",
        "mobi",
        "odt",
        "rtf",
        "epub",
        "html",
        "PNG",
        "JPG",
        "WebP",
        "TIFF",
        "GIF",
        "BMP",
        "SVG",
        "images",
    ]:
        try:
            data = save(fmt)
            outputs[fmt] = data
            if zipfile.is_zipfile(io.BytesIO(data)):
                with zipfile.ZipFile(io.BytesIO(data)) as z:
                    assert z.testzip() is None
                    if fmt in ["PNG", "JPG", "WebP", "TIFF", "GIF", "BMP", "SVG"]:
                        assert len(z.namelist()) == 2
                        for path in z.namelist():
                            if fmt != "SVG":
                                Image.open(io.BytesIO(z.read(path))).load()
            if fmt == "pdfa":
                with fitz.open(stream=data, filetype="pdf") as doc:
                    assert len(doc) == 2 and all(pg.get_images() for pg in doc)
            if fmt == "docx":
                word = docx.Document(io.BytesIO(data))
                print("tables and pictures", len(word.tables), len(word.inline_shapes))
                assert len(word.tables) >= 2 and len(word.inline_shapes) >= 2
            if fmt == "pptx":
                deck = pptx.Presentation(io.BytesIO(data))
                assert len(deck.slides) == 2
                for i, slide in enumerate(deck.slides):
                    assert any(
                        f"Science Lab {i+1}" in getattr(shape, "text", "")
                        for shape in slide.shapes
                    )
            if fmt == "xlsx":
                book = openpyxl.load_workbook(io.BytesIO(data))
                assert len(book.worksheets) == 2
                for sheet in book:
                    print(list(sheet.values))
                    assert (
                        sheet["A3"].value == "0012"
                        and sheet["B3"].value == 47
                        and sheet["B4"].value is None
                    )
                    assert sheet["C5"].data_type == "s"
            if fmt == "csv":
                assert b"'=A1" in data
        except Exception as e:
            print("FAIL", fmt, repr(e)[:160])
            errors.append(fmt + ": " + str(e))
    p.click("#clear")
    p.eval_on_selector("#layout", "el=>el.checked=true")
    p.set_input_files(
        "#files",
        dict(
            name="cancel.xlsx",
            mimeType="application/octet-stream",
            buffer=outputs["xlsx"],
        ),
    )
    p.click("#stopExport")
    assert "cancelled" in wait() and not p.locator(".page").count()
    print("PASS Office cancellation")
    route = "**/modules/soffice.data.bin"
    p.route(route, lambda r: r.abort())
    try:
        p.set_input_files(
            "#files",
            dict(
                name="blocked.docx",
                mimeType="application/octet-stream",
                buffer=outputs["docx"],
            ),
        )
        p.wait_for_function('!document.querySelector("#add").disabled', timeout=25000)
        assert "download failed" in wait() and not p.locator(".page").count(), wait()
    finally:
        p.unroute(route)
    print("PASS blocked Office engine recovery")
    for fmt in ["xlsx", "docx", "pptx"]:
        for layout in [False, True]:
            try:
                if p.locator(".page").count():
                    p.click("#clear")
                p.eval_on_selector("#layout", "(el,val)=>el.checked=val", layout)
                upload("reopen." + fmt, outputs[fmt])
                with fitz.open(stream=save(), filetype="pdf") as d:
                    text = " ".join(pg.get_text() for pg in d)
                    print("reimport", fmt, layout, len(d), repr(text[:115]))
                    assert "Science" in text and "0012" in text
            except Exception as e:
                errors.append(f"{fmt} layout={layout} {e}")
    scan = fitz.open()
    src = fitz.open(stream=sample, filetype="pdf")
    scan.insert_pdf(src, from_page=0, to_page=0)
    pg = scan.new_page()
    pg.insert_text((46, 120), "The school library opens every morning.", fontsize=21)
    pg.insert_text((46, 200), "La biblioteca abre todos los dias.", fontsize=21)
    pixels = pg.get_pixmap(matrix=fitz.Matrix(2, 2)).tobytes()
    scan.delete_page(1)
    pg = scan.new_page()
    pg.insert_image(pg.rect, stream=pixels)
    upload("scan.pdf", scan.tobytes())
    p.eval_on_selector("#skipDigital", "el=>el.checked=true")
    p.eval_on_selector("#secondLanguage", 'el=>el.value="spa"')
    for fmt in ["ocr", "ocrdoc", "searchable"]:
        data = save(fmt)
        if fmt == "searchable":
            with fitz.open(stream=data, filetype="pdf") as d:
                assert len(d) == 2
                text = " ".join(pg.get_text() for pg in d)
        elif fmt == "ocrdoc":
            text = " ".join(
                para.text for para in docx.Document(io.BytesIO(data)).paragraphs
            )
        else:
            text = data.decode()
        print("OCR", repr(text[-125:]))
        if not all(s in text for s in ["Science", "library", "biblioteca"]):
            errors.append(fmt)
    # A mix of a digital page, a scan and a rotated page.
    scan.insert_pdf(src, from_page=1, to_page=1)
    scan[2].set_rotation(90)
    upload("rotated.pdf", scan.tobytes())
    p.eval_on_selector("#filename", 'el=>el.value="rotated"')
    with fitz.open(stream=save("pdfa"), filetype="pdf") as arch:
        assert len(arch) == 3
        for a, b in zip(arch, scan):
            assert a.rect == b.rect
            pa, pb = [
                Image.frombytes("RGB", (m.width, m.height), m.samples)
                for m in (a.get_pixmap(), b.get_pixmap())
            ]
            from PIL import ImageChops, ImageStat

            delta = max(ImageStat.Stat(ImageChops.difference(pa, pb)).mean)
            print("archival mean difference", delta)
            assert delta < 3
    p.eval_on_selector("#password", 'el=>el.value="preview-test"')
    with fitz.open(stream=save(), filetype="pdf") as d:
        assert d.needs_pass and d.authenticate("preview-test") and len(d) == 3
    p.eval_on_selector("#password", 'el=>el.value=""')
    p.eval_on_selector("#range", 'el=>el.value="2,1"')
    with p.expect_download() as dl:
        p.eval_on_selector("#split", "el=>el.click()")
    with zipfile.ZipFile(dl.value.path()) as z:
        assert len(z.namelist()) == 2
        with fitz.open(stream=z.read(z.namelist()[1]), filetype="pdf") as d:
            assert "Science" in d[0].get_text()
    p.eval_on_selector("#range", 'el=>el.value="99"')
    p.click("#download")
    assert "range" in wait()
    p.click("#clear")
    huge = fitz.open()
    for i in range(151):
        huge.new_page(width=80, height=80)
    p.set_input_files(
        "#files",
        dict(name="151.pdf", mimeType="application/pdf", buffer=huge.tobytes()),
    )
    assert "150" in wait() and not p.locator(".page").count()
    huge.delete_page(150)
    p.set_input_files(
        "#files",
        dict(name="150.pdf", mimeType="application/pdf", buffer=huge.tobytes()),
    )
    wait()
    assert p.locator(".page").count() == 150
    p.click("#copy")
    assert "150" in p.inner_text("#status")
    with fitz.open(stream=save(), filetype="pdf") as d:
        assert len(d) == 150
    print("PASS mixed PDF/A, protection, split, invalid range and page limits")
    assert not errors, errors
    print("PASS release checks")


if __name__ == "__main__":
    with sync_playwright() as pw:
        proxy = os.getenv("HTTPS_PROXY") if sys.argv[1].startswith("https:") else None
        b = pw.chromium.launch(
            executable_path=os.getenv("CHROMIUM_PATH"),
            args=["--disable-gpu"],
            proxy={"server": proxy} if proxy else None,
        )
        check(
            b.new_page(ignore_https_errors=bool(os.getenv("TEST_IGNORE_TLS"))),
            sys.argv[1],
            Path(sys.argv[2]) if len(sys.argv) > 2 else None,
        )
        b.close()
