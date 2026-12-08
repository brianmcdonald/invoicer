<script lang="ts">
  import { db, saveError } from './lib/store.svelte';
  import { warmUp } from './lib/pdf';
  import WorkLog from './lib/components/WorkLog.svelte';
  import Invoices from './lib/components/Invoices.svelte';
  import Customers from './lib/components/Customers.svelte';
  import Rates from './lib/components/Rates.svelte';
  import SettingsView from './lib/components/Settings.svelte';

  const tabs = [
    { id: 'work', label: 'Work log' },
    { id: 'invoices', label: 'Invoices' },
    { id: 'customers', label: 'Customers' },
    { id: 'rates', label: 'Services & rates' },
    { id: 'settings', label: 'Settings & data' },
  ] as const;
  type Tab = (typeof tabs)[number]['id'];

  const fromHash = (): Tab => (tabs.find((t) => '#' + t.id === location.hash)?.id ?? 'work');
  let tab: Tab = $state(fromHash());
  $effect(() => { history.replaceState(null, '', '#' + tab); });

  // Load the Typst compiler in the background.
  warmUp();

  const uninvoiced = $derived(db.work.filter((w) => !w.invoiceId).length);
  const unpaid = $derived(db.invoices.filter((i) => i.status === 'issued').length);
</script>

<svelte:window onhashchange={() => (tab = fromHash())} />

<header>
  <div class="brand">
    <svg class="logo" aria-hidden="true" viewBox="0 0 64 48" width="40" height="30">
      <g fill="#2b7de9" stroke="#0d3f86" stroke-width="1.5" stroke-linejoin="round">
        <path d="M20 8h14l4 14h14a4 4 0 0 1 4 4v8H8V22h10z" />
        <rect x="52" y="12" width="3" height="11" />
      </g>
      <path d="M23 11h9l3 11H23z" fill="#cfe6ff" />
      <circle cx="18" cy="34" r="11" fill="#222" /><circle cx="18" cy="34" r="5" fill="#2b7de9" />
      <circle cx="50" cy="38" r="7" fill="#222" /><circle cx="50" cy="38" r="3" fill="#2b7de9" />
    </svg>
    <div>
      <strong>{db.business.name || 'Farm Invoicer'}</strong>
      <small>{db.business.tagline || 'Invoicing'}</small>
    </div>
  </div>
  <nav>
    {#each tabs as t}
      <button class:active={tab === t.id} onclick={() => (tab = t.id)}>
        {t.label}
        {#if t.id === 'work' && uninvoiced}<span class="count" title="Not yet invoiced">{uninvoiced}</span>{/if}
        {#if t.id === 'invoices' && unpaid}<span class="count" title="Issued, unpaid">{unpaid}</span>{/if}
      </button>
    {/each}
  </nav>
</header>

<main>
  {#if saveError.message}<p class="notice">{saveError.message}</p>{/if}
  {#if tab === 'work'}
    <WorkLog onInvoice={() => (tab = 'invoices')} />
  {:else if tab === 'invoices'}
    <Invoices />
  {:else if tab === 'customers'}
    <Customers />
  {:else if tab === 'rates'}
    <Rates />
  {:else}
    <SettingsView />
  {/if}
</main>

<style>
  header {
    background: var(--accent); color: white; padding: 0.6rem 1.2rem;
    display: flex; align-items: center; gap: 1.5rem; flex-wrap: wrap;
    position: sticky; top: 0; z-index: 5;
  }
  .brand { display: flex; align-items: center; gap: 0.6rem; }
  .brand div { display: flex; flex-direction: column; line-height: 1.15; }
  .brand small { opacity: 0.8; }
  .logo { flex: none; }
  nav { display: flex; gap: 0.25rem; flex-wrap: wrap; }
  nav button { background: transparent; border: none; color: rgba(255,255,255,.85); padding: 0.5rem 0.8rem; }
  nav button:hover { background: rgba(255,255,255,.1); }
  nav button.active { background: rgba(255,255,255,.18); color: white; font-weight: 600; }
  .count { background: white; color: var(--accent); border-radius: 99px; font-size: 0.72rem; padding: 0 0.4rem; font-weight: 700; }
  main { max-width: 1380px; margin: 0 auto; padding: 1.4rem 1.2rem 4rem; }
</style>
