<script lang="ts">
  import { db } from '../store.svelte';
  import { ui } from '../ui.svelte';
  import { effectiveRate, fmtDate, fmtQty, money, plural, today, uid, workAmount } from '../calc';
  import type { WorkEntry } from '../types';
  import WorkForm from './WorkForm.svelte';
  import Modal from './Modal.svelte';

  let { onInvoice }: { onInvoice: () => void } = $props();

  const blank = (prev?: WorkEntry): WorkEntry => ({
    id: '', customerId: prev?.customerId ?? '', serviceId: prev?.serviceId ?? '', date: prev?.date ?? today(),
    quantity: null as unknown as number, // empty box until typed
    rateOverride: null, notes: '', invoiceId: null,
  });
  let draft: WorkEntry = $state(blank());
  let formKey = $state(0);
  let flash = $state('');

  function add() {
    db.work.push({ ...$state.snapshot(draft), id: uid() });
    flash = 'Work logged.';
    setTimeout(() => (flash = ''), 2000);
    draft = blank(draft); // keep customer, service and date for quick entry of the next job
    formKey++;
  }

  // Filters
  let fCustomer = $state('');
  let fStatus: 'open' | 'invoiced' | 'all' = $state('open');
  let fYear = $state('');
  const years = $derived([...new Set(db.work.map((w) => w.date.slice(0, 4)))].sort().reverse());

  const custName = (id: string) => db.customers.find((c) => c.id === id)?.name ?? '—';
  const svc = (id: string) => db.services.find((s) => s.id === id);
  const invNo = (id: string | null) => db.invoices.find((i) => i.id === id)?.number;

  const rows = $derived(
    db.work
      .filter((w) => !fCustomer || w.customerId === fCustomer)
      .filter((w) => fStatus === 'all' || (fStatus === 'open' ? !w.invoiceId : !!w.invoiceId))
      .filter((w) => !fYear || w.date.startsWith(fYear))
      .sort((a, b) => b.date.localeCompare(a.date) || custName(a.customerId).localeCompare(custName(b.customerId))),
  );
  const total = $derived(rows.reduce((s, w) => s + (workAmount(db, w) ?? 0), 0));

  // Selection → invoice
  let selected: string[] = $state([]);
  const selCustomers = $derived(new Set(selected.map((id) => db.work.find((w) => w.id === id)?.customerId)));
  const openRows = $derived(rows.filter((w) => !w.invoiceId));
  const allOpenSelected = $derived(openRows.length > 0 && openRows.every((w) => selected.includes(w.id)));
  $effect(() => {
    // drop selections that are no longer visible / open
    const visible = new Set(openRows.map((w) => w.id));
    if (selected.some((id) => !visible.has(id))) selected = selected.filter((id) => visible.has(id));
  });

  function toggleAll() {
    selected = allOpenSelected ? [] : openRows.map((w) => w.id);
  }

  function invoiceSelected() {
    if (selCustomers.size !== 1) return;
    ui.newInvoice = { customerId: [...selCustomers][0]!, workIds: [...selected] };
    selected = [];
    onInvoice();
  }

  // Edit
  let editing: WorkEntry | null = $state(null);
  let editOpen = $state(false);
  function edit(w: WorkEntry) {
    editing = { ...w };
    editOpen = true;
  }
  function saveEdit() {
    const i = db.work.findIndex((w) => w.id === editing!.id);
    db.work[i] = $state.snapshot(editing!);
    editOpen = false;
  }
  function remove(w: WorkEntry) {
    if (confirm(`Delete this ${svc(w.serviceId)?.name ?? ''} entry for ${custName(w.customerId)} on ${fmtDate(w.date)}?`)) {
      db.work = db.work.filter((x) => x.id !== w.id);
    }
  }
</script>

