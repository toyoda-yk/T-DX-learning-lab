import {validateClassroomVisual} from './classroom-visuals.js?v=20261201205555864';

const idPattern = /^[a-z0-9][a-z0-9-]*$/;
const sourceKinds = ['problem', 'official-explanation', 'original-example', 'analysis'];
const anchorKinds = ['text', 'figure', 'table', 'choice', 'code'];
const modelIds = ['class-capacity', 'cidr-address', 'run-length', 'compression-simulation'];
const layouts = ['split', 'stack', 'full'];
const representationKinds = ['equation', 'diagram', 'code', 'table'];

function invalid(path, message) {
  throw new Error(`${path}：${message}`);
}

function record(value, path, required, optional = {}) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid(path, 'オブジェクトを指定してください');
  for (const key of Object.keys(value)) {
    if (!Object.hasOwn(required, key) && !Object.hasOwn(optional, key)) invalid(path, '仕様にない項目があります');
  }
  for (const [key, check] of Object.entries(required)) {
    const field = `${path}.${key}`;
    if (!Object.hasOwn(value, key)) invalid(field, '必須項目です');
    check(value[key], field);
  }
  for (const [key, check] of Object.entries(optional)) {
    if (Object.hasOwn(value, key)) check(value[key], `${path}.${key}`);
  }
}

function text(value, path) {
  if (typeof value !== 'string' || !value.trim()) invalid(path, '空でない文字列を指定してください');
}

function id(value, path) {
  if (typeof value !== 'string' || !idPattern.test(value)) invalid(path, '小文字の英数字とハイフンのIDを指定してください');
}

function choice(values) {
  return (value, path) => {
    if (!values.includes(value)) invalid(path, `${values.join('、')} のいずれかを指定してください`);
  };
}

function array(check, key) {
  return (value, path) => {
    if (!Array.isArray(value) || !value.length) invalid(path, '1件以上の配列を指定してください');
    value.forEach((item, i) => check(item, `${path}[${i}]`));
    if (key && new Set(value.map(key)).size !== value.length) invalid(path, 'IDが重複しています');
  };
}

const ids = array(id, value => value);
const texts = array(text);
const identified = check => array(check, value => value.id);
const target = (value, path) => record(value, path, {groupLabel: text, questionLabel: text}, {partLabel: text, coachId: id});
const positiveInteger = (value, path) => {
  if (!Number.isSafeInteger(value) || value < 1) invalid(path, '1以上の整数を指定してください');
};
const sha256 = (value, path) => {
  if (typeof value !== 'string' || value.length !== 64 || !/^[0-9a-f]+$/.test(value)) {
    invalid(path, 'SHA-256は小文字の16進数64桁で指定してください');
  }
};
const pdfBinding = (value, path) => record(value, path, {sha256, pageCount: positiveInteger});
const source = (value, path) => record(value, path, {id, kind: choice(sourceKinds), label: text}, {pdfBinding});
const unit = (value, path) => {
  if (!Number.isFinite(value) || value < 0 || value > 1) invalid(path, '0〜1の数値を指定してください');
};

function rect(value, path) {
  record(value, path, {x: unit, y: unit, width: unit, height: unit});
  if (value.width === 0 || value.height === 0) invalid(path, '幅と高さは0より大きくしてください');
  if (value.x === 1 || value.y === 1 || value.x + value.width > 1 || value.y + value.height > 1) {
    invalid(path, '矩形がページの範囲を超えています');
  }
}

function location(value, path) {
  record(value, path, {documentId: id}, {pdfPage: positiveInteger, bookPage: text, rects: array(rect)});
  if (value.rects && !value.pdfPage) invalid(path, '矩形を指定する場合はPDFページ番号が必要です');
}

function anchor(value, path) {
  record(value, path, {id, kind: choice(anchorKinds), cue: text, why: text}, {location, locations: array(location)});
  if (value.location && value.locations) invalid(path, '参照位置は location または locations の片方に指定してください');
}

const condition = (value, path) => record(value, path, {id, marker: text, information: text, use: text, anchorIds: ids}, {shortLabel: text});
const knowledge = (value, path) => record(value, path, {concept: text, why: text, conditionIds: ids});
const citation = (value, path) => record(value, path, {sourceId: id, locator: text}, {locations: array(location)});
const representation = (value, path) => record(value, path, {kind: choice(representationKinds), title: text, text, conditionIds: ids});
const teacherNotes = (value, path) => record(value, path, {}, {
  intention: text, anticipated: texts, extraHints: texts, cautions: texts, citations: array(citation)
});
const projection = (value, path) => record(value, path, {}, {prompt: text, takeaway: text});
const step = (value, path) => record(value, path, {id, prompt: text, reasoning: text, anchorIds: ids, conditionIds: ids}, {
  layout: choice(layouts), model: choice(modelIds), representations: array(representation), teacherNotes,
  projection, visuals: array(validateClassroomVisual)
});
const prerequisite = (value, path) => record(value, path, {target, carry: text}, {themeId: id});
const pitfall = (value, path) => record(value, path, {symptom: text, recover: text});
const reveal = (value, path) => record(value, path, {answer: text, rationale: text}, {citation});
const analysisNote = (value, path) => record(value, path, {observation: text, citation});
const theme = (value, path) => record(value, path, {
  id, title: text, targets: array(target), objective: text, anchors: identified(anchor), conditions: identified(condition),
  knowledge: array(knowledge), steps: identified(step), pitfalls: array(pitfall), transfer: text, reveal
}, {prerequisites: array(prerequisite), analysisNotes: array(analysisNote)});

