/** Generate a unique id like `p_lx2j9k_a3f9z` (prefix + time + random suffix). */
export function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
}
