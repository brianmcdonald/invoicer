<script lang="ts">
  import type { Snippet } from 'svelte';
  let { open = $bindable(false), title, children, actions, wide = false }:
    { open: boolean; title: string; children: Snippet; actions?: Snippet; wide?: boolean } = $props();
  let dlg: HTMLDialogElement;
  $effect(() => {
    if (open && !dlg.open) dlg.showModal();
    else if (!open && dlg.open) dlg.close();
  });
</script>

<dialog bind:this={dlg} onclose={() => (open = false)} style:max-width={wide ? 'min(900px, 96vw)' : undefined}>
  <div class="dlg-body">
    <h2>{title}</h2>
    {@render children()}
  </div>
  {#if actions}<div class="dlg-actions">{@render actions()}</div>{/if}
</dialog>