function requireReferences(references, available, path) {
  for (const reference of references) {
    if (!available.has(reference)) invalid(path, '参照先のIDが見つかりません');
  }
}

function validatePageRange(location, source, path) {
  if (source.pdfBinding && location.pdfPage > source.pdfBinding.pageCount) {
    invalid(path, 'PDFページ番号が確認済みの総ページ数を超えています');
  }
}

function validateLinks(theme, sources, path, realLesson) {
  const anchorIds = new Set(theme.anchors.map(anchor => anchor.id));
  const conditionIds = new Set(theme.conditions.map(condition => condition.id));
  if (new Set(theme.conditions.map(condition => condition.marker.trim())).size !== theme.conditions.length) {
    invalid(`${path}.conditions`, '条件の記号が重複しています');
  }
  for (const anchor of theme.anchors) {
    for (const location of anchor.locations ?? [anchor.location].filter(Boolean)) {
      const source = sources.get(location.documentId);
      if (source?.kind !== 'problem' && source?.kind !== 'original-example') {
        invalid(`${path}.anchors`, '着目箇所には問題資料または独自例の参照を指定してください');
      }
      validatePageRange(location, source, `${path}.anchors`);
    }
  }
  for (const condition of theme.conditions) requireReferences(condition.anchorIds, anchorIds, `${path}.conditions.anchorIds`);
  for (const item of theme.knowledge) requireReferences(item.conditionIds, conditionIds, `${path}.knowledge.conditionIds`);
  for (const step of theme.steps) {
    requireReferences(step.anchorIds, anchorIds, `${path}.steps.anchorIds`);
    requireReferences(step.conditionIds, conditionIds, `${path}.steps.conditionIds`);
    const stepConditions = new Set(step.conditionIds);
    for (const item of step.representations ?? []) {
      requireReferences(item.conditionIds, stepConditions, `${path}.steps.representations.conditionIds`);
    }
    for (const visual of step.visuals ?? []) {
      requireReferences(visual.conditionIds ?? [], stepConditions, `${path}.steps.visuals.conditionIds`);
    }
  }
  const citations = [
    ...theme.steps.flatMap(step => step.teacherNotes?.citations ?? []),
    ...(theme.analysisNotes ?? []).map(item => item.citation)
  ];
  if (theme.reveal.citation) citations.push(theme.reveal.citation);
  for (const citation of citations) {
    const source = sources.get(citation.sourceId);
    if (!source || citation.locations?.some(location => location.documentId !== citation.sourceId)) {
      invalid(path, '出典の資料IDに対応しない参照位置があります');
    }
    for (const location of citation.locations ?? []) validatePageRange(location, source, path);
  }
  if (realLesson && sources.get(theme.reveal.citation?.sourceId)?.kind !== 'official-explanation') {
    invalid(`${path}.reveal.citation`, '公式解説の照合位置を指定してください');
  }
}

function matchesTarget(candidate, reference) {
  return candidate.groupLabel === reference.groupLabel && candidate.partLabel === reference.partLabel
    && candidate.questionLabel === reference.questionLabel && (!reference.coachId || candidate.coachId === reference.coachId);
}

function validatePrerequisites(themes) {
  const byId = new Map(themes.map(theme => [theme.id, theme]));
  const links = new Map();
  for (const theme of themes) {
    links.set(theme, (theme.prerequisites ?? []).flatMap(({themeId, target}) => {
      if (themeId) {
        const other = byId.get(themeId);
        if (!other?.targets.some(candidate => matchesTarget(candidate, target))) {
          invalid('themes.prerequisites', '前問のテーマIDと対象小問が一致しません');
        }
        return [other];
      }
      const candidates = themes.filter(other => other !== theme && other.targets.some(candidate => matchesTarget(candidate, target)));
      return candidates.length === 1 ? candidates : [];
    }));
  }
  const visiting = new Set();
  const complete = new Set();
  function visit(theme) {
    if (visiting.has(theme)) invalid('themes.prerequisites', '前問の参照が循環しています');
    if (complete.has(theme)) return;
    visiting.add(theme);
    for (const other of links.get(theme)) visit(other);
    visiting.delete(theme);
    complete.add(theme);
  }
  for (const theme of themes) visit(theme);
}

export function parseClassroom(input) {
  if (typeof input !== 'string') invalid('授業用教材', 'JSONテキストを指定してください');
  let data;
  try {
    data = JSON.parse(input.replace(/^\uFEFF/, ''));
  } catch {
    invalid('授業用教材', 'JSONを読み取れませんでした');
  }
  record(data, '授業用教材', {
    kind: choice(['classroom-lesson']), schemaVersion: choice([1]), lessonId: id, materialType: choice(['classroom', 'original-example']),
    title: text, sources: identified(source), themes: identified(theme)
  });
  const sources = new Map(data.sources.map(item => [item.id, item]));
  data.themes.forEach((theme, i) => validateLinks(theme, sources, `themes[${i}]`, data.materialType === 'classroom'));
  validatePrerequisites(data.themes);
  return data;
}
