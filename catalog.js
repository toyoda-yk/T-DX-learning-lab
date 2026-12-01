import {safeUrl,examCategory,examCategories} from './core.js?v=20261201220332152';
import {experimentInputValid,runExperiment} from './experiment-models.js?v=20261201220332152';
import {slideHtmlError} from './lesson-slides.js?v=20261201220332152';

const coachFields=['coachId','first','focus','misconception','hints','check','reflection','context','foundation','reading','reasoning','materialsRequired','materialsNote','dependency'];
const questionFields=['label','symbols','pages','goal'];
const catalogFileMaxBytes=20*1024*1024;

export function checkCatalogFileSize(bytes){
  if(bytes>catalogFileMaxBytes)throw Error('公開用 catalog.json の全体が 20 MiB を超えています。埋め込み画像などを軽くしてから書き出してください。');
}

export function validate(data,{allowLegacyCategories=false}={}){
  const errors=[];
  const check=(valid,path)=>{if(!valid)errors.push(path);};
  const string=x=>typeof x==='string' && x.trim().length>0;
  const strings=(o,keys,path)=>keys.forEach(k=>check(string(o[k]),path+'.'+k));
  const validateCoach=(item,path)=>{
    for(const k of coachFields){
      const value=item[k];
      if(value===undefined)continue;
      if(k==='materialsRequired')check(typeof value==='boolean',path+'.'+k);
      else if(k==='hints')check(Array.isArray(value)&&value.every(string),path+'.'+k);
      else check(string(value),path+'.'+k);
    }
    if(item.materialsRequired===true)check(string(item.materialsNote),path+'.materialsNote（追加資料の案内を入力）');
    if(item.coachId!==undefined)check(typeof item.coachId==='string'&&/^[a-z0-9][a-z0-9-]*$/.test(item.coachId),path+'.coachId');
  };
  const practice=(p,path)=>{
    if(!p || typeof p!=='object'){check(false,path);return;}
    strings(p,['prompt','explanation'],path);
    if(p.hint!==undefined)check(string(p.hint),path+'.hint');
    check(Array.isArray(p.options)&&p.options.length>=2&&p.options.every(string)&&Number.isInteger(p.answer)&&p.answer>=0&&p.answer<p.options.length,path+'.options / answer');
  };
  const validateLab=(lab,path)=>{
    if(!lab || typeof lab!=='object'){check(false,path);return;}
    if(lab.type==='experiment'){
      strings(lab,['title','intro','prompt','focus','model'],path);
      check(Array.isArray(lab.cases)&&lab.cases.length>=2,path+'.cases（条件は2件以上）');
      if(lab.choices!==undefined)check(Array.isArray(lab.choices)&&lab.choices.length>=2&&lab.choices.every(string)&&new Set(lab.choices).size===lab.choices.length,path+'.choices');
      if(Array.isArray(lab.cases))lab.cases.forEach((item,i)=>{
        const casePath=path+'.cases['+i+']';
        const valid=experimentInputValid(lab.model,item?.values);
        check(string(item?.label)&&valid,casePath);
        if(valid){
          const result=runExperiment(lab.model,item.values).value;
          check(typeof result==='number'?lab.choices===undefined:Array.isArray(lab.choices)&&lab.choices.includes(result),casePath+'（結果と予想の形式が一致しません）');
        }
      });
    }else if(lab.type==='prediction'){
      strings(lab,['title','intro'],path);
      check(Array.isArray(lab.columns)&&lab.columns.length>0&&lab.columns.every(string),path+'.columns');
      check(Array.isArray(lab.rows)&&lab.rows.length>0&&lab.rows.every(row=>Array.isArray(row)&&row.length===lab.columns?.length&&row.every(string)),path+'.rows');
      check(Array.isArray(lab.steps)&&lab.steps.length>0,path+'.steps');
      if(Array.isArray(lab.steps))lab.steps.forEach((step,i)=>practice(step,path+'.steps['+i+']'));
    }else check(lab.type==='board'||(lab.type==='link'&&safeUrl(lab.url)),path);
  };
  if(!data||data.version!==1||!Array.isArray(data.lessons)||!data.settings)return ['version / settings / lessons'];
  strings(data.settings,['footer'],'settings');
  const ids=new Set();
  data.lessons.forEach((l,i)=>{
    const path='lessons['+i+']';
    if(!l || typeof l!=='object'){errors.push(path);return;}
    strings(l,['id','date','category','title','summary'],path);
    if(!allowLegacyCategories)check(examCategories.includes(examCategory(l.category)),path+'.category（模試・模擬試験・定期考査から選択）');
    check(typeof l.id==='string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(l.id) && !ids.has(l.id),path+'.id（重複または形式）');
    ids.add(l.id);
    check(Number.isInteger(l.year)&&Number.isFinite(l.order),path+'.year / order');
    for(const k of ['approved','rightsApproved','published']) if(l[k]!==undefined) check(typeof l[k]==='boolean',path+'.'+k);
    if(l.slides!==undefined){
      check(Array.isArray(l.slides),path+'.slides');
      if(Array.isArray(l.slides)){
        const ids=new Set();
        l.slides.forEach((slide,i)=>{
          const sp=path+'.slides['+i+']';
          if(!slide||typeof slide!=='object'||Array.isArray(slide)){check(false,sp);return;}
          check(typeof slide.id==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slide.id)&&!ids.has(slide.id),sp+'.id（重複または形式）');
          ids.add(slide.id);
          check(string(slide.title),sp+'.title');
          const htmlError=slideHtmlError(slide.html);
          if(htmlError)errors.push(sp+'.html（'+htmlError+'）');
          for(const key of ['approved','rightsApproved','published']){
            if(slide[key]!==undefined)check(typeof slide[key]==='boolean',sp+'.'+key);
          }
        });
      }
    }
    if(!Array.isArray(l.groups)){errors.push(path+'.groups');return;}
    const coachIds=new Set();
    const checkCoachId=(unit,path)=>{
      if(!unit.coachId)return;
      check(!coachIds.has(unit.coachId),path+'.coachId（教材内で重複）');
      coachIds.add(unit.coachId);
    };
    l.groups.forEach((g,j)=>{
      const gp=path+'.groups['+j+']';
      if(!g || !Array.isArray(g.questions)){errors.push(gp);return;}
      strings(g,['label','topic'],gp);
      if(g.rules!==undefined)check(string(g.rules),gp+'.rules');
      g.questions.forEach((q,n)=>{
        const qp=gp+'.questions['+n+']';
        if(!q){errors.push(qp);return;}
        strings(q,questionFields,qp);
        validateCoach(q,qp);
        for(const k of ['priority','priorityBasis'])if(q[k]!==undefined)check(string(q[k]),qp+'.'+k);
        if(q.coachUnits!==undefined){
          const units=q.coachUnits;
          check(Array.isArray(units)&&units.length>0,qp+'.coachUnits');
          if(Array.isArray(units)){
            const choices=new Set();
            units.forEach((unit,index)=>{
              const path=qp+'.coachUnits['+index+']';
              if(!unit || typeof unit!=='object'){check(false,path);return;}
              strings(unit,[...questionFields,'first'],path);
              validateCoach(unit,path);
              checkCoachId(unit,path);
              const key=JSON.stringify([unit.label,unit.symbols]);
              check(!choices.has(key),path+'（問題番号と解答記号の組が重複）');
              choices.add(key);
            });
          }
        }else checkCoachId(q,qp);
        if(q.comparison!==undefined)check(['全国でも難しい','校内で優先して復習'].includes(q.comparison),qp+'.comparison');
        check(q.points==null || (Number.isFinite(q.points)&&q.points>=0),qp+'.points');
        if(q.metrics){
          const m=q.metrics;
          check(['平均得点率','正答率'].includes(m.kind)&&typeof m.approved==='boolean'&&[m.national,m.school].every(v=>v===null||(Number.isFinite(v)&&v>=0&&v<=100)),qp+'.metrics');
          if(m.approved)strings(m,['source','population'],qp+'.metrics');
        }
        if(q.lab)validateLab(q.lab,qp+'.lab');
        if(q.labUnits!==undefined){
          check(Array.isArray(q.labUnits)&&q.labUnits.length>0,qp+'.labUnits');
          if(Array.isArray(q.labUnits))q.labUnits.forEach((lab,i)=>validateLab(lab,qp+'.labUnits['+i+']'));
        }
        if(q.exercises!==undefined){
          const ids=new Set();
          const units=Array.isArray(q.coachUnits)?q.coachUnits:[q];
          check(Array.isArray(q.exercises),qp+'.exercises');
          if(Array.isArray(q.exercises))q.exercises.forEach((e,i)=>{
            const path=qp+'.exercises['+i+']';
            practice(e,path);
            if(!e||typeof e!=='object')return;
            strings(e,['id','coachId','hint'],path);
            check(!ids.has(e.id),path+'.id（重複）');ids.add(e.id);
            check(units.some(u=>u?.coachId===e.coachId),path+'.coachId（該当する学習単位がありません）');
            check([1,2,3].includes(e.level),path+'.level');
            for(const k of ['code','labModel'])if(e[k]!==undefined)check(string(e[k]),path+'.'+k);
            if(e.plot!==undefined)check(typeof e.plot==='boolean'&&(!e.plot||(Array.isArray(e.table)&&e.table.length>=2&&e.table.every(row=>Array.isArray(row)&&row.length===3)&&e.table.slice(1).every(row=>row.slice(1).every(v=>typeof v==='string'&&v.trim()!==''&&Number.isFinite(Number(v)))))),path+'.plot（点名・数値・数値の表が必要）');
            if(e.table!==undefined)check(Array.isArray(e.table)&&e.table.length>=2&&e.table.every(row=>Array.isArray(row)&&row.length>0&&row.length===e.table[0]?.length&&row.every(string)),path+'.table');
          });
        }
        if(q.practice)practice(q.practice,qp+'.practice');
      });
    });
    if(l.rules!==undefined)check(string(l.rules),path+'.rules');
  });
  return errors;
}

