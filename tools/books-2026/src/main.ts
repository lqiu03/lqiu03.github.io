/**
 * <books-2026> for the home page, <books-2026 standalone> for its own page.
 * The home page only downloads the 3D code, covers and spines once the reader scrolls near.
 */
class Books2026 extends HTMLElement {
  private near?: IntersectionObserver;
  private unmount?: () => void;

  connectedCallback() {
    const embedded = !this.hasAttribute('standalone');
    const start = async () => {
      this.near?.disconnect();
      const { mount } = await import('./mount');
      if (this.isConnected && !this.unmount) this.unmount = mount(this, embedded);
    };
    if (!embedded) return void start();
    this.near = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) void start(); }, { rootMargin: '1200px' });
    this.near.observe(this);
  }
  disconnectedCallback() {
    this.near?.disconnect();
    this.unmount?.();
    this.unmount = undefined;
  }
}
customElements.define('books-2026', Books2026);
