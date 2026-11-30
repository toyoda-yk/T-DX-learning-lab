import {installPdfCompatibility} from './classroom-pdf-compat.js?v=20261130035605497';

const pdfAssets=new URL('./pdfjs/6.5.438/',import.meta.url);

export async function loadClassroomPdf(file,{compatibility=false}={}){
  if(!globalThis.crypto?.subtle||typeof Uint8Array.prototype.toHex!=='function'){
    throw Error('最新のブラウザーを使い、HTTPSまたはlocalhostから開いてください。');
  }
  const data=new Uint8Array(await file.arrayBuffer());
  if(!data.length)throw Error('空のPDFファイルです。');
  const digest=await crypto.subtle.digest('SHA-256',data);
  const sha256=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
  const asset=path=>new URL(path,pdfAssets).href;
  installPdfCompatibility();
  const pdfjs=await import(asset('pdf.mjs'));
  const worker=new URL(import.meta.url);
  worker.pathname=worker.pathname.replace(/classroom-pdf-loader\.(m?js)$/,'classroom-pdf-worker.$1');
  pdfjs.GlobalWorkerOptions.workerSrc=worker.href;
  const task=pdfjs.getDocument({
    data,
    cMapUrl:asset('cmaps/'),
    cMapPacked:true,
    standardFontDataUrl:asset('standard_fonts/'),
    iccUrl:asset('iccs/'),
    wasmUrl:asset('wasm/'),
    enableXfa:false,
    disableWorkerRendering:true,
    ...(compatibility?{isOffscreenCanvasSupported:false,isImageDecoderSupported:false}:{})
  });
  try{
    const pdf=await task.promise;
    const document={
      async getPage(number){
        const page=await pdf.getPage(number);
        return {
          rotate:page.rotate,
          getViewport:options=>page.getViewport(options),
          render:options=>page.render({...options,annotationMode:pdfjs.AnnotationMode.DISABLE})
        };
      }
    };
    return {sha256,numPages:pdf.numPages,document,dispose:()=>task.destroy(),
      reopen:()=>loadClassroomPdf(file,{compatibility:true})};
  }catch(error){
    await task.destroy().catch(()=>{});
    throw error;
  }
}
