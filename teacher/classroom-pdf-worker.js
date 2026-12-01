import {installPdfCompatibility} from './classroom-pdf-compat.js?v=20261201205555864';

installPdfCompatibility();
const upstreamWorker=new URL('./pdfjs/6.5.438/pdf.worker.mjs',import.meta.url);
const {WorkerMessageHandler}=await import(upstreamWorker.href);
export {WorkerMessageHandler};
