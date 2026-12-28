// Lecture des PDF, hors ligne : moteur, polices de repli et tables viennent du dossier de l'application.
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
const ici = (n: string) => new URL('pdf/' + n, document.baseURI).href;
pdfjs.GlobalWorkerOptions.workerSrc = ici('pdf.worker.min.mjs');
export const lire = (data: Uint8Array) => pdfjs.getDocument({
  data,
  enableXfa: false,
  cMapUrl: ici('cmaps/'),
  cMapPacked: true,
  standardFontDataUrl: ici('standard_fonts/'),
  wasmUrl: ici('wasm/'),
  iccUrl: ici('iccs/')
}).promise.then(document => {
  const tache = document.loadingTask;
  return {
    numPages: document.numPages,
    getPage: (n: number) => document.getPage(n),
    destroy: () => tache.destroy()
  };
});
