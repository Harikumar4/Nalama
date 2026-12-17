/**
 * Description:
 *   Reads the visitor's "reduce motion" preference. The methods are static, so React gets the
 *   same functions on every render and doesn't resubscribe.
 */
export class MotionUtil {
  static readonly QUERY = "(prefers-reduced-motion: reduce)";

  /**
   * Description:
   *   Listens for changes to the preference.
   * Args:
   *   onChange: called when the preference changes.
   * Returns:
   *   A function that stops listening.
   */
  static subscribe(onChange: () => void): () => void {
    const query = window.matchMedia(MotionUtil.QUERY);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }

  /**
   * Description:
   *   The preference in the browser.
   * Returns:
   *   True when the visitor prefers less motion.
   */
  static prefersReduced(): boolean {
    return window.matchMedia(MotionUtil.QUERY).matches;
  }

  /**
   * Description:
   *   The preference while rendering on the server, where it can't be known.
   * Returns:
   *   Always false.
   */
  static serverValue(): boolean {
    return false;
  }
}
