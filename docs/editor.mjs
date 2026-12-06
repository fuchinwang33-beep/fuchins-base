import Sortable from './vendor/sortable-1.15.7.mjs';
import { applyPalette, updateTitle, validateHomepage } from './homepage.mjs';
import { connectPagesCms } from './pages-cms.mjs';

const draftKey = `fuchins-base:${location.pathname}:homepage-draft`;
const localMode = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
const grip = '<svg viewBox="0 0 16 16" aria-hidden="true" width="16" height="16" fill="currentColor"><path d="M6 2a1 1 0 1 0 0 2 1 1 0 0 0 0-2m4 0a1 1 0 1 0 0 2 1 1 0 0 0 0-2M6 7a1 1 0 1 0 0 2 1 1 0 0 0 0-2m4 0a1 1 0 1 0 0 2 1 1 0 0 0 0-2m-4 5a1 1 0 1 0 0 2 1 1 0 0 0 0-2m4 0a1 1 0 1 0 0 2 1 1 0 0 0 0-2"/></svg>';

function publicUrl() {
  const url = new URL(location.href);
  url.searchParams.delete('edit');
  return url;
}

export function startEditor({ homepage, render, bindings, main, header }) {
  if (localMode) {
    let page = homepage;
    let notice = '';
    try {
      const draft = localStorage.getItem(draftKey);
      if (draft) {
        page = validateHomepage(JSON.parse(draft));
        bindings = render(page);
        notice = '已载入此浏览器的本地草稿。';
      }
    } catch (error) {
      notice = `无法载入本地草稿，已显示发布版。${error.message}`;
    }
    mountEditor({ page, bindings, main, header, notice });
    return;
  }

  const dialog = document.createElement('dialog');
  dialog.className = 'editor-login';
  dialog.setAttribute('aria-labelledby', 'editor-login-title');
  dialog.innerHTML = `
    <form>
      <h2 id="editor-login-title">连接 Pages CMS</h2>
      <p>登录 Pages CMS，为此仓库创建包含 <b>read</b> 和 <b>write</b> 权限的个人访问令牌，再把令牌粘贴到这里。</p>
      <a href="https://app.pagescms.org/" target="_blank" rel="noopener noreferrer">打开 Pages CMS ↗</a>
      <label>个人访问令牌 <input name="token" type="password" required autocomplete="off" spellcheck="false"></label>
      <p class="editor-error" role="alert" hidden></p>
      <div class="editor-login-actions"><a data-cancel>返回首页</a><button class="editor-primary" type="submit">连接并编辑</button></div>
    </form>`;
  dialog.querySelector('[data-cancel]').href = publicUrl();
  dialog.addEventListener('cancel', () => location.replace(publicUrl()));
  dialog.querySelector('form').addEventListener('submit', async event => {
    event.preventDefault();
    const input = dialog.querySelector('input');
    const submit = dialog.querySelector('button');
    const feedback = dialog.querySelector('[role="alert"]');
    feedback.hidden = true;
    submit.disabled = true;
    submit.textContent = '正在连接…';
    try {
      const session = await connectPagesCms(input.value.trim());
      input.value = '';
      mountEditor({ page: session.page, bindings: render(session.page), main, header, session });
      dialog.close();
      dialog.remove();
    } catch (error) {
      feedback.textContent = error.message;
      feedback.hidden = false;
      submit.disabled = false;
      submit.textContent = '连接并编辑';
    }
  });
  document.body.append(dialog);
  dialog.showModal();
}

