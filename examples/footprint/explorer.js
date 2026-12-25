const $ = selector => document.querySelector(selector);
const colors = ['#4165ff', '#ff783c', '#23b69a', '#9b73f6', '#f8b329', '#de66a2', '#5eabed'];
const bySize = (a, b) => b.size - a.size;
const map = fileMap(preview, select);
const limit = 144;
let source, root, prefix, files, contents, total, selected;
let largest = false;
const rows = new Map();

function bytes(size) {
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  let i = 0;
  while (size >= 1000 && i < units.length - 1) { size /= 1000; i++; }
  return `${Number(size.toPrecision(3))} ${units[i]}`;
}

function percent(size) {
  if (!size) return '0%';
  const part = 100 * size / total;
  return part < .1 ? '<0.1%' : `${Number(part.toFixed(1))}%`;
}

function preview(entry) {
  const focus = entry || selected;
  map.highlight(focus || files[0], !!focus);
  const active = focus?.group?.folder && !largest ? focus.group : focus;
  for (const [item, row] of rows) {
    row.classList.toggle('hot', item === active);
    row.classList.toggle('picked', item === selected);
  }
}

function select(file) {
  selected = file;
  $('#selection').hidden = !file;
  $('.bottom p').hidden = !!file;
  if (file) {
    $('#selection').style.setProperty('--color', file.group.color);
    $('#selection bdi').textContent = $('#selection bdi').title = file.path;
    $('#selection p').textContent = `${file.size.toLocaleString()} ${file.size === 1 ? 'byte' : 'bytes'} · ${percent(file.size)} of folder`;
    $('#locate').hidden = !file.path.includes('/');
    $('#locate').onclick = () => browse(prefix + file.path.slice(0, file.path.lastIndexOf('/') + 1));
    $('#map').scrollIntoView({ block: 'nearest' });
  }
  preview(null);
}

function list() {
  $('#largest').ariaPressed = String(largest);
  $('#contents').ariaPressed = String(!largest);
  const items = largest ? files : contents;
  const list = $('#list');
  list.replaceChildren();
  rows.clear();
  function more() {
    const start = rows.size;
    $('#more')?.remove();
    for (const item of items.slice(start, start + 100)) {
      const button = $('#row').content.firstElementChild.cloneNode(true);
      button.style.setProperty('--color', item.folder ? item.color : item.group.color);
      button.querySelector('use').setAttribute('href', item.folder ? '#folder' : '#file');
      button.querySelector('bdi').textContent = item.name;
      button.querySelector('span').textContent = bytes(item.size);
      button.querySelector('small').textContent = percent(item.size);
      button.querySelector('svg:last-child').style.visibility = item.folder ? 'visible' : 'hidden';
      button.title = item.path || item.name;
      button.onpointerenter = e => { if (e.pointerType === 'mouse') preview(item); };
      button.onpointerleave = button.onblur = () => preview(null);
      button.onfocus = () => preview(item);
      button.onclick = () => item.folder ? browse(prefix + item.name + '/') : select(item);
      rows.set(item, button);
      list.append(button);
    }
    if (start) rows.get(items[start]).focus();
    if (rows.size < items.length) list.append(Object.assign(document.createElement('button'), {
      id: 'more', textContent: `Show ${Math.min(100, items.length - rows.size)} more`, onclick: more,
    }));
    preview(null);
  }
  more();
  list.scrollTop = 0;
}

function breadcrumbs() {
  const trail = $('#path');
  trail.replaceChildren();
  $('#up').hidden = !prefix;
  const parts = [root, ...prefix.split('/').filter(Boolean)];
  parts.forEach((name, index) => {
    const last = index === parts.length - 1;
    const crumb = document.createElement(last ? 'bdi' : 'button');
    crumb.title = crumb.textContent = name;
    if (!last) crumb.onclick = () => browse(index ? parts.slice(1, index + 1).join('/') + '/' : '');
    trail.append(crumb);
  });
  trail.scrollLeft = trail.scrollWidth;
}

function browse(path) {
  prefix = path;
  const folders = new Map();
  const loose = { size: 0 };
  const direct = [];
  total = 0;
  files = [];
  for (const item of source) {
    if (!item.path.startsWith(prefix)) continue;
    const local = item.path.slice(prefix.length);
    const file = { path: local, name: local.slice(local.lastIndexOf('/') + 1), size: item.size, group: loose };
    if (local.includes('/')) {
      const name = local.slice(0, local.indexOf('/'));
      if (!folders.has(name)) folders.set(name, { name, folder: true, size: 0 });
      file.group = folders.get(name);
    } else direct.push(file);
    file.group.size += file.size;
    total += file.size;
    files.push(file);
  }
  const groups = [...folders.values()].sort(bySize);
  contents = [...groups, ...direct.sort(bySize)];
  if (direct.length) groups.push(loose);
  $('#shares').replaceChildren();
  groups.forEach((group, index) => {
    group.order = index;
    group.color = group === loose && folders.size ? '#8794aa' : colors[index % colors.length];
    if (!group.size) return;
    const segment = document.createElement('i');
    segment.style.setProperty('--color', group.color);
    segment.style.flex = group.size;
    $('#shares').append(segment);
  });
  breadcrumbs();
  const [value, unit] = bytes(total).split(' ');
  $('#total').innerHTML = `${value} <small>${unit}</small>`;
  $('#count').textContent = `${files.length.toLocaleString()} file${files.length === 1 ? '' : 's'} · ${folders.size} folder${folders.size === 1 ? '' : 's'}`;
  $('#mapped').textContent = files.length > limit ? `Showing ${limit} largest on map` : 'All files mapped';
  selected = null;
  largest = false;
  map.set(files.sort(bySize).slice(0, limit));
  list();
  select(null);
  if (path) $('#up').focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function load(name, entries) {
  if (!entries.length) return notice('No files found. Choose a folder with files in it.');
  root = name;
  source = entries;
  $('#sample').hidden = source !== sampleFiles;
  $('#restore').hidden = source === sampleFiles;
  $('#notice').hidden = true;
  browse('');
}

let timer;
function notice(message) {
  const box = $('#notice');
  box.hidden = false;
  box.textContent = message;
  clearTimeout(timer);
  timer = setTimeout(() => { box.hidden = true; }, 4000);
}

$('#open').onclick = () => $('#picker').click();
$('#picker').onchange = ({ target }) => {
  const entries = Array.from(target.files, file => ({ path: file.webkitRelativePath || file.name, size: file.size }));
  const folder = target.files[0]?.webkitRelativePath?.split('/')[0];
  if (folder) for (const entry of entries) entry.path = entry.path.slice(folder.length + 1);
  target.value = '';
  load(folder || 'Files', entries);
};
document.ondragover = event => event.preventDefault();
document.ondrop = event => {
  event.preventDefault();
  if ([...event.dataTransfer.items].some(item => item.webkitGetAsEntry?.()?.isDirectory)) {
    return notice('Choose Open folder to map a whole folder, or drop individual files here.');
  }
  load('Dropped files', Array.from(event.dataTransfer.files, file => ({ path: file.name, size: file.size })));
};
$('#up').onclick = () => browse(prefix.slice(0, prefix.lastIndexOf('/', prefix.length - 2) + 1));
$('#contents').onclick = () => { largest = false; list(); };
$('#largest').onclick = () => { largest = true; list(); };
$('#clear').onclick = () => select(null);
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !selected && !prefix) return;
  event.preventDefault();
  if (selected) select(null);
  else $('#up').click();
});
$('#restore').onclick = () => load('townlet', sampleFiles);
load('townlet', sampleFiles);
