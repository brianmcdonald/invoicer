<script lang="ts">
  import { db } from '../store.svelte';
  import { money, uid, workAmount } from '../calc';
  import type { Customer } from '../types';
  import Modal from './Modal.svelte';

  let search = $state('');
  let showArchived = $state(false);
  let editing: Customer | null = $state(null);
  let open = $state(false);

  const blank = (): Customer => ({ id: '', name: '', address: '', phone: '', email: '', notes: '', archived: false });

  const list = $derived(
    db.customers
      .filter((c) => showArchived || !c.archived)
      .filter((c) => `${c.name} ${c.address} ${c.phone} ${c.email}`.toLowerCase().includes(search.toLowerCase()))
      .sort((a, b) => a.name.localeCompare(b.name)),
  );

  function stats(id: string) {
    const work = db.work.filter((w) => w.customerId === id);
    const pending = work.filter((w) => !w.invoiceId).reduce((s, w) => s + (workAmount(db, w) ?? 0), 0);
    return { jobs: work.length, pending, invoices: db.invoices.filter((i) => i.customerId === id).length };
  }

  function edit(c?: Customer) {
    editing = c ? { ...c } : blank();
    open = true;
  }

  function save() {
    if (!editing || !editing.name.trim()) return;
    editing.name = editing.name.trim();
    if (editing.id) {
      const i = db.customers.findIndex((c) => c.id === editing!.id);
      db.customers[i] = editing;
    } else {
      db.customers.push({ ...editing, id: uid() });
    }
    open = false;
  }

  function remove(c: Customer) {
    const s = stats(c.id);
    if (s.jobs || s.invoices) {
      if (confirm(`${c.name} has ${s.jobs} work entries and ${s.invoices} invoices, so can't be deleted.\n\nArchive them instead? (Hidden from lists but kept in records.)`)) {
        c.archived = true;
      }
      return;
    }
    if (confirm(`Delete ${c.name}? This cannot be undone.`)) {
      db.customers = db.customers.filter((x) => x.id !== c.id);
    }
  }
</script>

<div class="stack">
  <div class="row">
    <h2>Customers</h2>
    <span class="spacer"></span>
    <input type="search" placeholder="Search customers…" bind:value={search} />
    <label class="check"><input type="checkbox" bind:checked={showArchived} /> Show archived</label>
    <button class="primary" onclick={() => edit()}>+ Add customer</button>
  </div>

  {#if list.length === 0}
    <div class="panel empty">
      {db.customers.length ? 'No customers match.' : 'No customers yet. Add your first customer to start logging work.'}
    </div>
  {:else}
    <div class="table-wrap">
      <table class="data">
        <thead><tr><th>Name</th><th>Address</th><th>Contact</th><th class="num">Jobs</th><th class="num">Not invoiced</th><th></th></tr></thead>
        <tbody>
          {#each list as c (c.id)}
            {@const s = stats(c.id)}
            <tr>
              <td><strong>{c.name}</strong> {#if c.archived}<span class="badge">archived</span>{/if}
                {#if c.notes}<div class="muted small">{c.notes}</div>{/if}</td>
              <td class="muted">{c.address.split('\n').filter(Boolean).join(', ')}</td>
              <td>{c.phone}{#if c.phone && c.email}<br />{/if}{c.email}</td>
              <td class="num">{s.jobs}</td>
              <td class="num">{s.pending ? money(s.pending) : '—'}</td>
              <td class="num">
                <button class="small" onclick={() => edit(c)}>Edit</button>
                {#if c.archived}
                  <button class="small" onclick={() => (c.archived = false)}>Restore</button>
                {:else}
                  <button class="small danger" onclick={() => remove(c)}>Remove</button>
                {/if}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
</div>

<Modal bind:open title={editing?.id ? 'Edit customer' : 'New customer'}>
  {#if editing}
    <form class="grid" id="cust-form" onsubmit={(e) => { e.preventDefault(); save(); }}>
      <!-- svelte-ignore a11y_autofocus -->
      <label class="field">Name *<input required bind:value={editing.name} autofocus /></label>
      <label class="field">Address<textarea rows="3" bind:value={editing.address} placeholder="One line per row"></textarea></label>
      <div class="grid cols-2">
        <label class="field">Phone<input type="tel" bind:value={editing.phone} /></label>
        <label class="field">Email<input type="email" bind:value={editing.email} /></label>
      </div>
      <label class="field">Notes (private, not on invoices)<textarea rows="2" bind:value={editing.notes}></textarea></label>
    </form>
  {/if}
  {#snippet actions()}
    <button onclick={() => (open = false)}>Cancel</button>
    <button class="primary" type="submit" form="cust-form">Save</button>
  {/snippet}
</Modal>

<style>
  .small { font-size: 0.82rem; }
</style>
