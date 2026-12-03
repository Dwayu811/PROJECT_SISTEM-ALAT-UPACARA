export function stockMovementDelta(type: string, quantity: number): number {
  if (type === 'OUT') return -quantity;
  if (type === 'IN' || type === 'ADJUST') return quantity;
  throw new Error(`Unknown stock movement type: ${type}`);
}

export function stockBalance(movements: Iterable<{ type: string; quantity: number }>): number {
  let stock = 0;
  for (const movement of movements) {
    stock += stockMovementDelta(movement.type, movement.quantity);
  }
  return stock;
}

export function orderProductQuantitiesForLock(
  entries: Iterable<readonly [number, number]>,
): [number, number][] {
  const ordered: [number, number][] = [];
  for (const [productId, quantity] of entries) {
    ordered.push([productId, quantity]);
  }
  return ordered.sort(([leftId], [rightId]) => leftId - rightId);
}
