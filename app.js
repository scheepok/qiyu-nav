/* ==========================================================================
   栖屿 NAV · 应用逻辑
   数据保存在 localStorage，键名：qiyu-nav-data-v1
   ========================================================================== */
(() => {
  'use strict';

  const STORAGE_KEY = 'qiyu-nav-data-v1';
  const APP_VERSION = 1;
  const MAX_FOLDER_DEPTH = 6;
  const MAX_NAME = 40;
  const MAX_NOTE = 300;
  const MAX_FOLDER_NAME = 30;

  const COLORS = ['#89b4fa', '#94e2d5', '#a6e3a1', '#f9e2af', '#fab387', '#f38ba8', '#cba6f7', '#f5c2e7', '#89dceb', '#b4befe'];
  const ICONS = ['🌐', '⭐', '📚', '🎬', '🎵', '🎨', '💡', '🧠', '💻', '📝', '📊', '📮', '🛒', '🎮', '✈️', '🍜', '🏃', '🌙', '📷', '🔧', '🧭', '📰', '🎓', '🤝', '🗂️', '🔍', '💬', '🧘', '🏠', '⚡', '🌈', '📺', '💎', '🎧', '🍳', '🔬'];
  const DEFAULT_COLOR = '#89b4fa';

  /* ---------- 小工具 ---------- */

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, (char) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[char]));
  }

  function svg(name, extraClass = '') {
    return `<svg class="ic${extraClass ? ' ' + extraClass : ''}" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
  }

  function uid(prefix) {
    return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  }

  function isHexColor(value) {
    return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value);
  }

  function hexToRgba(hex, alpha) {
    const safe = isHexColor(hex) ? hex : DEFAULT_COLOR;
    const number = parseInt(safe.slice(1), 16);
    return `rgba(${(number >> 16) & 255}, ${(number >> 8) & 255}, ${number & 255}, ${alpha})`;
  }

  function validId(value) {
    return typeof value === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(value);
  }

  function cleanSingleLine(value, max) {
    return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
  }

  function cleanNote(value) {
    return String(value ?? '').replace(/\r\n?/g, '\n').trim().slice(0, MAX_NOTE);
  }

  function normalizeUrl(value) {
    if (typeof value !== 'string') return null;
    let text = value.trim();
    if (!text || text.length > 2000) return null;
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(text)) text = 'https://' + text;
    try {
      const parsed = new URL(text);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
      if (!parsed.hostname) return null;
      return parsed.href;
    } catch (error) {
      return null;
    }
  }

  function displayHost(url) {
    try {
      return new URL(url).hostname.replace(/^www\./i, '');
    } catch (error) {
      return String(url || '');
    }
  }

  function hostFromInput(value) {
    const text = String(value || '').trim();
    if (!text) return '';
    const normalized = normalizeUrl(text);
    return normalized ? displayHost(normalized) : text.replace(/^https?:\/\//i, '').split('/')[0];
  }

  function openInNewTab(url) {
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  /* ---------- 示例数据 ---------- */

  function createSeedData() {
    const now = Date.now();
    const folders = [
      { id: 'f_work', name: '工作台', parentId: null, color: '#89b4fa', createdAt: now - 900000 },
      { id: 'f_design', name: '设计灵感', parentId: 'f_work', color: '#cba6f7', createdAt: now - 880000 },
      { id: 'f_palette', name: '配色参考', parentId: 'f_design', color: '#f5c2e7', createdAt: now - 860000 },
      { id: 'f_reading', name: '行业阅读', parentId: 'f_work', color: '#94e2d5', createdAt: now - 840000 },
      { id: 'f_study', name: '学习成长', parentId: null, color: '#a6e3a1', createdAt: now - 820000 },
      { id: 'f_frontend', name: '前端开发', parentId: 'f_study', color: '#89dceb', createdAt: now - 800000 },
      { id: 'f_life', name: '生活杂货', parentId: null, color: '#fab387', createdAt: now - 780000 }
    ];
    const definitions = [
      ['i_github', 'GitHub', 'https://github.com', '🐙', '#b4befe', 'f_frontend', '代码仓库与个人项目都在这里。'],
      ['i_figma', 'Figma', 'https://www.figma.com', '🎨', '#cba6f7', 'f_design', '界面设计与原型协作。'],
      ['i_colors', 'Realtime Colors', 'https://realtimecolors.com', '🌈', '#f5c2e7', 'f_palette', '快速预览配色在真实页面里的效果。'],
      ['i_notion', 'Notion', 'https://www.notion.so', '📝', '#b4befe', 'f_work', '项目计划、会议纪要和知识库。'],
      ['i_yuque', '语雀', 'https://www.yuque.com', '📚', '#94e2d5', 'f_reading', '团队文档与每周阅读摘录。'],
      ['i_mdn', 'MDN', 'https://developer.mozilla.org/zh-CN/', '📘', '#89b4fa', 'f_frontend', '查 Web API 和 CSS 属性最可靠的文档。'],
      ['i_juejin', '掘金', 'https://juejin.cn', '💎', '#f9e2af', null, ''],
      ['i_bilibili', '哔哩哔哩', 'https://www.bilibili.com', '📺', '#f5c2e7', 'f_life', '教程、纪录片，还有吃饭时的电子榨菜。'],
      ['i_zhihu', '知乎', 'https://www.zhihu.com', '💡', '#89b4fa', null, ''],
      ['i_douban', '豆瓣', 'https://www.douban.com', '🎬', '#a6e3a1', 'f_life', '找电影和书单，顺便看看影评。'],
      ['i_sspai', '少数派', 'https://sspai.com', '📰', '#fab387', 'f_reading', '效率工具与数字生活文章。'],
      ['i_xhs', '小红书', 'https://www.xiaohongshu.com', '✨', '#f38ba8', null, ''],
      ['i_unsplash', 'Unsplash', 'https://unsplash.com', '📷', '#94e2d5', 'f_design', '高质量免版权图片，做封面时来找灵感。'],
      ['i_arxiv', 'arXiv', 'https://arxiv.org', '🔬', '#b4befe', 'f_study', '关注方向的最新论文。'],
      ['i_spotify', 'Spotify', 'https://open.spotify.com', '🎧', '#a6e3a1', null, ''],
      ['i_cook', '下厨房', 'https://www.xiachufang.com', '🍳', '#fab387', null, '']
    ];
    return {
      version: APP_VERSION,
      folders,
      items: definitions.map(([id, name, url, icon, color, folderId, note], index) => ({
        id,
        name,
        url,
        icon,
        color,
        createdAt: now - 700000 + index * 1000,
        favorite: folderId ? { folderId, note, createdAt: now - 600000 + index * 1000 } : null
      }))
    };
  }

  /* ---------- 数据校验 / 存取 ---------- */

  function sanitizeData(raw) {
    if (!raw || typeof raw !== 'object') throw new Error('数据格式不正确');
    const source = raw.data && typeof raw.data === 'object' && !Array.isArray(raw.data) ? raw.data : raw;
    if (!Array.isArray(source.items) || !Array.isArray(source.folders)) {
      throw new Error('文件中缺少 items 或 folders');
    }

    const folders = [];
    const folderIds = new Set();
    source.folders.slice(0, 300).forEach((entry, index) => {
      if (!entry || typeof entry !== 'object') return;
      const name = cleanSingleLine(entry.name, MAX_FOLDER_NAME);
      if (!name) return;
      let id = validId(entry.id) && !folderIds.has(entry.id) ? entry.id : uid('f');
      while (folderIds.has(id)) id = uid('f');
      folderIds.add(id);
      folders.push({
        id,
        name,
        parentId: validId(entry.parentId) && entry.parentId !== id ? entry.parentId : null,
        color: isHexColor(entry.color) ? entry.color.toLowerCase() : DEFAULT_COLOR,
        createdAt: Number.isFinite(Number(entry.createdAt)) ? Number(entry.createdAt) : Date.now() + index
      });
    });

    const folderMap = new Map(folders.map((folder) => [folder.id, folder]));
    folders.forEach((folder) => {
      if (folder.parentId && !folderMap.has(folder.parentId)) folder.parentId = null;
    });
    // 断环
    folders.forEach((folder) => {
      const seen = new Set([folder.id]);
      let parentId = folder.parentId;
      while (parentId) {
        if (seen.has(parentId)) {
          folder.parentId = null;
          break;
        }
        seen.add(parentId);
        const parent = folderMap.get(parentId);
        parentId = parent ? parent.parentId : null;
      }
    });
    // 限制层级
    const depthOf = (id, seen = new Set()) => {
      const folder = folderMap.get(id);
      if (!folder || !folder.parentId || seen.has(id)) return 1;
      seen.add(id);
      return 1 + depthOf(folder.parentId, seen);
    };
    folders.forEach((folder) => {
      let guard = 0;
      while (folder.parentId && depthOf(folder.id) > MAX_FOLDER_DEPTH && guard < 20) {
        const parent = folderMap.get(folder.parentId);
        folder.parentId = parent ? parent.parentId : null;
        guard += 1;
      }
    });

    const items = [];
    const itemIds = new Set();
    source.items.slice(0, 1000).forEach((entry, index) => {
      if (!entry || typeof entry !== 'object') return;
      const name = cleanSingleLine(entry.name, MAX_NAME);
      const url = normalizeUrl(entry.url);
      if (!name || !url) return;
      let id = validId(entry.id) && !itemIds.has(entry.id) ? entry.id : uid('i');
      while (itemIds.has(id)) id = uid('i');
      itemIds.add(id);
      let favorite = null;
      if (entry.favorite && typeof entry.favorite === 'object') {
        const folderId = typeof entry.favorite.folderId === 'string' && folderIds.has(entry.favorite.folderId)
          ? entry.favorite.folderId
          : null;
        favorite = {
          folderId,
          note: cleanNote(entry.favorite.note),
          createdAt: Number.isFinite(Number(entry.favorite.createdAt)) ? Number(entry.favorite.createdAt) : Date.now()
        };
      }
      items.push({
        id,
        name,
        url,
        icon: typeof entry.icon === 'string' && entry.icon.trim() ? entry.icon.trim().slice(0, 8) : '🌐',
        color: isHexColor(entry.color) ? entry.color.toLowerCase() : DEFAULT_COLOR,
        createdAt: Number.isFinite(Number(entry.createdAt)) ? Number(entry.createdAt) : Date.now() + index,
        favorite
      });
    });

    return { version: APP_VERSION, items, folders };
  }

  function loadData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createSeedData();
      return sanitizeData(JSON.parse(raw));
    } catch (error) {
      console.warn('[栖屿] 读取本地数据失败，已使用示例数据。', error);
      return createSeedData();
    }
  }

  function saveData() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      return true;
    } catch (error) {
      console.warn('[栖屿] 保存本地数据失败。', error);
      toast('保存失败：浏览器本地存储不可用', 'error');
      return false;
    }
  }

  /* ---------- 全局状态 ---------- */

  let data = loadData();
  const ui = {
    query: '',
    favQuery: '',
    favLocation: 'all', // 'all' | 'root' | 文件夹 id
    collapsedFolders: new Set(),
    configMode: { view: 'list', itemId: null }
  };
  const pickerState = { icon: '🌐', color: DEFAULT_COLOR };
  const overlay = { drawer: false, config: false, fav: false, modal: false };
  let modalState = null;
  let activeMenu = null;
  let dragState = null;
  let toastTimer = null;

  /* ---------- DOM 引用 ---------- */

  const els = {
    topbar: $('#topbar'),
    menuBtn: $('#menuBtn'),
    editBtn: $('#editBtn'),
    main: $('#mainContent'),
    footer: $('#footer'),
    greeting: $('#greeting'),
    heroStats: $('#heroStats'),
    searchForm: $('#searchForm'),
    searchInput: $('#searchInput'),
    searchClear: $('#searchClear'),
    navTitle: $('#navTitle'),
    navCount: $('#navCount'),
    navGrid: $('#navGrid'),
    drawerScrim: $('#drawerScrim'),
    drawer: $('#drawer'),
    configScrim: $('#configScrim'),
    configPanel: $('#configPanel'),
    configBackBtn: $('#configBackBtn'),
    configTitle: $('#configTitle'),
    configSubtitle: $('#configSubtitle'),
    configBody: $('#configBody'),
    favOverlay: $('#favOverlay'),
    favWindow: $('#favWindow'),
    favSearch: $('#favSearch'),
    favTree: $('#favTree'),
    favCrumbs: $('#favCrumbs'),
    favSummary: $('#favSummary'),
    favContent: $('#favContent'),
    modalLayer: $('#modalLayer'),
    modalCard: $('#modalCard'),
    modalContent: $('#modalContent'),
    toastRegion: $('#toastRegion'),
    importInput: $('#importFileInput')
  };

  /* ---------- 数据查询助手 ---------- */

  const findItem = (id) => data.items.find((item) => item.id === id) || null;
  const findFolder = (id) => data.folders.find((folder) => folder.id === id) || null;
  const favoriteCount = () => data.items.filter((item) => item.favorite).length;
  const folderChildren = (parentId) => data.folders.filter((folder) => (folder.parentId || null) === (parentId || null));
  const folderDisplayName = (folderId) => (folderId && findFolder(folderId) ? findFolder(folderId).name : '未分类');

  function folderPath(folderId) {
    const path = [];
    const seen = new Set();
    let folder = folderId ? findFolder(folderId) : null;
    while (folder && !seen.has(folder.id)) {
      seen.add(folder.id);
      path.unshift(folder);
      folder = folder.parentId ? findFolder(folder.parentId) : null;
    }
    return path;
  }

  function folderDepth(folderId) {
    return folderPath(folderId).length;
  }

  function descendantFolderIds(folderId) {
    const result = new Set([folderId]);
    let changed = true;
    while (changed) {
      changed = false;
      data.folders.forEach((folder) => {
        if (folder.parentId && result.has(folder.parentId) && !result.has(folder.id)) {
          result.add(folder.id);
          changed = true;
        }
      });
    }
    return result;
  }

  function countFavoritesIn(folderId, recursive = true) {
    if (!folderId) return data.items.filter((item) => item.favorite && !item.favorite.folderId).length;
    const ids = recursive ? descendantFolderIds(folderId) : new Set([folderId]);
    return data.items.filter((item) => item.favorite && item.favorite.folderId && ids.has(item.favorite.folderId)).length;
  }

  function countSubfoldersIn(folderId, recursive = true) {
    const ids = descendantFolderIds(folderId);
    ids.delete(folderId);
    return data.folders.filter((folder) => {
      if (!folder.parentId) return false;
      return recursive ? ids.has(folder.id) : folder.parentId === folderId;
    }).length;
  }

  function countAllFavoritesIncludingSubfolders(folderId) {
    return countFavoritesIn(folderId, true);
  }

  function folderKeyOf(folderId) {
    return folderId || 'root';
  }

  function keyToFolderId(key) {
    return key === 'root' ? null : key;
  }

  function buildFolderOptions({ selected = null, excludeIds = new Set(), includeRoot = true, rootLabel = '未分类（根目录）' } = {}) {
    let html = includeRoot ? `<option value="root"${selected ? '' : ' selected'}>${esc(rootLabel)}</option>` : '';
    const walk = (parentId, depth) => {
      folderChildren(parentId).forEach((folder) => {
        if (excludeIds.has(folder.id)) return;
        const indent = depth ? '　'.repeat(depth) + '└ ' : '';
        html += `<option value="${esc(folder.id)}"${selected === folder.id ? ' selected' : ''}>${indent}${esc(folder.name)}</option>`;
        walk(folder.id, depth + 1);
      });
    };
    walk(null, 0);
    return html;
  }

  function expandAncestors(folderId) {
    let folder = folderId ? findFolder(folderId) : null;
    const seen = new Set();
    while (folder && !seen.has(folder.id)) {
      seen.add(folder.id);
      ui.collapsedFolders.delete(folder.id);
      folder = folder.parentId ? findFolder(folder.parentId) : null;
    }
  }

  function setGreeting() {
    const hour = new Date().getHours();
    let text = '晚上好';
    if (hour < 6) text = '夜深了';
    else if (hour < 9) text = '早上好';
    else if (hour < 12) text = '上午好';
    else if (hour < 14) text = '中午好';
    else if (hour < 18) text = '下午好';
    els.greeting.textContent = text;
  }

  /* ======================================================================
     渲染：主页 / 顶栏
     ====================================================================== */

  function tileHtml(icon, color, small = false) {
    return `<span class="tile${small ? ' tile--sm' : ''}" style="background:${hexToRgba(color, 0.14)};border-color:${hexToRgba(color, 0.28)}" aria-hidden="true">${esc(icon)}</span>`;
  }

  function renderChrome() {
    const favTotal = favoriteCount();
    $$('[data-fav-count]').forEach((node) => { node.textContent = String(favTotal); });
    $$('[data-item-count]').forEach((node) => { node.textContent = String(data.items.length); });

    els.heroStats.innerHTML = `
      <span class="stat">${svg('layers')}<strong>${data.items.length}</strong> 个站点</span>
      <span class="stat">${svg('star')}<strong>${favTotal}</strong> 个收藏</span>
      <span class="stat">${svg('folder')}<strong>${data.folders.length}</strong> 个文件夹</span>`;

    const quickBtn = $('.fav-quick');
    if (quickBtn) quickBtn.setAttribute('aria-label', `打开收藏夹（${favTotal} 个收藏）`);
  }

  function filteredItems() {
    const query = ui.query.trim().toLowerCase();
    if (!query) return data.items;
    return data.items.filter((item) => {
      const haystack = [item.name, item.url, displayHost(item.url), item.favorite ? item.favorite.note : ''];
      return haystack.some((part) => String(part).toLowerCase().includes(query));
    });
  }

  function navCardHtml(item) {
    const isFav = Boolean(item.favorite);
    const note = isFav && item.favorite.note ? item.favorite.note.replace(/\s+/g, ' ') : '';
    const title = isFav ? `已收藏${note ? '：' + note : ''}（点击编辑）` : '添加收藏与备注';
    return `<article class="nav-card" data-item-id="${esc(item.id)}">
      <a class="nav-card__main" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(item.name)}（在新标签页打开）">
        ${tileHtml(item.icon, item.color)}
        <span class="nav-card__text">
          <span class="nav-card__name">${esc(item.name)}</span>
          <span class="nav-card__host">${esc(displayHost(item.url))}</span>
        </span>
        ${svg('arrow-up-right', 'nav-card__arrow')}
      </a>
      <button class="star-btn${isFav ? ' is-active' : ''}" type="button" data-action="toggle-favorite" data-id="${esc(item.id)}" aria-label="${isFav ? '编辑收藏' : '收藏'} ${esc(item.name)}" aria-pressed="${isFav}" title="${esc(title)}">${svg('star')}</button>
    </article>`;
  }

  function renderNav() {
    const items = filteredItems();
    const query = ui.query.trim();
    const hasQuery = Boolean(query);

    els.navTitle.textContent = hasQuery ? '搜索结果' : '全部站点';
    els.navCount.textContent = hasQuery ? `${items.length} 个匹配` : `${items.length} 个站点`;
    els.searchClear.hidden = !ui.query;
    els.searchForm.classList.toggle('has-value', Boolean(ui.query));

    if (!items.length) {
      if (hasQuery) {
        els.navGrid.innerHTML = `<div class="empty empty--wide">
          <div class="empty__icon">${svg('search')}</div>
          <h3>没有找到匹配的站点</h3>
          <p>没有名称、网址或收藏备注包含“${esc(query)}”的菜单项，换个关键词试试。</p>
          <div class="empty__actions"><button class="btn btn--soft" type="button" data-action="clear-search">清除搜索</button></div>
        </div>`;
      } else {
        els.navGrid.innerHTML = `<div class="empty empty--wide">
          <div class="empty__icon">${svg('compass')}</div>
          <h3>还没有导航项</h3>
          <p>打开配置面板，添加第一个常用站点，或者导入之前的备份。</p>
          <div class="empty__actions">
            <button class="btn btn--primary" type="button" data-action="open-config">${svg('plus')}新增菜单项</button>
            <button class="btn btn--outline" type="button" data-action="import-data">${svg('upload')}导入数据</button>
          </div>
        </div>`;
      }
      return;
    }

    els.navGrid.innerHTML = items.map(navCardHtml).join('');
  }

  /* ======================================================================
     渲染：配置面板
     ====================================================================== */

  function renderConfig() {
    const mode = ui.configMode;
    if (mode.view === 'list') {
      els.configBackBtn.hidden = true;
      els.configTitle.textContent = '配置导航';
      els.configSubtitle.textContent = `${data.items.length} 个菜单项 · 修改自动保存`;

      const rows = data.items.map((item, index) => `<div class="config-item" data-id="${esc(item.id)}">
        ${tileHtml(item.icon, item.color, true)}
        <div class="config-item__info">
          <div class="config-item__name">
            <span>${esc(item.name)}</span>
            ${item.favorite ? `<span class="config-item__fav" title="已收藏">${svg('star')}</span>` : ''}
          </div>
          <div class="config-item__url">${esc(displayHost(item.url))}${item.favorite ? ' · 已收藏' : ''}</div>
        </div>
        <div class="config-item__actions">
          <button class="mini-btn" type="button" data-action="config-move" data-id="${esc(item.id)}" data-dir="-1" aria-label="上移 ${esc(item.name)}" title="上移" ${index === 0 ? 'disabled' : ''}>${svg('arrow-up')}</button>
          <button class="mini-btn" type="button" data-action="config-move" data-id="${esc(item.id)}" data-dir="1" aria-label="下移 ${esc(item.name)}" title="下移" ${index === data.items.length - 1 ? 'disabled' : ''}>${svg('arrow-down')}</button>
          <button class="mini-btn mini-btn--edit" type="button" data-action="config-edit" data-id="${esc(item.id)}" aria-label="编辑 ${esc(item.name)}" title="编辑">${svg('edit')}</button>
          <button class="mini-btn mini-btn--danger" type="button" data-action="config-delete" data-id="${esc(item.id)}" aria-label="删除 ${esc(item.name)}" title="删除">${svg('trash')}</button>
        </div>
      </div>`).join('');

      els.configBody.innerHTML = `
        <button class="config-add" type="button" data-action="config-add" data-autofocus>${svg('plus')}新增菜单项</button>
        ${rows ? `<div class="config-list">${rows}</div>` : `<div class="empty"><div class="empty__icon">${svg('compass')}</div><h3>还没有菜单项</h3><p>点击上方「新增菜单项」，添加第一个常用网站。</p></div>`}
        <p class="config-footnote">${svg('info')}<span>菜单项的顺序就是主页的显示顺序。删除菜单项时，它的收藏记录也会一并移除。</span></p>`;
      return;
    }

    const item = mode.itemId ? findItem(mode.itemId) : null;
    if (mode.itemId && !item) {
      ui.configMode = { view: 'list', itemId: null };
      renderConfig();
      return;
    }

    const isEdit = Boolean(item);
    const icon = item ? item.icon : '🌐';
    const color = item ? item.color : DEFAULT_COLOR;
    pickerState.icon = icon;
    pickerState.color = color;

    els.configBackBtn.hidden = false;
    els.configTitle.textContent = isEdit ? '编辑菜单项' : '新增菜单项';
    els.configSubtitle.textContent = isEdit ? '修改显示名称、网址或外观' : '填写显示名称与跳转网址';

    const icons = ICONS.includes(icon) ? ICONS : [icon, ...ICONS];
    const colors = COLORS.some((value) => value.toLowerCase() === color.toLowerCase()) ? COLORS : [color, ...COLORS];

    els.configBody.innerHTML = `<form class="config-form" id="configForm" novalidate>
      <div class="preview-wrap">
        <p class="preview-label">实时预览</p>
        <div class="item-preview" data-item-preview>
          ${tileHtml(icon, color)}
          <div class="nav-card__text">
            <span class="nav-card__name" data-preview-name></span>
            <span class="nav-card__host" data-preview-host></span>
          </div>
        </div>
      </div>
      <input type="hidden" name="icon" value="${esc(icon)}">
      <input type="hidden" name="color" value="${esc(color)}">
      <div class="field" data-field="name">
        <div class="field__label-row"><label for="configName">显示名称</label><span class="field__optional">必填 · 最多 ${MAX_NAME} 字</span></div>
        <input class="input" id="configName" name="name" type="text" maxlength="${MAX_NAME}" placeholder="例如：GitHub" autocomplete="off" value="${esc(item ? item.name : '')}" data-autofocus>
        <p class="field__error"></p>
      </div>
      <div class="field" data-field="url">
        <div class="field__label-row"><label for="configUrl">跳转网址</label><span class="field__optional">新标签页打开</span></div>
        <input class="input" id="configUrl" name="url" type="text" inputmode="url" placeholder="https://example.com" autocomplete="off" spellcheck="false" value="${esc(item ? item.url : '')}">
        <p class="field__hint">未填写协议时会自动补全 https://，仅支持 http / https 网址。</p>
        <p class="field__error"></p>
      </div>
      <div class="field" data-field="icon">
        <span class="field__label">图标</span>
        <div class="icon-grid" role="group" aria-label="选择图标">
          ${icons.map((value) => `<button class="icon-choice${value === icon ? ' is-selected' : ''}" type="button" data-action="pick-icon" data-icon="${esc(value)}" aria-label="图标 ${esc(value)}" aria-pressed="${value === icon}">${esc(value)}</button>`).join('')}
        </div>
      </div>
      <div class="field" data-field="color">
        <span class="field__label">主题色</span>
        <div class="color-row" role="group" aria-label="选择主题色">
          ${colors.map((value) => {
            const active = value.toLowerCase() === color.toLowerCase();
            return `<button class="color-choice${active ? ' is-selected' : ''}" type="button" data-action="pick-color" data-color="${esc(value)}" style="--swatch:${isHexColor(value) ? value : DEFAULT_COLOR}" aria-label="主题色 ${esc(value)}" aria-pressed="${active}"></button>`;
          }).join('')}
        </div>
      </div>
      <div class="form-actions">
        <button class="btn btn--outline" type="button" data-action="config-back">取消</button>
        <button class="btn btn--primary" type="submit">${isEdit ? '保存修改' : '添加菜单项'}</button>
      </div>
    </form>`;

    updateItemPreview($('#configForm', els.configBody));
  }

  function updateItemPreview(form) {
    if (!form) return;
    const preview = $('[data-item-preview]', form);
    if (!preview) return;
    const nameInput = form.elements.name;
    const urlInput = form.elements.url;
    const nameNode = $('[data-preview-name]', preview);
    const hostNode = $('[data-preview-host]', preview);
    const tile = $('.tile', preview);
    const name = nameInput && nameInput.value.trim() ? nameInput.value.trim() : '菜单项名称';
    const host = (urlInput && hostFromInput(urlInput.value)) || 'example.com';
    if (nameNode) nameNode.textContent = name;
    if (hostNode) hostNode.textContent = host;
    if (tile) {
      tile.textContent = pickerState.icon;
      tile.style.background = hexToRgba(pickerState.color, 0.14);
      tile.style.borderColor = hexToRgba(pickerState.color, 0.28);
    }
  }

  /* ======================================================================
     渲染：收藏夹
     ====================================================================== */

  function normalizeFavLocation() {
    if (ui.favLocation === 'all' || ui.favLocation === 'root') return;
    if (!findFolder(ui.favLocation)) ui.favLocation = 'all';
  }

  function pageEmptyHtml({ icon, title, text, actions = '' }) {
    return `<div class="empty">
      <div class="empty__icon">${svg(icon)}</div>
      <h3>${title}</h3>
      <p>${text}</p>
      ${actions ? `<div class="empty__actions">${actions}</div>` : ''}
    </div>`;
  }

  function folderCardHtml(folder) {
    const favCountNumber = countFavoritesIn(folder.id);
    const subCount = countSubfoldersIn(folder.id);
    return `<div class="folder-card fav-card" draggable="true" data-folder-id="${esc(folder.id)}" data-action="open-folder" role="button" tabindex="0" aria-label="打开文件夹 ${esc(folder.name)}">
      <div class="folder-card__top">
        <span class="folder-glyph" style="color:${folder.color};background:${hexToRgba(folder.color, 0.14)};border:1px solid ${hexToRgba(folder.color, 0.24)}" aria-hidden="true">${svg('folder')}</span>
        <button class="icon-btn fav-more" type="button" data-action="folder-menu" data-folder-id="${esc(folder.id)}" aria-label="${esc(folder.name)} 的操作" title="更多操作">${svg('more', 'ic--dots')}</button>
      </div>
      <div class="folder-card__name">${esc(folder.name)}</div>
      <div class="folder-card__meta">${favCountNumber} 个收藏${subCount ? ` · ${subCount} 个子文件夹` : ''}</div>
    </div>`;
  }

  function favCardHtml(item) {
    const favorite = item.favorite;
    const folder = favorite.folderId ? findFolder(favorite.folderId) : null;
    const folderName = folder ? folder.name : '未分类';
    const tagColor = folder ? folder.color : DEFAULT_COLOR;
    const note = favorite.note ? favorite.note : '';
    return `<article class="fav-card fav-item-card" draggable="true" data-fav-id="${esc(item.id)}">
      <a class="fav-card__link" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer" draggable="false" aria-label="${esc(item.name)}（在新标签页打开）">
        <div class="fav-card__top">
          ${tileHtml(item.icon, item.color, true)}
          <span class="fav-host">${esc(displayHost(item.url))}</span>
        </div>
        <div class="fav-card__name">${esc(item.name)}</div>
        ${note
          ? `<p class="fav-note">${svg('note')}<span>${esc(note)}</span></p>`
          : `<p class="fav-note fav-note--empty">${svg('note')}<span>暂无备注</span></p>`}
        <div class="fav-card__foot">
          <span class="fav-folder-tag" style="--tag-color:${tagColor}" title="所在文件夹：${esc(folderName)}">${svg('folder')}<span>${esc(folderName)}</span></span>
          <span class="fav-open-hint">打开${svg('arrow-up-right')}</span>
        </div>
      </a>
      <button class="icon-btn fav-more" type="button" data-action="fav-menu" data-id="${esc(item.id)}" aria-label="${esc(item.name)} 的操作" title="更多操作">${svg('more', 'ic--dots')}</button>
    </article>`;
  }

  function treeNodeHtml(folder, depth) {
    const children = folderChildren(folder.id);
    const expanded = !ui.collapsedFolders.has(folder.id);
    const selected = ui.favLocation === folder.id;
    return `<div class="tree-node">
      <div class="tree-row" data-drop-folder="${esc(folder.id)}" style="--depth:${depth};--folder-color:${folder.color}">
        <button class="tree-caret${expanded ? ' is-open' : ''}" type="button" data-action="toggle-tree" data-folder-id="${esc(folder.id)}" aria-label="${expanded ? '折叠' : '展开'} ${esc(folder.name)}" aria-expanded="${expanded}" ${children.length ? '' : 'disabled'}>${svg('chevron')}</button>
        <button class="tree-label${selected ? ' is-selected' : ''}" type="button" data-action="select-folder" data-folder-id="${esc(folder.id)}" title="${esc(folder.name)}" ${selected ? 'aria-current="true"' : ''}>
          ${svg('folder', 'folder-ic')}
          <span class="tree-name">${esc(folder.name)}</span>
          <span class="tree-count">${countFavoritesIn(folder.id)}</span>
        </button>
      </div>
      ${children.length && expanded ? `<div class="tree-children">${children.map((child) => treeNodeHtml(child, depth + 1)).join('')}</div>` : ''}
    </div>`;
  }

  function renderFavTree() {
    const total = favoriteCount();
    const roots = folderChildren(null);
    let html = `<button class="tree-special${ui.favLocation === 'all' ? ' is-selected' : ''}" type="button" data-action="select-folder" data-folder-id="all">
        ${svg('layers')}<span>全部收藏</span><span class="tree-count">${total}</span>
      </button>
      <button class="tree-special${ui.favLocation === 'root' ? ' is-selected' : ''}" type="button" data-action="select-folder" data-folder-id="root" data-drop-folder="root">
        ${svg('inbox')}<span>未分类</span><span class="tree-count">${countFavoritesIn(null)}</span>
      </button>
      <div class="tree-divider"></div>
      ${roots.length ? roots.map((folder) => treeNodeHtml(folder, 0)).join('') : `<p class="tree-empty">还没有分类文件夹，点击右上角的 + 新建一个。</p>`}`;
    els.favTree.innerHTML = html;
  }

  function emptyAllFavoritesHtml() {
    return pageEmptyHtml({
      icon: 'star',
      title: '收藏夹还是空的',
      text: '在导航主页点击卡片右侧的星标，就能为站点添加备注并收藏；也可以直接新建一条收藏。',
      actions: `<button class="btn btn--primary" type="button" data-action="fav-new-item">${svg('plus')}新建收藏</button><button class="btn btn--outline" type="button" data-action="fav-go-home">${svg('compass')}去导航主页</button>`
    });
  }

  function emptyFolderHtml(folderId) {
    const name = folderDisplayName(folderId);
    return pageEmptyHtml({
      icon: 'folder',
      title: folderId ? '这个文件夹还是空的' : '没有未分类的收藏',
      text: `把收藏拖动到左侧的文件夹，或者直接在这里新建内容，整理「${esc(name)}」。`,
      actions: `<button class="btn btn--primary" type="button" data-action="fav-new-item">${svg('plus')}新建收藏</button><button class="btn btn--outline" type="button" data-action="fav-new-folder">${svg('folder-plus')}新建子文件夹</button>`
    });
  }

  function emptySearchHtml(query) {
    return pageEmptyHtml({
      icon: 'search',
      title: '没有找到相关收藏',
      text: `没有收藏的名称、备注或网址包含“${esc(query)}”，换个关键词试试。`,
      actions: `<button class="btn btn--soft" type="button" data-action="fav-clear-search">清除搜索</button>`
    });
  }

  function renderFavMain() {
    normalizeFavLocation();
    const query = ui.favQuery.trim();
    const lower = query.toLowerCase();

    if (query) {
      const results = data.items.filter((item) => {
        if (!item.favorite) return false;
        const haystack = [item.name, item.url, displayHost(item.url), item.favorite.note || '', folderDisplayName(item.favorite.folderId)];
        return haystack.some((part) => String(part).toLowerCase().includes(lower));
      });
      els.favCrumbs.innerHTML = `<span class="fav-crumb fav-crumb--search">${svg('search')}<span>搜索 “${esc(query)}”</span></span>`;
      els.favSummary.textContent = `找到 ${results.length} 个收藏`;
      els.favContent.innerHTML = results.length
        ? `<div class="fav-grid">${results.map(favCardHtml).join('')}</div>`
        : emptySearchHtml(query);
      return;
    }

    if (ui.favLocation === 'all') {
      const favorites = data.items.filter((item) => item.favorite);
      els.favCrumbs.innerHTML = `<span class="fav-crumb is-current">${svg('layers')}<span>全部收藏</span></span>`;
      els.favSummary.textContent = `${favorites.length} 个收藏 · ${data.folders.length} 个文件夹`;
      els.favContent.innerHTML = data.folders.length || favorites.length
        ? `<div class="fav-grid">${data.folders.map(folderCardHtml).join('')}${favorites.map(favCardHtml).join('')}</div>`
        : emptyAllFavoritesHtml();
      return;
    }

    const isRoot = ui.favLocation === 'root';
    const folder = isRoot ? null : findFolder(ui.favLocation);
    const path = folder ? folderPath(folder.id) : [];
    const separator = svg('chevron', 'fav-crumb-sep');
    let crumbs = `<button class="fav-crumb" type="button" data-action="select-folder" data-folder-id="all"><span>全部收藏</span></button>${separator}`;
    if (isRoot) {
      crumbs += `<span class="fav-crumb is-current">${svg('inbox')}<span>未分类</span></span>`;
    } else {
      path.forEach((node, index) => {
        const isLast = index === path.length - 1;
        crumbs += isLast
          ? `<span class="fav-crumb is-current">${svg('folder')}<span>${esc(node.name)}</span></span>`
          : `<button class="fav-crumb" type="button" data-action="select-folder" data-folder-id="${esc(node.id)}"><span>${esc(node.name)}</span></button>${separator}`;
      });
    }
    els.favCrumbs.innerHTML = crumbs;

    const subfolders = folderChildren(isRoot ? null : folder.id);
    const favorites = data.items.filter((item) => {
      if (!item.favorite) return false;
      return isRoot ? !item.favorite.folderId : item.favorite.folderId === folder.id;
    });
    els.favSummary.textContent = `${favorites.length} 个收藏 · ${subfolders.length} 个子文件夹`;
    els.favContent.innerHTML = subfolders.length || favorites.length
      ? `<div class="fav-grid">${subfolders.map(folderCardHtml).join('')}${favorites.map(favCardHtml).join('')}</div>`
      : emptyFolderHtml(isRoot ? null : folder.id);
  }

  function renderFav() {
    renderFavTree();
    renderFavMain();
  }

  function renderAll() {
    renderChrome();
    renderNav();
    if (overlay.config) renderConfig();
    if (overlay.fav) renderFav();
  }

  /* ======================================================================
     Toast
     ====================================================================== */

  function toast(message, type = 'info') {
    const node = document.createElement('div');
    node.className = `toast toast--${type}`;
    const iconName = type === 'success' ? 'check' : type === 'error' ? 'alert' : 'info';
    node.innerHTML = `<span class="toast__icon">${svg(iconName)}</span><span></span>`;
    node.lastElementChild.textContent = message;
    els.toastRegion.appendChild(node);
    while (els.toastRegion.children.length > 3) els.toastRegion.firstElementChild.remove();
    window.setTimeout(() => {
      node.classList.add('is-leaving');
      window.setTimeout(() => node.remove(), 230);
    }, 2600);
  }

  /* ======================================================================
     浮动菜单
     ====================================================================== */

  function closeMenu() {
    if (!activeMenu) return;
    activeMenu.el.remove();
    document.removeEventListener('scroll', handleMenuViewportChange, true);
    window.removeEventListener('resize', handleMenuViewportChange);
    document.removeEventListener('wheel', handleMenuUserScroll, true);
    document.removeEventListener('touchmove', handleMenuUserScroll, true);
    activeMenu = null;
  }

  function handleMenuViewportChange(event) {
    if (!activeMenu) return;
    if (event && event.type === 'resize') {
      closeMenu();
      return;
    }
    // 打开瞬间的自动滚动（例如浏览器将按钮滚入视口）不应立刻关闭菜单
    if (performance.now() - activeMenu.openedAt < 260) return;
    if (event && event.target instanceof Node && activeMenu.el.contains(event.target)) return;
    closeMenu();
  }

  function handleMenuUserScroll(event) {
    if (!activeMenu) return;
    if (event.target instanceof Node && activeMenu.el.contains(event.target)) return;
    closeMenu();
  }

  function openMenu(anchor, items) {
    closeMenu();
    const menu = document.createElement('div');
    menu.className = 'menu';
    menu.setAttribute('role', 'menu');

    items.forEach((item) => {
      if (item.divider) {
        const separator = document.createElement('div');
        separator.className = 'menu__sep';
        menu.appendChild(separator);
        return;
      }
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `menu__item${item.danger ? ' is-danger' : ''}${item.primary ? ' is-primary' : ''}`;
      button.setAttribute('role', 'menuitem');
      button.innerHTML = `${item.icon ? svg(item.icon) : ''}<span></span>`;
      button.lastElementChild.textContent = item.label;
      button.addEventListener('click', (event) => {
        event.stopPropagation();
        closeMenu();
        if (typeof item.onSelect === 'function') item.onSelect();
      });
      menu.appendChild(button);
    });

    document.body.appendChild(menu);

    const rect = anchor.getBoundingClientRect();
    const menuWidth = menu.offsetWidth;
    const menuHeight = menu.offsetHeight;
    let left = rect.right - menuWidth;
    if (left < 8) left = 8;
    if (left + menuWidth > window.innerWidth - 8) left = window.innerWidth - menuWidth - 8;
    let top = rect.bottom + 6;
    if (top + menuHeight > window.innerHeight - 8) top = Math.max(8, rect.top - menuHeight - 6);
    menu.style.left = `${Math.round(left)}px`;
    menu.style.top = `${Math.round(top)}px`;
    activeMenu = { el: menu, anchor, openedAt: performance.now() };

    document.addEventListener('scroll', handleMenuViewportChange, true);
    window.addEventListener('resize', handleMenuViewportChange);
    document.addEventListener('wheel', handleMenuUserScroll, { capture: true, passive: true });
    document.addEventListener('touchmove', handleMenuUserScroll, { capture: true, passive: true });

    menu.addEventListener('keydown', (event) => {
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const buttons = $$('.menu__item', menu);
      const current = buttons.indexOf(document.activeElement);
      let next = current;
      if (event.key === 'ArrowDown') next = (current + 1) % buttons.length;
      if (event.key === 'ArrowUp') next = (current - 1 + buttons.length) % buttons.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = buttons.length - 1;
      if (buttons[next]) buttons[next].focus();
    });

    requestAnimationFrame(() => {
      const first = menu.querySelector('.menu__item');
      if (first) first.focus({ preventScroll: true });
    });
  }

  /* ======================================================================
     弹窗系统
     ====================================================================== */

  function openModal({ html, size = '', autofocus = null, type = 'generic', payload = null, resolve = null, onClose = null }) {
    closeMenu();
    const lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    modalState = { type, payload, resolve, onClose, lastFocus };
    els.modalCard.className = `modal-card${size ? ' modal--' + size : ''}`;
    els.modalContent.innerHTML = html;
    els.modalCard.scrollTop = 0;
    overlay.modal = true;
    syncOverlays();

    let target = null;
    if (autofocus) target = $(autofocus, els.modalCard);
    if (!target) target = els.modalCard.querySelector('[data-autofocus]');
    if (!target) target = els.modalCard.querySelector('input:not([type="hidden"]), textarea, select, button:not(.modal-x)');
    if (!target) target = els.modalCard;
    requestAnimationFrame(() => {
      if (overlay.modal && target && target.isConnected) target.focus({ preventScroll: true });
    });
  }

  function closeModal(result) {
    if (!overlay.modal) return;
    const state = modalState;
    modalState = null;
    overlay.modal = false;
    els.modalLayer.hidden = true;
    els.modalContent.innerHTML = '';
    syncOverlays();

    if (state && typeof state.resolve === 'function') state.resolve(result);
    if (state && typeof state.onClose === 'function') state.onClose(result);

    const last = state ? state.lastFocus : null;
    if (last && last.isConnected && !last.closest('[inert]') && last.offsetParent !== null) {
      last.focus({ preventScroll: true });
      return;
    }
    if (overlay.fav) {
      const fallback = $('.fav-more', els.favContent) || $('[data-action="close-favorites"]', els.favWindow);
      if (fallback) fallback.focus({ preventScroll: true });
    } else if (overlay.config) {
      const fallback = $('[data-autofocus]', els.configBody) || $('[data-action="close-config"]', els.configPanel);
      if (fallback) fallback.focus({ preventScroll: true });
    }
  }

  function confirmAction({ title, message, confirmText = '确认', cancelText = '取消', danger = false, icon = 'help' }) {
    return new Promise((resolve) => {
      openModal({
        type: 'confirm',
        size: 'sm',
        resolve,
        html: `<form id="confirmForm" novalidate>
          <div class="confirm__icon${danger ? ' confirm__icon--danger' : ''}">${svg(icon)}</div>
          <div class="confirm__body">
            <h2 id="modalTitle">${esc(title)}</h2>
            <p>${message}</p>
          </div>
          <div class="modal-actions modal-actions--confirm">
            <button class="btn btn--outline" type="button" data-modal-close data-autofocus>${esc(cancelText)}</button>
            <button class="btn ${danger ? 'btn--danger-solid' : 'btn--primary'}" type="submit">${esc(confirmText)}</button>
          </div>
        </form>`
      });
    });
  }

  /* ---------- 表单辅助 ---------- */

  function clearFormErrors(form) {
    $$('.field.has-error', form).forEach((field) => field.classList.remove('has-error'));
    $$('.field__error', form).forEach((node) => { node.textContent = ''; });
    $$('[aria-invalid="true"]', form).forEach((node) => node.removeAttribute('aria-invalid'));
  }

  function setFieldError(form, name, message) {
    const wrap = form.querySelector(`[data-field="${name}"]`);
    if (!wrap) return;
    wrap.classList.add('has-error');
    const errorNode = wrap.querySelector('.field__error');
    if (errorNode) errorNode.textContent = message;
    const control = wrap.querySelector('input, textarea, select');
    if (control) control.setAttribute('aria-invalid', 'true');
  }

  function showFormErrors(form, errors) {
    const entries = Object.entries(errors);
    entries.forEach(([name, message]) => setFieldError(form, name, message));
    if (!entries.length) return;
    const firstField = form.querySelector('.field.has-error');
    const control = firstField ? firstField.querySelector('input, textarea, select') : null;
    if (control) {
      control.focus({ preventScroll: false });
      if (typeof control.scrollIntoView === 'function') control.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }

  function updateCharCounter(form, name) {
    const control = form.elements[name];
    const counter = form.querySelector(`[data-char-count="${name}"]`);
    if (control && counter) counter.textContent = `${control.value.length} / ${MAX_NOTE}`;
  }

  function pickerHtml(icon, color, { compact = false } = {}) {
    const icons = ICONS.includes(icon) ? ICONS : [icon, ...ICONS];
    const colors = COLORS.some((value) => value.toLowerCase() === color.toLowerCase()) ? COLORS : [color, ...COLORS];
    const iconGrid = `<div class="field" data-field="icon">
      <span class="field__label">图标</span>
      <div class="icon-grid" role="group" aria-label="选择图标">
        ${icons.map((value) => `<button class="icon-choice${value === icon ? ' is-selected' : ''}" type="button" data-action="pick-icon" data-icon="${esc(value)}" aria-label="图标 ${esc(value)}" aria-pressed="${value === icon}">${esc(value)}</button>`).join('')}
      </div>
    </div>`;
    const colorRow = `<div class="field" data-field="color">
      <span class="field__label">主题色</span>
      <div class="color-row" role="group" aria-label="选择主题色">
        ${colors.map((value) => {
          const active = value.toLowerCase() === color.toLowerCase();
          return `<button class="color-choice${active ? ' is-selected' : ''}" type="button" data-action="pick-color" data-color="${esc(value)}" style="--swatch:${isHexColor(value) ? value : DEFAULT_COLOR}" aria-label="主题色 ${esc(value)}" aria-pressed="${active}"></button>`;
        }).join('')}
      </div>
    </div>`;
    if (!compact) return iconGrid + colorRow;
    return `<details class="appearance-box">
      <summary>
        ${svg('sparkle')}<span>图标与主题色</span><em>可选</em>${svg('chevron', 'appearance-chevron')}
      </summary>
      <div class="appearance-body">${iconGrid}${colorRow}</div>
    </details>`;
  }

  function applyPickerIcon(button) {
    const form = button.closest('form');
    if (!form) return;
    pickerState.icon = button.dataset.icon || '🌐';
    $$('.icon-choice', form).forEach((choice) => {
      const active = choice === button;
      choice.classList.toggle('is-selected', active);
      choice.setAttribute('aria-pressed', String(active));
    });
    const hidden = form.querySelector('input[name="icon"]');
    if (hidden) hidden.value = pickerState.icon;
    updateItemPreview(form);
  }

  function applyPickerColor(button) {
    const form = button.closest('form');
    if (!form) return;
    const value = button.dataset.color || DEFAULT_COLOR;
    pickerState.color = isHexColor(value) ? value : DEFAULT_COLOR;
    $$('.color-choice', form).forEach((choice) => {
      const active = choice === button;
      choice.classList.toggle('is-selected', active);
      choice.setAttribute('aria-pressed', String(active));
    });
    const hidden = form.querySelector('input[name="color"]');
    if (hidden) hidden.value = pickerState.color;
    updateItemPreview(form);
  }

  /* ---------- 收藏弹窗（从导航星标打开） ---------- */

  function openBookmarkModal(itemId) {
    const item = findItem(itemId);
    if (!item) return;
    const favorite = item.favorite;
    const folderOptions = buildFolderOptions({ selected: favorite ? favorite.folderId : null, rootLabel: '未分类' });
    openModal({
      type: 'bookmark',
      payload: { itemId },
      autofocus: '#bookmarkNote',
      html: `<div class="modal-head">
          <h2 id="modalTitle">${svg('star')}${favorite ? '编辑收藏' : '添加收藏'}</h2>
          <p>${favorite ? '修改备注或所属文件夹，也可以取消收藏。' : '写一句备注，选一个文件夹，把常用站点收进收藏夹。'}</p>
        </div>
        <div class="bookmark-preview">
          ${tileHtml(item.icon, item.color, true)}
          <div class="bookmark-preview__text">
            <span class="bookmark-preview__name">${esc(item.name)}</span>
            <span class="bookmark-preview__host">${esc(displayHost(item.url))}</span>
          </div>
        </div>
        <form class="modal-form" id="bookmarkForm" data-id="${esc(item.id)}" novalidate>
          <div class="field" data-field="note">
            <div class="field__label-row"><label for="bookmarkNote">备注</label><span class="char-count" data-char-count="note">0 / ${MAX_NOTE}</span></div>
            <textarea class="textarea" id="bookmarkNote" name="note" maxlength="${MAX_NOTE}" placeholder="例如：每周必看的设计灵感来源…">${esc(favorite ? favorite.note : '')}</textarea>
          </div>
          <div class="field" data-field="folderId">
            <label for="bookmarkFolder">收藏到文件夹</label>
            <select class="select" id="bookmarkFolder" name="folderId">${folderOptions}</select>
            <p class="field__hint">可以稍后在收藏夹里新建多级文件夹，再把收藏移动过去。</p>
          </div>
          <div class="modal-actions">
            ${favorite ? `<button class="btn btn--danger modal-actions__left" type="button" data-action="bookmark-remove" data-id="${esc(item.id)}">取消收藏</button>` : ''}
            <button class="btn btn--outline" type="button" data-modal-close>取消</button>
            <button class="btn btn--primary" type="submit">${favorite ? '保存收藏' : '收藏'}</button>
          </div>
        </form>`
    });
    const form = $('#bookmarkForm', els.modalContent);
    if (form) updateCharCounter(form, 'note');
  }

  /* ---------- 文件夹弹窗 ---------- */

  function subtreeHeight(folderId) {
    const children = folderChildren(folderId);
    if (!children.length) return 0;
    return 1 + Math.max(...children.map((child) => subtreeHeight(child.id)));
  }

  function openFolderModal({ mode = 'create', folderId = null, parentId } = {}) {
    const folder = mode === 'edit' && folderId ? findFolder(folderId) : null;
    if (mode === 'edit' && !folder) return;

    let initialParent = null;
    if (mode === 'edit') initialParent = folder.parentId || null;
    else if (parentId !== undefined) initialParent = parentId || null;
    else if (ui.favLocation !== 'all') initialParent = keyToFolderId(ui.favLocation);
    if (initialParent && !findFolder(initialParent)) initialParent = null;

    const exclude = mode === 'edit' ? descendantFolderIds(folder.id) : new Set();
    const color = folder ? folder.color : DEFAULT_COLOR;
    pickerState.icon = folder ? '📁' : '📁';
    pickerState.color = color;
    const colors = COLORS.some((value) => value.toLowerCase() === color.toLowerCase()) ? COLORS : [color, ...COLORS];
    const parentOptions = buildFolderOptions({
      selected: initialParent,
      excludeIds: exclude,
      rootLabel: mode === 'edit' ? '未分类（根目录）' : '未分类（作为顶层文件夹）'
    });

    openModal({
      type: 'folder',
      payload: { mode, folderId: folder ? folder.id : null },
      autofocus: '#folderName',
      html: `<div class="modal-head">
          <h2 id="modalTitle">${svg(mode === 'edit' ? 'edit' : 'folder-plus')}${mode === 'edit' ? '编辑文件夹' : '新建文件夹'}</h2>
          <p>${mode === 'edit' ? '可以重命名、更换颜色，或把文件夹移动到其他分类下。' : '文件夹可以多层嵌套，像在电脑上一样整理收藏。'}</p>
        </div>
        <form class="modal-form" id="folderForm" data-mode="${mode}" data-folder-id="${folder ? esc(folder.id) : ''}" novalidate>
          <input type="hidden" name="color" value="${esc(color)}">
          <div class="field" data-field="name">
            <div class="field__label-row"><label for="folderName">文件夹名称</label><span class="field__optional">最多 ${MAX_FOLDER_NAME} 字</span></div>
            <input class="input" id="folderName" name="name" type="text" maxlength="${MAX_FOLDER_NAME}" placeholder="例如：设计灵感" autocomplete="off" value="${folder ? esc(folder.name) : ''}">
            <p class="field__error"></p>
          </div>
          <div class="field" data-field="parentId">
            <label for="folderParent">所在位置</label>
            <select class="select" id="folderParent" name="parentId">${parentOptions}</select>
            <p class="field__hint">${mode === 'edit' ? '不能移动到自身或其子文件夹中。' : '选择“未分类”会创建为顶层文件夹。'}</p>
            <p class="field__error"></p>
          </div>
          <div class="field" data-field="color">
            <span class="field__label">文件夹颜色</span>
            <div class="color-row" role="group" aria-label="选择文件夹颜色">
              ${colors.map((value) => {
                const active = value.toLowerCase() === color.toLowerCase();
                return `<button class="color-choice${active ? ' is-selected' : ''}" type="button" data-action="pick-color" data-color="${esc(value)}" style="--swatch:${isHexColor(value) ? value : DEFAULT_COLOR}" aria-label="文件夹颜色 ${esc(value)}" aria-pressed="${active}"></button>`;
              }).join('')}
            </div>
          </div>
          <div class="modal-actions">
            <button class="btn btn--outline" type="button" data-modal-close>取消</button>
            <button class="btn btn--primary" type="submit">${mode === 'edit' ? '保存修改' : '创建文件夹'}</button>
          </div>
        </form>`
    });
  }

  /* ---------- 收藏项弹窗（新建 / 编辑） ---------- */

  function openFavoriteModal({ itemId = null, folderId } = {}) {
    const item = itemId ? findItem(itemId) : null;
    if (itemId && (!item || !item.favorite)) return;
    const isEdit = Boolean(item);
    const favorite = isEdit ? item.favorite : null;

    let initialFolder = null;
    if (isEdit) initialFolder = favorite.folderId || null;
    else if (folderId !== undefined) initialFolder = folderId || null;
    else if (ui.favLocation !== 'all') initialFolder = keyToFolderId(ui.favLocation);
    if (initialFolder && !findFolder(initialFolder)) initialFolder = null;

    const icon = isEdit ? item.icon : '🌐';
    const color = isEdit ? item.color : DEFAULT_COLOR;
    pickerState.icon = icon;
    pickerState.color = color;
    const folderOptions = buildFolderOptions({ selected: initialFolder, rootLabel: '未分类' });

    openModal({
      type: 'favorite',
      payload: { mode: isEdit ? 'edit' : 'create', itemId: isEdit ? item.id : null },
      size: 'lg',
      autofocus: '#favoriteName',
      html: `<div class="modal-head">
          <h2 id="modalTitle">${svg(isEdit ? 'edit' : 'star')}${isEdit ? '编辑收藏' : '新建收藏'}</h2>
          <p>${isEdit ? '修改名称、网址、备注、所在文件夹或外观。' : '新建的收藏会同步出现在导航主页，方便随时打开。'}</p>
        </div>
        <form class="modal-form" id="favoriteForm" data-mode="${isEdit ? 'edit' : 'create'}" data-id="${isEdit ? esc(item.id) : ''}" novalidate>
          <div class="preview-wrap">
            <p class="preview-label">实时预览</p>
            <div class="item-preview" data-item-preview>
              ${tileHtml(icon, color)}
              <div class="nav-card__text">
                <span class="nav-card__name" data-preview-name></span>
                <span class="nav-card__host" data-preview-host></span>
              </div>
            </div>
          </div>
          <input type="hidden" name="icon" value="${esc(icon)}">
          <input type="hidden" name="color" value="${esc(color)}">
          <div class="field" data-field="name">
            <div class="field__label-row"><label for="favoriteName">显示名称</label><span class="field__optional">必填 · 最多 ${MAX_NAME} 字</span></div>
            <input class="input" id="favoriteName" name="name" type="text" maxlength="${MAX_NAME}" placeholder="例如：Figma" autocomplete="off" value="${isEdit ? esc(item.name) : ''}">
            <p class="field__error"></p>
          </div>
          <div class="field" data-field="url">
            <div class="field__label-row"><label for="favoriteUrl">跳转网址</label><span class="field__optional">新标签页打开</span></div>
            <input class="input" id="favoriteUrl" name="url" type="text" inputmode="url" placeholder="https://example.com" autocomplete="off" spellcheck="false" value="${isEdit ? esc(item.url) : ''}">
            <p class="field__error"></p>
          </div>
          <div class="field" data-field="folderId">
            <label for="favoriteFolder">所在文件夹</label>
            <select class="select" id="favoriteFolder" name="folderId">${folderOptions}</select>
          </div>
          <div class="field" data-field="note">
            <div class="field__label-row"><label for="favoriteNote">备注</label><span class="char-count" data-char-count="note">0 / ${MAX_NOTE}</span></div>
            <textarea class="textarea" id="favoriteNote" name="note" maxlength="${MAX_NOTE}" placeholder="写一句备注，例如：每周必看的设计灵感来源…">${isEdit ? esc(favorite.note) : ''}</textarea>
          </div>
          ${pickerHtml(icon, color, { compact: true })}
          <div class="modal-actions">
            <button class="btn btn--outline" type="button" data-modal-close>取消</button>
            <button class="btn btn--primary" type="submit">${isEdit ? '保存修改' : '创建收藏'}</button>
          </div>
        </form>`
    });
    const form = $('#favoriteForm', els.modalContent);
    if (form) {
      updateItemPreview(form);
      updateCharCounter(form, 'note');
    }
  }

  /* ---------- 移动到弹窗 ---------- */

  function openMoveModal(type, id) {
    let name = '';
    let currentId = null;
    let exclude = new Set();
    if (type === 'fav') {
      const item = findItem(id);
      if (!item || !item.favorite) return;
      name = item.name;
      currentId = item.favorite.folderId || null;
    } else {
      const folder = findFolder(id);
      if (!folder) return;
      name = folder.name;
      currentId = folder.parentId || null;
      exclude = descendantFolderIds(folder.id);
    }

    const options = [];
    options.push({ value: 'root', folderId: null, name: type === 'fav' ? '未分类' : '未分类（根目录）', depth: 0, hint: currentId === null ? '当前位置' : '' });
    const walk = (parentId, depth) => {
      folderChildren(parentId).forEach((folder) => {
        if (exclude.has(folder.id)) return;
        options.push({ value: folder.id, folderId: folder.id, name: folder.name, depth: depth + 1, hint: currentId === folder.id ? '当前位置' : '' });
        walk(folder.id, depth + 1);
      });
    };
    walk(null, 0);

    const optionsHtml = options.map((option) => {
      const checked = (option.folderId || null) === (currentId || null);
      return `<label class="move-option" style="padding-left:${10 + option.depth * 18}px">
        <input type="radio" name="target" value="${esc(option.value)}" ${checked ? 'checked' : ''}>
        <span class="move-option__radio" aria-hidden="true"></span>
        <span class="move-option__icon" aria-hidden="true">${svg(option.value === 'root' ? (type === 'fav' ? 'inbox' : 'folder') : 'folder')}</span>
        <span class="move-option__name">${esc(option.name)}</span>
        ${option.hint ? `<span class="move-option__hint">${esc(option.hint)}</span>` : ''}
      </label>`;
    }).join('');

    openModal({
      type: 'move',
      payload: { targetType: type, id },
      size: 'sm',
      autofocus: 'input[name="target"]:checked',
      html: `<div class="modal-head">
          <h2 id="modalTitle">${svg('move')}移动${type === 'fav' ? '收藏' : '文件夹'}</h2>
          <p>选择「${esc(name)}」要移动到的目标文件夹${type === 'folder' ? '，不能移动到自身或子文件夹中' : ''}。</p>
        </div>
        <form class="modal-form" id="moveForm" data-type="${type}" data-id="${esc(id)}" novalidate>
          <div class="move-list" role="radiogroup" aria-label="目标文件夹">${optionsHtml}</div>
          <div class="modal-actions">
            <button class="btn btn--outline" type="button" data-modal-close>取消</button>
            <button class="btn btn--primary" type="submit">移动到这里</button>
          </div>
        </form>`
    });
  }

  /* ---------- 使用说明弹窗 ---------- */

  function openHelpModal() {
    openModal({
      type: 'help',
      html: `<div class="modal-head">
          <h2 id="modalTitle">${svg('compass')}使用说明</h2>
          <p>栖屿是一个纯本地的单页导航，不需要登录，打开就能用。</p>
        </div>
        <ol class="help-list">
          <li class="help-item"><span class="help-item__num">1</span><div><strong>配置导航</strong><p>点击左上角汉堡菜单按钮展开功能菜单，点击旁边的编辑图标打开配置面板，即可新增、编辑、删除菜单项或调整顺序。</p></div></li>
          <li class="help-item"><span class="help-item__num">2</span><div><strong>打开与收藏</strong><p>点击任意卡片会在新标签页打开对应网址；点击卡片右侧的星标，可以写备注并收藏到指定文件夹。</p></div></li>
          <li class="help-item"><span class="help-item__num">3</span><div><strong>整理收藏夹</strong><p>在收藏夹里可以新建多级文件夹，拖动卡片即可归类；手机端或需要精确移动时，使用卡片菜单中的「移动到…」。</p></div></li>
          <li class="help-item"><span class="help-item__num">4</span><div><strong>备份与迁移</strong><p>所有数据只保存在当前浏览器中。更换设备前，请在功能菜单里导出备份，再到新设备上导入。</p></div></li>
        </ol>
        <div class="help-keys"><kbd>/</kbd><span>聚焦搜索</span><kbd>Enter</kbd><span>打开第一个结果</span><kbd>Esc</kbd><span>关闭面板或弹窗</span></div>
        <div class="modal-actions">
          <button class="btn btn--primary" type="button" data-modal-close data-autofocus>知道了</button>
        </div>`
    });
  }

  /* ======================================================================
     浮层开关与焦点管理
     ====================================================================== */

  function syncOverlays() {
    const anyOpen = overlay.drawer || overlay.config || overlay.fav || overlay.modal;
    document.body.classList.toggle('no-scroll', anyOpen);

    els.drawerScrim.classList.toggle('is-open', overlay.drawer);
    els.drawer.classList.toggle('is-open', overlay.drawer);
    els.drawer.setAttribute('aria-hidden', String(!overlay.drawer));
    els.drawer.inert = !overlay.drawer || overlay.modal;
    els.menuBtn.setAttribute('aria-expanded', String(overlay.drawer));

    els.configScrim.classList.toggle('is-open', overlay.config);
    els.configPanel.classList.toggle('is-open', overlay.config);
    els.configPanel.setAttribute('aria-hidden', String(!overlay.config));
    els.configPanel.inert = !overlay.config || overlay.modal;
    els.editBtn.setAttribute('aria-expanded', String(overlay.config));

    els.favOverlay.classList.toggle('is-open', overlay.fav);
    els.favOverlay.setAttribute('aria-hidden', String(!overlay.fav));
    els.favOverlay.inert = !overlay.fav || overlay.modal;

    els.modalLayer.hidden = !overlay.modal;
    els.modalLayer.setAttribute('aria-hidden', String(!overlay.modal));

    [els.topbar, els.main, els.footer].forEach((element) => { element.inert = anyOpen; });
  }

  function openDrawer() {
    closeMenu();
    overlay.drawer = true;
    syncOverlays();
    requestAnimationFrame(() => {
      const target = $('[data-action="close-drawer"]', els.drawer);
      if (target) target.focus({ preventScroll: true });
    });
  }

  function closeDrawer({ restore = true } = {}) {
    if (!overlay.drawer) return;
    overlay.drawer = false;
    syncOverlays();
    if (restore) els.menuBtn.focus({ preventScroll: true });
  }

  function openConfig() {
    closeMenu();
    overlay.drawer = false;
    ui.configMode = { view: 'list', itemId: null };
    renderConfig();
    overlay.config = true;
    syncOverlays();
    requestAnimationFrame(() => {
      const target = $('[data-autofocus]', els.configBody) || $('[data-action="close-config"]', els.configPanel);
      if (target) target.focus({ preventScroll: true });
    });
  }

  function closeConfig() {
    if (!overlay.config) return;
    closeMenu();
    overlay.config = false;
    syncOverlays();
    els.editBtn.focus({ preventScroll: true });
  }

  function openConfigForm(itemId = null) {
    ui.configMode = { view: 'form', itemId: itemId || null };
    renderConfig();
    els.configBody.scrollTop = 0;
    requestAnimationFrame(() => {
      const target = $('[data-autofocus]', els.configBody);
      if (target) target.focus({ preventScroll: true });
    });
  }

  function focusConfigDefault(preferredId = null) {
    requestAnimationFrame(() => {
      if (!overlay.config) return;
      let target = null;
      if (preferredId) target = $(`[data-action="config-edit"][data-id="${preferredId}"]`, els.configBody);
      if (!target) target = $('[data-action="config-edit"]', els.configBody);
      if (!target) target = $('[data-autofocus]', els.configBody);
      if (!target) target = $('[data-action="close-config"]', els.configPanel);
      if (target) target.focus({ preventScroll: true });
    });
  }

  function openFavorites({ folderId } = {}) {
    closeMenu();
    overlay.drawer = false;
    if (folderId !== undefined) {
      ui.favLocation = folderId || 'root';
      ui.favQuery = '';
      els.favSearch.value = '';
    }
    overlay.fav = true;
    renderFav();
    syncOverlays();
    requestAnimationFrame(() => {
      const target = $('[data-action="close-favorites"]', els.favWindow);
      if (target) target.focus({ preventScroll: true });
    });
  }

  function closeFavorites({ restore = true } = {}) {
    if (!overlay.fav) return;
    closeMenu();
    overlay.fav = false;
    els.favWindow.classList.remove('show-tree');
    syncOverlays();
    if (restore) {
      const target = $('.fav-quick');
      if (target) target.focus({ preventScroll: true });
    }
  }

  function focusFavFallback() {
    requestAnimationFrame(() => {
      if (!overlay.fav) return;
      const candidates = [
        $('.fav-folder-toggle', els.favWindow),
        $('.fav-actions [data-action="fav-new-folder"]', els.favWindow),
        $('[data-action="close-favorites"]', els.favWindow)
      ];
      const target = candidates.find((element) => element && element.offsetParent !== null);
      if (target) target.focus({ preventScroll: true });
    });
  }

  function focusFavNode(selector) {
    requestAnimationFrame(() => {
      if (!overlay.fav) return;
      const target = selector ? $(selector, els.favWindow) : null;
      if (target && target.offsetParent !== null) target.focus({ preventScroll: true });
      else focusFavFallback();
    });
  }

  function resetFavSearch() {
    ui.favQuery = '';
    els.favSearch.value = '';
  }

  /* ======================================================================
     配置：增删改与排序
     ====================================================================== */

  function handleConfigSubmit(form) {
    clearFormErrors(form);
    const name = cleanSingleLine(form.elements.name.value, MAX_NAME);
    const urlRaw = form.elements.url.value.trim();
    const url = normalizeUrl(urlRaw);
    const errors = {};
    if (!name) errors.name = '请输入显示名称。';
    else if (name.length > MAX_NAME) errors.name = `显示名称不能超过 ${MAX_NAME} 个字。`;
    if (!urlRaw) errors.url = '请输入跳转网址。';
    else if (!url) errors.url = '请输入有效的 http 或 https 网址，例如 https://example.com。';
    if (Object.keys(errors).length) {
      showFormErrors(form, errors);
      return;
    }

    const icon = (pickerState.icon || form.elements.icon.value || '🌐').trim().slice(0, 8) || '🌐';
    const color = isHexColor(pickerState.color) ? pickerState.color : DEFAULT_COLOR;
    const editId = ui.configMode.view === 'form' ? ui.configMode.itemId : null;
    let targetId = editId;
    let message = '菜单项已更新';

    if (editId) {
      const item = findItem(editId);
      if (!item) {
        ui.configMode = { view: 'list', itemId: null };
        renderConfig();
        return;
      }
      item.name = name;
      item.url = url;
      item.icon = icon;
      item.color = color;
    } else {
      const item = { id: uid('i'), name, url, icon, color, createdAt: Date.now(), favorite: null };
      data.items.push(item);
      targetId = item.id;
      message = '已添加菜单项';
    }

    saveData();
    ui.configMode = { view: 'list', itemId: null };
    renderAll();
    toast(message, 'success');
    focusConfigDefault(targetId);
  }

  function moveItemOrder(id, direction) {
    const index = data.items.findIndex((item) => item.id === id);
    const nextIndex = index + direction;
    if (index < 0 || nextIndex < 0 || nextIndex >= data.items.length) return;
    [data.items[index], data.items[nextIndex]] = [data.items[nextIndex], data.items[index]];
    saveData();
    renderAll();
    focusConfigDefault(id);
  }

  async function deleteNavItem(id, { fromFav = false } = {}) {
    const item = findItem(id);
    if (!item) return;
    const wasFavorite = Boolean(item.favorite);
    const ok = await confirmAction({
      title: '删除菜单项',
      message: `确定要删除 <strong>${esc(item.name)}</strong> 吗？${wasFavorite ? '它同时会从收藏夹中移除，' : ''}此操作不可撤销。`,
      confirmText: '删除',
      danger: true,
      icon: 'trash'
    });
    if (!ok || !findItem(id)) return;

    data.items = data.items.filter((entry) => entry.id !== id);
    if (ui.configMode.view === 'form' && ui.configMode.itemId === id) ui.configMode = { view: 'list', itemId: null };
    saveData();
    renderAll();
    toast('菜单项已删除', 'success');
    if (fromFav) focusFavFallback();
    else focusConfigDefault();
  }

  function removeFavoriteByStar(id) {
    const item = findItem(id);
    if (!item || !item.favorite) return;
    item.favorite = null;
    saveData();
    closeModal();
    renderAll();
    toast('已取消收藏，站点仍保留在导航中', 'success');
    requestAnimationFrame(() => {
      const star = $(`[data-action="toggle-favorite"][data-id="${id}"]`, els.navGrid);
      if (star) star.focus({ preventScroll: true });
    });
  }

  /* ======================================================================
     收藏夹：选择、移动、增删改
     ====================================================================== */

  function selectFavFolder(rawId) {
    let target = rawId;
    if (target !== 'all' && target !== 'root' && !findFolder(target)) target = 'all';
    ui.favLocation = target;
    resetFavSearch();
    if (target !== 'all' && target !== 'root') expandAncestors(target);
    els.favWindow.classList.remove('show-tree');
    const treeScroll = els.favTree.scrollTop;
    renderFav();
    els.favTree.scrollTop = treeScroll;
    els.favContent.scrollTop = 0;

    if (window.innerWidth > 820) {
      const selector = target === 'all' || target === 'root'
        ? `.tree-special[data-folder-id="${target}"]`
        : `.tree-label[data-folder-id="${target}"]`;
      const node = $(selector, els.favTree);
      if (node) node.focus({ preventScroll: true });
    } else {
      const toggle = $('.fav-folder-toggle', els.favWindow);
      if (toggle) toggle.focus({ preventScroll: true });
    }
  }

  function toggleTreeFolder(folderId) {
    if (!findFolder(folderId)) return;
    if (ui.collapsedFolders.has(folderId)) ui.collapsedFolders.delete(folderId);
    else ui.collapsedFolders.add(folderId);
    const scroll = els.favTree.scrollTop;
    renderFavTree();
    els.favTree.scrollTop = scroll;
    const caret = $(`.tree-caret[data-folder-id="${folderId}"]`, els.favTree);
    if (caret) caret.focus({ preventScroll: true });
  }

  function openFolderMenu(anchor, folderId) {
    const folder = findFolder(folderId);
    if (!folder) return;
    openMenu(anchor, [
      { label: '打开文件夹', icon: 'folder', primary: true, onSelect: () => selectFavFolder(folderId) },
      { label: '新建子文件夹', icon: 'folder-plus', onSelect: () => openFolderModal({ mode: 'create', parentId: folderId }) },
      { label: '编辑文件夹', icon: 'edit', onSelect: () => openFolderModal({ mode: 'edit', folderId }) },
      { divider: true },
      { label: '删除文件夹', icon: 'trash', danger: true, onSelect: () => deleteFolderFlow(folderId) }
    ]);
  }

  function openFavMenu(anchor, itemId) {
    const item = findItem(itemId);
    if (!item || !item.favorite) return;
    openMenu(anchor, [
      { label: '打开链接', icon: 'arrow-up-right', primary: true, onSelect: () => openInNewTab(item.url) },
      { label: '编辑收藏', icon: 'edit', onSelect: () => openFavoriteModal({ itemId }) },
      { label: '移动到…', icon: 'move', onSelect: () => openMoveModal('fav', itemId) },
      { divider: true },
      { label: '取消收藏', icon: 'star', onSelect: () => unfavoriteFlow(itemId) },
      { label: '从导航中删除', icon: 'trash', danger: true, onSelect: () => deleteNavItem(itemId, { fromFav: true }) }
    ]);
  }

  function moveEntry(type, id, targetFolderId) {
    const targetId = targetFolderId && findFolder(targetFolderId) ? targetFolderId : null;
    if (type === 'fav') {
      const item = findItem(id);
      if (!item || !item.favorite) return false;
      if ((item.favorite.folderId || null) === targetId) return false;
      item.favorite.folderId = targetId;
      return true;
    }
    const folder = findFolder(id);
    if (!folder) return false;
    if ((folder.parentId || null) === targetId) return false;
    if (targetId && descendantFolderIds(folder.id).has(targetId)) return false;
    folder.parentId = targetId;
    expandAncestors(targetId);
    return true;
  }

  function canDropOn(state, targetFolderId) {
    if (!state) return false;
    const targetId = targetFolderId && findFolder(targetFolderId) ? targetFolderId : null;
    if (state.type === 'fav') {
      const item = findItem(state.id);
      return Boolean(item && item.favorite) && (item.favorite.folderId || null) !== targetId;
    }
    const folder = findFolder(state.id);
    if (!folder) return false;
    if ((folder.parentId || null) === targetId) return false;
    if (targetId && descendantFolderIds(folder.id).has(targetId)) return false;
    return true;
  }

  function clearDragHighlight() {
    $$('.is-dragover').forEach((element) => element.classList.remove('is-dragover'));
  }

  async function deleteFolderFlow(folderId) {
    const folder = findFolder(folderId);
    if (!folder) return;
    const descendants = descendantFolderIds(folderId);
    const directFavCount = data.items.filter((item) => item.favorite && item.favorite.folderId === folderId).length;
    const subCount = descendants.size - 1;
    const parentId = folder.parentId || null;
    const parentName = folderDisplayName(parentId);
    let detail = '这是一个空文件夹，删除后不可恢复。';
    if (directFavCount || subCount) {
      const parts = [];
      if (directFavCount) parts.push(`${directFavCount} 个收藏`);
      if (subCount) parts.push(`${subCount} 个子文件夹`);
      detail = `其中的 ${parts.join('和')} 会移到 <strong>${esc(parentName)}</strong>，不会被删除。`;
    }
    const ok = await confirmAction({
      title: '删除文件夹',
      message: `确定要删除文件夹 <strong>${esc(folder.name)}</strong> 吗？${detail}`,
      confirmText: '删除文件夹',
      danger: true,
      icon: 'trash'
    });
    if (!ok || !findFolder(folderId)) return;

    data.items.forEach((item) => {
      if (item.favorite && item.favorite.folderId === folderId) item.favorite.folderId = parentId;
    });
    data.folders.forEach((entry) => {
      if (entry.parentId === folderId) entry.parentId = parentId;
    });
    data.folders = data.folders.filter((entry) => entry.id !== folderId);
    if (descendants.has(ui.favLocation)) ui.favLocation = parentId || 'root';
    descendants.forEach((id) => ui.collapsedFolders.delete(id));
    expandAncestors(parentId);
    resetFavSearch();

    saveData();
    renderAll();
    toast(`文件夹已删除，内容已移至「${parentName}」`, 'success');
    focusFavFallback();
  }

  async function unfavoriteFlow(itemId) {
    const item = findItem(itemId);
    if (!item || !item.favorite) return;
    const hasNote = Boolean(item.favorite.note);
    const ok = await confirmAction({
      title: '取消收藏',
      message: `取消收藏 <strong>${esc(item.name)}</strong> 后，${hasNote ? '备注和分类位置' : '分类位置'}会一并移除；站点仍会保留在导航主页。`,
      confirmText: '取消收藏',
      danger: true,
      icon: 'star'
    });
    if (!ok) return;
    const current = findItem(itemId);
    if (!current || !current.favorite) return;
    current.favorite = null;
    saveData();
    renderAll();
    toast('已取消收藏，站点仍保留在导航中', 'success');
    focusFavFallback();
  }

  /* ---------- 表单提交：收藏 / 文件夹 / 收藏项 / 移动 ---------- */

  function handleBookmarkSubmit(form) {
    const item = findItem(form.dataset.id);
    if (!item) {
      closeModal();
      return;
    }
    const note = cleanNote(form.elements.note.value);
    const folderValue = form.elements.folderId.value;
    const folderId = folderValue !== 'root' && findFolder(folderValue) ? folderValue : null;
    const wasFavorite = Boolean(item.favorite);
    item.favorite = {
      folderId,
      note,
      createdAt: item.favorite ? item.favorite.createdAt : Date.now()
    };
    saveData();
    closeModal();
    renderAll();
    toast(wasFavorite ? '收藏已更新' : `已收藏到「${folderDisplayName(folderId)}」`, 'success');
    requestAnimationFrame(() => {
      const star = $(`[data-action="toggle-favorite"][data-id="${item.id}"]`, els.navGrid);
      if (star) star.focus({ preventScroll: true });
    });
  }

  function handleFolderSubmit(form) {
    clearFormErrors(form);
    const mode = form.dataset.mode;
    const folderId = form.dataset.folderId;
    const name = cleanSingleLine(form.elements.name.value, MAX_FOLDER_NAME);
    const parentValue = form.elements.parentId.value;
    const parentId = parentValue === 'root' || !findFolder(parentValue) ? null : parentValue;
    const color = isHexColor(pickerState.color) ? pickerState.color : DEFAULT_COLOR;
    const errors = {};

    if (!name) errors.name = '请输入文件夹名称。';
    else if (name.length > MAX_FOLDER_NAME) errors.name = `文件夹名称不能超过 ${MAX_FOLDER_NAME} 个字。`;

    let newDepth = (parentId ? folderDepth(parentId) : 0) + 1;
    if (mode === 'edit') {
      const folder = findFolder(folderId);
      if (!folder) {
        closeModal();
        return;
      }
      if (parentId && descendantFolderIds(folder.id).has(parentId)) {
        errors.parentId = '不能把文件夹移动到自身或其子文件夹中。';
      } else if (newDepth + subtreeHeight(folder.id) > MAX_FOLDER_DEPTH) {
        errors.parentId = `文件夹层级最多 ${MAX_FOLDER_DEPTH} 级，请选择更上层的文件夹。`;
      }
      if (Object.keys(errors).length) {
        showFormErrors(form, errors);
        return;
      }
      folder.name = name;
      folder.color = color;
      folder.parentId = parentId;
      expandAncestors(parentId);
      saveData();
      closeModal();
      renderAll();
      toast('文件夹已更新', 'success');
      focusFavNode(`.folder-card[data-folder-id="${folder.id}"] .fav-more`);
      return;
    }

    if (newDepth > MAX_FOLDER_DEPTH) {
      errors.parentId = `文件夹层级最多 ${MAX_FOLDER_DEPTH} 级，请选择更上层的文件夹。`;
    }
    if (Object.keys(errors).length) {
      showFormErrors(form, errors);
      return;
    }

    const folder = { id: uid('f'), name, parentId, color, createdAt: Date.now() };
    data.folders.push(folder);
    expandAncestors(parentId);
    ui.collapsedFolders.delete(folder.id);
    resetFavSearch();
    ui.favLocation = parentId || 'root';
    saveData();
    closeModal();
    renderAll();
    toast(`文件夹「${name}」已创建`, 'success');
    focusFavNode(`.folder-card[data-folder-id="${folder.id}"] .fav-more`);
  }

  function handleFavoriteSubmit(form) {
    clearFormErrors(form);
    const mode = form.dataset.mode;
    const itemId = form.dataset.id;
    const name = cleanSingleLine(form.elements.name.value, MAX_NAME);
    const urlRaw = form.elements.url.value.trim();
    const url = normalizeUrl(urlRaw);
    const note = cleanNote(form.elements.note.value);
    const folderValue = form.elements.folderId.value;
    const folderId = folderValue !== 'root' && findFolder(folderValue) ? folderValue : null;
    const icon = (pickerState.icon || form.elements.icon.value || '🌐').trim().slice(0, 8) || '🌐';
    const color = isHexColor(pickerState.color) ? pickerState.color : DEFAULT_COLOR;
    const errors = {};

    if (!name) errors.name = '请输入显示名称。';
    else if (name.length > MAX_NAME) errors.name = `显示名称不能超过 ${MAX_NAME} 个字。`;
    if (!urlRaw) errors.url = '请输入跳转网址。';
    else if (!url) errors.url = '请输入有效的 http 或 https 网址，例如 https://example.com。';
    if (Object.keys(errors).length) {
      showFormErrors(form, errors);
      return;
    }

    if (mode === 'edit') {
      const item = findItem(itemId);
      if (!item || !item.favorite) {
        closeModal();
        renderAll();
        return;
      }
      item.name = name;
      item.url = url;
      item.icon = icon;
      item.color = color;
      item.favorite = { folderId, note, createdAt: item.favorite.createdAt || Date.now() };
      saveData();
      closeModal();
      renderAll();
      toast('收藏已更新', 'success');
      focusFavNode(`.fav-item-card[data-fav-id="${item.id}"] .fav-more`);
      return;
    }

    const item = {
      id: uid('i'),
      name,
      url,
      icon,
      color,
      createdAt: Date.now(),
      favorite: { folderId, note, createdAt: Date.now() }
    };
    data.items.push(item);
    expandAncestors(folderId);
    resetFavSearch();
    ui.favLocation = folderId || 'root';
    saveData();
    closeModal();
    renderAll();
    toast(`已创建收藏并放入「${folderDisplayName(folderId)}」`, 'success');
    focusFavNode(`.fav-item-card[data-fav-id="${item.id}"] .fav-more`);
  }

  function handleMoveSubmit(form) {
    const checked = form.querySelector('input[name="target"]:checked');
    if (!checked) {
      closeModal();
      return;
    }
    const targetId = checked.value === 'root' ? null : checked.value;
    const moved = moveEntry(form.dataset.type, form.dataset.id, targetId);
    closeModal();
    if (!moved) return;
    saveData();
    renderAll();
    toast(`已移动到「${folderDisplayName(targetId)}」`, 'success');
    if (targetId) focusFavNode(`.tree-label[data-folder-id="${targetId}"]`);
    else focusFavFallback();
  }

  /* ======================================================================
     数据：导入 / 导出 / 恢复示例
     ====================================================================== */

  function exportData() {
    const payload = {
      app: 'qiyu-nav',
      version: APP_VERSION,
      exportedAt: new Date().toISOString(),
      data
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const now = new Date();
    const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
    const link = document.createElement('a');
    link.href = url;
    link.download = `qiyu-nav-backup-${stamp}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    closeDrawer({ restore: false });
    toast('备份文件已导出', 'success');
    els.menuBtn.focus({ preventScroll: true });
  }

  function applyNewData(incoming, message) {
    data = incoming;
    ui.query = '';
    ui.favQuery = '';
    ui.favLocation = 'all';
    ui.collapsedFolders.clear();
    ui.configMode = { view: 'list', itemId: null };
    els.searchInput.value = '';
    els.favSearch.value = '';
    els.favWindow.classList.remove('show-tree');
    closeMenu();
    overlay.drawer = false;
    overlay.config = false;
    overlay.fav = false;
    saveData();
    renderAll();
    syncOverlays();
    toast(message, 'success');
    els.menuBtn.focus({ preventScroll: true });
  }

  async function handleImportFile(file) {
    let parsed;
    try {
      parsed = JSON.parse(await file.text());
    } catch (error) {
      toast('导入失败：文件不是有效的 JSON 格式', 'error');
      return;
    }
    let incoming;
    try {
      incoming = sanitizeData(parsed);
    } catch (error) {
      toast(`导入失败：${error.message || '文件格式不正确'}`, 'error');
      return;
    }
    const ok = await confirmAction({
      title: '导入数据',
      message: `将导入 <strong>${incoming.items.length}</strong> 个站点和 <strong>${incoming.folders.length}</strong> 个文件夹，并覆盖当前全部数据。此操作不可撤销，建议先导出当前备份。`,
      confirmText: '导入并覆盖',
      danger: true,
      icon: 'upload'
    });
    if (!ok) return;
    applyNewData(incoming, '数据导入成功');
  }

  async function resetDataFlow() {
    const ok = await confirmAction({
      title: '恢复示例数据',
      message: '这会用内置的示例站点和示例收藏覆盖当前全部数据，且无法撤销。建议先导出当前备份。',
      confirmText: '恢复示例数据',
      danger: true,
      icon: 'rotate'
    });
    if (!ok) return;
    applyNewData(createSeedData(), '已恢复示例数据');
  }

  /* ======================================================================
     拖拽归类
     ====================================================================== */

  function resolveDropTarget(event) {
    if (!(event.target instanceof Element)) return null;
    const target = event.target.closest('.folder-card[data-folder-id], .tree-row[data-drop-folder], .tree-special[data-drop-folder]');
    if (!target) return null;
    const key = target.dataset.dropFolder || target.dataset.folderId || '';
    return { target, folderId: key === 'root' ? null : key };
  }

  function cleanupDrag() {
    dragState = null;
    clearDragHighlight();
    $$('.is-dragging').forEach((element) => element.classList.remove('is-dragging'));
  }

  /* ======================================================================
     键盘与焦点
     ====================================================================== */

  function anyOverlayOpen() {
    return overlay.drawer || overlay.config || overlay.fav || overlay.modal;
  }

  function topLayer() {
    if (overlay.modal) return els.modalCard;
    if (overlay.fav) return els.favWindow;
    if (overlay.config) return els.configPanel;
    if (overlay.drawer) return els.drawer;
    return null;
  }

  function trapFocus(event) {
    const layer = topLayer();
    if (!layer) return;
    const focusables = $$('a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])', layer)
      .filter((element) => !element.hidden && element.offsetParent !== null && !element.closest('[inert]'));
    if (!focusables.length) {
      event.preventDefault();
      layer.focus({ preventScroll: true });
      return;
    }
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const current = document.activeElement;
    if (event.shiftKey) {
      if (current === first || !layer.contains(current)) {
        event.preventDefault();
        last.focus({ preventScroll: true });
      }
    } else if (current === last || !layer.contains(current)) {
      event.preventDefault();
      first.focus({ preventScroll: true });
    }
  }

  function handleGlobalKeydown(event) {
    if (event.isComposing) return;
    const target = event.target instanceof Element ? event.target : null;

    if ((event.key === 'Enter' || event.key === ' ') && target && target.classList.contains('folder-card')) {
      event.preventDefault();
      selectFavFolder(target.dataset.folderId);
      return;
    }

    if (event.key === 'Escape') {
      if (activeMenu) {
        event.preventDefault();
        const anchor = activeMenu.anchor;
        closeMenu();
        if (anchor && anchor.isConnected && anchor.offsetParent !== null) anchor.focus({ preventScroll: true });
        return;
      }
      if (overlay.modal) {
        event.preventDefault();
        closeModal(false);
        return;
      }
      if (overlay.drawer) {
        event.preventDefault();
        closeDrawer();
        return;
      }
      if (overlay.fav) {
        event.preventDefault();
        if (els.favWindow.classList.contains('show-tree')) {
          els.favWindow.classList.remove('show-tree');
          const toggle = $('.fav-folder-toggle', els.favWindow);
          if (toggle) toggle.focus({ preventScroll: true });
        } else {
          closeFavorites();
        }
        return;
      }
      if (overlay.config) {
        event.preventDefault();
        closeConfig();
        return;
      }
      return;
    }

    if (event.key === 'Tab') {
      if (activeMenu) {
        closeMenu();
        return;
      }
      trapFocus(event);
      return;
    }

    if (target === els.favSearch && event.key === 'Enter') {
      event.preventDefault();
      const firstLink = $('.fav-item-card .fav-card__link', els.favContent);
      if (firstLink) openInNewTab(firstLink.href);
      else toast('没有可打开的收藏', 'info');
      return;
    }

    if (event.key === '/' && !anyOverlayOpen()) {
      const typing = target && (target.closest('input, textarea, select, [contenteditable="true"]'));
      if (!typing) {
        event.preventDefault();
        els.searchInput.focus();
        els.searchInput.select();
      }
    }
  }

  /* ======================================================================
     事件绑定
     ====================================================================== */

  document.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    if (activeMenu && !activeMenu.el.contains(target) && !(activeMenu.anchor && activeMenu.anchor.contains(target))) {
      closeMenu();
    }

    const closer = target.closest('[data-modal-close]');
    if (closer && overlay.modal) {
      event.preventDefault();
      closeModal(false);
      return;
    }

    const actionEl = target.closest('[data-action]');
    if (!actionEl) return;
    const action = actionEl.dataset.action;

    switch (action) {
      case 'open-drawer':
        openDrawer();
        break;
      case 'close-drawer':
        closeDrawer();
        break;
      case 'open-config':
        openConfig();
        break;
      case 'close-config':
        closeConfig();
        break;
      case 'config-add':
        openConfigForm(null);
        break;
      case 'config-edit':
        openConfigForm(actionEl.dataset.id);
        break;
      case 'config-back':
        ui.configMode = { view: 'list', itemId: null };
        renderConfig();
        els.configBody.scrollTop = 0;
        focusConfigDefault();
        break;
      case 'config-delete':
        deleteNavItem(actionEl.dataset.id);
        break;
      case 'config-move':
        moveItemOrder(actionEl.dataset.id, Number(actionEl.dataset.dir));
        break;
      case 'pick-icon':
        applyPickerIcon(actionEl);
        break;
      case 'pick-color':
        applyPickerColor(actionEl);
        break;
      case 'open-favorites':
        openFavorites();
        break;
      case 'close-favorites':
        closeFavorites();
        break;
      case 'fav-go-home':
        closeFavorites({ restore: false });
        window.scrollTo({ top: 0, behavior: 'smooth' });
        els.searchInput.focus({ preventScroll: true });
        break;
      case 'fav-toggle-tree':
        els.favWindow.classList.toggle('show-tree');
        break;
      case 'fav-close-tree': {
        els.favWindow.classList.remove('show-tree');
        const toggle = $('.fav-folder-toggle', els.favWindow);
        if (toggle) toggle.focus({ preventScroll: true });
        break;
      }
      case 'fav-new-folder':
        openFolderModal({ mode: 'create' });
        break;
      case 'fav-new-item':
        openFavoriteModal({});
        break;
      case 'fav-clear-search':
        resetFavSearch();
        renderFavMain();
        els.favSearch.focus({ preventScroll: true });
        break;
      case 'select-folder':
      case 'open-folder':
        selectFavFolder(actionEl.dataset.folderId);
        break;
      case 'toggle-tree':
        toggleTreeFolder(actionEl.dataset.folderId);
        break;
      case 'folder-menu':
        event.stopPropagation();
        openFolderMenu(actionEl, actionEl.dataset.folderId);
        break;
      case 'fav-menu':
        event.stopPropagation();
        openFavMenu(actionEl, actionEl.dataset.id);
        break;
      case 'toggle-favorite':
        openBookmarkModal(actionEl.dataset.id);
        break;
      case 'bookmark-remove':
        removeFavoriteByStar(actionEl.dataset.id);
        break;
      case 'go-home':
        event.preventDefault();
        if (overlay.drawer) closeDrawer({ restore: false });
        window.scrollTo({ top: 0, behavior: 'smooth' });
        break;
      case 'open-help':
        openHelpModal();
        break;
      case 'import-data':
        els.importInput.value = '';
        els.importInput.click();
        break;
      case 'export-data':
        exportData();
        break;
      case 'reset-data':
        resetDataFlow();
        break;
      case 'clear-search':
        ui.query = '';
        els.searchInput.value = '';
        renderNav();
        els.searchInput.focus({ preventScroll: true });
        break;
      default:
        break;
    }
  });

  document.addEventListener('input', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (target === els.searchInput) {
      ui.query = target.value;
      renderNav();
      return;
    }
    if (target === els.favSearch) {
      ui.favQuery = target.value;
      renderFavMain();
      return;
    }
    const form = target.closest('form');
    if (!form) return;
    if ((form.id === 'configForm' || form.id === 'favoriteForm') && (target.name === 'name' || target.name === 'url')) {
      updateItemPreview(form);
    }
    if ((form.id === 'bookmarkForm' || form.id === 'favoriteForm') && target.name === 'note') {
      updateCharCounter(form, 'note');
    }
  });

  document.addEventListener('submit', (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    switch (form.id) {
      case 'searchForm': {
        event.preventDefault();
        const items = filteredItems();
        if (items.length) openInNewTab(items[0].url);
        else toast('没有可打开的站点', 'info');
        break;
      }
      case 'confirmForm':
        event.preventDefault();
        closeModal(true);
        break;
      case 'configForm':
        event.preventDefault();
        handleConfigSubmit(form);
        break;
      case 'bookmarkForm':
        event.preventDefault();
        handleBookmarkSubmit(form);
        break;
      case 'folderForm':
        event.preventDefault();
        handleFolderSubmit(form);
        break;
      case 'favoriteForm':
        event.preventDefault();
        handleFavoriteSubmit(form);
        break;
      case 'moveForm':
        event.preventDefault();
        handleMoveSubmit(form);
        break;
      default:
        break;
    }
  });

  document.addEventListener('keydown', handleGlobalKeydown);

  document.addEventListener('dragstart', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const card = target.closest('.fav-card');
    if (!card) return;
    if (target.closest('button')) {
      event.preventDefault();
      return;
    }
    const favId = card.dataset.favId;
    const folderId = card.dataset.folderId;
    if (favId && findItem(favId) && findItem(favId).favorite) dragState = { type: 'fav', id: favId };
    else if (folderId && findFolder(folderId)) dragState = { type: 'folder', id: folderId };
    else return;

    card.classList.add('is-dragging');
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      try {
        event.dataTransfer.setData('text/plain', JSON.stringify(dragState));
      } catch (error) {
        /* 某些浏览器可能限制自定义数据，不影响拖拽状态 */
      }
    }
  });

  document.addEventListener('dragend', () => {
    cleanupDrag();
  });

  document.addEventListener('dragover', (event) => {
    if (!dragState) return;
    const resolved = resolveDropTarget(event);
    if (!resolved || !canDropOn(dragState, resolved.folderId)) {
      clearDragHighlight();
      return;
    }
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
    $$('.is-dragover').forEach((element) => {
      if (element !== resolved.target) element.classList.remove('is-dragover');
    });
    resolved.target.classList.add('is-dragover');
  });

  document.addEventListener('dragleave', (event) => {
    if (!(event.target instanceof Element)) return;
    const highlighted = event.target.closest('.is-dragover');
    if (!highlighted) return;
    const next = event.relatedTarget;
    if (!(next instanceof Node) || !highlighted.contains(next)) highlighted.classList.remove('is-dragover');
  });

  document.addEventListener('drop', (event) => {
    if (!dragState) return;
    const resolved = resolveDropTarget(event);
    if (!resolved) return;
    event.preventDefault();
    const state = dragState;
    const targetId = resolved.folderId;
    dragState = null;
    clearDragHighlight();
    if (!canDropOn(state, targetId)) return;
    const moved = moveEntry(state.type, state.id, targetId);
    $$('.is-dragging').forEach((element) => element.classList.remove('is-dragging'));
    if (!moved) return;
    saveData();
    renderAll();
    toast(`已移动到「${folderDisplayName(targetId)}」`, 'success');
    focusFavFallback();
  });

  els.importInput.addEventListener('change', () => {
    const file = els.importInput.files && els.importInput.files[0];
    els.importInput.value = '';
    if (file) handleImportFile(file);
  });

  /* ======================================================================
     启动
     ====================================================================== */

  function init() {
    setGreeting();
    renderChrome();
    renderNav();
    syncOverlays();
    try {
      if (!localStorage.getItem(STORAGE_KEY)) localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (error) {
      /* 存储不可用时保持内存状态，保存时会给出提示 */
    }
  }

  init();
})();