function mountEditor({ page, bindings, main, header, notice, session }) {
  const bands = new Map([[header.id, header], ...Array.from(main.children, band => [band.id, band])]);
  const sections = new Map(page.sections.map(section => [section.id, section]));
  let activeBand = 'home';
  let saved = JSON.stringify(page);
  let saving = false;
  const isDirty = () => JSON.stringify(page) !== saved;

  const chrome = document.createElement('div');
  chrome.className = 'editor-ui';
  chrome.innerHTML = `
    <div class="editor-toolbar" role="region" aria-label="首页编辑工具栏">
      <strong>首页编辑</strong>
      <output class="editor-status" aria-live="polite"></output>
      <button type="button" data-toggle aria-expanded="false" aria-controls="editor-inspector">栏目与配色</button>
      <button type="button" class="editor-primary" data-save disabled>${session ? '保存并发布' : '保存本地草稿'}</button>
      <a data-exit>退出</a>
    </div>
    <aside class="editor-inspector" id="editor-inspector" aria-label="栏目与配色" hidden>
      <h2>栏目</h2>
      <button type="button" data-hero-option aria-pressed="true">首页首屏</button>
      <ol class="editor-order" aria-label="栏目顺序"></ol>
      <div class="editor-reorder">
        <button type="button" data-move="-1" disabled>上移</button>
        <button type="button" data-move="1" disabled>下移</button>
      </div>
      <div class="editor-palette">
        <h2>配色</h2>
        <label data-name-field hidden>栏目标题 <input type="text" data-name></label>
        <label>背景色 <input type="color" data-color="background"></label>
        <label>文字色 <input type="color" data-color="foreground"></label>
      </div>
    </aside>`;
  document.body.prepend(chrome);
  document.documentElement.dataset.editing = 'true';
  const status = chrome.querySelector('output');
  const panel = chrome.querySelector('aside');
  const toggle = chrome.querySelector('[data-toggle]');
  const saveButton = chrome.querySelector('[data-save]');
  const order = chrome.querySelector('.editor-order');
  const heroOption = chrome.querySelector('[data-hero-option]');
  const nameField = chrome.querySelector('[data-name-field]');
  const nameInput = chrome.querySelector('[data-name]');
  const colorInputs = Array.from(chrome.querySelectorAll('[data-color]'));
  const moveButtons = Array.from(chrome.querySelectorAll('[data-move]'));
  const orderButtons = new Map();
  chrome.querySelector('[data-exit]').href = publicUrl();
  status.textContent = notice || (session ? '已连接 Pages CMS' : '本地预览');

  function updateStatus(message = '有未保存的改动', error = false) {
    status.textContent = message;
    status.dataset.error = String(error);
    saveButton.disabled = saving || !isDirty();
  }

  function selectBand(id) {
    activeBand = id;
    const settings = id === 'home' ? page.hero : sections.get(id);
    heroOption.setAttribute('aria-pressed', String(id === 'home'));
    for (const [key, button] of orderButtons) button.setAttribute('aria-pressed', String(key === id));
    for (const input of colorInputs) input.value = settings[input.dataset.color];
    const index = page.sections.indexOf(settings);
    moveButtons[0].disabled = index <= 0;
    moveButtons[1].disabled = index < 0 || index >= page.sections.length - 1;
    nameField.hidden = id !== 'about';
    if (id === 'about') nameInput.value = settings.title;
  }

  function showPanel(visible) {
    panel.hidden = !visible;
    toggle.setAttribute('aria-expanded', String(visible));
    document.documentElement.toggleAttribute('data-editor-panel', visible);
  }

  function jumpTo(id) {
    selectBand(id);
    bands.get(id).scrollIntoView({ block: 'start' });
  }

  for (const section of page.sections) {
    const row = document.createElement('li');
    row.dataset.id = section.id;
    const handle = document.createElement('span');
    handle.className = 'editor-grip';
    handle.innerHTML = grip;
    handle.setAttribute('aria-hidden', 'true');
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = section.title;
    button.addEventListener('click', () => jumpTo(section.id));
    row.append(handle, button);
    order.append(row);
    orderButtons.set(section.id, button);

    const canvasHandle = document.createElement('span');
    canvasHandle.className = 'editor-canvas-grip';
    canvasHandle.innerHTML = `${grip}<span>拖动栏目</span>`;
    canvasHandle.setAttribute('aria-hidden', 'true');
    bands.get(section.id).prepend(canvasHandle);
  }

  function reorder(ids) {
    const orderRows = new Map(Array.from(order.children, row => [row.dataset.id, row]));
    ids.forEach((id, index) => {
      if (main.children[index].id !== id) main.insertBefore(bands.get(id), main.children[index]);
      if (order.children[index].dataset.id !== id) order.insertBefore(orderRows.get(id), order.children[index]);
    });
    page.sections = ids.map(id => sections.get(id));
    selectBand(activeBand);
    updateStatus(isDirty() ? '已调整栏目顺序，待保存' : '栏目顺序已还原');
  }

  const animation = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 160;
  Sortable.create(order, {
    animation, handle: '.editor-grip', ghostClass: 'editor-drop-target',
    onEnd: () => reorder(Array.from(order.children, row => row.dataset.id)),
  });
  Sortable.create(main, {
    animation, handle: '.editor-canvas-grip', draggable: 'section', ghostClass: 'editor-drop-target',
    onEnd: () => reorder(Array.from(main.children, band => band.id)),
  });

  for (const button of moveButtons) button.addEventListener('click', () => {
    const ids = page.sections.map(section => section.id);
    const index = ids.indexOf(activeBand);
    ids.splice(index, 1);
    ids.splice(index + Number(button.dataset.move), 0, activeBand);
    reorder(ids);
  });

  function applyText(binding, value) {
    binding.data[binding.key] = value;
    if (binding.key === 'title' && (binding.scope === 'home' || binding.data === sections.get(binding.scope))) {
      updateTitle(binding.scope, value);
      const row = orderButtons.get(binding.scope);
      if (row) row.textContent = value;
    }
    updateStatus(isDirty() ? '有未保存的改动' : '已还原标题或正文');
  }

  for (const [element, binding] of bindings) {
    element.contentEditable = 'plaintext-only';
    element.setAttribute('role', 'textbox');
    element.setAttribute('aria-label', binding.label);
    element.dataset.editable = 'true';
    let previous;
    element.addEventListener('click', event => event.preventDefault());
    element.addEventListener('focus', () => {
      previous = binding.data[binding.key] ?? '';
      selectBand(binding.scope);
    });
    element.addEventListener('beforeinput', event => {
      if (['insertParagraph', 'insertLineBreak'].includes(event.inputType)) event.preventDefault();
    });
    element.addEventListener('input', () => {
      const value = element.textContent.replace(/\s+/g, ' ').trim();
      if (value) applyText(binding, value);
    });
    element.addEventListener('blur', () => {
      element.textContent = (binding.data[binding.key] ?? '');
    });
    element.addEventListener('keydown', event => {
      if (event.isComposing) return;
      if (event.key === 'Enter' || event.key === 'Escape') {
        event.preventDefault();
        if (event.key === 'Escape') applyText(binding, previous);
        element.blur();
      }
    });
  }

  nameInput.addEventListener('change', () => {
    const section = sections.get('about');
    const value = nameInput.value.trim();
    if (value) applyText({ data: section, key: 'title', scope: section.id }, value);
    nameInput.value = section.title;
  });

  for (const input of colorInputs) input.addEventListener('input', () => {
    const settings = activeBand === 'home' ? page.hero : sections.get(activeBand);
    settings[input.dataset.color] = input.value;
    applyPalette(bands.get(activeBand), settings);
    updateStatus(isDirty() ? '配色已预览，待保存' : '已还原配色');
  });

  heroOption.addEventListener('click', () => jumpTo('home'));
  toggle.addEventListener('click', () => showPanel(panel.hidden));
  saveButton.addEventListener('click', async () => {
    if (saving || !isDirty()) return;
    const snapshot = JSON.stringify(page);
    saving = true;
    updateStatus('正在保存…');
    try {
      if (session) await session.save(JSON.parse(snapshot));
      else localStorage.setItem(draftKey, snapshot);
      saved = snapshot;
      saving = false;
      updateStatus(isDirty() ? '已保存提交时的版本，还有新的改动' : session ? '已提交，正在等待网站发布' : '已保存到此浏览器');
    } catch (error) {
      saving = false;
      const message = error.code === 'conflict'
        ? '远端已有新版本。请先保留本次编辑，再退出并重新连接。'
        : `保存失败。${error.message}`;
      updateStatus(message, true);
    }
  });
  window.addEventListener('beforeunload', event => {
    if (!isDirty()) return;
    event.preventDefault();
  });
  selectBand('home');
  showPanel(matchMedia('(min-width: 950px)').matches);
}
