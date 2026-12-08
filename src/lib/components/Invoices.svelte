<script lang="ts">
  import { db } from '../store.svelte';
  import { ui } from '../ui.svelte';
  import { fmtDate, invoiceTotals, money, today } from '../calc';
  import { downloadPdf, printPdf, renderPdf } from '../pdf';
  import type { Invoice } from '../types';
  import InvoiceEditor from './InvoiceEditor.svelte';

  // Editor: null = list view; 'new' = new invoice; otherwise the invoice being edited.
  let editing: Invoice | 'new' | null = $state(null);
  let preselect: string[] = $state([]);

  // Arriving from the work log with a selection
  if (ui.newInvoice) {
    preselect = ui.newInvoice.workIds;
    ui.newInvoice = null;
    editing = 'new';
  }

  let fStatus: '' | 'draft' | 'issued' | 'paid' | 'overdue' = $state('');
  let fCustomer = $state('');
  let busy = $state('');

  const isOverdue = (i: Invoice) => i.status === 'issued' && i.dueDate < today();
  const custName = (id: string) => db.customers.find((c) => c.id === id)?.name ?? '—';

  const list = $derived(
    db.invoices
      .filter((i) => !fCustomer || i.customerId === fCustomer)
      .filter((i) => !fStatus || (fStatus === 'overdue' ? isOverdue(i) : i.status === fStatus))
      .sort((a, b) => b.issueDate.localeCompare(a.issueDate) || b.number.localeCompare(a.number)),
  );
  const outstanding = $derived(db.invoices.filter((i) => i.status === 'issued').reduce((s, i) => s + invoiceTotals(i).total, 0));
  const overdueCount = $derived(db.invoices.filter(isOverdue).length);

  async function pdf(i: Invoice, action: 'print' | 'save') {
    busy = i.id + action;
    try {
      const bytes = await renderPdf(db, i);
      if (action === 'print') printPdf(bytes);
      else downloadPdf(bytes, `Invoice ${i.number} - ${custName(i.customerId)}.pdf`.replace(/[/\\?%*:|"<>]/g, '-'));
    } catch (e) {
      alert('Could not create PDF:\n' + (e as Error).message);
    } finally {
      busy = '';
    }
  }

  function setStatus(i: Invoice, status: Invoice['status']) {
    i.status = status;
    i.paidDate = status === 'paid' ? today() : null;
  }

  function remove(i: Invoice) {
    const msg = i.status === 'draft'
      ? `Delete draft invoice ${i.number}? Its work will go back to "not yet invoiced".`
      : `Invoice ${i.number} has been ${i.status}. Deleting it may leave a gap in your numbering.\n\nDelete anyway? Its work will go back to "not yet invoiced".`;
    if (!confirm(msg)) return;
    for (const w of db.work) if (w.invoiceId === i.id) w.invoiceId = null;
    db.invoices = db.invoices.filter((x) => x.id !== i.id);
  }

  function close() {
    editing = null;
    preselect = [];
  }
</script>

{#if editing}
  <InvoiceEditor invoice={editing === 'new' ? null : editing} {preselect} onclose={close} />
{:else}
  <div class="stack">
    <div class="row">
      <h2 style="margin:0">Invoices</h2>
      <span class="spacer"></span>
      <select bind:value={fCustomer} aria-label="Filter customer">
        <option value="">All customers</option>
        {#each [...db.customers].sort((a, b) => a.name.localeCompare(b.name)) as c}<option value={c.id}>{c.name}</option>{/each}
      </select>
      <select bind:value={fStatus} aria-label="Filter status">
        <option value="">All statuses</option>
        <option value="draft">Draft</option>
        <option value="issued">Issued (unpaid)</option>
        <option value="overdue">Overdue</option>
        <option value="paid">Paid</option>
      </select>
      <button class="primary" onclick={() => (editing = 'new')}>+ New invoice</button>
    </div>

    <div class="row kpis">
      <div class="panel kpi"><small class="muted">Outstanding</small><strong>{money(outstanding)}</strong></div>
      <div class="panel kpi"><small class="muted">Overdue</small><strong class:danger={overdueCount}>{overdueCount}</strong></div>
      <div class="panel kpi"><small class="muted">Invoices</small><strong>{db.invoices.length}</strong></div>
    </div>

    {#if list.length === 0}
      <div class="panel empty">
        {db.invoices.length ? 'No invoices match these filters.' : 'No invoices yet. Tick work in the Work log and choose "Create invoice", or start a new one here.'}
      </div>
    {:else}
      <div class="table-wrap">
        <table class="data">
          <thead><tr><th>No.</th><th>Customer</th><th>Issued</th><th>Due</th><th class="num">Total</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {#each list as i (i.id)}
              <tr>
                <td><button class="link" onclick={() => (editing = i)}>{i.number}</button></td>
                <td>{custName(i.customerId)}</td>
                <td>{fmtDate(i.issueDate)}</td>
                <td>{fmtDate(i.dueDate)}</td>
                <td class="num">{money(invoiceTotals(i).total)}</td>
                <td>
                  {#if isOverdue(i)}<span class="badge overdue">overdue</span>
                  {:else}<span class="badge {i.status}">{i.status}{i.status === 'paid' && i.paidDate ? ' ' + fmtDate(i.paidDate) : ''}</span>{/if}
                </td>
                <td class="num actions">
                  {#if i.status === 'draft'}<button class="small" onclick={() => setStatus(i, 'issued')}>Mark sent</button>
                  {:else if i.status === 'issued'}<button class="small" onclick={() => setStatus(i, 'paid')}>Mark paid</button>{/if}
                  <button class="small" disabled={!!busy} onclick={() => pdf(i, 'print')}>{busy === i.id + 'print' ? '…' : '🖨'}<span class="sr">Print</span></button>
                  <button class="small" disabled={!!busy} onclick={() => pdf(i, 'save')}>{busy === i.id + 'save' ? '…' : 'PDF'}</button>
                  <button class="small" onclick={() => (editing = i)}>Open</button>
                  <button class="small danger" onclick={() => remove(i)} aria-label="Delete">✕</button>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  </div>
{/if}

<style>
  .kpis { align-items: stretch; }
  .kpi { display: flex; flex-direction: column; min-width: 160px; padding: 0.7rem 1rem; }
  .kpi strong { font-size: 1.35rem; }
  .danger { color: var(--danger); }
  .actions { white-space: nowrap; }
  .actions button { margin-left: 0.15rem; }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
</style>
