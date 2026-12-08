<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import { db } from '../store.svelte';
  import { addDays, fmtDate, fmtQty, invoiceTotals, lineAmount, money, plural, today, uid, workAmount, workToLine, discountLabel } from '../calc';
  import { TEMPLATES, downloadPdf, pdfBlobUrl, printPdf, renderPdf } from '../pdf';
  import type { Invoice, InvoiceLine, TemplateId } from '../types';

  let { invoice, preselect = [], onclose }:
    { invoice: Invoice | null; preselect?: string[]; onclose: () => void } = $props();

  const s = db.settings;
  const isNew = untrack(() => !invoice);
  const autoNumber = `${s.invoicePrefix}${String(s.nextInvoiceNumber).padStart(4, '0')}`;

  function fresh(): Invoice {
    const customerId = preselect.length ? db.work.find((w) => w.id === preselect[0])?.customerId ?? '' : '';
    const issue = today();
    return {
      id: uid(), number: autoNumber, customerId, issueDate: issue, dueDate: addDays(issue, s.paymentTermsDays),
      lines: db.work.filter((w) => preselect.includes(w.id)).map((w) => workToLine(db, w)),
      discountType: 'none', discountValue: 0, discountLabel: 'Discount',
      vatEnabled: s.vatEnabled, vatRate: s.vatRate, template: s.defaultTemplate,
      notes: s.defaultNotes, status: 'draft', paidDate: null,
    };
  }

  // Working copy; db is only touched on save.
  let inv: Invoice = $state(untrack(() => (invoice ? structuredClone($state.snapshot(invoice)) : fresh())));

  const customers = $derived(db.customers.filter((c) => !c.archived || c.id === inv.customerId).sort((a, b) => a.name.localeCompare(b.name)));
  const included = $derived(new Set(inv.lines.map((l) => l.workId).filter(Boolean)));
  /** Work for this customer that is free to add (not on another invoice). */
  const available = $derived(
    db.work
      .filter((w) => w.customerId === inv.customerId && (!w.invoiceId || w.invoiceId === inv.id))
      .sort((a, b) => a.date.localeCompare(b.date)),
  );
  const totals = $derived(invoiceTotals(inv));
  const svcName = (id: string) => db.services.find((x) => x.id === id)?.name ?? '';
  const numberClash = $derived(db.invoices.some((i) => i.id !== inv.id && i.number.trim() === inv.number.trim()));

  function changeCustomer() {
    inv.lines = inv.lines.filter((l) => !l.workId); // keep manual lines only
  }

  function toggleWork(id: string) {
    if (included.has(id)) inv.lines = inv.lines.filter((l) => l.workId !== id);
    else inv.lines.push(workToLine(db, db.work.find((w) => w.id === id)!));
  }
  function addAllWork() {
    for (const w of available) if (!included.has(w.id)) inv.lines.push(workToLine(db, w));
  }
  function addManualLine() {
    inv.lines.push({ workId: null, date: inv.issueDate, description: '', quantity: 1, unit: 'job', rate: 0 });
  }
  function removeLine(l: InvoiceLine) {
    inv.lines = inv.lines.filter((x) => x !== l);
  }

  function setIssueDate(v: string) {
    inv.issueDate = v;
    if (v) inv.dueDate = addDays(v, s.paymentTermsDays);
  }

  function save(status?: Invoice['status']) {
    if (!inv.customerId) return alert('Choose a customer.');
    if (!inv.lines.length) return alert('Add at least one line to the invoice.');
    if (!inv.number.trim()) return alert('Enter an invoice number.');
    if (numberClash && !confirm(`Invoice number ${inv.number} is already used. Save anyway?`)) return;
    if (status) inv.status = status;
    if (inv.status === 'paid' && !inv.paidDate) inv.paidDate = today();
    if (inv.status !== 'paid') inv.paidDate = null;

    const snap = $state.snapshot(inv) as Invoice;
    const ids = new Set(snap.lines.map((l) => l.workId).filter(Boolean));
    for (const w of db.work) {
      if (ids.has(w.id)) w.invoiceId = snap.id;
      else if (w.invoiceId === snap.id) w.invoiceId = null;
    }
    const i = db.invoices.findIndex((x) => x.id === snap.id);
    if (i >= 0) db.invoices[i] = snap;
    else {
      db.invoices.push(snap);
      if (snap.number === autoNumber) db.settings.nextInvoiceNumber++;
    }
    onclose();
  }

  // ---- Live Typst preview ----
  let previewUrl = $state('');
  let previewErr = $state('');
  let rendering = $state(false);
  let lastPdf: Uint8Array | null = $state.raw(null);
  let timer: ReturnType<typeof setTimeout>;

  $effect(() => {
    // track everything that can change the PDF
    const key = JSON.stringify([inv, db.business, db.settings.accent, db.settings.paymentTermsDays]);
    clearTimeout(timer);
    timer = setTimeout(() => refresh(key), 350);
  });

  async function refresh(_key: string) {
    if (!inv.customerId) { previewErr = 'Choose a customer to see a preview.'; return; }
    rendering = true;
    try {
      const pdf = await renderPdf($state.snapshot(db) as typeof db, $state.snapshot(inv) as Invoice);
      lastPdf = pdf;
      const old = previewUrl;
      previewUrl = pdfBlobUrl(pdf);
      if (old) setTimeout(() => URL.revokeObjectURL(old), 1000);
      previewErr = '';
    } catch (e) {
      previewErr = (e as Error).message;
    } finally {
      rendering = false;
    }
  }
  onDestroy(() => { clearTimeout(timer); if (previewUrl) URL.revokeObjectURL(previewUrl); });

  const fileName = $derived(`Invoice ${inv.number} - ${db.customers.find((c) => c.id === inv.customerId)?.name ?? ''}.pdf`.replace(/[/\\?%*:|"<>]/g, '-'));
</script>

<div class="editor">
  <div class="form stack">
    <div class="row">
      <button onclick={onclose}>← Back</button>
      <h2 style="margin:0">{isNew ? 'New invoice' : `Invoice ${invoice?.number}`}</h2>
    </div>

    <section class="panel grid">
      <label class="field">Customer
        <select bind:value={inv.customerId} onchange={changeCustomer} disabled={!isNew && inv.lines.some((l) => l.workId)}>
          <option value="" disabled>Choose…</option>
          {#each customers as c}<option value={c.id}>{c.name}</option>{/each}
        </select>
      </label>
      <div class="grid three">
        <label class="field">Invoice no.<input bind:value={inv.number} class:bad={numberClash} /></label>
        <label class="field">Issue date<input type="date" value={inv.issueDate} onchange={(e) => setIssueDate(e.currentTarget.value)} /></label>
        <label class="field">Due date<input type="date" bind:value={inv.dueDate} /></label>
      </div>
      {#if numberClash}<span class="badge warn">That number is already used by another invoice</span>{/if}
    </section>

    {#if inv.customerId}
      <section class="panel">
        <div class="row" style="align-items:center">
          <h3 style="margin:0">Work to include</h3>
          <span class="spacer"></span>
          {#if available.some((w) => !included.has(w.id))}<button class="small" onclick={addAllWork}>Add all</button>{/if}
        </div>
        {#if available.length === 0}
          <p class="muted">No un-invoiced work logged for this customer.</p>
        {:else}
          <ul class="worklist">
            {#each available as w (w.id)}
              {@const amt = workAmount(db, w)}
              <li>
                <label class="check">
                  <input type="checkbox" checked={included.has(w.id)} onchange={() => toggleWork(w.id)} />
                  <span>{fmtDate(w.date)} · {svcName(w.serviceId)} · {fmtQty(w.quantity)}{#if w.notes} · <em>{w.notes}</em>{/if}</span>
                  <span class="spacer"></span>
                  {#if amt === undefined}<span class="badge warn">no rate</span>{:else}<span class="num">{money(amt)}</span>{/if}
                </label>
              </li>
            {/each}
          </ul>
        {/if}
      </section>

      <section class="panel">
        <h3>Invoice lines</h3>
        {#if inv.lines.length === 0}
          <p class="muted">Tick work above, or add a line by hand.</p>
        {:else}
          <div class="lines-wrap"><table class="data lines">
            <thead><tr><th>Date</th><th>Description</th><th class="num">Qty</th><th>Unit</th><th class="num">Rate €</th><th class="num">Amount</th><th></th></tr></thead>
            <tbody>
              {#each inv.lines as l}
                <tr>
                  <td><input type="date" bind:value={l.date} /></td>
                  <td><input bind:value={l.description} placeholder="Description" class="desc" /></td>
                  <td><input type="number" step="any" bind:value={l.quantity} class="n" /></td>
                  <td><input bind:value={l.unit} class="u" list="units" /></td>
                  <td><input type="number" step="0.01" bind:value={l.rate} class="n" class:bad={!l.rate} /></td>
                  <td class="num">{money(lineAmount(l))}</td>
                  <td><button class="small danger" onclick={() => removeLine(l)} aria-label="Remove line">✕</button></td>
                </tr>
              {/each}
            </tbody>
          </table></div>
        {/if}
        <button class="small" style="margin-top:.6rem" onclick={addManualLine}>+ Add line by hand</button>
        <p class="muted sm">Lines are a copy of the logged work. Editing them here changes the invoice only, not the work log.</p>
      </section>

      <section class="panel grid">
        <h3 style="margin:0">Discount &amp; VAT</h3>
        <div class="row">
          <label class="field">Discount
            <select bind:value={inv.discountType}>
              <option value="none">No discount</option>
              <option value="percent">Percentage (%)</option>
              <option value="fixed">Fixed amount (€)</option>
            </select>
          </label>
          {#if inv.discountType !== 'none'}
            <label class="field">{inv.discountType === 'percent' ? '%' : '€'}<input type="number" step="0.01" min="0" bind:value={inv.discountValue} style="width:6.5rem" /></label>
            <label class="field" style="flex:1">Label on invoice<input bind:value={inv.discountLabel} placeholder="Discount" /></label>
          {/if}
        </div>
        <div class="row" style="align-items:center">
          <label class="check"><input type="checkbox" bind:checked={inv.vatEnabled} /> Charge VAT</label>
          {#if inv.vatEnabled}
            <label class="check">at <input type="number" step="0.1" min="0" bind:value={inv.vatRate} style="width:5rem" /> %</label>
          {/if}
        </div>
        <table class="totals">
          <tbody>
            <tr><td>Subtotal</td><td class="num">{money(totals.subtotal)}</td></tr>
            {#if totals.discount > 0}<tr><td>{discountLabel(inv)}</td><td class="num">−{money(totals.discount)}</td></tr>{/if}
            {#if inv.vatEnabled}
              <tr><td>Net</td><td class="num">{money(totals.net)}</td></tr>
              <tr><td>VAT @ {fmtQty(inv.vatRate)}%</td><td class="num">{money(totals.vat)}</td></tr>
            {/if}
            <tr class="grand"><td>Total</td><td class="num">{money(totals.total)}</td></tr>
          </tbody>
        </table>
      </section>

      <section class="panel grid">
        <h3 style="margin:0">Template &amp; notes</h3>
        <div class="templates">
          {#each Object.entries(TEMPLATES) as [id, t]}
            <label class="tpl" class:on={inv.template === id}>
              <input type="radio" bind:group={inv.template} value={id as TemplateId} />
              <strong>{t.label}</strong><small class="muted">{t.blurb}</small>
            </label>
          {/each}
        </div>
        <label class="field">Notes on invoice<textarea rows="2" bind:value={inv.notes}></textarea></label>
      </section>

      <div class="row actions">
        <label class="field">Status
          <select bind:value={inv.status}>
            <option value="draft">Draft</option><option value="issued">Issued (sent)</option><option value="paid">Paid</option>
          </select>
        </label>
        <span class="spacer"></span>
        <button onclick={onclose}>Cancel</button>
        <button class="primary" onclick={() => save()}>Save invoice</button>
      </div>
    {/if}
  </div>

  <aside class="preview">
    <div class="row pv-bar">
      <strong>Preview</strong>
      {#if rendering}<span class="muted sm">updating…</span>{/if}
      <span class="spacer"></span>
      <button class="small" disabled={!lastPdf} onclick={() => lastPdf && printPdf(lastPdf)}>🖨 Print</button>
      <button class="small" disabled={!lastPdf} onclick={() => lastPdf && downloadPdf(lastPdf, fileName)}>⬇ Save PDF</button>
    </div>
    {#if previewErr}
      <div class="pv-msg">{previewErr}</div>
    {:else if previewUrl}
      <iframe title="Invoice preview" src={previewUrl + '#view=FitH&toolbar=0'}></iframe>
    {:else}
      <div class="pv-msg muted">Loading Typst…</div>
    {/if}
  </aside>
</div>

<datalist id="units">{#each ['bale', 'acre', 'hectare', 'hour', 'load', 'tonne', 'day', 'job'] as u}<option value={u}></option>{/each}</datalist>

<style>
  .editor { display: grid; grid-template-columns: minmax(0, 1fr) minmax(340px, 40%); gap: 1.2rem; align-items: start; }
  .preview { position: sticky; top: 4.6rem; display: flex; flex-direction: column; height: calc(100vh - 6rem); }
  .pv-bar { align-items: center; margin-bottom: 0.4rem; }
  iframe, .pv-msg { flex: 1; width: 100%; border: 1px solid var(--line); border-radius: var(--radius); background: #e9eae4; }
  .pv-msg { padding: 1rem; white-space: pre-wrap; font-size: 0.85rem; }
  .three { grid-template-columns: repeat(3, 1fr); }
  .worklist { list-style: none; padding: 0; margin: 0.5rem 0 0; max-height: 260px; overflow: auto; }
  .worklist li label { display: flex; width: 100%; padding: 0.3rem 0.2rem; border-bottom: 1px dashed var(--line); }
  .lines-wrap { overflow-x: auto; }
  table.lines th { padding: 0.3rem 0.25rem; }
  table.lines td { padding: 0.25rem; }
  table.lines input { width: 100%; padding: 0.3rem 0.35rem; }
  table.lines input[type='date'] { width: 8.2rem; font-size: 0.85rem; }
  input.n { width: 4.6rem !important; text-align: right; }
  input.u { width: 4.5rem !important; }
  input.desc { min-width: 8rem; }
  .bad { border-color: #d99a2b !important; background: var(--warn-soft); }
  .sm { font-size: 0.82rem; }
  .totals { margin-left: auto; min-width: 260px; border-collapse: collapse; }
  .totals td { padding: 0.2rem 0.4rem; }
  .totals .grand td { border-top: 2px solid var(--accent); font-weight: 700; font-size: 1.1rem; padding-top: 0.4rem; }
  .templates { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.5rem; }
  .tpl { border: 1px solid var(--line); border-radius: 6px; padding: 0.55rem 0.7rem; cursor: pointer; display: flex; flex-direction: column; }
  .tpl input { position: absolute; opacity: 0; pointer-events: none; }
  .tpl.on { border-color: var(--accent); background: var(--accent-soft); box-shadow: inset 0 0 0 1px var(--accent); }
  .actions { align-items: end; }
  @media (max-width: 980px) {
    .editor { grid-template-columns: 1fr; }
    .preview { position: static; height: 80vh; }
  }
</style>
