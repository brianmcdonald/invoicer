# Farm Invoicer

Invoicing for William & Paul Mc Donald's farm contracting work. It runs entirely in the browser: Svelte 5 for the UI, and
[Typst](https://typst.app) compiled to WebAssembly ([typst.ts](https://github.com/Myriad-Dreamin/typst.ts)) to make the PDFs. Nothing goes to a server.

## Features

- **Work log**: record work per customer (date, service, quantity, notes). The rate comes from that year's price list, or you can set a custom rate on the entry.
- **Customers**: add, edit, archive or delete customers. A customer with history can only be archived, so records stay intact.
- **Services & rates**: services charged per bale, acre, hour, load and so on, with a price per year. *Add year* copies the previous year's rates and can apply a % increase.
- **Invoices**: tick logged work and choose *Create invoice*. You can add lines by hand, apply a % or fixed € **discount**, turn **VAT** on or off (default 13.5%), and pick a **template** (Classic, Modern or Minimal). The PDF preview updates as you edit. Invoices go from Draft to Issued to Paid, and the list shows which are overdue.
- **PDF / Print**: *Save PDF* downloads the invoice; *Print* opens the browser's print dialog.
- **Export / import**: a full JSON backup that you can restore on any computer, plus CSV exports of the work log and invoice list for the accountant.

Data is saved automatically in the browser's local storage. **Export a backup regularly.** Clearing the browser's data, or using a different browser or computer, starts from empty until you import a backup.

## Running

```sh
npm install
npm run dev        # development at http://localhost:5173
npm run build      # static site in dist/
npm run preview    # serve the built site
```

`dist/` is a static site that can be served from any folder or web host. It needs to be served over http(s): opening `index.html` straight from disk won't load the Typst WebAssembly. The first PDF takes a few seconds while the compiler (~11 MB gzipped) loads. After that it's quick.

## Customising templates

The templates are plain Typst files in `src/lib/templates/`. Each one reads `/data.json`, whose shape is built in
`invoiceData()` in `src/lib/pdf.ts`. To try a template with the Typst CLI, save some sample data as `data.json` in
the same folder and run:

```sh
typst compile --root . --font-path public/fonts src/lib/templates/classic.typ out.pdf
```

To add a template, create a `.typ` file, register it in `TEMPLATES` in `src/lib/pdf.ts`, and add its id to `TemplateId` in `src/lib/types.ts`.

Bundled fonts (in `public/fonts/`, all SIL Open Font License): Libertinus Serif, IBM Plex Sans, DejaVu Sans Mono.
