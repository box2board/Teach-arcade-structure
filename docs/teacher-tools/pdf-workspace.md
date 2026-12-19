# PDF Workspace capability index

The December 17, 2026 review found 98 distinct English tool pages across the [catalog](https://pdfcandy.com/tools.html) and [homepage](https://pdfcandy.com/). Each row links to the relevant public page. The list includes related entry points, such as Word and DOCX. A listing describes the workflow and its limits. It does not certify file fidelity or every vendor option.

[Teach Arcade tool directory data](../../public/tools/pdf-workspace/tools.json) drives the searchable dialog. Open Creation Tools → PDF Workspace → Browse 98 tools. Choose a tool, add files and check Preview before downloading. The preview shows layout changes, prior to final compression and encryption.

## Cross-cutting differences

- Local file picking, drop, multi-file packets, downloads, split ZIP and device sharing where supported. No connected Drive or Dropbox accounts, hosted download links, email delivery, QR sharing, online accounts or saved cloud history. Files stay on the device unless the user explicitly shares an output. Web import contacts the requested page without credentials. Browser models can require additional downloads.
- Up to 25 MB per input, 150 pages and 20 undo steps. Reload to discard the session. Test heavy files separately on managed Chromebooks. The optional Office engine downloads about 78 MB compressed and expands to about 237 MB before execution. Enable it under Import options for supported modern Office files. Older Office formats and RTF request it automatically. Scoped cross-origin isolation is required.
- Keep originals for interactive fields, signed files and bookmarks. The editor keeps supported text selectable and adds vector marks. Flattening converts an edited page to an image. Crop, whiteout and metadata omission are unsafe for redaction. Find and replace works within individual horizontal text objects and substitutes standard fonts. Check the preview for overflow.
- Office exports infer structure from page geometry. Check tables, text placement and reading order. OCR supports up to two languages at once from 18 available. Recognition accuracy varies by scan. Read with AI can recognize image-only pages in English.
- Available means the main action is implemented. Limited identifies material differences. Experimental marks specialty paths requiring representative documents or independent validation. Device dependent covers browser models and website access restrictions.

## Reading models

Each model runs on the device. Documents and prompts are kept in the tab. The first request downloads only the selected model and runtime. The browser may keep model files in Cache Storage and may evict them. New downloads need network access. Hosting and bandwidth quotas still apply.

- English summaries use [T5-small](https://huggingface.co/Xenova/t5-small/tree/4e0d91096b13cb313b43a14f35fdbb311a6d9728) via Transformers.js. Approximate initial transfer is 91 MB. Long pages are split into sections. Verify generated details with the original.
- English questions use [DistilBERT SQuAD](https://huggingface.co/Xenova/distilbert-base-cased-distilled-squad/tree/bdbb0a5e9c617c3c7ea9f3cbaf2be3ad871bcd7d), about 77 MB. It extracts answers from up to six candidate passages per question. It can miss relevant text, especially on scans, and cannot reliably perform calculations or synthesize across pages. The chat carries forward the previous question for pronouns.
- English translation uses Mozilla models packaged by Langle and the Bergamot worker. Each language takes about 36 MB plus a shared 5 MB runtime. The output is a new text document with page references. Original formatting and artwork are omitted.
- Schools that block Hugging Face or have limited memory may see clearly labeled excerpts for summary and chat. The browser built-in engine remains optional. Other translation languages require it. No paid inference endpoint, API key or remote document upload is used.

## Verification

Run npm ci, npm run build:pdf and node tests/pdf-workspace.mjs. Serve public/ with the headers in vercel.json. Use a clean browser session for the first Office test.

Chromium checks included search, preview, zoom, visual cropping, undo and redo, split ranges, numbering, multilingual OCR, searchable PDF, readable PDF/A output with archival metadata, rendered Office imports, multi-page image archives and text extraction from specialty files. The new image-only PDF/A export was independently checked on two samples. Validate each final archival file. Representative samples do not establish every format variant. The new browser modules have license notices under modules/licenses.txt after build. Review distribution obligations, especially the GPL decoders, before production.

### Preview release checks

Run `python tests/pdf-workspace-release.py <site-root> <output-directory>` against a built preview. It uses generated classroom files. Run `verapdf --format text --flavour 2b <output-directory>/pdfa-*.pdf` separately. The directory check selects all 98 actions, which include overlapping routes. It does not test every proprietary file variant.

- PDF/A-2b is experimental. The earlier Office path retained unembedded fonts in a nested object. The new path renders JPEG pages up to 216 dpi (9 megapixels and 4800 pixels per side), embeds an sRGB profile, and records the archival metadata and file identifier. It removes searchability, interactive content and text selection. Keep the source. Two fixtures passed veraPDF 1.30.4 with profile 2b, including one containing a scan and a rotated page. This is sample coverage only.
- Check the three Office round trips both as text and with Preserve Office layout enabled. Text import uses the saved spreadsheet value where available and shows the expression for an uncalculated formula. It does not recalculate the workbook. Optional Office layout is memory intensive. Cancellation stops the active import and idle workers are discarded after one minute.
- Compare digital and scanned pages with English and Spanish selected. Check OCR output for errors, especially numbers and table headings. Scan recognition and searchable export cannot guarantee accuracy.
- Before production, test on a managed Chromebook with school filtering and inspect distribution obligations for the DjVu and DWG decoders, HEIC conversion, Office, OCR and the model packs. The generated credits provide package versions, license notices and source references. They do not constitute a legal review.

### Phase 1 browser checks

Chromium tests used a generated two-page worksheet with a graphic, a table with a missing value and a separate scan. Reopen DOCX, XLSX and PPTX downloads with independent readers and check for editable text, tables, images, numeric cells, missing values and slide count. Check English and Spanish OCR together on a mixed packet. Replace one of two matches, export, undo and compare extracted text on both pages. Compare print order for handouts and booklets. Test photo optimization with uncompressed RGB input and verify digital text survives. A 30-page repeated worksheet exercised packet handling. Managed Chromebook performance remains unverified.

## Public tool index

| Reference | Workspace coverage | Implementation and boundaries |
|---|---|---|
| [Add Image to PDF](https://pdfcandy.com/add-image-to-pdf.html) | Available | Choose a JPG or PNG and drag a rectangle to place it. |
| [Add Text to PDF](https://pdfcandy.com/add-text-to-pdf.html) | Available | Place selectable text in a standard font with custom size and color. Flatten for unsupported characters. |
| [Annotate PDF](https://pdfcandy.com/annotate-pdf.html) | Available | Add vector lines, arrows, ellipses, rectangles and freehand marks. Undo or redo changes. |
| [Create PDF](https://pdfcandy.com/create-pdf.html) | Available | Add blank Letter pages, then add text, drawings and pictures. |
| [Edit PDF Text](https://pdfcandy.com/edit-pdf-text.html) | Limited | Review exact matches across pages and replace supported horizontal text objects with standard fonts. Scans and fragmented lines may need visual editing. |
| [Highlight PDF](https://pdfcandy.com/highlight-pdf.html) | Available | Drag to highlight an area, or select underline or strikethrough. |
| [PDF Editor](https://pdfcandy.com/edit-pdf.html) | Limited | Add selectable text, vector marks, signatures and pictures. Edit supported text or flatten the edited page for visual corrections. |
| [PDF Filler](https://pdfcandy.com/pdf-filler.html) | Limited | Fill supported AcroForm controls at import and flatten, or add marks and dates manually. |
| [Sign PDF](https://pdfcandy.com/sign-pdf.html) | Available | Draw a signature. Use Text to type or Image to place a saved signature. No certificate signing. |
| [Whiteout PDF](https://pdfcandy.com/whiteout-pdf.html) | Available | Cover an area with white. Underlying text can remain accessible. Never use this for redaction. |
| [Extract Images from PDF](https://pdfcandy.com/extract-images.html) | Limited | Extract supported embedded raster images as PNG files. Vector art is excluded. |
| [Extract Text from PDF](https://pdfcandy.com/extract-text.html) | Limited | Export selectable text from the current range. Use OCR for scanned pages. |
| [PDF Converter](https://pdfcandy.com/pdf-converter.html) | Available | Choose a document, image or text format for the selected page range. |
| [PDF OCR](https://pdfcandy.com/pdf-ocr.html) | Limited | Choose up to two of 18 languages, adjust quality and contrast, and skip digital pages. Export text, Word or searchable PDF. |
| [PDF to BMP](https://pdfcandy.com/pdf-to-bmp.html) | Available | Render one image per page. Multiple images download in a ZIP. |
| [PDF to CSV](https://pdfcandy.com/pdf-to-csv.html) | Limited | Infer rows and gaps from positioned text. Check merged columns and missing values. Formula-like fields are escaped. |
| [PDF to DOCX](https://pdfcandy.com/pdf-to-docx.html) | Limited | Rebuild editable paragraphs, simple tables, images and page breaks. Fonts and complex layouts may change. |
| [PDF to EPUB](https://pdfcandy.com/pdf-to-epub.html) | Limited | Export the text in reading order without the original layout. |
| [PDF to Excel](https://pdfcandy.com/pdf-to-excel.html) | Limited | Infer cells from positions, preserve common numeric values and create a sheet per page. Check column alignment. Formulas cannot be recovered. |
| [PDF to GIF](https://pdfcandy.com/pdf-to-gif.html) | Available | Render one image per page. Multiple images download in a ZIP. |
| [PDF to Image](https://pdfcandy.com/pdf-to-image.html) | Available | Render one image per page. Multiple images download in a ZIP. |
| [PDF to JPG](https://pdfcandy.com/pdf-to-jpg.html) | Available | Render one image per page. Multiple images download in a ZIP. |
| [PDF to MOBI](https://pdfcandy.com/pdf-to-mobi.html) | Limited | Create a text-only MOBI 6 book from selectable PDF text. |
| [PDF to ODT](https://pdfcandy.com/pdf-to-odt.html) | Limited | Export the text in reading order without the original layout. |
| [PDF to PDF/A](https://pdfcandy.com/pdf-to-pdfa.html) | Experimental | Create an image-only PDF/A-2b copy. Text loses search and selection. Keep your original and validate the copy before archiving. |
| [PDF to PNG](https://pdfcandy.com/pdf-to-png.html) | Available | Render one image per page. Multiple images download in a ZIP. |
| [PDF to PPT](https://pdfcandy.com/pdf-to-ppt.html) | Limited | Export editable horizontal text over page artwork or choose full-page images for visual fidelity. Font substitutions may affect spacing. |
| [PDF to RTF](https://pdfcandy.com/pdf-to-rtf.html) | Limited | Export the text in reading order without the original layout. |
| [PDF to SVG](https://pdfcandy.com/pdf-to-svg.html) | Limited | Export supported paths, text and embedded images as SVG. Choose image mode for complex pages. |
| [PDF to TIFF](https://pdfcandy.com/pdf-to-tiff.html) | Available | Render one image per page. Multiple images download in a ZIP. |
| [PDF to Word](https://pdfcandy.com/pdf-to-word.html) | Limited | Rebuild editable paragraphs, simple tables, images and page breaks. Fonts and complex layouts may change. |
| [Crop PDF](https://pdfcandy.com/crop-pdf.html) | Limited | Drag to crop or set margins. Hidden content may remain in the file. |
| [Delete PDF Pages](https://pdfcandy.com/delete-pages.html) | Available | Delete a selected page or range, with undo. |
| [Extract Pages from PDF](https://pdfcandy.com/extract-pages-from-pdf.html) | Available | Download one page or enter a range. Use split for separate files. |
| [Merge PDF](https://pdfcandy.com/merge-pdf.html) | Available | Combine documents and photos in import order. Reorder thumbnails before export. |
| [Organize PDF Pages](https://pdfcandy.com/organize-pdf.html) | Available | Combine, duplicate, rotate, reverse, select odd or even pages and prepare two-up, four-up or booklet layouts. |
| [Rearrange PDF Pages](https://pdfcandy.com/rearrange-pdf.html) | Available | Drag pages, use arrows, reverse order or enter a custom sequence. |
| [Rotate PDF](https://pdfcandy.com/rotate-pdf.html) | Available | Rotate a single thumbnail or a page range in 90° steps. |
| [Split PDF](https://pdfcandy.com/split-pdf.html) | Available | Split by source, individual pages, halves, fixed groups or custom ranges. |
| [Add Header and Footer to PDF](https://pdfcandy.com/header-footer.html) | Available | Add header and footer text with alignment and color controls. |
| [Add Page Numbers to PDF](https://pdfcandy.com/add-page-numbers.html) | Available | Choose one of nine positions, three number styles, a start number and optional cover skips. |
| [Add Watermark to PDF](https://pdfcandy.com/add-watermark.html) | Available | Place translucent text or a JPG or PNG logo in one of nine positions. |
| [Compress PDF](https://pdfcandy.com/compress-pdf.html) | Available | Repack, optimize compatible photos while keeping text, or flatten to JPEG. Savings depend on image encoding and content. |
| [Edit PDF Metadata](https://pdfcandy.com/edit-pdf-meta.html) | Limited | Use the output name as title and set author and subject for the new packet. |
| [Flatten PDF](https://pdfcandy.com/flatten-pdf.html) | Limited | Render pages as images, including visible marks. Interactive fields and selectable text are lost. |
| [Grayscale PDF](https://pdfcandy.com/pdf-to-black-and-white.html) | Limited | Render grayscale page images for printing. Selectable text is lost. |
| [Protect PDF](https://pdfcandy.com/protect-pdf.html) | Available | Set a password to encrypt exported PDFs with AES-256. |
| [Remove PDF Metadata](https://pdfcandy.com/remove-metadata.html) | Limited | Omit the output document info dictionary. This does not sanitize embedded objects. |
| [Repair PDF](https://pdfcandy.com/repair-pdf.html) | Limited | Automatic fallback to qpdf on parse failure. Severely damaged files may be unrecoverable. |
| [Resize PDF](https://pdfcandy.com/resize-pdf.html) | Available | Fit pages to Letter, Legal, A3, A4 or A5 while respecting orientation. |
| [Unlock PDF](https://pdfcandy.com/unlock-pdf.html) | Available | Open a protected file with its password and export without a new password. |
| [Chat with PDF](https://pdfcandy.com/pdf-chat.html) | Available | Ask factual questions in English and check answers against cited pages. Follow up or save the conversation. |
| [PDF Summarizer](https://pdfcandy.com/pdf-summarizer.html) | Available | Generate brief or detailed English summaries by page with T5. Save the result as a PDF or text. |
| [PDF Viewer](https://pdfcandy.com/pdf-reader.html) | Limited | Preview the packet with stamps, navigate by page number, zoom and search selectable text. |
| [Translate PDF](https://pdfcandy.com/pdf-translator.html) | Available | Translate English into Spanish, French, Italian or Portuguese on this device. Additional languages depend on the browser. Save text or a new PDF. |
| [AI to PDF](https://pdfcandy.com/ai-to-pdf.html) | Limited | Requires an Illustrator document saved with an embedded PDF representation. |
| [BMP to PDF](https://pdfcandy.com/bmp-to-pdf.html) | Available | Decode the image and fit it to a Letter page. |
| [CBR to PDF](https://pdfcandy.com/cbr-to-pdf.html) | Experimental | Extract JPG, PNG and WebP comic pages from supported RAR files. |
| [CBZ to PDF](https://pdfcandy.com/cbz-to-pdf.html) | Available | Import comic images sorted by filename. |
| [CHM to PDF](https://pdfcandy.com/chm-to-pdf.html) | Experimental | Extract readable HTML topic text from compiled help files. |
| [CSV to PDF](https://pdfcandy.com/csv-to-pdf.html) | Available | Import CSV as text or use the optional Office layout engine. |
| [DOCX to PDF](https://pdfcandy.com/docx-to-pdf.html) | Available | Enable Office layout to retain formatting, or import text only. |
| [DWG to PDF](https://pdfcandy.com/dwg-to-pdf.html) | Experimental | Basic model-space lines, polylines and circles only. Other geometry and text may be absent. |
| [DXF to PDF](https://pdfcandy.com/dxf-to-pdf.html) | Limited | Plot basic 2D lines, polylines and circles only. Complex geometry is omitted. |
| [DjVu to PDF](https://pdfcandy.com/djvu-to-pdf.html) | Limited | Render bundled DjVu pages as images. External page dependencies are unsupported. |
| [EML to PDF](https://pdfcandy.com/eml-to-pdf.html) | Limited | Convert email subject, sender, date and body to text. Attachments are excluded. |
| [EPUB to PDF](https://pdfcandy.com/epub-to-pdf.html) | Limited | Extract chapter text in filename order. Images and book styling are omitted. |
| [Excel to PDF](https://pdfcandy.com/excel-to-pdf.html) | Available | Import XLS or XLSX. Standard XLSX import extracts cells. Use Office layout for formatting. |
| [FB2 to PDF](https://pdfcandy.com/fb2-to-pdf.html) | Limited | Extract FB2 paragraphs. Illustrations are omitted. |
| [GIF to PDF](https://pdfcandy.com/gif-to-pdf.html) | Limited | Render a single frame of each GIF. |
| [HEIC to PDF](https://pdfcandy.com/heic-to-pdf.html) | Available | Decode the image and fit it to a Letter page. |
| [HEIF to PDF](https://pdfcandy.com/heif-to-pdf.html) | Available | Decode the image and fit it to a Letter page. |
| [HTML to PDF](https://pdfcandy.com/html-to-pdf.html) | Limited | Extract HTML text or use Office layout on saved HTML. Scripts are not run. |
| [HWP to PDF](https://pdfcandy.com/hwp-to-pdf.html) | Experimental | Extract paragraph text from supported unlocked HWP 5 files. |
| [Image to PDF](https://pdfcandy.com/image-to-pdf.html) | Available | Combine supported photos and graphics as Letter pages. |
| [JFIF to PDF](https://pdfcandy.com/jfif-to-pdf.html) | Available | Decode the image and fit it to a Letter page. |
| [JPG to PDF](https://pdfcandy.com/jpg-to-pdf.html) | Available | Decode the image and fit it to a Letter page. |
| [MOBI to PDF](https://pdfcandy.com/mobi-to-pdf.html) | Limited | Extract text from unencrypted plain or PalmDOC-compressed MOBI books. |
| [Markdown to PDF](https://pdfcandy.com/md-to-pdf.html) | Limited | Print Markdown source text. Formatting syntax is preserved. |
| [ODT to PDF](https://pdfcandy.com/odt-to-pdf.html) | Available | Choose Office layout for formatting or import text only. |
| [PAGES to PDF](https://pdfcandy.com/pages-to-pdf.html) | Limited | Use an embedded Quick Look PDF or explicitly import only the cover preview. |
| [PNG to PDF](https://pdfcandy.com/png-to-pdf.html) | Available | Decode the image and fit it to a Letter page. |
| [PPT to PDF](https://pdfcandy.com/ppt-to-pdf.html) | Available | Legacy slides use the optional Office engine. |
| [PPTX to PDF](https://pdfcandy.com/pptx-to-pdf.html) | Available | Choose Office layout for rendered slides, or extract slide text. |
| [PUB to PDF](https://pdfcandy.com/pub-to-pdf.html) | Experimental | Attempt text extraction from a Publisher Quill stream. No layout or images. |
| [RTF to PDF](https://pdfcandy.com/rtf-to-pdf.html) | Available | Render formatted RTF with the optional Office engine. |
| [SVG to PDF](https://pdfcandy.com/svg-to-pdf.html) | Limited | Render SVG graphics as a page image. |
| [TIFF to PDF](https://pdfcandy.com/tiff-to-pdf.html) | Available | Render frames from supported TIFF images as individual pages. |
| [TXT to PDF](https://pdfcandy.com/txt-to-pdf.html) | Available | Wrap plain text on Letter pages. |
| [URL to PDF](https://pdfcandy.com/url-to-pdf.html) | Device dependent | Read text from public HTTPS pages that allow browser cross-origin access. No script rendering. |
| [WPS to PDF](https://pdfcandy.com/wps-to-pdf.html) | Experimental | Extract text from Quill-based Microsoft Works documents. Other WPS variants may fail. |
| [WebP to PDF](https://pdfcandy.com/webp-to-pdf.html) | Available | Decode the image and fit it to a Letter page. |
| [Word to PDF](https://pdfcandy.com/word-to-pdf.html) | Available | DOC and DOCX. Legacy files require the Office engine. |
| [XML to PDF](https://pdfcandy.com/xml-to-pdf.html) | Limited | Print XML source as plain text. |
| [XPS to PDF](https://pdfcandy.com/xps-to-pdf.html) | Limited | Extract Unicode glyph text only. Paths and outlines are omitted. |
| [ZIP to PDF](https://pdfcandy.com/zip-to-pdf.html) | Limited | Import a ZIP of supported images in natural filename order. |
| [eBook to PDF](https://pdfcandy.com/ebook-to-pdf.html) | Limited | Extract text from supported EPUB, MOBI and FB2 books. |
| [Convert to PDF](https://pdfcandy.com/convert-to-pdf.html) | Available | Add local files to combine them into a single packet. |

See [shared browser AI and device testing](teach-arcade-ai.md) for the model lifecycle and managed Chromebook checks.
