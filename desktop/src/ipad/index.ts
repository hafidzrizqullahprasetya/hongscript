export function configurePad() {
  document.documentElement.dataset.surface = 'ipad';
  const meta = document.querySelector('meta[name="viewport"]');
  meta?.setAttribute('content', 'width=device-width,initial-scale=1,viewport-fit=cover');
}
