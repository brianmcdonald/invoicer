<script lang="ts">
  import { db, defaultData, replaceAll } from '../store.svelte';
  import { exportInvoicesCsv, exportJson, exportWorkCsv, readBackup } from '../io';
  import { invoiceTotals } from '../calc';
  import { TEMPLATES } from '../pdf';
  import type { TemplateId } from '../types';

  const b = $derived(db.business);
  const s = $derived(db.settings);

  let importMsg = $state('');
  let fileInput: HTMLInputElement;

  async function doImport(e: Event) {
    const file = (e.currentTarget as HTMLInputElement).files?.[0];
    (e.currentTarget as HTMLInputElement).value = '';
    if (!file) return;
    try {
      const data = await readBackup(file);
      const summary = `${data.customers.length} customers, ${data.work.length} work entries, ${data.invoices.length} invoices`;
      if (!confirm(`Import "${file.name}" (${summary})?\n\nThis REPLACES everything currently in the app. Export a backup first if you're unsure.`)) return;
      replaceAll(data);
      importMsg = `Imported ${summary}.`;
    } catch (err) {
      importMsg = 'Import failed: ' + (err as Error).message;
    }
  }

  function resetAll() {
    if (!confirm('Erase ALL customers, work, invoices and settings from this browser?')) return;
    if (!confirm('Really erase everything? This cannot be undone unless you have an exported backup.')) return;
    replaceAll(defaultData());
  }

  const invTotals = (id: string) => invoiceTotals(db.invoices.find((i) => i.id === id)!);
</script>

<div class="stack">
  <h2>Settings &amp; data</h2>

  <section class="panel grid">
    <h3>Your business (appears on invoices)</h3>
    <div class="grid cols-2">
      <label class="field">Business / trading name<input bind:value={b.name} /></label>
      <label class="field">Tagline<input bind:value={b.tagline} placeholder="Agricultural Contractor" /></label>
      <label class="field">Address<textarea rows="3" bind:value={b.address} placeholder="One line per row"></textarea></label>
      <div class="grid">
        <label class="field">Phone<input type="tel" bind:value={b.phone} /></label>
        <label class="field">Email<input type="email" bind:value={b.email} /></label>
      </div>
      <label class="field">VAT number<input bind:value={b.vatNumber} placeholder="IE…" /></label>
      <label class="field">Invoice footer<input bind:value={b.footer} /></label>
    </div>
    <h3>Bank details for payment</h3>
    <div class="grid cols-2">
      <label class="field">Account name<input bind:value={b.accountName} /></label>
      <label class="field">Bank<input bind:value={b.bankName} /></label>
      <label class="field">IBAN<input bind:value={b.iban} /></label>
      <label class="field">BIC<input bind:value={b.bic} /></label>
    </div>
  </section>

  <section class="panel grid">
    <h3>Invoice defaults</h3>
    <div class="grid cols-2">
      <label class="field">Invoice number prefix<input bind:value={s.invoicePrefix} /></label>
      <label class="field">Next invoice number<input type="number" min="1" bind:value={s.nextInvoiceNumber} /></label>
      <label class="field">Payment terms (days, 0 = on receipt)<input type="number" min="0" bind:value={s.paymentTermsDays} /></label>
      <div class="field">Default VAT
        <div class="row" style="align-items:center">
          <label class="check"><input type="checkbox" bind:checked={s.vatEnabled} /> Charge VAT</label>
          <label class="check">at <input type="number" step="0.1" min="0" bind:value={s.vatRate} style="width:5rem" /> %</label>
        </div>
      </div>
      <label class="field">Default template
        <select bind:value={s.defaultTemplate}>
          {#each Object.entries(TEMPLATES) as [id, t]}<option value={id as TemplateId}>{t.label} — {t.blurb}</option>{/each}
        </select>
      </label>
      <label class="field">Accent colour<span class="row"><input type="color" bind:value={s.accent} style="width:3.5rem;padding:2px" /><input bind:value={s.accent} style="width:7rem" /></span></label>
      <label class="field" style="grid-column:1/-1">Default notes on new invoices<textarea rows="2" bind:value={s.defaultNotes}></textarea></label>
    </div>
    <p class="muted sm">Settings save automatically. Existing invoices keep their own VAT, template and notes.</p>
  </section>

  <section class="panel grid">
    <h3>Backup, export &amp; import</h3>
    <p class="muted">Everything is stored in this browser only. Export a backup regularly, and use it to move your records to another computer.</p>
    <div class="row">
      <button class="primary" onclick={() => exportJson(db)}>⬇ Export full backup (.json)</button>
      <button onclick={() => fileInput.click()}>⬆ Import backup…</button>
      <input type="file" accept=".json,application/json" bind:this={fileInput} onchange={doImport} hidden />
    </div>
    {#if importMsg}<p class={importMsg.startsWith('Import failed') ? 'notice' : 'badge paid'}>{importMsg}</p>{/if}
    <div class="row">
      <button onclick={() => exportWorkCsv(db)}>Work log (.csv)</button>
      <button onclick={() => exportInvoicesCsv(db, invTotals)}>Invoice list (.csv)</button>
      <span class="muted sm">Spreadsheet-friendly, for your accountant.</span>
    </div>
  </section>

  <section class="panel row" style="align-items:center">
    <div><strong>Start over</strong><div class="muted sm">Erase all data stored in this browser.</div></div>
    <span class="spacer"></span>
    <button class="danger" onclick={resetAll}>Erase everything…</button>
  </section>
</div>

<style>
  .sm { font-size: 0.83rem; }
  h3 { margin-top: 0.3rem; }
</style>
