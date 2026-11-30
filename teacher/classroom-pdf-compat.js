// PDF.js 6.5 uses these methods when rendering, even if opening the PDF succeeded.
export function installPdfCompatibility(){
  for(const collection of [Map,WeakMap]){
    const {prototype}=collection;
    const {has,get,set}=prototype;
    const getOrInsert=function(key,value){
      if(has.call(this,key))return get.call(this,key);
      set.call(this,key,value);
      return value;
    };
    const getOrInsertComputed=function(key,compute){
      if(typeof compute!=='function')throw new TypeError('A callback is required');
      if(has.call(this,key))return get.call(this,key);
      const value=compute(key===0?0:key);
      set.call(this,key,value);
      return value;
    };
    for(const [name,method] of Object.entries({getOrInsert,getOrInsertComputed})){
      if(typeof prototype[name]!=='function'){
        Object.defineProperty(prototype,name,{value:method,configurable:true,writable:true});
      }
    }
  }
}
