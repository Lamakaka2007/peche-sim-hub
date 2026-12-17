# PraktiQ

PraktiQ is a vocational BakuStore e-commerce data simulator. It is a static, browser-only application with no backend; progress is stored in localStorage. Its minimalist typography and navigation follow the supplied reference project.

## Run locally

Python 3 is required. From this folder run:

```powershell
python -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000). Stop the server with Ctrl+C.

## Features

- Azerbaijani dashboard and four-stage BakuStore scenario with 36 seeded sales records.
- Editable, sortable, searchable data table; issue filter, duplicate removal, CSV import/export, and reset.
- Cleaning assessment based on remaining data quality issues.
- SQL.js SQLite WASM executes SQL in the browser against the cleaned records.
- Pyodide runs Python with Pandas in the browser; the initial run downloads the runtime and package.
- Report validation and skill scorecard based on dataset metrics and completed lab work.
- Beginner mode uses 36 records; Intermediate adds eight more records, advanced SQL/Pandas tasks, fewer hints, and a 12-minute cleaning challenge.
- Print styles for the report and final assessment.
- Separate CNC Operator Simulator with an interactive Three.js VMC, editable G-code, voxel stock removal, run/pause/step controls, and measured part inspection.

## Network note

The app itself is local, but the SQL.js and Pyodide/Pandas runtimes are loaded from public CDNs. Python execution requires the first runtime/package download. Three.js and OrbitControls are also loaded from jsDelivr for the CNC module. If a CDN is unavailable or the browser is offline, CDN-backed engines may not initialize.
