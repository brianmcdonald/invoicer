// Transient UI state shared between tabs (not persisted).
export const ui = $state<{ newInvoice: { customerId: string; workIds: string[] } | null }>({ newInvoice: null });
