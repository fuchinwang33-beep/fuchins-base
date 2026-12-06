import { applyPalette, contentUrl, updateTitle, validateHomepage } from './homepage.mjs';
import { startMotion } from './motion.mjs';

const main = document.querySelector('#home-sections');
const header = document.querySelector('#home');
const editLink = document.querySelector('[data-start-edit]');

function showLoadError(error) {
  const message = document.createElement('p');
  message.className = 'page-load-error';
  message.setAttribute('role', 'alert');
  message.textContent = error.message;
  header.after(message);
}

async function loadHomepage() {
  const response = await fetch(contentUrl, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`读取首页内容失败（HTTP ${response.status}）。`);
  return validateHomepage(await response.json());
}

function render(page) {
  const bindings = new Map();
  function bind(element, data, key, scope, label) {
    element.textContent = data[key] ?? '';
    bindings.set(element, { data, key, scope, label });
  }

  applyPalette(header, page.hero);
  bind(document.querySelector('#heroTitle'), page.hero, 'title', 'home', '首页大标题');
  bind(document.querySelector('[data-hero-lead]'), page.hero, 'subtitleLead', 'home', '副标题第一行');
  bind(document.querySelector('[data-hero-subtitle]'), page.hero, 'subtitle', 'home', '副标题第二行');
  updateTitle('home', page.hero.title);

  for (const section of page.sections) {
    const band = document.getElementById(section.id);
    if (band !== main.lastElementChild) main.append(band);
    applyPalette(band, section);
    updateTitle(section.id, section.title);
    const heading = band.querySelector('[data-section-title]');
    if (heading) bind(heading, section, 'title', section.id, '栏目标题');
    const subtitle = band.querySelector('[data-section-subtitle]');
    if (subtitle) {
      bind(subtitle, section, 'subtitle', section.id, '栏目副标题');
      subtitle.parentElement.hidden = !section.subtitle;
    }

    const ledger = band.querySelector('.ledger');
    if (ledger) {
      ledger.replaceChildren(...(section.rows ?? []).map(row => {
        const link = document.createElement('a');
        link.href = `#${section.id}`;
        link.className = 'ledger-row';
        link.setAttribute('role', 'listitem');
        const date = document.createElement('span');
        date.className = 'ledger-date';
        date.textContent = row.date;
        const title = document.createElement('span');
        title.className = 'ledger-title';
        bind(title, row, 'title', section.id, '笔记标题');
        const tags = document.createElement('span');
        tags.className = 'ledger-tags';
        for (const label of row.tags ?? []) {
          const tag = document.createElement('span');
          tag.className = 'tag';
          tag.textContent = label;
          tags.append(tag);
        }
        link.append(date, title, tags);
        return link;
      }));
    }
    const prose = band.querySelector('.musing-essay, .about-text');
    if (prose) {
      prose.querySelectorAll('p').forEach(paragraph => paragraph.remove());
      const paragraphs = section.paragraphs ?? [];
      prose.prepend(...paragraphs.map((text, i) => {
        const paragraph = document.createElement('p');
        bind(paragraph, paragraphs, i, section.id, `第 ${i + 1} 段`);
        return paragraph;
      }));
    }
  }
  return bindings;
}

try {
  const homepage = await loadHomepage();
  const bindings = render(homepage);
  startMotion();
  editLink.hidden = false;
  const query = new URLSearchParams(location.search);
  if (query.get('edit') === '1') {
    try {
      const { startEditor } = await import('./editor.mjs');
      startEditor({ homepage, render, bindings, main, header });
    } catch (error) {
      showLoadError(error);
    }
  }
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
} catch (error) {
  showLoadError(error);
}
