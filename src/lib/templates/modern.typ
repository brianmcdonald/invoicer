// Modern — sans-serif with a coloured header band and striped rows.
#let d = json("/data.json")
#let b = d.business
#let c = d.customer
#let inv = d.invoice
#let t = d.totals
#let accent = rgb(d.accent)
#let soft = accent.lighten(88%)

#set document(title: "Invoice " + inv.number, author: b.name)
#set page(paper: "a4", margin: (x: 1.8cm, top: 1.6cm, bottom: 2.2cm),
  footer: context [
    #set text(7.5pt, fill: luma(120))
    #grid(columns: (1fr, auto), b.footer, [#counter(page).display() / #counter(page).final().first()])
  ])
#set text(font: "IBM Plex Sans", size: 9.5pt, lang: "en")

#pad(x: -1.8cm, top: -1.6cm, block(width: 100%, inset: (x: 1.8cm, top: 1.4cm, bottom: 1.1cm), fill: accent, above: 0pt)[
  #set text(fill: white)
  #grid(columns: (1fr, auto), align: (left + bottom, right + bottom),
    [
      #text(20pt, weight: "bold", b.name) \
      #if b.tagline != "" [#text(weight: "light", b.tagline)]
    ],
    [
      #text(28pt, weight: "light", tracking: 1pt, "Invoice") \
      #text(weight: "medium", inv.number)
    ],
  )
])

#v(14pt)
#grid(columns: (1fr, 1fr, auto), column-gutter: 16pt,
  [
    #text(7.5pt, weight: "bold", fill: accent, tracking: 1pt, "BILLED TO") \
    #text(weight: "bold", c.name) \
    #for l in c.address [#l \ ]
  ],
  [
    #text(7.5pt, weight: "bold", fill: accent, tracking: 1pt, "FROM") \
    #for l in b.address [#l \ ]
    #if b.phone != "" [#b.phone \ ]
    #if b.email != "" [#b.email]
  ],
  [
    #table(columns: 2, stroke: none, inset: (x: 0pt, y: 2.5pt), column-gutter: 10pt, align: (left, right),
      text(fill: luma(110), "Issued"), inv.issueDate,
      text(fill: luma(110), "Due"), text(weight: "bold", inv.dueDate),
      ..if b.vatNumber != "" { (text(fill: luma(110), "VAT No"), b.vatNumber) } else { () },
    )
  ],
)

#v(16pt)
#table(
  columns: (auto, 1fr, auto, auto, auto),
  align: (left, left, right, right, right),
  stroke: none,
  fill: (_, y) => if y == 0 { none } else if calc.even(y) { soft } else { none },
  inset: (x: 7pt, y: 6pt),
  table.header(
    ..([Date], [Description], [Qty], [Rate], [Amount]).map(h => text(7.5pt, weight: "bold", fill: accent, tracking: 0.8pt, upper(h)))
  ),
  table.hline(stroke: 1pt + accent),
  ..d.lines.map(l => (l.date, l.description, l.qty + " " + l.unit, l.rate, text(weight: "medium", l.amount))).flatten(),
  table.hline(stroke: 0.5pt + luma(200)),
)

#v(4pt)
#align(right, block(width: 45%, table(
  columns: (1fr, auto), stroke: none, align: (left, right), inset: (x: 7pt, y: 4pt),
  text(fill: luma(100), "Subtotal"), t.subtotal,
  ..if t.showDiscount { (text(fill: luma(100), t.discountLabel), "−" + t.discount) } else { () },
  ..if t.showVat { (text(fill: luma(100), "Net"), t.net, text(fill: luma(100), t.vatLabel), t.vat) } else { () },
  table.cell(colspan: 2, inset: 0pt, block(width: 100%, fill: accent, inset: (x: 7pt, y: 8pt),
    text(fill: white, weight: "bold", size: 11pt, grid(columns: (1fr, auto), [Total due], t.total)))),
)))

#if inv.notes != "" [
  #v(8pt)
  #text(7.5pt, weight: "bold", fill: accent, tracking: 1pt, "NOTES") \
  #inv.notes
]

#v(1fr)
#if b.bankName != "" or b.iban != "" [
  #block(width: 100%, inset: 12pt, fill: soft, radius: 4pt)[
    #text(7.5pt, weight: "bold", fill: accent, tracking: 1pt, "PAYMENT DETAILS") \
    #if inv.terms != "" [#inv.terms \ ]
    #grid(columns: (auto, 1fr), column-gutter: 10pt, row-gutter: 4pt,
      ..if b.accountName != "" { (text(fill: luma(100), "Account"), b.accountName) } else { () },
      ..if b.bankName != "" { (text(fill: luma(100), "Bank"), b.bankName) } else { () },
      ..if b.iban != "" { (text(fill: luma(100), "IBAN"), b.iban) } else { () },
      ..if b.bic != "" { (text(fill: luma(100), "BIC"), b.bic) } else { () },
      text(fill: luma(100), "Reference"), text(weight: "bold", inv.number),
    )
  ]
]
