export class MotionUtil {
  static readonly QUERY = "(prefers-reduced-motion: reduce)";

  static subscribe(onChange: () => void): () => void {
    const query = window.matchMedia(MotionUtil.QUERY);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }

  static prefersReduced(): boolean {
    return window.matchMedia(MotionUtil.QUERY).matches;
  }

  static serverValue(): boolean {
    return false;
  }
}
