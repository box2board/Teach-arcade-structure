# PDF Workspace

The Creation Tools section of /tools/ links to /tools/pdf-workspace/. Run npm ci and npm run build:pdf before serving public/ locally. The site build copies the same pinned browser modules and licenses. Files stay in browser memory. OCR runs locally with English trained data. Browser AI may require a model download and device support. No API keys or document upload service are used.

## Test checklist

- Combine a two-page text PDF with a worksheet image. Drag, move, duplicate, rotate, delete, undo and export a reordered range. Check page numbers and stamps on portrait and landscape pages. Open a split ZIP.
- Fill a form, apply and verify the printed answers. Draw, place a signature, replace a text line, highlight, undo marks and apply. Undo at packet level and verify original text selection returns.
- Verify lossless and grayscale image output, blank metadata, password prompt and unlocked re-export. Start over clears the password. Reload to release all history.
- Test OCR and image extraction on a scanned page. Reopen DOCX, XLSX and PPTX in independent readers. Try out-of-bounds ranges, empty documents, unsupported files and files over 25 MB.
- Validate the generated files with a school Chromebook and check model availability separately.

## Scope compared with https://pdfcandy.com/

- Page organization, layout, common annotations, image signatures, document metadata, password protection and compression are local. Page edits rasterize the edited page. Text replacement paints over detected lines. Whiteout and cropping are not secure redaction. Form filling flattens supported fields. Keep originals for interactive fields, signed files and bookmarks. Repair is limited to files the parsers can recover.
- Office, ebook and markup imports extract text. Office exports use text, estimated cells or page images. ZIP and CBZ accept images. SVG output embeds a raster. OCR exports text, not a searchable PDF. Complex scripts, diagrams and exact formatting may be lost.
- Summary, questions and translation from English depend on compatible browser models. Managed devices may disable them.
- Remaining gaps include native text reflow, layout-preserving Office conversions, PDF/A, legacy Office binaries, CAD, Publisher, Pages, DjVu, MOBI, XPS, HWP, CHM, WPS, EML, RTF import, CBR, Illustrator and URL capture. No external fallback sends files off device.

Limits are 25 MB per source, 150 pages, 20 undo steps. Large renders and archive expansion have separate limits. Use short page ranges on memory-constrained devices.
