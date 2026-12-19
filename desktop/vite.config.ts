export default {
  base: './',
  server: { fs: { allow: ['.', '../assets/fonts', '../assets/app-icon.png'] } },
  build: { assetsInlineLimit: 1000000, modulePreload: false },
};
