const $ = selector => document.querySelector(selector);
const titles = { camera: '对焦', harbor: '归港', valley: '山线' };
const video = $('video');
const label = v => (v.profile === 'draft' ? '试片' : '成片') + ' · ' + v.id.split('-')[1].slice(0, 6);
const base = v => '/out/' + v.name + '/' + v.id;
const image = (v, i) => base(v) + '/frames/' + String(i).padStart(5, '0') + '.png';
let versions, active, compare, frame, region, start, timer;

function notify(text) {
  $('output').textContent = text;
  $('output').hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => $('output').hidden = true, 4000);
}

function add(parent, tag, text, click) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (click) node.onclick = click;
  parent.append(node);
  return node;
}

async function load() {
  const response = await fetch('/api');
  if (!response.ok) throw Error('读取版本失败');
  versions = await response.json();
  $('main').hidden = !versions.length;
  $('article').hidden = !!versions.length;
  if (!versions.length) return;
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  const v = versions.find(v => v.id === params.get('v')) ?? versions.find(v => v.name === shot) ?? versions[0];
  select(v, Number(params.get('f')) || 0);
  $('#compare').value = params.get('compare') || '';
  if ($('#compare').value) {
    $('#split input').value = params.get('split') ?? '50';
    $('#compare').dispatchEvent(new Event('change'));
    divide();
  } else $('#compare').value = '';
}

function select(v, index = 0) {
  video.pause();
  active = v;
  compare = null;
  $('#play').disabled = false;
  $('#before').hidden = $('#divider').hidden = $('#split').hidden = true;
  const other = versions.filter(x => x.name === v.name);
  $('#shots').replaceChildren();
  const names = [...new Set(versions.map(v => v.name))].sort();
  names.forEach((name, i) => {
    const btn = add($('#shots'), 'button', '0' + (i + 1) + '　' + (titles[name] ?? name),
      () => select(versions.find(x => x.name === name)));
    btn.classList.toggle('active', name === v.name);
  });
  $('#title').textContent = titles[v.name] ?? v.name;
  $('#version').replaceChildren(...other.map(x => new Option(label(x), x.id, false, x.id === v.id)));
  const compatible = other.filter(x => x.id !== v.id && x.fps === v.fps && x.count === v.count);
  $('#compare').replaceChildren(new Option('同帧对比', ''), ...compatible.map(x => new Option(label(x), x.id)));
  $('#compare').disabled = !compatible.length;
  $('#meta').textContent = v.width + ' × ' + v.height + '　' + v.fps + ' fps　' + v.spp + ' spp';
  $('#fingerprint').textContent = v.id;
  $('#seek').max = v.count - 1;
  $('#download').href = video.src = base(v) + '/movie.mp4';
  $('#download').download = v.name + '-' + v.id + '.mp4';
  $('#strip').replaceChildren();
  for (let i = 0; i < 6; i++) {
    const img = add($('#strip'), 'img', '');
    img.alt = '';
    img.src = image(v, Math.round(i * (v.count - 1) / 5));
  }
  $('#message').value = sessionStorage.getItem(v.id) ?? '';
  seek(index);
  discussion();
}

function clock(i) {
  return [Math.floor(i / active.fps / 60), Math.floor(i / active.fps) % 60, i % active.fps]
    .map(x => String(x).padStart(2, '0')).join(':');
}

function update(i) {
  frame = Math.max(0, Math.min(active.count - 1, Math.round(i)));
  $('#seek').value = frame;
  $('#clock').textContent = clock(frame) + '　' + frame + ' / ' + (active.count - 1);
  $('#anchor').textContent = '第 ' + frame + ' 帧';
  $('#prev').disabled = frame === 0;
  $('#next').disabled = frame === active.count - 1;
}

function seek(i) {
  video.pause();
  video.hidden = true;
  $('#play').textContent = '▶';
  update(i);
  region = null;
  $('#current').hidden = false;
  $('#current').src = image(active, frame);
  if (compare) $('#before').src = image(compare, frame);
  draw();
  permalink();
}

