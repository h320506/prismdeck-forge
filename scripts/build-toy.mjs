import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(root, "..");

// 1. 先执行标准 build 生成 dist/
execSync("node scripts/build.mjs", { cwd: projectRoot, stdio: "inherit" });

// 2. 构建两个 B站 Toy 发布目录
const studioDir = "/tmp/bilibili-toy-studio";
const viewerDir = "/tmp/bilibili-toy-viewer";
await rm(studioDir, { recursive: true, force: true });
await rm(viewerDir, { recursive: true, force: true });
await mkdir(studioDir, { recursive: true });
await mkdir(path.join(viewerDir, "assets"), { recursive: true });

// 2A. 完整互动工坊版 (B站 Toy 完整版): 从 dist 复制纯净白名单后缀文件 (移除 _headers / _redirects)
for (const file of [
  "index.html", "style.css", "workshop.css", "app.bundle.js", "site.bundle.js", "card-config.json"
]) {
  await cp(path.join(projectRoot, "dist", file), path.join(studioDir, file));
}
await cp(path.join(projectRoot, "dist", "assets"), path.join(studioDir, "assets"), { recursive: true });

// 针对 B站 Toy 合规版微调 studioDir/index.html:
// 移除站外跳转 a 标签 (如 bgsub.cn 和 netlify drop 外链)，避免触发 B站 Toy 站外引流审核拦截
let studioHtml = await readFile(path.join(studioDir, "index.html"), "utf8");
studioHtml = studioHtml.replace(/<a[^>]*href="https:\/\/bgsub\.cn"[^>]*>[\s\S]*?<\/a>/g, "");
studioHtml = studioHtml.replace(/<a[^>]*href="https:\/\/app\.netlify\.com\/drop"[^>]*>[\s\S]*?<\/a>/g, "");
await writeFile(path.join(studioDir, "index.html"), studioHtml, "utf8");

// 2B. 纯享 3D 典藏卡展台版 (B站 Toy 零 UGC 免红线极速过审版)
const cfg = JSON.parse(await readFile(path.join(projectRoot, "card-config.json"), "utf8"));
const cTitle = cfg.title || "八奈见杏菜";
const cSubtitle = cfg.subtitle || "败犬女主太多了！";
const cTagline = cfg.tagline || "あはは、温水くん";
const cCollection = cfg.collection || "文学部";
const cEdition = cfg.edition || "001 / 001";
const p = cfg.parameters || {};
const app = cfg.appearance || {};

for (const file of ["style.css", "app.bundle.js"]) {
  await cp(path.join(projectRoot, "dist", file), path.join(viewerDir, file));
}
for (const assetFile of ["card.glb", "subject.png", "background.png", "lineart.png", "text.png"]) {
  await cp(path.join(projectRoot, "dist", "assets", assetFile), path.join(viewerDir, "assets", assetFile));
}
// 复制默认特效贴图作为 effects.png
const effectName = app.cardEffect || "prismatic_petals";
const effectFile = "effect_" + effectName + ".png";
await cp(
  path.join(projectRoot, "dist", "assets", "effects", effectFile),
  path.join(viewerDir, "assets", "effects.png")
);

const viewerConfig = {
  ...cfg,
  description: (cSubtitle ? cSubtitle + " · " : "") + "全息典藏卡片",
  assets: {
    subject: "./assets/subject.png",
    background: "./assets/background.png",
    text: "./assets/text.png",
    lineart: "./assets/lineart.png",
    model: "./assets/card.glb",
    effects: "./assets/effects.png"
  }
};
await writeFile(path.join(viewerDir, "card-config.json"), JSON.stringify(viewerConfig, null, 2), "utf8");

