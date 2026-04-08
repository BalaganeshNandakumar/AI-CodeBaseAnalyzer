/**
 * Utility function for conditional class names.
 */

export function clsx(...classes: Array<string | boolean | undefined | null>): string {
  return classes.filter(Boolean).join(' ');
}

export default clsx;
