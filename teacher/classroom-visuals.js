import {esc} from '../core.js?v=20261201203236393';
import {encodeRunLength} from './classroom-models.js?v=20261201203236393';

const classroomVisuals = (() => {
  const bound = 1e12;
  const shapes = {
    bits: {required: ['rows']},
    flow: {required: ['nodes']},
    runs: {required: ['sequence']},
    range: {required: ['min', 'max', 'points']},
    compare: {required: ['items'], optional: ['unit']}
  };

  function invalid(path, message) {
    throw new Error(`${path}：${message}`);
  }

  function record(value, path, required, optional = []) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) invalid(path, 'オブジェクトを指定してください');
    const allowed = [...required, ...optional];
    if (Object.keys(value).some(key => !allowed.includes(key))) invalid(path, '仕様にない項目があります');
    for (const key of required) {
      if (!Object.hasOwn(value, key)) invalid(`${path}.${key}`, '必須項目です');
    }
  }

  function text(value, path, limit = 120) {
    if (typeof value !== 'string' || !value.trim() || Array.from(value).length > limit) {
      invalid(path, `空でない${limit}文字以内の文字列を指定してください`);
    }
  }

  function list(value, path, min, max) {
    if (!Array.isArray(value) || value.length < min || value.length > max) {
      invalid(path, `${min}〜${max}件の配列を指定してください`);
    }
  }

  function number(value, path, min, max, integer = false) {
    if (!(integer ? Number.isSafeInteger(value) : Number.isFinite(value)) || value < min || value > max) {
      invalid(path, `${min}〜${max}の${integer ? '整数' : '数値'}を指定してください`);
    }
  }

  function conditionIds(values, path) {
    list(values, path, 1, 64);
    if (values.some(value => typeof value !== 'string' || !/^[a-z0-9][a-z0-9-]*$/.test(value))) {
      invalid(path, '小文字の英数字とハイフンのIDを指定してください');
    }
    if (new Set(values).size !== values.length) invalid(path, 'IDが重複しています');
  }

  const validateShape = {
    bits(visual, path) {
      list(visual.rows, `${path}.rows`, 1, 6);
      visual.rows.forEach((row, index) => {
        const location = `${path}.rows[${index}]`;
        record(row, location, ['label', 'value', 'width'], ['groups']);
        text(row.label, `${location}.label`);
        number(row.width, `${location}.width`, 1, 32, true);
        number(row.value, `${location}.value`, 0, 2 ** row.width - 1, true);
        if (!Object.hasOwn(row, 'groups')) return;
        list(row.groups, `${location}.groups`, 1, 8);
        const used = new Set();
        row.groups.forEach((group, index) => {
          const position = `${location}.groups[${index}]`;
          record(group, position, ['start', 'length', 'label']);
          text(group.label, `${position}.label`);
          number(group.start, `${position}.start`, 0, row.width - 1, true);
          number(group.length, `${position}.length`, 1, row.width - group.start, true);
          for (let offset = group.start; offset < group.start + group.length; offset++) {
            if (used.has(offset)) invalid(position, '強調するビットが重複しています');
            used.add(offset);
          }
        });
      });
    },
    flow(visual, path) {
      list(visual.nodes, `${path}.nodes`, 2, 8);
      visual.nodes.forEach((node, index) => {
        const location = `${path}.nodes[${index}]`;
        record(node, location, ['label'], ['detail']);
        text(node.label, `${location}.label`);
        if (Object.hasOwn(node, 'detail')) text(node.detail, `${location}.detail`, 400);
      });
    },
    runs(visual, path) {
      if (typeof visual.sequence !== 'string' || !/^[A-Z0-9]{1,80}$/.test(visual.sequence)) {
        invalid(`${path}.sequence`, '半角の大文字と数字を1〜80文字指定してください');
      }
    },
    range(visual, path) {
      number(visual.min, `${path}.min`, -bound, bound);
      number(visual.max, `${path}.max`, -bound, bound);
      if (visual.min >= visual.max) invalid(path, '最小値は最大値より小さくしてください');
      list(visual.points, `${path}.points`, 1, 8);
      validateValues(visual.points, `${path}.points`, visual.min, visual.max);
    },
    compare(visual, path) {
      list(visual.items, `${path}.items`, 2, 8);
      validateValues(visual.items, `${path}.items`, 0, bound);
      if (Object.hasOwn(visual, 'unit')) text(visual.unit, `${path}.unit`, 30);
    }
  };

  function validateValues(values, path, min, max) {
    values.forEach((item, index) => {
      const location = `${path}[${index}]`;
      record(item, location, ['label', 'value']);
      text(item.label, `${location}.label`);
      number(item.value, `${location}.value`, min, max);
    });
  }

  function validate(visual, path = 'visual') {
    const kind = visual?.kind;
    if (typeof kind !== 'string' || !Object.hasOwn(shapes, kind)) invalid(`${path}.kind`, '対応する図解の種類を指定してください');
    const {required, optional = []} = shapes[kind];
    record(visual, path, ['kind', 'title', ...required], ['conditionIds', ...optional]);
    text(visual.title, `${path}.title`);
    if (Object.hasOwn(visual, 'conditionIds')) conditionIds(visual.conditionIds, `${path}.conditionIds`);
    validateShape[kind](visual, path);
    return visual;
  }

  function renderBitRow({label, value, width, groups = []}) {
    const digits = value.toString(2).padStart(width, '0');
    const ordered = groups.slice().sort((a, b) => a.start - b.start);
    const parts = [];
    let cursor = 0;
    ordered.forEach(({start, length, label}, index) => {
      if (start > cursor) parts.push(`<code>${digits.slice(cursor, start)}</code>`);
      cursor = start + length;
      parts.push(`<span class="classroom-visual-bit-group" data-tone="${index % 4}">
        <code>${digits.slice(start, cursor)}</code><small>${esc(label)}</small></span>`);
    });
    if (cursor < digits.length) parts.push(`<code>${digits.slice(cursor)}</code>`);
    const names = ordered.map(({label, start, length}) => `${label} ${digits.slice(start, start + length)}`);
    const reading = [`2進数 ${digits}`, ...names].join('。');
    return `<div class="classroom-visual-bit-row"><p><strong>${esc(label)}</strong> <span>10進数 ${value}</span></p>
      <div class="classroom-visual-bits" role="img" aria-label="${esc(reading)}">${parts.join('')}</div></div>`;
  }

  const renderShape = {
    bits: visual => visual.rows.map(renderBitRow).join(''),
    flow: visual => `<ol class="classroom-visual-flow">${visual.nodes.map(({label, detail}) =>
      `<li><strong>${esc(label)}</strong>${detail ? `<p>${esc(detail)}</p>` : ''}</li>`).join('')}</ol>`,
    runs(visual) {
      const runs = encodeRunLength(visual.sequence);
      return `<ol class="classroom-visual-runs" aria-label="連続する記号の区間">${runs.map(({symbol, count}, index) =>
        `<li data-tone="${index % 4}"><code>${symbol.repeat(count)}</code><small>${symbol} が ${count} 個</small></li>`).join('')}</ol>`;
    },
    range({min, max, points}) {
      const ticks = points.map(({value}, index) => {
        const position = ((value - min) / (max - min)) * 100;
        return `<span class="classroom-visual-tick" style="left:${position}%">${index + 1}</span>`;
      });
      const entries = points.map(({label, value}) => `<li><strong>${esc(label)}</strong> ${value}</li>`);
      return `<div class="classroom-visual-range">
        <div class="classroom-visual-track" aria-hidden="true">${ticks.join('')}</div>
        <p class="classroom-visual-range-ends"><span>最小 ${min}</span><span>最大 ${max}</span></p>
        <ol class="classroom-visual-points">${entries.join('')}</ol></div>`;
    },
    compare({items, unit}) {
      const max = Math.max(1, ...items.map(item => item.value));
      const heading = unit ? `値（${esc(unit)}）` : '値';
      const rows = items.map(({label, value}) => `<tr><th scope="row">${esc(label)}</th>
        <td><meter min="0" max="${max}" value="${value}" aria-label="${esc(label)}"></meter></td><td>${value}</td></tr>`);
      return `<div class="classroom-visual-compare"><p>目盛 0〜${max}${unit ? ` ${esc(unit)}` : ''}</p>
        <table><thead><tr><th scope="col">項目</th><th scope="col">大きさ</th><th scope="col">${heading}</th></tr></thead>
        <tbody>${rows.join('')}</tbody></table></div>`;
    }
  };

  function render(visual, conditionMarkers = []) {
    const {kind, title} = validate(visual);
    const markers = conditionMarkers.map(({label, tone}) => {
      const color = Number.isInteger(tone) && tone >= 0 && tone <= 3 ? tone : 0;
      return ` <strong class="classroom-marker" data-tone="${color}">${esc(label)}</strong>`;
    });
    return `<figure class="classroom-visual" data-visual-kind="${kind}">
      <figcaption class="classroom-visual-caption">${esc(title)}${markers.join('')}</figcaption>
      ${renderShape[kind](visual)}</figure>`;
  }

  return {validate, render};
})();

export const validateClassroomVisual = classroomVisuals.validate;
export const renderClassroomVisual = classroomVisuals.render;
