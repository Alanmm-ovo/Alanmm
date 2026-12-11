/* =========================================================
   兰猫Alanmm 小铺 · 交互逻辑
   不需要改这个文件；内容都在 config.js 里。
   ========================================================= */

(function () {
  "use strict";

  const $ = (sel) => document.querySelector(sel);
  const cfg = window.SITE_CONFIG || {};
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const splash = $("#splash");
  const shop = $("#shop");
  const shopDoor = $("#shopDoor");
  const cat = $("#cat");
  const catTicket = $("#catTicket");
  const overlay = $("#ticketOverlay");
  const flyTicket = $("#flyTicket");
  const track = $("#slideTrack");
  const fill = $("#slideFill");
  const thumb = $("#slideMark");
  const site = $("#site");
  const rail = $("#rail");
  const pages = $("#pages");
  const homeEntries = $("#homeEntries");
  const toastEl = $("#toast");

  let busy = false;
  let finished = false;
  let aborted = false;
  let slideDone = false;
  let dragging = false;
  let progress = 0;
  let toastTimer = null;

  /* ---------- 把 config.js 的文字写进页面 ---------- */
  function put(id, value) {
    const el = document.getElementById(id);
    if (el && value !== undefined && value !== null) el.innerHTML = value;
  }

  function applyConfig() {
    put("shopSign", cfg.shopTitle);
    const t = cfg.ticket || {};
    put("ticketKicker", t.kicker);
    put("ticketTitle", t.title);
    put("ticketDesc", t.desc);
    put("ticketSerial", t.serial);
    put("slideTip", t.slideTip);

    const s = cfg.site || {};
    const st = $("#siteTitle");
    if (st && s.title) st.innerHTML = s.title;
    const ht = $("#homeTitle");
    if (ht && s.title) ht.innerHTML = (s.title + " <em>×</em> ALANMM").toUpperCase();
    document.title = cfg.pageTitle || "兰猫Alanmm";
  }

  /* ---------- 渲染左侧导航 ---------- */
  function renderNav() {
    const items = cfg.nav || [];
    rail.innerHTML = "";
    items.forEach((item, i) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "rail__item" + (i === 0 ? " is-active" : "");
      btn.dataset.target = item.id;
      btn.innerHTML =
        '<span class="rail__icon">' + (item.icon || "✦") + "</span>" +
        "<span>" + (item.label || "") + "</span>";
      btn.addEventListener("click", () => goPage(item.id));
      rail.appendChild(btn);
    });

    // 首页入口（除首页外的每个页面）
    const entries = items.filter((it) => it.id !== "home");
    homeEntries.innerHTML = entries.map((it) =>
      '<button type="button" class="home__entry" data-go="' + escAttr(it.id) + '">' +
      '<span class="home__entry-icon">' + esc(it.icon || "✦") + "</span>" +
      '<span class="home__entry-label">' + esc(it.label || "") + "</span>" +
      '<span class="home__entry-arrow" aria-hidden="true">→</span></button>'
    ).join("");
    homeEntries.querySelectorAll(".home__entry").forEach((b) => {
      b.addEventListener("click", () => goPage(b.dataset.go));
    });
  }

  function escAttr(v) {
    return String(v == null ? "" : v).replace(/"/g, "&quot;");
  }

  function esc(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  /* 图片预留位：配了 image 就显示图片，否则显示占位框 */
  function imgSlot(image, label, cls) {
    const inner = image
      ? '<img src="' + esc(image) + '" alt="' + esc(label || "") + '" />'
      : '<span class="img-slot__label">' + esc(label || "图片预留位") + "</span>";
    return '<div class="img-slot ' + (image ? "has-image " : "") + (cls || "") + '">' + inner + "</div>";
  }

  function pageShell(num, title, inner) {
    return '<div class="page-inner">' +
      '<div class="page__head"><span class="page__num">' + num + "</span>" +
      '<h3 class="page__title">' + esc(title || "") + "</h3></div>" + inner + "</div>";
  }

  function renderProfile(p) {
    const people = (p.people || []).map((person) => {
      const fields = (person.fields || []).map((f) =>
        '<div class="person__field">' +
        '<span class="person__field-label">' + esc(f[0]) + "</span>" +
        '<span class="person__field-value">' + esc(f[1]) + "</span></div>"
      ).join("");
      const links = (person.accounts || []).map((l) =>
        '<a class="acct" href="' + escAttr(l.url) + '" target="_blank" rel="noopener noreferrer">' +
        '<span class="acct__id">' + esc(l.platform || "") + "</span>" +
        '<span class="acct__go" aria-hidden="true">↗</span></a>'
      ).join("");
      return '<article class="person">' +
        '<div class="person__img">' + imgSlot(person.image, person.imageLabel) +
          (person.tag ? '<span class="person__no">' + esc(person.tag) + "</span>" : "") + "</div>" +
        '<div class="person__fields">' + fields + "</div>" +
        '<div class="person__accounts">' + links + "</div></article>";
    }).join("");
    return pageShell("01", p.title || "个人简介", '<div class="people">' + people + "</div>");
  }

  function renderTimeline(t) {
    const items = (t.events || []).map((e, i) => {
      const desc = e.desc ? '<p class="tl-item__desc">' + esc(e.desc) + "</p>" : "";
      const hasQuote = !!e.quote;
      const quote = hasQuote
        ? '<div class="tl-item__reveal"><div class="tl-item__reveal-inner"><p class="tl-item__quote">“' + esc(e.quote) + '”</p></div></div>'
        : "";
      const cardAttr = hasQuote
        ? ' class="tl-item__card is-tappable" role="button" tabindex="0" aria-expanded="false"'
        : ' class="tl-item__card"';
      return '<div class="tl-item' + (i % 2 ? " tl-item--right" : " tl-item--left") + '">' +
        '<span class="tl-item__dot" aria-hidden="true"></span>' +
        "<div" + cardAttr + '><span class="tl-item__node">' + esc(e.node || "") + "</span>" +
        '<h4 class="tl-item__title">' + esc(e.title || "") + "</h4>" + desc + quote + "</div></div>";
    }).join("");
    const image = imgSlot(t.image, t.imageLabel, "timeline__img");
    return pageShell("02", t.title || "时间轴",
      '<div class="timeline__photo">' + image + "</div>" +
      '<div class="timeline">' + items + "</div>");
  }

  function bindTimeline() {
    document.querySelectorAll("#page-career .tl-item__card.is-tappable").forEach((card) => {
      const toggle = () => {
        const open = card.classList.toggle("is-open");
        card.setAttribute("aria-expanded", open ? "true" : "false");
      };
      card.addEventListener("click", toggle);
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); }
      });
    });
  }

  /* ---------- 必吃榜留言区（Supabase 云端 + 图片上传） ---------- */
  const sbCfg = cfg.supabase || {};
  const sbReady = !!(sbCfg.url && sbCfg.key);
  const SB_TABLE = "messages";
  const SB_BUCKET = sbCfg.bucket || "note-images";
  const MAX_IMG = 8 * 1024 * 1024;   // 原图上限 8MB，压缩后再上传
  const IMG_EDGE = 1600;             // 长边最大像素
  const NOTE_LIMIT = 30;             // 每页条数，多留言也不卡
  let notePage = 1;                  // 当前页码

  function sbBase() { return String(sbCfg.url).replace(/\/+$/, ""); }
  function sbUrl(path) { return sbBase() + "/rest/v1/" + path; }
  function sbStoreUrl(path) { return sbBase() + "/storage/v1/" + path; }
  function sbHeaders(extra) {
    const h = {
      "apikey": sbCfg.key,
      "Authorization": "Bearer " + sbCfg.key
    };
    if (extra) Object.keys(extra).forEach((k) => { h[k] = extra[k]; });
    return h;
  }
  function publicImgUrl(path) {
    if (!path) return "";
    if (/^https?:\/\//i.test(path)) return path;
    return sbStoreUrl("object/public/" + SB_BUCKET + "/" + path);
  }

  function fmtDate(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    const pad = (n) => String(n).padStart(2, "0");
    return d.getFullYear() + "." + pad(d.getMonth() + 1) + "." + pad(d.getDate()) +
      " " + pad(d.getHours()) + ":" + pad(d.getMinutes());
  }

  function noteHtml(row) {
    const imgUrl = publicImgUrl(row.image_url);
    const img = imgUrl
      ? '<figure class="note__photo"><img src="' + esc(imgUrl) + '" alt="留言配图（点击查看大图）" loading="lazy" decoding="async" /></figure>'
      : "";
    return '<article class="note">' +
      '<div class="note__head"><span class="note__name">' + esc(row.name) + "</span>" +
      '<time class="note__time">' + esc(fmtDate(row.created_at)) + "</time></div>" +
      '<p class="note__text">' + esc(row.content) + "</p>" + img + "</article>";
  }

  function pagerHtml(page, totalPages) {
    const prevDisabled = page <= 1 ? " disabled" : "";
    const nextDisabled = page >= totalPages ? " disabled" : "";
    return '<div class="notes__pager">' +
      '<button type="button" class="pager__btn" data-page="prev"' + prevDisabled + " aria-label=\"上一页\">‹ 上一页</button>" +
      '<span class="pager__info">第 ' + page + " / " + totalPages + " 页</span>" +
      '<button type="button" class="pager__btn" data-page="next"' + nextDisabled + " aria-label=\"下一页\">下一页 ›</button>" +
      "</div>";
  }

  async function loadMessages(page) {
    const list = $("#noteList");
    if (!list || !sbReady) return;
    notePage = Math.max(1, Number(page) || 1);
    list.innerHTML = '<p class="notes__state">正在读取留言…</p>';
    try {
      const offset = (notePage - 1) * NOTE_LIMIT;
      const qs = SB_TABLE + "?select=*&order=created_at.desc&limit=" + NOTE_LIMIT + "&offset=" + offset;
      const res = await fetch(sbUrl(qs), {
        headers: sbHeaders({ "Prefer": "count=exact" })
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const rows = await res.json();
      // 从 Content-Range（形如 0-29/43）取总数，算总页数
      let total = rows.length ? offset + rows.length : 0;
      const range = res.headers.get("Content-Range");
      const slash = range && range.lastIndexOf("/");
      if (slash >= 0) {
        const n = parseInt(range.slice(slash + 1), 10);
        if (!isNaN(n)) total = n;
      }
      const totalPages = Math.max(1, Math.ceil(total / NOTE_LIMIT));
      if (notePage > totalPages) { notePage = totalPages; return loadMessages(notePage); }
      if (!rows.length) {
        list.innerHTML = '<p class="notes__state">还没有留言，来贴第一张吧 ♨</p>' + pagerHtml(notePage, totalPages);
        return;
      }
      list.innerHTML = rows.map(noteHtml).join("") + pagerHtml(notePage, totalPages);
    } catch (err) {
      list.innerHTML = '<p class="notes__state notes__state--err">留言读取失败，检查网络后重试</p>';
    }
  }

  // 浏览器端压缩：长边 1600 / JPG 0.75，一张约 150~350KB
  function compressImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("图片读取失败"));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("图片格式不支持"));
        img.onload = () => {
          const ratio = Math.min(1, IMG_EDGE / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * ratio));
          const h = Math.max(1, Math.round(img.height * ratio));
          const cv = document.createElement("canvas");
          cv.width = w; cv.height = h;
          const ctx = cv.getContext("2d");
          ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          cv.toBlob((blob) => blob ? resolve(blob) : reject(new Error("图片压缩失败")), "image/jpeg", 0.75);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function uploadImage(file) {
    if (!/^image\/(jpeg|png|webp|gif)$/i.test(file.type)) throw new Error("只支持 JPG / PNG / WebP / GIF 图片");
    if (file.size > MAX_IMG) throw new Error("图片太大，选 8MB 以内的");
    const blob = await compressImage(file);
    const path = "note-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8) + ".jpg";
    const res = await fetch(sbStoreUrl("object/" + SB_BUCKET + "/" + path), {
      method: "POST",
      headers: sbHeaders({ "Content-Type": "image/jpeg", "x-upsert": "false" }),
      body: blob
    });
    if (!res.ok) throw new Error("图片上传失败，检查 Supabase 存储桶权限");
    return path;
  }

  async function postMessage(e) {
    e.preventDefault();
    if (!sbReady) { toast("留言区还没配置好"); return; }
    const nameEl = $("#noteName");
    const textEl = $("#noteText");
    const fileEl = $("#noteImage");
    const btn = $("#noteSubmit");
    const name = (nameEl.value || "").trim().slice(0, 24);
    const content = (textEl.value || "").trim().slice(0, 300);
    if (!name) { toast("留个昵称吧"); nameEl.focus(); return; }
    if (!content) { toast("写点想分享的再贴"); textEl.focus(); return; }
    btn.disabled = true;
    try {
      let imageUrl = "";
      if (fileEl && fileEl.files && fileEl.files[0]) {
        btn.textContent = "上传图片…";
        imageUrl = await uploadImage(fileEl.files[0]);
      }
      btn.textContent = "贴上…";
      const body = { name: name, content: content };
      if (imageUrl) body.image_url = imageUrl;
      const res = await fetch(sbUrl(SB_TABLE), {
        method: "POST",
        headers: sbHeaders({ "Content-Type": "application/json", "Prefer": "return=minimal" }),
        body: JSON.stringify(body)
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      textEl.value = "";
      if (fileEl) { fileEl.value = ""; setPreview(null); }
      toast("贴好啦 ♨");
      await loadMessages(1);   // 新留言排最前，回到第一页
    } catch (err) {
      toast(err && err.message && /图片|太大|格式/.test(err.message) ? err.message : "发送失败，请稍后再试");
    } finally {
      btn.disabled = false;
      btn.textContent = "贴上便签 →";
    }
  }

  function setPreview(file) {
    const box = $("#notePreview");
    const img = $("#notePreviewImg");
    const label = $("#noteImageLabel");
    if (!box) return;
    if (!file) {
      box.hidden = true;
      if (img) img.removeAttribute("src");
      if (label) label.textContent = "＋ 加张图片（可选）";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (img) img.src = reader.result;
      box.hidden = false;
      if (label) label.textContent = "已选：" + file.name.slice(0, 16);
    };
    reader.readAsDataURL(file);
  }

  function bindGuestbook() {
    const form = $("#noteForm");
    if (form) form.addEventListener("submit", postMessage);
    // 翻页按钮（列表重绘，用事件委托）
    const list = $("#noteList");
    if (list) list.addEventListener("click", (e) => {
      const btn = e.target && e.target.closest && e.target.closest(".pager__btn");
      if (!btn || btn.disabled) return;
      loadMessages(btn.dataset.page === "prev" ? notePage - 1 : notePage + 1);
    });
    const fileEl = $("#noteImage");
    if (fileEl) fileEl.addEventListener("change", () => setPreview(fileEl.files && fileEl.files[0]));
    const clear = $("#noteImageClear");
    if (clear) clear.addEventListener("click", () => {
      if (fileEl) fileEl.value = "";
      setPreview(null);
    });
    // 点击留言图片看大图
    document.addEventListener("click", (e) => {
      const img = e.target && e.target.closest && e.target.closest(".note__photo img");
      if (!img) return;
      let lb = $("#noteLightbox");
      if (!lb) {
        lb = document.createElement("div");
        lb.id = "noteLightbox";
        lb.className = "lightbox";
        lb.setAttribute("role", "dialog");
        lb.setAttribute("aria-label", "查看图片");
        lb.innerHTML = '<img alt="留言图片大图" />';
        document.body.appendChild(lb);
        lb.addEventListener("click", () => lb.classList.remove("is-open"));
      }
      lb.querySelector("img").src = img.src;
      lb.classList.add("is-open");
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        const lb = $("#noteLightbox");
        if (lb) lb.classList.remove("is-open");
      }
    });
  }

  function renderFood(f) {
    const image = imgSlot(f.image, f.imageLabel, "food__photo");
    const guestbook =
      '<section class="guestbook" aria-label="必吃榜留言区">' +
        '<h4 class="guestbook__title">贴上你的必吃推荐 <span>LEAVE A NOTE</span></h4>' +
        '<form class="note-form" id="noteForm">' +
          '<input class="note-input" id="noteName" type="text" maxlength="24" placeholder="你的昵称" autocomplete="nickname" aria-label="昵称" />' +
          '<textarea class="note-input note-textarea" id="noteText" maxlength="300" rows="3" placeholder="想分享的那一家店、那道菜…" aria-label="留言内容"></textarea>' +
          '<button class="note-submit" type="submit" id="noteSubmit">贴上便签 →</button>' +
          '<div class="note-attach">' +
            '<label class="note-file" for="noteImage"><span class="note-file__icon" aria-hidden="true">▣</span><span id="noteImageLabel">＋ 加张图片（可选）</span></label>' +
            '<input class="note-file__input" id="noteImage" type="file" accept="image/jpeg,image/png,image/webp,image/gif" aria-label="留言配图" />' +
            '<span class="note-file__hint">8MB 以内 · 自动压缩</span>' +
            '<span class="note-preview" id="notePreview" hidden><img id="notePreviewImg" alt="图片预览" /><button type="button" id="noteImageClear" aria-label="移除图片">×</button></span>' +
          "</div>" +
        "</form>" +
        '<div class="notes" id="noteList"></div>' +
      "</section>";
    return pageShell("03", f.title || "必吃榜",
      '<div class="food__photo-wrap">' + image + "</div>" + guestbook);
  }

  function renderPages() {
    const c = cfg.content || {};
    if (c.profile) $("#page-profile").innerHTML = renderProfile(c.profile);
    if (c.timeline) $("#page-career").innerHTML = renderTimeline(c.timeline);
    if (c.food) $("#page-food").innerHTML = renderFood(c.food);
    bindTimeline();
    bindGuestbook();
  }

  let currentPage = "home";
  function goPage(id) {
    const target = $("#page-" + id);
    if (!target) return;
    pages.querySelectorAll(".page").forEach((p) => p.classList.toggle("is-active", p === target));
    rail.querySelectorAll(".rail__item").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.target === id);
    });
    currentPage = id;
    window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
    if (id === "food") loadMessages(1);
  }

  function toast(msg) {
    if (!msg) return;
    toastEl.textContent = msg;
    toastEl.classList.add("is-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("is-show"), 2200);
  }

  /* ---------- 背景音乐（播放你自己的音频文件） ---------- */
  const bgmBtn = $("#bgmToggle");
  // 开屏 / 进站时把同一个开关移动到对应位置，播放状态不中断
  function dockBgm(toSplash) {
    if (!bgmBtn) return;
    const host = toSplash ? splash : $(".site__tools");
    if (host && bgmBtn.parentElement !== host) host.appendChild(bgmBtn);
  }
  const BGM_KEY = "lanmao_bgm";
  let bgmOn = false;
  let audioEl = null;

  function ensureAudioEl() {
    if (audioEl) return audioEl;
    const src = (cfg.bgm && cfg.bgm.src) || "";
    if (!src) { toast("还没设置音乐文件"); return null; }
    audioEl = new Audio(src);
    audioEl.loop = (cfg.bgm && cfg.bgm.loop !== false);
    audioEl.preload = "auto";
    audioEl.volume = (cfg.bgm && typeof cfg.bgm.volume === "number") ? cfg.bgm.volume : 0.6;
    audioEl.addEventListener("error", () => toast("音乐文件加载失败，检查文件路径"));
    return audioEl;
  }

  function syncBgmBtn() {
    if (!bgmBtn) return;
    bgmBtn.classList.toggle("is-on", bgmOn);
    const label = bgmOn ? "关闭背景音乐" : "开启背景音乐";
    bgmBtn.setAttribute("aria-pressed", bgmOn ? "true" : "false");
    bgmBtn.setAttribute("aria-label", label);
    bgmBtn.title = label;
  }

  async function startBgm() {
    const el = ensureAudioEl();
    if (!el) return;
    try {
      await el.play();
      bgmOn = true;
      syncBgmBtn();
      try { localStorage.setItem(BGM_KEY, "on"); } catch (err) { /* 隐私模式忽略 */ }
    } catch (err) {
      toast("点击按钮后才能播放音乐");
    }
  }

  function stopBgm() {
    bgmOn = false;
    syncBgmBtn();
    if (audioEl) audioEl.pause();
    try { localStorage.setItem(BGM_KEY, "off"); } catch (err) { /* 隐私模式忽略 */ }
  }

  function initBgm() {
    syncBgmBtn();
    if (bgmBtn) bgmBtn.addEventListener("click", () => { bgmOn ? stopBgm() : startBgm(); });
    let remembered = null;
    try { remembered = localStorage.getItem(BGM_KEY); } catch (err) { /* 忽略 */ }
    if (remembered === "on") {
      bgmOn = true;
      syncBgmBtn();
      const resumeOnce = () => {
        document.removeEventListener("pointerdown", resumeOnce);
        document.removeEventListener("keydown", resumeOnce);
        if (bgmOn) startBgm();
      };
      document.addEventListener("pointerdown", resumeOnce);
      document.addEventListener("keydown", resumeOnce);
    }
  }

  /* ---------- 小猫跑动序列 ---------- */
  async function _runSequence() {
    if (busy || finished) return;
    busy = true;
    aborted = false;

    const catRect = cat.getBoundingClientRect();
    const doorRect = shopDoor.getBoundingClientRect();
    const cx = catRect.left + catRect.width / 2;
    const cy = catRect.top + catRect.height / 2;
    const dx = doorRect.left + doorRect.width / 2 - cx;
    const dy = doorRect.top + doorRect.height / 2 - cy;

    cat.classList.add("is-running");

    // 跑向小铺（抛物线跳跃）
    const toShop = cat.animate([
      { transform: "translate(0px, 0px) rotate(0deg)", offset: 0 },
      { transform: `translate(${dx * .24}px, ${dy * .24 - 62}px) rotate(-7deg)`, offset: .24 },
      { transform: `translate(${dx * .54}px, ${dy * .54 - 92}px) rotate(6deg)`, offset: .54 },
      { transform: `translate(${dx * .84}px, ${dy * .84 - 36}px) rotate(-5deg)`, offset: .84 },
      { transform: `translate(${dx}px, ${dy}px) scale(.62)`, offset: 1 }
    ], { duration: reduceMotion ? 10 : 1450, easing: "cubic-bezier(.4,.02,.35,1)", fill: "forwards" });
    await toShop.finished;
    if (aborted) return;

    // 钻进店铺
    shop.classList.add("is-open");
    const intoShop = cat.animate(
      [{ opacity: 1, transform: `translate(${dx}px, ${dy}px) scale(.62)` },
       { opacity: 0, transform: `translate(${dx}px, ${dy - 12}px) scale(.25)` }],
      { duration: reduceMotion ? 10 : 280, fill: "forwards" }
    );
    await intoShop.finished;
    if (aborted) return;
    cat.classList.add("is-gone");
    await sleep(reduceMotion ? 10 : 420);
    if (aborted) return;

    // 叼着奖券出来
    cat.classList.remove("is-gone");
    cat.classList.add("has-ticket");
    const outOfShop = cat.animate(
      [{ opacity: 0, transform: `translate(${dx}px, ${dy}px) scale(.35)` },
       { opacity: 1, transform: `translate(${dx}px, ${dy}px) scale(1)` }],
      { duration: reduceMotion ? 10 : 300, fill: "forwards" }
    );
    await outOfShop.finished;
    if (aborted) return;
    shop.classList.remove("is-open");
    await sleep(reduceMotion ? 10 : 180);
    if (aborted) return;

    // 跑回画面中央
    const tx = window.innerWidth * .5 - cx;
    const ty = window.innerHeight * .6 - cy;
    const back = cat.animate([
      { transform: `translate(${dx}px, ${dy}px) rotate(0deg)` },
      { transform: `translate(${(dx + tx) / 2}px, ${(dy + ty) / 2 - 88}px) rotate(5deg)`, offset: .5 },
      { transform: `translate(${tx}px, ${ty}px) rotate(-4deg)` }
    ], { duration: reduceMotion ? 10 : 1350, easing: "ease-in-out", fill: "forwards" });
    await back.finished;
    if (aborted) return;
    cat.classList.remove("is-running");

    // 奖券慢慢放大占满画面
    await sleep(reduceMotion ? 10 : 220);
    if (aborted) return;
    await growTicket();
  }

  async function growTicket() {
    const r = catTicket.getBoundingClientRect();
    flyTicket.innerHTML =
      '<div style="width:100%;height:100%;display:grid;place-items:center;' +
      'font-family:var(--pixel);font-size:clamp(8px,2vw,18px);color:#0b0a0e;text-align:center;padding:12px">' +
      "LANMAO × ALANMM</div>";
    flyTicket.style.left = r.left + "px";
    flyTicket.style.top = r.top + "px";
    flyTicket.style.width = r.width + "px";
    flyTicket.style.height = r.height + "px";
    flyTicket.style.display = "block";

    overlay.classList.add("is-active");
    overlay.setAttribute("aria-hidden", "false");
    await sleep(reduceMotion ? 10 : 60);

    const grow = flyTicket.animate([
      { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" },
      { left: "0px", top: "0px", width: window.innerWidth + "px", height: window.innerHeight + "px" }
    ], { duration: reduceMotion ? 10 : 1150, easing: "cubic-bezier(.18,.78,.22,1)", fill: "forwards" });
    await grow.finished;
    if (aborted) return;

    cat.classList.remove("has-ticket");
    cat.style.opacity = "0";
    flyTicket.style.display = "none";
    overlay.classList.add("is-revealed");
  }

  async function runSequence() {
    try { await _runSequence(); }
    catch (err) { /* 动画被“跳过开屏”打断，无需处理 */ }
  }

  /* ---------- 沿虚线滑动 ---------- */
  function updateProgress(p) {
    progress = Math.max(0, Math.min(1, p));
    fill.style.width = (progress * 100) + "%";
    thumb.style.left = "calc(" + (progress * 100) + "% - " + (progress * 14) + "px)";
    track.setAttribute("aria-valuenow", String(Math.round(progress * 100)));
  }

  function snapBack() {
    const start = progress;
    const t0 = performance.now();
    const dur = 260;
    function step(now) {
      const k = Math.min(1, (now - t0) / dur);
      updateProgress(start * (1 - k));
      if (k < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function pointerProgress(e) {
    const r = track.getBoundingClientRect();
    return (e.clientX - r.left) / r.width;
  }

  async function finishSlide() {
    if (slideDone) return;
    slideDone = true;
    finished = true;
    updateProgress(1);
    overlay.classList.add("is-done");
    await sleep(reduceMotion ? 10 : 500);
    overlay.classList.remove("is-active", "is-revealed", "is-done");
    overlay.setAttribute("aria-hidden", "true");
    splash.classList.remove("is-active");
    site.classList.add("is-visible");
    document.body.classList.remove("is-locked");
    dockBgm(false);
    window.scrollTo(0, 0);
    busy = false;
  }

  track.addEventListener("pointerdown", (e) => {
    if (slideDone) return;
    dragging = true;
    try { track.setPointerCapture(e.pointerId); } catch (err) { /* 合成事件可能无活动指针 */ }
    updateProgress(pointerProgress(e));
  });
  track.addEventListener("pointermove", (e) => {
    if (!dragging || slideDone) return;
    updateProgress(pointerProgress(e));
  });
  track.addEventListener("pointerup", () => {
    if (!dragging || slideDone) return;
    dragging = false;
    if (progress >= .94) finishSlide();
    else snapBack();
  });
  track.addEventListener("pointercancel", () => { dragging = false; if (!slideDone) snapBack(); });
  track.addEventListener("keydown", (e) => {
    if (slideDone) return;
    if (e.key === "ArrowRight") { e.preventDefault(); updateProgress(progress + .12); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); updateProgress(progress - .12); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); finishSlide(); }
  });

  /* ---------- 跳过 / 重看 ---------- */
  async function skipSplash() {
    finished = true;
    aborted = true;
    cat.getAnimations().forEach((a) => a.cancel());
    flyTicket.getAnimations().forEach((a) => a.cancel());
    splash.classList.add("is-leaving");
    await sleep(reduceMotion ? 10 : 550);
    splash.classList.remove("is-active", "is-leaving");
    overlay.classList.remove("is-active", "is-revealed", "is-done");
    overlay.setAttribute("aria-hidden", "true");
    site.classList.add("is-visible");
    document.body.classList.remove("is-locked");
    dockBgm(false);
    busy = false;
  }

  function replay() {
    site.classList.remove("is-visible");
    dockBgm(true);
    window.scrollTo(0, 0);
    busy = false; finished = false; aborted = false; slideDone = false; dragging = false;
    progress = 0; updateProgress(0);
    overlay.classList.remove("is-active", "is-revealed", "is-done");
    overlay.setAttribute("aria-hidden", "true");
    cat.getAnimations().forEach((a) => a.cancel());
    cat.style.opacity = "";
    cat.classList.remove("is-gone", "is-running", "has-ticket");
    shop.classList.remove("is-open");
    splash.classList.add("is-active");
    document.body.classList.add("is-locked");
  }

  cat.addEventListener("click", runSequence);
  cat.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); runSequence(); }
  });
  $("#skipBtn").addEventListener("click", skipSplash);
  $("#replayBtn").addEventListener("click", replay);

  /* ---------- 启动 ---------- */
  applyConfig();
  renderNav();
  renderPages();
  goPage("home");
  updateProgress(0);
  initBgm();
  document.body.classList.add("is-locked");
})();
