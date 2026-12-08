// Minimal — light sans, lots of white space, monospaced figures.
#let d = json("/data.json")
#let b = d.business
#let c = d.customer
#let inv = d.invoice
#let t = d.totals
#let accent = rgb(d.accent)
#let num(x) = text(font: "DejaVu Sans Mono", size: 0.9em, x)
#let label(x) = text(7pt, fill: luma(130), tracking: 1.2pt, upper(x))

#set document(title: "Invoice " + inv.number, author: b.name)
#set page(paper: "a4", margin: (x: 2.5cm, top: 2.5cm, bottom: 2.5cm),
  footer: context align(center, text(7.5pt, fill: luma(150))[#b.footer #h(1em) #counter(page).display()]))
#set text(font: "IBM Plex Sans", weight: "light", size: 9.5pt, lang: "en")

#grid(columns: (1fr, auto),
  text(13pt, weight: "medium", b.name),
  text(13pt, fill: accent, "Invoice " + inv.number),
)
#v(28pt)

#grid(columns: (1fr, 1fr, 1fr), column-gutter: 14pt,
  [
    #label("To") \
    #text(weight: "regular", c.name) \
    #for l in c.address [#l \ ]
  ],
  [
    #label("From") \
    #for l in b.address [#l \ ]
    #if b.phone != "" [#b.phone \ ]
    #if b.email != "" [#b.email \ ]
    #if b.vatNumber != "" [VAT #b.vatNumber]
  ],
  [
    #label("Date") \ #inv.issueDate \
    #v(4pt)
    #label("Due") \ #inv.dueDate
  ],
)

#v(32pt)
#table(
  columns: (auto, 1fr, auto, auto, auto),
  align: (left, left, right, right, right),
  stroke: none,
  inset: (x: 0pt, y: 6pt),
  column-gutter: 14pt,
  table.header(label("Date"), label("Description"), label("Qty"), label("Rate"), label("Amount")),
  table.hline(stroke: 0.5pt + luma(60)),
  ..d.lines.map(l => (num(l.date), l.description, num(l.qty) + " " + text(fill: luma(110), l.unit), num(l.rate), num(l.amount))).flatten(),
)
#line(length: 100%, stroke: 0.5pt + luma(60))

#align(right, block(width: 42%, table(
  columns: (1fr, auto), stroke: none, align: (left, right), inset: (x: 0pt, y: 3.5pt),
  label("Subtotal"), num(t.subtotal),
  ..if t.showDiscount { (label(t.discountLabel), num("−" + t.discount)) } else { () },
  ..if t.showVat { (label("Net"), num(t.net), label(t.vatLabel), num(t.vat)) } else { () },
  table.cell(colspan: 2, inset: (y: 8pt), grid(columns: (1fr, auto),
    text(weight: "medium", "Total"), text(weight: "medium", fill: accent, size: 13pt, num(t.total)))),
)))

#if inv.notes != "" [
  #v(14pt)
  #label("Notes") \
  #inv.notes
]

#v(1fr)
#if b.bankName != "" or b.iban != "" [
  #label("Payment") \
  #if inv.terms != "" [#inv.terms \ ]
  #if b.accountName != "" [#b.accountName · ]
  #if b.bankName != "" [#b.bankName · ]
  #if b.iban != "" [IBAN #num(b.iban) · ]
  #if b.bic != "" [BIC #num(b.bic) · ]
  Ref #num(inv.number)
]
