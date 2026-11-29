const pdfAssets=new URL('./pdfjs/6.5.438/',import.meta.url);

export async function loadClassroomPdf(file){
  if(!globalThis.crypto?.subtle||typeof Uint8Array.prototype.toHex!=='function'){
    throw Error('最新のブラウザーを使い、HTTPSまたはlocalhostから開いてください。');
  }
  const data=new Uint8Array(await file.arrayBuffer());
  if(!data.length)throw Error('空のPDFファイルです。');
  const digest=await crypto.subtle.digest('SHA-256',data);
  const sha256=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
  const asset=path=>new URL(path,pdfAssets).href;
  const pdfjs=await import(asset('pdf.mjs'));
  pdfjs.GlobalWorkerOptions.workerSrc=asset('pdf.worker.mjs');
  const task=pdfjs.getDocument({
    data,
    cMapUrl:asset('cmaps/'),
    cMapPacked:true,
    standardFontDataUrl:asset('standard_fonts/'),
    iccUrl:asset('iccs/'),
    wasmUrl:asset('wasm/'),
    enableXfa:false,
    disableWorkerRendering:true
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
    return {sha256,numPages:pdf.numPages,document,dispose:()=>task.destroy()};
  }catch(error){
    await task.destroy().catch(()=>{});
    throw error;
  }
}
