// 授業スライドの登録・授業開始・公開版との照合に使う、画面に依存しない処理。

export const slideIdPattern=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const slideIdMaxLength=64;
const approvalKeys=['approved','rightsApproved','published'];

export function slideApproved(item){
  return approvalKeys.every(key=>item?.[key]===true);
}

// 公開版の教材を、教員の作業データとして扱える形にする（公開済みの内容は確認済みとみなす）。
export function editableLesson(lesson){
  const editable=structuredClone(lesson);
  Object.assign(editable,{approved:true,rightsApproved:true,published:true});
  for(const group of editable.groups)for(const question of group.questions)question.approved=true;
  for(const slide of editable.slides||[])Object.assign(slide,{approved:true,rightsApproved:true,published:true});
  return editable;
}

export function normalizeSlideId(value){
  const id=String(value??'').normalize('NFKC').toLowerCase()
    .replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
  return id.slice(0,slideIdMaxLength).replace(/-+$/,'');
}

export function uniqueSlideId(base,usedIds){
  const used=new Set(usedIds);
  const stem=normalizeSlideId(base)||'slide';
  if(!used.has(stem))return stem;
  for(let index=2;;index++){
    const suffix='-'+index;
    const candidate=stem.slice(0,slideIdMaxLength-suffix.length).replace(/-+$/,'')+suffix;
    if(!used.has(candidate))return candidate;
  }
}

export function fileStem(name){
  return String(name??'').replace(/^.*[\\/]/,'').replace(/\.html?$/i,'');
}

export function slideIdFromFileName(name,usedIds=[]){
  return uniqueSlideId(fileStem(name),usedIds);
}

const namedEntities={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '};
function decodeText(text){
  return text.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi,(match,name)=>{
    if(name[0]!=='#')return namedEntities[name.toLowerCase()]??match;
    const code=/^#x/i.test(name)?Number.parseInt(name.slice(2),16):Number(name.slice(1));
    return code>0&&code<=0x10ffff&&!(code>=0xd800&&code<=0xdfff)?String.fromCodePoint(code):match;
  }).replace(/\s+/g,' ').trim();
}

// <head> 内の <title>、なければ最初の <h1> から表示名の候補を作る。
export function slideTitleFromHtml(html){
  const source=String(html??'');
  const bodyAt=source.search(/<body[\s>]/i);
  const head=bodyAt<0?source:source.slice(0,bodyAt);
  const title=head.match(/<title(?:\s[^>]*)?>([\s\S]*?)<\/title\s*>/i)?.[1];
  const heading=source.match(/<h1(?:\s[^>]*)?>([\s\S]*?)<\/h1\s*>/i)?.[1];
  for(const candidate of [title,heading]){
    const text=candidate===undefined?'':decodeText(candidate.replace(/<[^>]*>/g,' '));
    if(text)return text.slice(0,120);
  }
  return '';
}

// 公開すると生徒も取得できる教員向け情報が含まれていないか、公開前に確認を促す語句。
const teacherOnlyHints=[
  ['教員用',/教員用/g],['教師用',/教師用/g],['指導者用',/指導者用/g],['教員メモ',/教員メモ/g],['指導メモ',/指導メモ/g],
  ['授業者',/授業者/g],['発問の意図',/発問の意図/g],['想定する発言',/想定(?:する|される)?(?:発言|回答)/g],
  ['teacher note',/teacher[-_ ]?notes?/gi],['speaker note',/speaker[-_ ]?notes?/gi]
];
export function teacherOnlyWords(html){
  const source=String(html??'');
  return teacherOnlyHints.map(([label,pattern])=>[label,source.match(pattern)?.length||0]).filter(([,count])=>count>0);
}

const examOrder=(a,b)=>(b.year??0)-(a.year??0)||(a.order??0)-(b.order??0)||String(b.date??'').localeCompare(String(a.date??''));

// 授業開始画面の候補。公開版のスライドを基本とし、この端末だけにあるスライドは別枠で示す。
export function lessonSlideChoices(release,working){
  const local=new Map((working?.lessons||[]).map(lesson=>[lesson.id,lesson]));
  const rows=[];
  const seen=new Set();
  const summary=lesson=>({id:lesson.id,title:lesson.title,year:lesson.year,order:lesson.order,date:lesson.date,category:lesson.category});
  const extras=(localSlides,publishedSlides)=>localSlides.flatMap(slide=>{
    const published=publishedSlides.find(item=>item.id===slide.id);
    if(!published)return [{slide,kind:'local'}];
    return published.html===slide.html&&published.title===slide.title?[]:[{slide,kind:'variant'}];
  });
  for(const lesson of release?.lessons||[]){
    seen.add(lesson.id);
    const published=lesson.slides||[];
    const mine=extras(local.get(lesson.id)?.slides||[],published);
    if(published.length||mine.length)rows.push({lesson:summary(lesson),published,local:mine});
  }
  for(const lesson of working?.lessons||[]){
    if(seen.has(lesson.id))continue;
    const mine=extras(lesson.slides||[],[]);
    if(mine.length)rows.push({lesson:summary(lesson),published:[],local:mine});
  }
  return rows.sort((a,b)=>Number(!a.published.length)-Number(!b.published.length)||examOrder(a.lesson,b.lesson));
}

export function stableJson(value){
  if(Array.isArray(value))return '['+value.map(stableJson).join(',')+']';
  if(value&&typeof value==='object'){
    return '{'+Object.keys(value).filter(key=>value[key]!==undefined).sort()
      .map(key=>JSON.stringify(key)+':'+stableJson(value[key])).join(',')+'}';
  }
  return JSON.stringify(value);
}

const withoutSlides=({slides,...lesson})=>lesson;

// 最新の公開版を基準に作業データを作り直す。この端末だけにある教材・スライドは引き継ぎ、
// 公開版と内容が異なる項目は公開版を優先して、置き換える一覧を返す（元の状態は保存時にバックアップされる）。
export function rebaseOnRelease(working,release,importBase){
  const local=new Map((working?.lessons||[]).map(lesson=>[lesson.id,lesson]));
  const added=[],carried=[],replaced=[];
  const lessons=release.lessons.map(publishedLesson=>{
    const next=editableLesson(publishedLesson);
    const mine=local.get(next.id);
    if(!mine){
      added.push(next.title);
      return next;
    }
    if(stableJson(withoutSlides(mine))!==stableJson(withoutSlides(next))){
      replaced.push('教材「'+next.title+'」の内容');
    }
    for(const slide of mine.slides||[]){
      const published=next.slides?.find(item=>item.id===slide.id);
      if(!published){
        (next.slides||=[]).push(structuredClone(slide));
        carried.push(next.title+'：'+slide.title);
      }else if(stableJson(slide)!==stableJson(published)){
        replaced.push(next.title+'：スライド「'+slide.title+'」');
      }
    }
    return next;
  });
  for(const lesson of working?.lessons||[]){
    if(release.lessons.some(item=>item.id===lesson.id))continue;
    lessons.push(structuredClone(lesson));
    carried.push('教材「'+lesson.title+'」');
  }
  if(working?.settings&&stableJson(working.settings.footer)!==stableJson(release.settings?.footer))replaced.push('サイト設定（フッター）');
  const settings={...structuredClone(release.settings)};
  if(working?.settings?.releaseTarget)settings.releaseTarget=structuredClone(working.settings.releaseTarget);
  return {next:{...structuredClone(release),settings,lessons,importBase},added,carried,replaced};
}