function permalink() {
  const params = new URLSearchParams({ shot: active.name, v: active.id, f: frame });
  if (compare) {
    params.set('compare', compare.id);
    params.set('split', $('#split input').value);
  }
  history.replaceState(null, '', '?' + params);
}

function toggle() {
  if (!video.paused) return seek(frame);
  if (compare) return notify('同帧对比时请拖动时间线，退出对比后可播放');
  if (frame === active.count - 1) seek(0);
  video.currentTime = frame / active.fps;
  video.hidden = false;
  $('#current').hidden = true;
  $('#marks').replaceChildren();
  $('#play').textContent = 'Ⅱ';
  video.play().catch(e => { seek(frame); notify(e.message); });
}
video.onended = () => seek(active.count - 1);
function tick() {
  if (!video.paused) update(Math.floor(video.currentTime * active.fps));
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
$('#play').onclick = toggle;
$('#prev').onclick = () => seek(frame - 1);
$('#next').onclick = () => seek(frame + 1);
$('#seek').oninput = e => seek(+e.target.value);
new ResizeObserver(() => $('#seek').style.setProperty('--bar', $('#strip').clientHeight + 'px')).observe($('#strip'));
$('#version').onchange = e => select(versions.find(v => v.id === e.target.value), frame);
$('#compare').onchange = e => {
  compare = versions.find(v => v.id === e.target.value);
  $('#before').hidden = $('#divider').hidden = $('#split').hidden = !compare;
  $('#play').disabled = !!compare;
  seek(frame);
};
function divide() {
  const x = +$('#split input').value;
  $('#before').style.clipPath = 'inset(0 ' + (100 - x) + '% 0 0)';
  $('#divider').style.left = x + '%';
}
$('#split input').oninput = () => { divide(); permalink(); };
divide();

document.onkeydown = event => {
  if (!active || event.target.matches('input,textarea,select') || (event.key === ' ' && event.target.matches('button'))) return;
  if (event.key === ' ') toggle();
  else if (event.key === 'ArrowLeft') seek(frame - 1);
  else if (event.key === 'ArrowRight') seek(frame + 1);
  else return;
  event.preventDefault();
};

// Store normalized bounds so a note also fits a higher resolution of this shot.
function draw() {
  const svg = $('#marks');
  svg.replaceChildren();
  $('#clear').hidden = !region;
  const review = active.review;
  const notes = [...review.draft, ...review.rounds.flatMap(r => r.notes)];
  function ellipse(bounds, color) {
    if (!bounds) return;
    const [x, y, u, v] = bounds;
    const ring = document.createElementNS(svg.namespaceURI, 'ellipse');
    for (const [k, val] of Object.entries({ cx: (x + u) * 800, cy: (y + v) * 450,
      rx: (u - x) * 800, ry: (v - y) * 450, stroke: color, 'stroke-width': 6, fill: 'none' }))
      ring.setAttribute(k, val);
    svg.append(ring);
  }
  for (const note of notes) if (note.frame === frame) ellipse(note.region, '#ff5422');
  ellipse(region, '#ffffff');
}
function point(e) {
  const rect = $('#marks').getBoundingClientRect();
  return [(e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height]
    .map(x => Math.max(0, Math.min(1, x)));
}
$('#marks').onpointerdown = e => {
  if (!video.paused) seek(frame);
  start = point(e);
  $('#marks').setPointerCapture(e.pointerId);
};
$('#marks').onpointermove = e => {
  if (!start) return;
  const [x, y] = point(e);
  region = [Math.min(x, start[0]), Math.min(y, start[1]), Math.max(x, start[0]), Math.max(y, start[1])];
  draw();
};
$('#marks').onpointerup = () => {
  start = null;
  if (region && (region[2] - region[0] < 0.005 || region[3] - region[1] < 0.005)) region = null;
  draw();
};
$('#marks').onpointercancel = () => { start = null; region = null; draw(); };
$('#clear').onclick = () => { region = null; draw(); };

async function post(change) {
  const v = active;
  try {
    const response = await fetch('/api', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: v.name, id: v.id, revision: v.review.revision, ...change }) });
    const data = await response.json();
    if (!response.ok) throw Error(data.error);
    if (change.type === 'export') {
      if (v === active) {
        await load();
        select(versions.find(x => x.id === data.id), frame);
      }
      return notify('成片已生成，版本列表可查看');
    }
    v.review = data;
    if (v !== active) return;
    if (change.type === 'note') { region = null; $('#message').value = ''; sessionStorage.removeItem(v.id); }
    discussion();
    draw();
    notify(change.type === 'ready' ? '已写入本地任务单 · 等待处理' : '已保存');
  } catch (e) { notify(e.message); }
}

