// Classic — serif, traditional letterhead with ruled table.
#let d = json("/data.json")
#let b = d.business
#let c = d.customer
#let inv = d.invoice
#let t = d.totals
#let accent = rgb(d.accent)

#set document(title: "Invoice " + inv.number, author: b.name)
#set page(paper: "a4", margin: (x: 2.2cm, top: 2cm, bottom: 2.4cm),
  footer: context [
    #set text(8pt, fill: luma(110))
    #line(length: 100%, stroke: 0.4pt + luma(180))
    #grid(columns: (1fr, auto), b.footer, [Page #counter(page).display() of #counter(page).final().first()])
  ])
#set text(font: "Libertinus Serif", size: 10.5pt, lang: "en")
#set par(leading: 0.55em)

#grid(columns: (1fr, auto), align: (left, right),
  [
    #text(22pt, weight: "bold", fill: accent, b.name) \
    #if b.tagline != "" [#text(style: "italic", b.tagline) \ ]
    #for l in b.address [#l \ ]
    #if b.phone != "" [Tel: #b.phone \ ]
    #if b.email != "" [#b.email \ ]
    #if b.vatNumber != "" [VAT No: #b.vatNumber]
  ],
  [
    #text(26pt, weight: "semibold", tracking: 2pt, fill: luma(60), "INVOICE")
    #v(4pt)
    #table(columns: 2, stroke: none, inset: (x: 4pt, y: 2.5pt), align: (right, left),
      [*Invoice No:*], inv.number,
      [*Date:*], inv.issueDate,
      [*Due:*], inv.dueDate,
    )
  ],
)

#v(10pt)
#line(length: 100%, stroke: 1.2pt + accent)
#v(6pt)

#text(9pt, weight: "bold", fill: accent, "BILL TO") \
#text(weight: "bold", c.name) \
#for l in c.address [#l \ ]

#v(12pt)

#table(
  columns: (auto, 1fr, auto, auto, auto),
  align: (left, left, right, right, right),
  stroke: (x, y) => if y == 0 { (top: 0.8pt + accent, bottom: 0.8pt + accent) } else { (bottom: 0.3pt + luma(200)) },
  inset: (x: 6pt, y: 5pt),
  table.header([*Date*], [*Description*], [*Qty*], [*Rate*], [*Amount*]),
  ..d.lines.map(l => (l.date, l.description, l.qty + " " + l.unit, l.rate, l.amount)).flatten(),
)

#v(6pt)
#align(right, block(width: 48%, table(
  columns: (1fr, auto), stroke: none, align: (left, right), inset: (x: 6pt, y: 3.5pt),
  [Subtotal], t.subtotal,
  ..if t.showDiscount { (t.discountLabel, "−" + t.discount) } else { () },
  ..if t.showVat { ([Net], t.net, t.vatLabel, t.vat) } else { () },
  table.hline(stroke: 0.8pt + accent),
  text(weight: "bold", size: 12pt)[Total Due], text(weight: "bold", size: 12pt, t.total),
)))

#if inv.notes != "" [
  #v(10pt)
  #text(weight: "bold", "Notes") \
  #inv.notes
]

#v(1fr)
#if b.bankName != "" or b.iban != "" [
  #block(width: 100%, inset: 10pt, stroke: 0.5pt + luma(180), radius: 2pt)[
    #text(weight: "bold", "Payment details") \
    #if inv.terms != "" [#inv.terms \ ]
    #if b.accountName != "" [Account name: #b.accountName \ ]
    #if b.bankName != "" [Bank: #b.bankName \ ]
    #if b.iban != "" [IBAN: #b.iban \ ]
    #if b.bic != "" [BIC: #b.bic \ ]
    Please quote invoice number *#inv.number* with your payment.
  ]
]
