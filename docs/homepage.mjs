export const sectionIds = ['course-contents', 'large-model', 'ai-infrastructure', 'embedded-chip', 'musing', 'about'];
export const contentUrl = new URL('./content/homepage.json', import.meta.url);

const isText = value => typeof value === 'string' && value.trim().length > 0;
const isColor = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
const hasPalette = item => isColor(item?.background) && isColor(item?.foreground);

export function validateHomepage(page) {
  if (!hasPalette(page?.hero) || !['title', 'subtitleLead', 'subtitle'].every(key => isText(page.hero[key]))) {
    throw new Error('首页标题、副标题或颜色设置有误。');
  }
  if (!Array.isArray(page.sections) || page.sections.length !== sectionIds.length ||
      !sectionIds.every(id => page.sections.some(section => section?.id === id))) {
    throw new Error('首页栏目须各出现一次。请检查 Pages CMS 中的栏目列表。');
  }
  for (const section of page.sections) {
    if (!isText(section.title) || !hasPalette(section)) {
      throw new Error(`栏目 ${section.id} 的标题或颜色设置有误。`);
    }
    if (sectionIds.indexOf(section.id) < 4) {
      const validRow = row => isText(row?.title) && isText(row.date) &&
        (row.tags == null || (Array.isArray(row.tags) && row.tags.every(isText)));
      if (section.rows != null && (!Array.isArray(section.rows) || !section.rows.every(validRow))) {
        throw new Error(`「${section.title}」中的笔记须填写标题和日期。`);
      }
    }
    if (section.paragraphs != null && (!Array.isArray(section.paragraphs) || !section.paragraphs.every(isText))) {
      throw new Error(`「${section.title}」须使用非空的正文段落。`);
    }
  }
  return page;
}

export function applyPalette(element, palette) {
  element.style.backgroundColor = palette.background;
  element.style.color = palette.foreground;
  element.style.setProperty('--ink', palette.foreground);
  element.style.setProperty('--rule', `color-mix(in srgb, ${palette.foreground} 8%, transparent)`);
}

export function updateTitle(scope, title) {
  if (scope === 'home') {
    document.title = title;
    document.querySelector('.footer-wordmark-text').textContent = title;
    document.querySelector('#footerWordmark').setAttribute('aria-label', title);
  }
  document.querySelectorAll(`[data-section-link="${scope}"]`).forEach(link => {
    link.textContent = title;
  });
}
