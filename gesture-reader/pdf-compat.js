// Fallbacks for the numeric sizes and caches used by this PDF.js build.
// Prefer native methods when available. XFA is disabled in this reader.
if (!Math.sumPrecise) {
  Object.defineProperty(Math, 'sumPrecise', {
    configurable: true, writable: true,
    value(numbers) {
      let total = 0, correction = 0;
      for (const n of numbers) {
        const next = total + n;
        correction += Math.abs(total) >= Math.abs(n) ? (total - next) + n : (n - next) + total;
        total = next;
      }
      return total + correction;
    }
  });
}
for (const prototype of [Map.prototype, WeakMap.prototype]) {
  if (!prototype.getOrInsertComputed) {
    Object.defineProperty(prototype, 'getOrInsertComputed', {
      configurable: true, writable: true,
      value(key, create) {
        if (this.has(key)) return this.get(key);
        const item = create(key);
        this.set(key, item);
        return item;
      }
    });
  }
  if (!prototype.getOrInsert) {
    Object.defineProperty(prototype, 'getOrInsert', {
      configurable: true, writable: true,
      value(key, value) {
        if (this.has(key)) return this.get(key);
        this.set(key, value);
        return value;
      }
    });
  }
}
