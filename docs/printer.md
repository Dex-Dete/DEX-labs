# Printer operations

Use the existing DEX Labs password and private HTTPS address on iOS, Windows or Linux. Select Printer, add files or use AirDrop → Print. Pick a preset, apply page ranges and build the preview. Changes invalidate the previous proof. Tap a page number to move it on touch screens. Use × to remove it. The preview and download come from the same A4 PDF. Download is independent of printing.

Check the A4 stock and paper type before confirming. Confirming a job while disconnected queues it until the printer returns. Cancel unwanted jobs before reconnecting. CUPS completion means the spooler finished processing the job. Inspect the output before retrying a failed or uncertain job. Pause or cancel cannot retract data already buffered by a printer.

## Server setup

The physical print host is Linux. Windows browsers use the same server. The Windows launcher still supports the other tools. A Windows-only server has no isolated worker or native spooler bridge. No printer ports, network discovery, cloud uploads or extra login are required.

Use a local USB G2010 with queue G2010_series, CUPS, python3-cups and the tested Canon G2000 series Gutenprint 5.3.5 profile. Keep the working queue and defaults. Verify with lpstat -t and lpoptions -p G2010_series -l. The bridge checks the local socket, queue, model, A4 support and USB presence. A different profile requires review. It never falls back to a default destination. The driver reports 300 and 600 DPI. The other numbers encode modes. Draft and Economy use 300 DPI. Ink saving lightens content separately. Maximum uses High on plain paper and the highest photo mode on Plus Glossy II. Black is inverted grayscale on this driver. Ink-only and full bleed are unavailable without validation.

Install Python 3, bubblewrap with unprivileged user namespaces, util-linux, Ghostscript, LibreOffice Writer, Calc and Impress and the fonts needed for your documents. Install Python dependencies as the service account outside the release tree.

```sh
python3 -m pip install --target "$HOME/.local/share/dex-printer/packages" -r lib/printer/requirements.txt
```

DEX_PRINT_PACKAGES can point at another private package directory. Review third-party license terms before redistribution. A failed sandbox prevents conversion. Never run the renderer directly on untrusted documents. It uses a fresh profile with macros disabled, no network, read-only inputs, limited writable storage and per-process CPU, memory, file size and wall time limits. One request converts at a time. The page cache is generated on demand. Each source can be 128 MiB. A batch can include 20 files and 400 source pages. The final limit is 400 sides including copies. Split large books or reduce effects DPI if a resource limit is reached. CBR is disabled. ZIP and CBZ read raster images without extracting paths. Office font substitution, EPUB reflow and unsupported annotations can affect pagination.

The private printer directory under data/private holds the queue, presets, calibration and documents. New jobs delete the printer copies, previews and pass PDFs when CUPS reports completion of the final pass or cancellation. A short history record with the spooler IDs remains until removed. Removing a job deletes its retained PDF. Removing a source deletes the printer copy. The original local file and separate AirDrop transfer are unchanged. Failed jobs, abandoned drafts and files retained by earlier versions expire under the configured retention period, 24 hours by default. Pending jobs retain their output while waiting for paper. CUPS has its own retention policy. Protect the install and rollback copies. Regular application snapshots exclude the private directory.

## Layout and calibration

The Gutenprint filter reports left and right margins of 10 points, top 9 and bottom 15. A 4 mm side and 6 mm end inset accommodates rounding and either feed orientation. The gray dashed overlay is a guide. Fit preserves aspect ratio. Fill and white-edge trimming require confirmation.

### Light Novel

Upload the original, single-page PDF. Select Light Novel and keep the source range on All. The default puts consecutive pairs on landscape A4. For 40 pages, the preview has 20 A4 sides on 10 sheets. Print odd A4 sides first (1, 3, 5 through 19). Wait for them to finish, reload using your calibration and tap Print even A4 sides. The saved calibration determines stack order and rotation. An incomplete sheet is padded with blanks.

For a center cut, enable Cut & stack before building the preview. This changes which two pages share each side. For 40 pages the first sheet has 1 and 21, backed by 22 and 2. Arrange the sheets front up with the first sheet on top, cut along the center guides and place the left stack over the right. For multiple copies, cut and stack each copy separately.

For a booklet, choose **Fold into A5** under **Finish your light novel**. Each fold contains up to 30 sheets (120 pages). For example, a 160-page book uses sheets 1–30 for pages 1–120 and sheets 31–40 for pages 121–160. Tap a fold in the preview to check its first sheet. After printing both passes, separate the groups by sheet number. Nest each group with its first sheet on the outside and fold along the center. Keep the sections in order. Custom booklets use the same section size.

### First-time duplex setup

1. Finish any photo job and switch to two plain A4 sheets. Choose Set up two-sided printing, preview the test and print the two fronts.
2. Wait until the ink dries. Keep both sheets together. The edge nearest you on the output tray goes at the top of the rear tray. Load upright, blank faces up. If you already started a v1.14.0 test, follow the original printed TOP reference and repeat that same movement on future jobs.
3. Choose Confirm backs once. Hold FRONT 1 upright and turn it like a book. Select the letter on its back and whether the text is upright or upside down. If ink landed on an already printed face, repeat the test.
4. Save calibration and rebuild the preview. Repeat the calibrated reload movement for every job. Recalibrate if the feeding or stacking method changes.

Costs use paper per sheet plus mean sampled darkness times sides times ink price for a fully covered side. Duration uses your seconds per side and excludes manual loading.

## Offline tests

Run npm test for the application and virtual queue. Set DEX_PRINT_PACKAGES to the installed package directory. Run node test/print-render.js for generated B5, image, Office and duplex samples. With Playwright and Chromium installed, run node test/print-mobile.js for an isolated AirDrop and phone layout test. Neither test submits a physical job.
