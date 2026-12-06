import { validateHomepage } from './homepage.mjs';

export const repositoryName = 'fuchinwang33-beep/fuchins-base';
export const branch = 'main';
const api = 'https://app.pagescms.org/api/v1';

export async function connectPagesCms(token) {
  async function request(path, options = {}) {
    const response = await fetch(`${api}${path}`, {
      ...options,
      headers: { ...options.headers, Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    const result = await response.json();
    if (!response.ok) {
      const error = new Error(result.error?.message ?? `Pages CMS 请求失败（HTTP ${response.status}）。`);
      error.code = result.error?.code;
      throw error;
    }
    return result;
  }

  const { items } = await request(`/repositories?query=${encodeURIComponent(repositoryName)}`);
  const repository = items.find(item => `${item.owner}/${item.name}`.toLowerCase() === repositoryName);
  if (!repository) throw new Error(`令牌无法访问 ${repositoryName}。请确认已安装 Pages CMS GitHub App，并给该仓库分配读写权限。`);

  const homepagePath = `/repositories/${encodeURIComponent(repository.id)}/branches/${encodeURIComponent(branch)}/files/homepage`;
  const file = await request(homepagePath);
  const page = validateHomepage(typeof file.source === 'string' ? JSON.parse(file.source) : file.content);
  if (typeof file.revision !== 'string') throw new Error('Pages CMS 未返回首页版本。');
  let revision = file.revision;
  let attempt;

  return {
    page,
    async save(nextPage) {
      validateHomepage(nextPage);
      const body = JSON.stringify({
        revision,
        source: `${JSON.stringify(nextPage, null, 2)}\n`,
        message: 'Update homepage in visual editor',
      });
      if (attempt?.body !== body) attempt = { body, key: crypto.randomUUID() };
      const saved = await request(homepagePath, {
        method: 'PUT',
        body,
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': attempt.key },
      });
      if (typeof saved.revision !== 'string' || typeof saved.commit !== 'string') throw new Error('Pages CMS 未返回保存后的版本。');
      revision = saved.revision;
      attempt = undefined;
      return saved.commit;
    },
  };
}