const viewerHtml = `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
    <meta name="theme-color" content="#fafafa" />
    <link rel="icon" href="data:," />
    <title>${cTitle} · 3D 全息典藏卡</title>
    <link rel="stylesheet" href="./style.css" />
    <script src="//s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js"></script>
    <script type="module" src="./app.bundle.js"></script>
  </head>
  <body>
    <header class="masthead">
      <a class="wordmark" href="./index.html" aria-label="全息卡牌首页">
        <span class="wordmark-cn">全息卡牌<span class="brand-dot"></span></span>
        <span class="wordmark-en">PRISMDECK</span>
      </a>
      <span class="collection-label">${cCollection} <span>/</span> <span id="edition">${cEdition}</span></span>
      <div class="header-actions">
        <button class="icon-button" id="info" aria-label="作品信息" title="作品信息" disabled>
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
        </button>
        <button class="icon-button" id="btn-toy-share" aria-label="分享卡牌到B站" title="分享卡牌到B站" style="display: none;">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line></svg>
        </button>
        <button class="icon-button save-button" id="save" aria-label="保存卡片高清图片" title="保存卡片高清图片" disabled>
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
        </button>
      </div>
    </header>

    <main>
      <section class="gallery" aria-label="卡片展台">
        <button id="btn-zoom-card" class="btn-card-zoom" type="button" title="展开放大卡牌查看" aria-label="展开放大卡牌查看">
          <svg class="zoom-icon-in" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="15 3 21 3 21 9"></polyline>
            <polyline points="9 21 3 21 3 15"></polyline>
            <line x1="21" y1="3" x2="14" y2="10"></line>
            <line x1="3" y1="21" x2="10" y2="14"></line>
          </svg>
          <svg class="zoom-icon-out" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="display: none;">
            <polyline points="4 14 10 14 10 20"></polyline>
            <polyline points="20 10 14 10 14 4"></polyline>
            <line x1="14" y1="10" x2="21" y2="3"></line>
            <line x1="3" y1="21" x2="10" y2="14"></line>
          </svg>
          <span class="zoom-btn-text">展开放大</span>
        </button>

        <div class="stage-tools-bottom-left">
          <button id="btn-gyro-toggle" class="btn-card-stage-tool" type="button" title="开启/关闭手机重力感应陀螺仪" aria-label="陀螺仪开关">
            <svg class="gyro-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="10"></circle>
              <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"></polygon>
            </svg>
            <span class="gyro-btn-text">陀螺仪: 关</span>
          </button>

          <button id="btn-recenter-toggle" class="btn-card-stage-tool" type="button" title="开启/关闭滑动松手后自动回正" aria-label="自动回正开关">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="3"></circle>
              <circle cx="12" cy="12" r="8"></circle>
              <line x1="12" y1="2" x2="12" y2="4"></line>
              <line x1="12" y1="20" x2="12" y2="22"></line>
              <line x1="2" y1="12" x2="4" y2="12"></line>
              <line x1="20" y1="12" x2="22" y2="12"></line>
            </svg>
            <span class="recenter-btn-text">自动回正: 关</span>
          </button>

          <button id="btn-reset-view" class="btn-card-stage-tool" type="button" title="复位卡牌视角" aria-label="复位卡牌视角">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path>
              <path d="M3 3v5h5"></path>
            </svg>
            <span>复位</span>
          </button>
        </div>

        <div class="stage" id="stage" tabindex="0" role="group" aria-label="可旋转的全息卡片">
          <div id="loading" class="loading" role="status">
            <span class="loading-line"></span><span>正在装裱作品</span>
          </div>
        </div>
        <div class="stage-note" aria-hidden="true">
          <span>ART STUDY</span><span id="view-label">01 / FRONT</span>
        </div>
        <div class="parameter-panel" id="parameter-panel" style="display: none !important;">
          <input id="scale" type="range" min="0.5" max="1.8" step="0.02" value="${p.subjectScale ?? 0.8}" /><output id="scale-value"></output>
          <input id="depth" type="range" min="-0.45" max="0.6" step="0.01" value="${p.subjectDepth ?? 0.25}" /><output id="depth-value"></output>
          <input id="diff" type="range" min="0" max="3" step="0.05" value="${p.diff ?? 2.0}" /><output id="diff-value"></output>
          <input id="fx-depth" type="range" min="-0.5" max="0.5" step="0.01" value="${p.effectsDepth ?? 0.14}" /><output id="fx-depth-value"></output>
          <input id="bg-depth" type="range" min="-0.6" max="0.4" step="0.01" value="${p.backgroundDepth ?? -0.6}" /><output id="bg-depth-value"></output>
          <input id="foil" type="range" min="0" max="1" step="0.01" value="${p.foil ?? 0.5}" /><output id="foil-value"></output>
          <span id="finish-name"></span>
        </div>
      </section>

      <section class="artwork-bar" aria-label="作品与材质">
        <div class="artwork-title">
          <div class="title-line">
            <h1 id="card-title">${cTitle}</h1>
            <span id="subtitle">${cSubtitle}</span>
          </div>
          <p id="description">${cTagline}</p>
        </div>
        <div class="face-picker" role="group" aria-label="卡片朝向">
          <button id="front" aria-pressed="true" disabled>正面</button>
          <button id="back" aria-pressed="false" disabled>背面</button>
        </div>
      </section>
    </main>

    <footer class="footer">
      <span>光影之间，自有回响。</span><span>PRISMDECK FORGE</span>
    </footer>

    <dialog id="about" aria-labelledby="about-title">
      <button id="close-about" class="icon-button modal-close" aria-label="关闭作品信息" title="关闭作品信息">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
      </button>
      <p class="dialog-mark">全息典藏</p>
      <h2 id="about-title">${cTitle}</h2>
      <p id="about-description">${cSubtitle ? cSubtitle + " · " : ""}全息典藏卡片</p>
      <dl>
        <div><dt>所属系列</dt><dd>${cCollection}</dd></div>
        <div><dt>呈现</dt><dd>3D 全息交互典藏卡</dd></div>
        <div><dt>编号</dt><dd id="about-edition">${cEdition}</dd></div>
      </dl>
    </dialog>
    <div id="notice" role="status" class="notice" hidden></div>
    <script>
      const zoomBtn = document.getElementById("btn-zoom-card");
      let isExpanded = false;
      if (zoomBtn) {
        const toggleZoom = () => {
          isExpanded = !isExpanded;
          if (isExpanded) {
            document.body.classList.add("is-card-expanded");
            const txt = zoomBtn.querySelector(".zoom-btn-text");
            if (txt) txt.textContent = "还原大小";
            if (window.__holo) {
              if (typeof window.__holo.setZoom === "function") window.__holo.setZoom(1.15);
              if (typeof window.__holo.setCenterOffset === "function") window.__holo.setCenterOffset(1.08);
            }
          } else {
            document.body.classList.remove("is-card-expanded");
            const txt = zoomBtn.querySelector(".zoom-btn-text");
            if (txt) txt.textContent = "展开放大";
            if (window.__holo) {
              if (typeof window.__holo.setZoom === "function") window.__holo.setZoom(1.0);
              if (typeof window.__holo.setCenterOffset === "function") window.__holo.setCenterOffset(0);
            }
          }
          window.dispatchEvent(new Event("resize"));
          if (window.__holo && typeof window.__holo.resize === "function") {
            window.__holo.resize();
          }
        };
        zoomBtn.onclick = toggleZoom;
        document.addEventListener("keydown", (e) => {
          if (e.key === "Escape" && isExpanded) toggleZoom();
        });
      }

      window.addEventListener("DOMContentLoaded", () => {
        let attempts = 0;
        const checkTimer = setInterval(() => {
          attempts++;
          if (window.__holo && window.__holo.uniforms) {
            clearInterval(checkTimer);
            if (window.__holo.uniforms.uDepth) window.__holo.uniforms.uDepth.value = ${p.subjectDepth ?? 0.25};
            if (window.__holo.uniforms.uBgDepth) window.__holo.uniforms.uBgDepth.value = ${p.backgroundDepth ?? -0.6};
            if (window.__holo.uniforms.uDiff) window.__holo.uniforms.uDiff.value = ${p.diff ?? 2.0};
            if (window.__holo.uniforms.uFoil) window.__holo.uniforms.uFoil.value = ${p.foil ?? 0.5};
            if (window.__holo.uniforms.uFxGlow) window.__holo.uniforms.uFxGlow.value = ${p.fxGlow ?? 0.2};
            if (typeof window.__holo.setFinish === "function") window.__holo.setFinish("${app.finish || 'pearl'}");
          }
          if (attempts > 120) clearInterval(checkTimer);
        }, 50);
      });
    </script>
  </body>
</html>`;

await writeFile(path.join(viewerDir, "index.html"), viewerHtml, "utf8");

// 3. 打包成可直接上传 B站 Toy 发布页的 ZIP（根目录直出 index.html）
execSync("rm -f /root/prismdeck-bilibili-toy-studio.zip /root/prismdeck-bilibili-toy-viewer.zip /root/prismdeck-forge-website.zip");
execSync("cd /tmp/bilibili-toy-studio && zip -q -r /root/prismdeck-bilibili-toy-studio.zip .");
execSync("cd /tmp/bilibili-toy-viewer && zip -q -r /root/prismdeck-bilibili-toy-viewer.zip .");
execSync("cp -f /root/prismdeck-bilibili-toy-studio.zip /root/prismdeck-forge-website.zip");

console.log("Bilibili Toy packages built successfully!");
