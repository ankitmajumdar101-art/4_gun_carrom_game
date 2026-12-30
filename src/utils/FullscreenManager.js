/**
 * Safe wrapper around the browser Fullscreen API.
 * Gracefully degrades inside restricted iframes or browsers without support.
 */
export class FullscreenManager {
  /**
   * @param {(isFullscreen: boolean) => void} [onChange]
   */
  constructor(onChange = () => {}) {
    this.onChange = onChange;
    this.handleChange = () => this.onChange(this.isFullscreen());

    document.addEventListener('fullscreenchange', this.handleChange);
    document.addEventListener('webkitfullscreenchange', this.handleChange);
  }

  isSupported() {
    const doc = document;
    const el = document.documentElement;
    return Boolean(
      doc.fullscreenEnabled ||
        doc.webkitFullscreenEnabled ||
        el.requestFullscreen ||
        el.webkitRequestFullscreen
    );
  }

  isFullscreen() {
    return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  }

  async toggle(targetEl = document.documentElement) {
    if (!this.isSupported()) {
      return false;
    }

    try {
      if (this.isFullscreen()) {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (document.webkitExitFullscreen) {
          document.webkitExitFullscreen();
        }
      } else if (targetEl.requestFullscreen) {
        await targetEl.requestFullscreen();
      } else if (targetEl.webkitRequestFullscreen) {
        targetEl.webkitRequestFullscreen();
      }
      return this.isFullscreen();
    } catch {
      // Gracefully ignore permission denials or iframe restrictions.
      return this.isFullscreen();
    }
  }

  destroy() {
    document.removeEventListener('fullscreenchange', this.handleChange);
    document.removeEventListener('webkitfullscreenchange', this.handleChange);
  }
}
