<script lang="ts">
  import { db } from '../store.svelte';
  import { fmtQty, money, plural, rateFor, round2, yearOf } from '../calc';
  import type { WorkEntry } from '../types';

  let { entry = $bindable(), id = 'work-form', onsubmit }:
    { entry: WorkEntry; id?: string; onsubmit: () => void } = $props();

  const customers = $derived(db.customers.filter((c) => !c.archived || c.id === entry.customerId).sort((a, b) => a.name.localeCompare(b.name)));
  const services = $derived(db.services.filter((s) => !s.archived || s.id === entry.serviceId));
  const svc = $derived(db.services.find((s) => s.id === entry.serviceId));
  const yearRate = $derived(entry.serviceId && entry.date ? rateFor(db.rates, entry.serviceId, entry.date) : undefined);
  const rate = $derived(entry.rateOverride ?? yearRate);
  const amount = $derived(rate !== undefined && entry.quantity ? round2(entry.quantity * rate) : undefined);
  let override = $state(entry.rateOverride !== null);

  function toggleOverride() {
    override = !override;
    entry.rateOverride = override ? (yearRate ?? 0) : null;
  }

  function submit(e: Event) {
    e.preventDefault();
    if (!entry.customerId || !entry.serviceId || !entry.date || !(entry.quantity > 0)) return;
    onsubmit();
    override = entry.rateOverride !== null;
  }
</script>

<form {id} class="wf" onsubmit={submit}>
  <label class="field customer">Customer
    <select required bind:value={entry.customerId}>
      <option value="" disabled>Choose…</option>
      {#each customers as c}<option value={c.id}>{c.name}</option>{/each}
    </select>
  </label>
  <label class="field">Date<input type="date" required bind:value={entry.date} /></label>
  <label class="field service">Work done
    <select required bind:value={entry.serviceId}>
      <option value="" disabled>Choose…</option>
      {#each services as s}<option value={s.id}>{s.name} (per {s.unit})</option>{/each}
    </select>
  </label>
  <label class="field qty">Quantity{svc ? ` (${plural(svc.unit, 2)})` : ''}
    <input type="number" required min="0" step="any" bind:value={entry.quantity} />
  </label>
  <label class="field notes">Notes (shown on invoice)<input bind:value={entry.notes} placeholder="e.g. Top field, 6-layer wrap" /></label>

  <div class="rateinfo">
    {#if override}
      <label class="field">Rate (€)<input type="number" step="0.01" min="0" bind:value={entry.rateOverride} style="width:7rem" /></label>
    {:else if entry.serviceId && entry.date}
      {#if yearRate !== undefined}
        <span class="muted">{yearOf(entry.date)} rate:</span> <strong>{money(yearRate)}</strong>/{svc?.unit}
      {:else}
        <span class="badge warn">No {yearOf(entry.date)} rate set</span>
      {/if}
    {/if}
    <button type="button" class="link" onclick={toggleOverride}>{override ? 'Use standard rate' : 'Custom rate'}</button>
    {#if amount !== undefined}
      <span class="amount">{fmtQty(entry.quantity)} × {money(rate!)} = <strong>{money(amount)}</strong></span>
    {/if}
  </div>
</form>

<style>
  .wf { display: grid; grid-template-columns: 2fr 1fr 2fr 1fr; gap: 0.7rem; align-items: end; }
  .notes { grid-column: 1 / 3; }
  .rateinfo { grid-column: 3 / 5; display: flex; align-items: center; gap: 0.6rem; flex-wrap: wrap; min-height: 2.3rem; }
  .amount { margin-left: auto; }
  @media (max-width: 760px) {
    .wf { grid-template-columns: 1fr 1fr; }
    .notes, .rateinfo { grid-column: 1 / -1; }
  }
</style>
