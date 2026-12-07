/** Joins the class names that are set: `cn('a', false && 'b', 'c')` is `'a c'`. */
export function cn(...names: (string | false | null | undefined)[]): string {
  return names.filter(Boolean).join(' ');
}
