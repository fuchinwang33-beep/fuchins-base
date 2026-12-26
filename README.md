# SignalLab · 信号与通信系统交互实验室

一个可部署到 GitHub Pages 的中文静态网站。打开后直接进入傅里叶级数实验。拖动谐波项数，时域曲线、幅度谱与旋转相量会一起改变。默认开启深色模式，左下角「外观」可切换浅色模式、选择十种玻璃渐变或重播动效。

![傅里叶级数实验桌，含合成波形、幅度谱、旋转相量及参数控制](docs/workspace.png)

## 运行

建议使用 Node.js 24 和 npm。在含有 `package.json` 的目录执行以下命令。

```sh
npm ci
npm run dev
```

按终端显示的地址打开网页。生产版可以这样构建和预览。

```sh
npm run build
npm run preview
```

构建输出位于 `dist/`。浏览器通过 HTTP 加载模块脚本、Worker 和字体，请使用静态服务器访问。网站只需要静态托管，运行时无需后端、API 密钥或第三方 CDN。

## 21 项实验

每个实验都包含可调参数、三个联动视图、数据读数、公式推导、一道分步例题和三道带解析的自测题。例题可直接载入对应参数，在指定时刻或符号处核对结果。

| 分组 | 独立实验 | 可以观察的现象 |
| --- | --- | --- |
| 信号与系统 | 连续与离散信号、卷积、傅里叶级数、傅里叶变换、拉普拉斯变换与零极点、Z 变换 | 采样序列、脉冲翻转与重叠面积、吉布斯现象、时移相位、收敛域和稳定性 |
| 数字信号处理 | 采样与混叠、FFT、数字滤波器 | 折叠频率与重建、谱泄漏、窗函数、低通与高通 FIR |
| 调制与传输 | AM、FM、BPSK、QPSK、16QAM、64QAM、OFDM | 包络失真、频偏、格雷映射、符号判决、循环前缀、双径信道与均衡 |
| 信道模型 | AWGN、瑞利衰落 | 信噪比、噪声直方图、多普勒频谱、门限以下的概率 |
| 性能分析 | 星座图、眼图、误码率分析 | 相位与增益误差、眼高与抽样时刻、AWGN 和瑞利信道下的理论值及蒙特卡洛结果 |

### 操作

- 按 `Ctrl / ⌘ + K` 搜索实验，平板上也可点击左上角的导航按钮。
- 拖动参数滑杆，或点按数值直接输入。按回车提交，按 Esc 放弃本次输入。随机实验可重新生成样本。
- 点按主图或拖动进度条定位。空格键播放或暂停，左右方向键步进。焦点位于表单控件时，按键作用于该控件。
- 开启十字光标后移动鼠标或触摸读数。展开时域图和频谱后可放大至 8 倍，左右拖动平移视窗。
- 在零极点图上拖动极点或实零点。Z 平面原点处有一个固定零点。FFT 谱线、滤波器截止线、眼图判决线和瑞利衰落门限也可直接拖动。
- 「导出」提供 2400 × 1872 PNG、UTF-8 CSV 和带当前参数、随机种子、时间位置的实验链接。链接不包含答题记录或外观偏好。
- 外观偏好保存在浏览器本地，自测进度保存在当前标签页的会话中。系统启用「减少动态效果」时，装饰动画停止，仿真默认暂停，仍可手动播放。

## 测试

```sh
npm test
npx playwright install --with-deps chromium webkit
npm run verify
```

`npm test` 运行数值、参数边界、教学内容和导出测试。`npm run verify` 依次进行上述测试、TypeScript 检查、生产构建、Chromium 与 WebKit 浏览器测试。Playwright 会启动临时 HTTP 服务，在 `/signal-lab/` 子路径下测试生产文件，端口为 4177。

安装浏览器的命令在 Linux 上会一并安装系统依赖。已有所需系统库时可使用 `npx playwright install chromium webkit`。已有浏览器时也可设置 `CHROMIUM_PATH` 和 `WEBKIT_PATH` 指向兼容的可执行文件。浏览器测试可单独执行，需先构建。

```sh
npm run test:e2e -- --project chromium
npm run test:e2e -- --project webkit
```

数值算法采用解析解、直接 DFT、独立求积、差分方程和统计检验交叉验证。模型假设、误差约定和对照方法见 [数值与验证说明](docs/NUMERICS.md)。

## 部署到 GitHub Pages

1. 将本目录作为 GitHub 仓库根目录，确认 `.github/workflows/pages.yml` 和 `package-lock.json` 一起提交。默认发布分支为 `main`。
2. 进入仓库的 **Settings → Pages → Build and deployment**，将 **Source** 设为 **GitHub Actions**。
3. 推送至 `main`，或在 **Actions → Verify and publish SignalLab** 中选择 `main` 并运行工作流。通过测试后，工作流会发布同一份 `dist/` 产物。部署地址见该次运行的 `github-pages` 环境。
4. 如将发布分支改名，同步修改工作流中的分支匹配和发布条件。拉取请求只执行检查。

Vite 使用相对资源路径和哈希路由。项目可以托管于站点根目录或仓库子目录，刷新实验链接无需服务器重写。也可直接把静态包解压到任意 HTTP 静态站点的目录，保留 `index.html`、`assets/`、`signal.svg`、`.nojekyll` 与许可说明的相对位置。

## 代码导航

| 路径 | 职责 |
| --- | --- |
| `src/dsp/` | 信号、变换、信道、调制解调和统计数值算法 |
| `src/lab/` | 实验定义、参数校验、Worker 调度、仿真视图、链接与导出 |
| `src/charts/` | Canvas 坐标系、静态曲线、动态相量、测量与标记 |
| `src/components/`、`src/styles/` | React 界面、播放器、导航、玻璃渐变与响应式布局 |
| `src/content/` | 中文公式、推导、例题与自测，按需加载 KaTeX |
| `tests/` | Vitest 与 Playwright 测试，以及子路径静态服务器 |
| `scripts/notices.mjs` | 构建时汇集实际依赖版本和许可到 `dist/THIRD_PARTY_NOTICES.txt` |

主线程维护交互和 Canvas 绘制。数值计算在 Web Worker 中完成，拖动时最多保留一个执行中的任务和最新一次请求。Worker 无法创建时按需加载同一套计算函数。标题渐变由 Canvas 程序化绘制，页面未嵌入参考视频。