function pick(object,keys){
  return Object.fromEntries(keys.filter(k=>object[k]!==undefined).map(k=>[k,object[k]]));
}

export function coachUnitFromQuestion(question){
  return pick(question,[...questionFields,...coachFields]);
}

const publicExercise=exercise=>pick(exercise,['prompt','options','answer','explanation','hint']);
function publicLab(lab){
  if(lab.type==='experiment')return {
    ...pick(lab,['type','model','title','intro','prompt','focus','choices']),
    cases:lab.cases.map(item=>pick(item,['label','values']))
  };
  if(lab.type==='prediction')return {...pick(lab,['type','title','intro','columns','rows']),steps:lab.steps.map(publicExercise)};
  return pick(lab,['type','url']);
}

export function publicCatalog(data){
  const errors=validate(data,{allowLegacyCategories:true});
  if(errors.length)throw Error(errors.join('\n'));
  return {version:1,settings:pick(data.settings,['footer']),lessons:data.lessons.filter(l=>examCategories.includes(examCategory(l.category))&&l.approved===true&&l.rightsApproved===true&&l.published===true).map(l=>({
    ...pick(l,['id','year','date','order','title','summary','updated','rules']),
    category:examCategory(l.category),
    ...publishedSlides(l),
    groups:l.groups.map(g=>({...pick(g,['label','topic','rules']),questions:g.questions.map(q=>{
      const base=pick(q,['label','symbols','pages','goal','points']);
      if(q.approved!==true)return base;
      if(q.coachUnits)base.coachUnits=q.coachUnits.map(coachUnitFromQuestion);
      else Object.assign(base,pick(q,coachFields));
      if(q.exercises)base.exercises=q.exercises.map(e=>({...publicExercise(e),...pick(e,['id','level','coachId','table','plot','code','labModel'])}));
      if(q.practice)base.practice=publicExercise(q.practice);
      if(q.lab)base.lab=publicLab(q.lab);
      if(q.labUnits)base.labUnits=q.labUnits.map(publicLab);
      return base;
    })}))
  }))};
}

