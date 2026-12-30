import { defineConfig } from 'vite';

/** three.js brings its own copies of the Draco and Basis decoders, but the ride reads them from public/draco and public/basis: the copies stay out of the finished folder */
const oneDecoder = { name: 'one-decoder', apply: 'build', generateBundle(_, files) { for (const f in files) if (/(draco_decoder|draco_wasm_wrapper|basis_transcoder)-[\w-]+\.(js|wasm)$/.test(f)) delete files[f]; } };

/** pictures for shared links need a full address: SITE is where this build will stand */
const site = (process.env.SITE || 'https://yashgb.com/').replace(/\/*$/, '/');
const address = { name: 'address', transformIndexHtml: (html) => html.replaceAll('%SITE%', site) };

export default defineConfig({
  base: './', // one static folder that works at a domain root or under a sub-path
  plugins: [oneDecoder, address],
  server: { port: 5190, strictPort: true, hmr: false }, // saving a file never restarts a ride that is under way; reload the page to see new work
  // three.js may only be passed on together with its licence, so licences.md goes along
  build: { license: { fileName: 'licences.md' }, target: 'es2022', chunkSizeWarningLimit: 6000 },
});
