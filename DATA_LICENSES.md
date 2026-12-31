# Data and licenses

No court opinion and no real deed is kept in this folder.

| What | Where from | Terms |
|---|---|---|
| Court opinions, read once to measure the reader | [Caselaw Access Project, from the Common Pile](https://huggingface.co/datasets/common-pile/caselaw_access_project) on Hugging Face. We used part of it on December 31, 2026 | The data set's page says its opinions are in the public domain. We keep only the counts |
| Clipper (`clipper-lib`) | npm. Finds where two tracts overlap | Boost Software License 1.0 |
| Tesseract.js and its core | npm. Reads scans, in the visitor's browser | Apache License 2.0 |
| English reading model (`@tesseract.js-data/eng`) | npm, copied to `public/scan` when you build | MIT, as the package says |
| PDF.js (`pdfjs-dist`) | npm. Opens PDFs in the browser | Apache License 2.0 |
| pdf-lib | npm. Writes the reports | MIT |
| National Park | `src/fonts/national-park-OFL.txt` | SIL Open Font License 1.1 |
| Courier Prime | `src/fonts/courier-prime-OFL.txt` | SIL Open Font License 1.1 |
| Sample deeds, tracts and names | Made up by us. Email at example.com | Ours |

The lengths of old units (pole 16.5 feet, chain 66 feet, Texas vara 33 1/3 inches) are plain facts.

Other code libraries and their licenses are in `package-lock.json`.
