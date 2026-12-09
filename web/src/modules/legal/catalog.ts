// Positions of a list in the catalog ("a.0", "a.1", ...), read until the
// first missing one. `leaf` points at a text inside each item.
export function catalogPositions(te: (key: string) => boolean) {
  return (prefix: string, leaf = ""): string[] => {
    const keys: string[] = [];
    while (te(`${prefix}.${keys.length}${leaf}`)) keys.push(`${prefix}.${keys.length}`);
    return keys;
  };
}