function discussion() {
  const { approved, draft, rounds } = active.review;
  const threads = $('#threads');
  threads.replaceChildren();
  $('#pins').replaceChildren();
  const pending = rounds.some(r => !r.result);
  $('#status').textContent = approved ? '已通过' : pending ? '待修改' : '讨论中';
  $('#ready').disabled = !draft.length;
  $('#approve').disabled = pending || !!draft.length;
  $('#approve').textContent = approved ? '重新讨论' : '通过此版';
  $('#export').hidden = !approved || active.profile !== 'draft';
  $('#compose').hidden = !!approved;

  function showNote(note, index, editable) {
    const jump = () => seek(note.frame);
    const pin = add($('#pins'), 'button', '', jump);
    pin.style.left = (100 * note.frame / (active.count - 1)) + '%';
    pin.title = clock(note.frame) + ' ' + note.text;
    const entry = add(threads, 'div', '');
    entry.className = 'entry';
    const header = add(entry, 'div', '');
    header.className = 'entry-head';
    add(header, 'button', clock(note.frame) + '  ↗', jump);
    add(entry, 'div', note.text);
    for (const reply of note.replies) add(entry, 'p', reply);
    if (!editable) return;
    const reply = add(header, 'button', '回复', () => {
      reply.hidden = true;
      const input = add(entry, 'textarea', '');
      input.placeholder = '补充意见';
      input.focus();
      add(entry, 'button', '保存回复', () => post({ type: 'reply', index, text: input.value }));
    });
  }
  for (const v of versions.filter(v => v.name === active.name)) {
    for (const r of v.review.rounds.filter(r => r.result?.version === active.id)) {
      add(threads, 'button', '查看修改前 · ' + r.result.summary, () => {
        const current = active;
        select(v, r.notes[0].frame);
        if (current.count === v.count && current.fps === v.fps) {
          $('#compare').value = current.id;
          $('#compare').dispatchEvent(new Event('change'));
        }
      }).className = 'receipt';
    }
  }
  if (draft.length) add(threads, 'strong', '本轮草稿 · ' + draft.length);
  draft.forEach((n, i) => showNote(n, i, true));
  for (const r of rounds.slice().reverse()) {
    add(threads, 'strong', '第 ' + r.number + ' 轮 · ' + (r.result ? '已回传' : '已提交'));
    r.notes.forEach(n => showNote(n));
    const v = versions.find(v => v.id === r.result?.version);
    if (v) add(threads, 'button', '查看新版 · ' + r.result.summary, () =>
      select(v, r.notes.some(n => n.frame === frame) ? frame : r.notes[0].frame)).className = 'receipt';
  }
}
$('#message').onfocus = () => { if (!video.paused) seek(frame); };
$('#message').oninput = e => sessionStorage.setItem(active.id, e.target.value);
$('#compose').onsubmit = e => {
  e.preventDefault();
  post({ type: 'note', frame, region, text: $('#message').value });
};
$('#ready').onclick = () => post({ type: 'ready' });
$('#approve').onclick = () => post({ type: active.review.approved ? 'reopen' : 'approve' });
$('#export').onclick = async () => {
  const button = $('#export');
  const label = button.textContent;
  button.disabled = true;
  button.textContent = '正在校验并导出…';
  await post({ type: 'export' });
  button.disabled = false;
  button.textContent = label;
};
$('#refresh').onclick = () => load().catch(e => notify(e.message));
load().catch(e => notify(e.message));