function publishedSlides(lesson){
  const slides=(lesson.slides||[]).filter(slide=>slide.approved===true&&slide.rightsApproved===true&&slide.published===true)
    .map(slide=>pick(slide,['id','title','html']));
  return slides.length?{slides}:{};
}

export function syncExercises(lesson,release){
  const result=structuredClone(lesson);
  const sources=release.groups.flatMap(g=>g.questions.flatMap(q=>q.exercises||[]));
  let added=0;
  for(const group of result.groups)for(const q of group.questions){
    const ids=new Set((q.coachUnits||[q]).map(u=>u.coachId));
    for(const e of sources){
      if(ids.has(e.coachId)&&!q.exercises?.some(item=>item.id===e.id)){
        (q.exercises||=[]).push(structuredClone(e));added++;
      }
    }
  }
  return {result,added};
}

export function missingExercises(previous,current){
  const keys=c=>c.lessons.flatMap(l=>l.groups.flatMap(g=>g.questions.flatMap(q=>(q.exercises||[]).map(e=>JSON.stringify([l.id,e.coachId,e.id])))));
  const next=new Set(keys(current));
  return keys(previous).filter(k=>!next.has(k)).map(k=>'類題 '+JSON.parse(k).join(' / '));
}

export function missingSlides(previous,current){
  const next=new Map(current.lessons.map(lesson=>[lesson.id,new Set((lesson.slides||[]).map(slide=>slide.id))]));
  return previous.lessons.flatMap(lesson=>(lesson.slides||[])
    .filter(slide=>next.has(lesson.id)&&!next.get(lesson.id).has(slide.id))
    .map(slide=>lesson.id+'：授業スライド '+slide.id+' がありません'));
}
