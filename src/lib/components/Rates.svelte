<script lang="ts">
  import { db } from '../store.svelte';
  import { round2, uid } from '../calc';
  import Modal from './Modal.svelte';

  const UNITS = ['bale', 'acre', 'hectare', 'hour', 'load', 'tonne', 'day', 'job', 'metre'];

  let showArchived = $state(false);
  const years = $derived(Object.keys(db.rates).sort());
  const services = $derived(db.services.filter((s) => showArchived || !s.archived));

  let newName = $state('');
  let newUnit = $state('bale');

  function addService(e: Event) {
    e.preventDefault();
    if (!newName.trim()) return;
    db.services.push({ id: uid(), name: newName.trim(), unit: newUnit.trim() || 'unit', archived: false });
    newName = '';
  }

  function setRate(year: string, id: string, v: string) {
    db.rates[year] ??= {};
    if (v === '') delete db.rates[year][id];
    else db.rates[year][id] = Number(v);
  }

  function removeService(id: string) {
    const s = db.services.find((x) => x.id === id)!;
    const used = db.work.some((w) => w.serviceId === id);
    if (used) {
      if (confirm(`"${s.name}" is used in the work log, so it can't be deleted.\n\nArchive it instead? (Hidden when logging new work.)`)) s.archived = true;
      return;
    }
    if (!confirm(`Delete "${s.name}" and its rates?`)) return;
    db.services = db.services.filter((x) => x.id !== id);
    for (const y of Object.keys(db.rates)) delete db.rates[y][id];
  }

  // New year dialog
  let yearOpen = $state(false);
  let newYear = $state('');
  let copyFrom = $state('');
  let uplift = $state(0);

  function openYear() {
    const last = years.at(-1);
    newYear = String(last ? Number(last) + 1 : new Date().getFullYear());
    copyFrom = last ?? '';
    uplift = 0;
    yearOpen = true;
  }

  function addYear() {
    if (!/^\d{4}$/.test(newYear)) return alert('Enter a 4-digit year.');
    if (db.rates[newYear] && !confirm(`${newYear} already has rates. Overwrite them?`)) return;
    const src = copyFrom ? db.rates[copyFrom] ?? {} : {};
    db.rates[newYear] = Object.fromEntries(
      Object.entries(src).map(([k, v]) => [k, round2(v * (1 + uplift / 100))]),
    );
    yearOpen = false;
  }

  function removeYear(y: string) {
    const used = db.work.filter((w) => w.date.startsWith(y) && !w.invoiceId && w.rateOverride === null).length;
    const msg = used
      ? `${used} un-invoiced work entries in ${y} rely on these rates and will show as missing a rate. Remove ${y} anyway?`
      : `Remove the ${y} rate column?`;
    if (confirm(msg)) delete db.rates[y];
  }

  const missing = $derived.by(() => {
    const ys = new Set(db.work.filter((w) => !w.invoiceId && w.rateOverride === null && db.rates[w.date.slice(0, 4)]?.[w.serviceId] === undefined).map((w) => w.date.slice(0, 4)));
    return [...ys].sort();
  });
</script>

<div class="stack">
  <div class="row">
    <h2>Services &amp; rates</h2>
    <span class="spacer"></span>
    <label class="check"><input type="checkbox" bind:checked={showArchived} /> Show archived</label>
    <button class="primary" onclick={openYear}>+ Add year</button>
  </div>
  <p class="muted">Set a price per unit for each service and year. Logged work uses the rate for the year the work was done, unless you override it on the entry.</p>

  {#if missing.length}
    <p class="notice">Some un-invoiced work is missing a rate for: {missing.join(', ')}. Fill in the blanks below.</p>
  {/if}

  <div class="table-wrap">
    <table class="data">
      <thead>
        <tr>
          <th>Service</th><th>Charged per</th>
          {#each years as y}
            <th class="num">{y} <button class="link x" title="Remove {y}" onclick={() => removeYear(y)}>×</button></th>
          {/each}
          <th></th>
        </tr>
      </thead>
      <tbody>
        {#each services as s (s.id)}
          <tr class:archived={s.archived}>
            <td><input class="name" bind:value={s.name} aria-label="Service name" /></td>
            <td>
              <input class="unit" bind:value={s.unit} list="units" aria-label="Unit" />
            </td>
            {#each years as y}
              <td class="num">
                <span class="euro">€<input type="number" step="0.01" min="0" class="rate"
                  class:blank={db.rates[y]?.[s.id] === undefined}
                  value={db.rates[y]?.[s.id] ?? ''} placeholder="—"
                  oninput={(e) => setRate(y, s.id, e.currentTarget.value)} aria-label="{s.name} rate {y}" /></span>
              </td>
            {/each}
            <td class="num">
              {#if s.archived}
                <button class="small" onclick={() => (s.archived = false)}>Restore</button>
              {:else}
                <button class="small danger" onclick={() => removeService(s.id)}>Remove</button>
              {/if}
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>

  <form class="panel row" onsubmit={addService}>
    <label class="field">New service<input bind:value={newName} placeholder="e.g. Slurry spreading" /></label>
    <label class="field">Charged per<input bind:value={newUnit} list="units" style="width:8rem" /></label>
    <button type="submit" disabled={!newName.trim()}>Add service</button>
  </form>
</div>

<datalist id="units">{#each UNITS as u}<option value={u}></option>{/each}</datalist>

<Modal bind:open={yearOpen} title="Add a rate year">
  <div class="grid">
    <label class="field">Year<input bind:value={newYear} inputmode="numeric" maxlength="4" /></label>
    <label class="field">Start from
      <select bind:value={copyFrom}>
        <option value="">Blank — enter all rates by hand</option>
        {#each years as y}<option value={y}>Copy {y} rates</option>{/each}
      </select>
    </label>
    {#if copyFrom}
      <label class="field">Adjust copied rates by (%)<input type="number" step="0.5" bind:value={uplift} /></label>
    {/if}
  </div>
  {#snippet actions()}
    <button onclick={() => (yearOpen = false)}>Cancel</button>
    <button class="primary" onclick={addYear}>Add {newYear}</button>
  {/snippet}
</Modal>

<style>
  input.name { width: 100%; min-width: 10rem; border-color: transparent; }
  input.unit { width: 6.5rem; border-color: transparent; }
  input.name:hover, input.unit:hover { border-color: var(--line); }
  .euro { white-space: nowrap; color: var(--muted); }
  input.rate { width: 5.8rem; text-align: right; margin-left: 0.2rem; }
  input.rate.blank { background: var(--warn-soft); }
  tr.archived td { opacity: 0.55; }
  .x { font-size: 1rem; text-decoration: none; color: var(--muted); margin-left: 0.2rem; }
</style>