<div class="stack">
  <section class="panel">
    <div class="row head"><h2>Log work</h2>{#if flash}<span class="badge paid">{flash}</span>{/if}</div>
    {#if db.customers.length === 0}
      <p class="notice">Add a customer first (Customers tab), then come back here to log work.</p>
    {:else}
      {#key formKey}
        <WorkForm bind:entry={draft} id="add-work" onsubmit={add} />
      {/key}
      <div class="row" style="justify-content:flex-end;margin-top:.7rem">
        <button class="primary" type="submit" form="add-work">Add to log</button>
      </div>
    {/if}
  </section>

  <section class="stack">
    <div class="row">
      <h2 style="margin:0">Work log</h2>
      <span class="spacer"></span>
      <select bind:value={fCustomer} aria-label="Filter customer">
        <option value="">All customers</option>
        {#each [...db.customers].sort((a, b) => a.name.localeCompare(b.name)) as c}<option value={c.id}>{c.name}</option>{/each}
      </select>
      <select bind:value={fStatus} aria-label="Filter status">
        <option value="open">Not yet invoiced</option>
        <option value="invoiced">Invoiced</option>
        <option value="all">All work</option>
      </select>
      <select bind:value={fYear} aria-label="Filter year">
        <option value="">All years</option>
        {#each years as y}<option value={y}>{y}</option>{/each}
      </select>
    </div>

    {#if selected.length}
      <div class="panel row selbar">
        <strong>{selected.length} selected</strong>
        {#if selCustomers.size > 1}
          <span class="muted">— pick entries for one customer to invoice them together</span>
        {/if}
        <span class="spacer"></span>
        <button onclick={() => (selected = [])}>Clear</button>
        <button class="primary" disabled={selCustomers.size !== 1} onclick={invoiceSelected}>Create invoice →</button>
      </div>
    {/if}

    {#if rows.length === 0}
      <div class="panel empty">No work entries {fStatus === 'open' ? 'waiting to be invoiced' : 'match these filters'}.</div>
    {:else}
      <div class="table-wrap">
        <table class="data">
          <thead>
            <tr>
              <th style="width:2rem"><input type="checkbox" checked={allOpenSelected} disabled={!openRows.length} onchange={toggleAll} aria-label="Select all" /></th>
              <th>Date</th><th>Customer</th><th>Work</th><th class="num">Qty</th><th class="num">Rate</th><th class="num">Amount</th><th>Status</th><th></th>
            </tr>
          </thead>
          <tbody>
            {#each rows as w (w.id)}
              {@const s = svc(w.serviceId)}
              {@const rate = effectiveRate(db, w)}
              <tr>
                <td>{#if !w.invoiceId}<input type="checkbox" bind:group={selected} value={w.id} aria-label="Select" />{/if}</td>
                <td>{fmtDate(w.date)}</td>
                <td>{custName(w.customerId)}</td>
                <td>{s?.name}{#if w.notes}<div class="muted sm">{w.notes}</div>{/if}</td>
                <td class="num">{fmtQty(w.quantity)} {plural(s?.unit ?? '', w.quantity)}</td>
                <td class="num">
                  {#if rate === undefined}<span class="badge warn" title="Set a rate on the Services & rates tab">no rate</span>
                  {:else}{money(rate)}{#if w.rateOverride !== null}<span title="Custom rate">*</span>{/if}{/if}
                </td>
                <td class="num">{rate === undefined ? '—' : money(workAmount(db, w)!)}</td>
                <td>{#if w.invoiceId}<span class="badge issued">{invNo(w.invoiceId) ?? 'invoiced'}</span>{:else}<span class="badge">open</span>{/if}</td>
                <td class="num">
                  {#if !w.invoiceId}
                    <button class="small" onclick={() => edit(w)}>Edit</button>
                    <button class="small danger" onclick={() => remove(w)} aria-label="Delete">✕</button>
                  {/if}
                </td>
              </tr>
            {/each}
          </tbody>
          <tfoot>
            <tr><td colspan="6" class="num muted">Total shown</td><td class="num"><strong>{money(total)}</strong></td><td colspan="2"></td></tr>
          </tfoot>
        </table>
      </div>
    {/if}
  </section>
</div>

<Modal bind:open={editOpen} title="Edit work entry" wide>
  {#if editing}<WorkForm bind:entry={editing} id="edit-work" onsubmit={saveEdit} />{/if}
  {#snippet actions()}
    <button onclick={() => (editOpen = false)}>Cancel</button>
    <button class="primary" type="submit" form="edit-work">Save</button>
  {/snippet}
</Modal>

<style>
  .head { align-items: center; }
  .sm { font-size: 0.83rem; }
  .selbar { align-items: center; background: var(--accent-soft); border-color: #c8dbc3; }
  tfoot td { border-bottom: none; padding: 0.6rem; }
</style>
