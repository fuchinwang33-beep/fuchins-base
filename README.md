# Fuchin’s Base

中文版学习博客。首页、插画、字体和动效基于 Fuchin 的 Juice 设计。栏目拖拽使用 [SortableJS 1.15.7](https://github.com/SortableJS/Sortable/tree/1.15.7)。

## 本地编辑

在仓库根目录运行 `python -m http.server --bind 127.0.0.1 --directory docs 8772`，打开 `http://127.0.0.1:8772/`，选择「编辑首页」。可点击页面标题或正文编辑，拖动栏目或打开「栏目与配色」排序和调色。「保存本地草稿」把草稿保存在本机浏览器中，下次进入编辑器会继续显示该草稿。

## 在线编辑

1. 在 GitHub 仓库的 Settings → Pages 选用 `main` 分支的 `/docs` 作为发布来源。
2. 使用 GitHub 登录 [Pages CMS](https://app.pagescms.org/)，将 GitHub App 安装到此仓库并打开 `main` 的「首页」。项目会读取根目录的 `.pages.yml`。
3. 要从网站首页直接编辑，在 Pages CMS 的 Account → Personal access tokens 创建仅限此仓库、包含 `read` 和 `write` 权限的令牌。打开网站的「编辑首页」，将令牌粘贴到连接面板。令牌只在当前页面内存中使用。保存会提交到 GitHub，Pages 收到提交后重新发布。

在线编辑器与 Pages CMS 表单共用 `docs/content/homepage.json`。网站公开渲染这份文件中的内容。项目绑定在 `docs/pages-cms.mjs`，迁移仓库时把其中的仓库名与分支一起更新。

[Pages CMS 设置指南](https://pagescms.org/docs/quick-start/) · [Pages CMS REST API](https://pagescms.org/docs/api/) · [GitHub Pages 设置指南](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
