export function configureDesktop() {
  document.documentElement.dataset.surface = 'desktop';
  document.addEventListener('dragover', (event) => {
    if (event.dataTransfer?.files.length) event.preventDefault();
  });
}
