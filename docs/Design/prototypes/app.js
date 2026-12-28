// Standalone design proposal. The sample data below is local and actions reset on reload.
const designs = {
  'paper-kitchen': { title: ['Paper Kitchen', '纸感厨房'] },
  'pixel-kitchen': { title: ['Pixel Kitchen', '像素厨房'] },
}
const themeKey = 'recipe-ui-preview-theme'
const normalizeTheme = (value) => value === 'pixel' || value === 'pixel-kitchen' ? 'pixel-kitchen' : 'paper-kitchen'
function readTheme() {
  try { return normalizeTheme(localStorage.getItem(themeKey)) }
  catch { return 'paper-kitchen' }
}
const embedded = new URLSearchParams(location.search).has('embed')
const words = {
  review: ['Design review', '设计评审'], compare: ['Compare at 390 px', '390 px 方案对比'],
  sample: ['Sample data · edits reset on reload', '示例数据 · 刷新后重置'],
  brand: ['Recipe Assistant', '食谱助手'], library: ['Library', '食谱库'],
  menu: ['Menus', '菜单'], shopping: ['Shopping', '购物'], skip: ['Skip to content', '跳至内容'],
  libraryTitle: ['Recipe library', '我的食谱库'], search: ['Search recipes', '搜索食谱'],
  query: ['Search by title', '按名称搜索'], category: ['Category', '分类'], categories: ['All categories', '全部分类'],
  sort: ['Sort', '排序'], original: ['Saved order', '收藏顺序'], alphabetical: ['Title A–Z', '按名称排序'],
  filters: ['Filter and sort', '筛选与排序'], activeFilters: ['Filter and sort · active', '筛选与排序 · 已启用'],
  ingredient: ['Ingredient', '食材'], amount: ['Amount', '用量'],
  favorites: ['Favorites only', '仅显示收藏'], all: ['All recipes', '全部食谱'],
  count: ['{n} recipes', '{n} 道食谱'], noRecipes: ['No recipes match these filters.', '没有符合条件的食谱。'],
  favorite: ['Favorite {name}', '收藏{name}'], back: ['← Recipe library', '← 返回食谱库'],
  chinese: ['Chinese', '中餐'], noodles: ['Noodles', '面食'], servings: ['Servings', '份数'],
  servingsCount: ['{n} servings', '{n} 份'], apply: ['Apply', '应用'], ingredients: ['Ingredients', '食材'],
  prep: ['Preparation', '准备工作'], cooking: ['Cooking steps', '烹饪步骤'],
  dailyMenu: ['Daily menu', '每日菜单'], date: ['Date', '日期'], savedDates: ['Saved dates', '已保存日期'],
  planned: ['Planned dishes', '已安排的菜品'], requirements: ['Ingredient requirements', '食材需求'],
  editMenu: ['Edit menu rules', '编辑菜单规则'], generate: ['Generate shopping list', '生成购物清单'],
  replace: ['Replace dish', '更换菜品'], vegetable: ['Vegetable side dish', '蔬菜配菜'],
  main: ['Main protein dish', '主菜（蛋白质）'], soup: ['Soup', '汤'], save: ['Save', '保存'],
  cancel: ['Cancel', '取消'], close: ['Close', '关闭'], menuUpdated: ['Menu updated.', '菜单已更新。'],
  shoppingTitle: ['Shopping list', '购物清单'], reviewMenu: ['Review menu changes', '查看菜单变更'],
  previous: ['Previous requirements', '原先需求'], current: ['Current requirements', '当前需求'],
  proposed: ['Proposed shopping list', '建议的购物清单'], reconcile: ['Apply reconciliation', '同步菜单变更'],
  saveBeforeSync: ['Save shopping edits before applying menu changes.', '请先保存购物清单的改动，再同步菜单变更。'],
  remaining: ['Show remaining only', '仅显示待买项目'], grouped: ['Group items', '按组显示'],
  completed: ['Completed ({n})', '已完成（{n}）'], needed: ['Needed', '待买'],
  purchased: ['Purchased', '已购买'], available: ['Already available', '已有'],
  noItems: ['No remaining items.', '没有待买项目。'], produce: ['Produce', '蔬果'],
  pantry: ['Pantry', '调味与干货'], chilled: ['Chilled', '冷藏'], add: ['Add item', '添加项目'],
  share: ['Share list', '分享清单'], saveList: ['Save list', '保存清单'], more: ['More actions for {name}', '{name}的更多操作'],
  purchasedLabel: ['Purchased {name}', '已购买{name}'], edit: ['Edit item', '编辑项目'],
  remove: ['Remove item', '移除项目'], markAvailable: ['Mark as already available', '标记为已有'],
  markNeeded: ['Mark as needed', '标记为待买'], name: ['Ingredient name', '食材名称'], quantity: ['Quantity', '数量'],
  unit: ['Unit', '单位'], saved: ['Shopping list saved.', '购物清单已保存。'],
  updated: ['Shopping list reconciled.', '购物清单已根据菜单更新。'],
  copy: ['Copy text', '复制文本'], copied: ['Shopping list copied.', '购物清单已复制。'],
  manualCopy: ['Select and copy the preview manually.', '请选择并手动复制预览文本。'],
  sharePreview: ['Shopping list text', '购物清单文本'], actions: ['Shopping list actions', '购物清单操作'],
  delete: ['Delete shopping list', '删除购物清单'], confirmDelete: ['Confirm delete shopping list', '确认删除购物清单'],
  deleteText: ['The shopping list and its items will be removed. The daily menu and recipes will be kept.', '购物清单及其项目将被删除。当天的菜单和食谱将保留。'],
  emptyShopping: ['No shopping list for this date', '当天没有购物清单'], language: ['Language', '语言'],
}

const recipes = [
  {
    id: 'recipe-001', title: ['Tomato and Egg Stir-Fry', '番茄炒蛋'], category: 'chinese', role: 'vegetable',
    ingredients: [['Egg', '鸡蛋', 3, 'piece', '个'], ['Tomato', '番茄', 2, 'piece', '个'], ['Cooking oil', '食用油', 15, 'ml', '毫升'], ['Salt', '盐', 2, 'g', '克']],
    prep: [['Beat the eggs.', '打散鸡蛋。'], ['Cut the tomatoes into chunks.', '把番茄切成块。']],
    steps: [
      ['Heat the cooking oil in a pan.', '在锅中加热食用油。'],
      ['Add the eggs and stir-fry until softly set.', '倒入蛋液，翻炒至刚凝固。'],
      ['Remove the eggs from the pan.', '盛出鸡蛋。'],
      ['Add the tomatoes and cook until softened.', '下番茄炒软。'],
      ['Return the eggs to the pan, season with salt, and mix well.', '把鸡蛋倒回锅中，加盐拌匀。'],
    ],
  },
  {
    id: 'recipe-002', title: ['Beef Noodle Soup', '牛肉面'], category: 'noodles', role: 'soup',
    ingredients: [['Beef', '牛肉', 300, 'g', '克'], ['Noodles', '面条', 200, 'g', '克'], ['Water', '水', 1000, 'ml', '毫升'], ['Light soy sauce', '生抽', 20, 'ml', '毫升']],
    prep: [['Cut the beef into pieces.', '将牛肉切块。']],
    steps: [['Add the beef and water to a pot.', '把牛肉和水放入锅中。'], ['Bring to a boil and remove any foam.', '煮沸并撇去浮沫。'], ['Simmer the beef until tender.', '小火炖至牛肉软烂。'], ['Cook the noodles and serve with the broth.', '煮面并配上牛肉汤。']],
  },
  {
    id: 'recipe-003', title: ['Mapo Tofu', '麻婆豆腐'], category: 'chinese', role: 'main',
    ingredients: [['Tofu', '豆腐', 400, 'g', '克'], ['Minced beef', '牛肉末', 100, 'g', '克'], ['Doubanjiang', '豆瓣酱', 20, 'g', '克']],
    prep: [['Cut the tofu into cubes.', '把豆腐切块。']],
    steps: [['Brown the minced beef in a pan.', '在锅中炒香牛肉末。'], ['Add the doubanjiang and cook briefly.', '加豆瓣酱略炒。'], ['Add the tofu and simmer gently.', '加入豆腐并小火煮入味。']],
  },
]

const byId = (id) => recipes.find((recipe) => recipe.id === id)
const createItem = ([en, zh, quantity, unit, zhUnit], id, group, status = 'needed') =>
  ({ id, name: [en, zh], quantity, unit: [unit, zhUnit], group, status })
const exampleItems = [
  createItem(recipes[0].ingredients[1], 'tomato', 'produce'),
  createItem(recipes[0].ingredients[0], 'egg', 'chilled', 'purchased'),
  createItem(recipes[0].ingredients[2], 'oil', 'pantry', 'available'),
  createItem(recipes[0].ingredients[3], 'salt', 'pantry'),
  ...recipes[2].ingredients.map((amount, index) => createItem(amount, `mapo-${index}`, index === 2 ? 'pantry' : 'chilled')),
]
const date = '2026-12-29'
const app = {
  theme: 'paper-kitchen',
  screen: 'library',
  language: 'en',
  recipe: 'recipe-001',
  favorites: new Set(['recipe-001']),
  filters: { query: '', category: '', sort: '', favorites: false },
  filtersExpanded: false,
  detailServings: 2,
  date,
  dishes: [
    { id: 'recipe-001', servings: 3 },
    { id: 'recipe-003', servings: 2 },
  ],
  items: exampleItems.map((item) => ({ ...item })),
  review: true,
  reviewExpanded: false,
  dirty: false,
  remaining: false,
  grouped: false,
  completed: false,
  itemCounter: 0,
}

const $ = (selector) => document.querySelector(selector)
const sheet = $('#sheet')
const escape = (value) => String(value).replace(/[&<>"']/g, (char) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])
const pick = (pair) => pair[app.language === 'en' ? 0 : 1]
const t = (key, values = {}) => escape(pick(words[key]).replace(/\{(\w+)\}/g, (_, field) => values[field]))
const number = (value) => new Intl.NumberFormat(app.language, { maximumFractionDigits: 2 }).format(value)
const itemAmount = (item) => [item.quantity === null ? '—' : number(item.quantity), escape(pick(item.unit))].join(' ').trim()
const recipeName = (recipe) => escape(pick(recipe.title))
const formatDate = () => new Intl.DateTimeFormat(app.language === 'zh' ? 'zh-CN' : 'en', {
  dateStyle: 'long', timeZone: 'UTC',
}).format(new Date(`${app.date}T00:00:00Z`))
const href = (screen, theme = app.theme, language = app.language, recipe = app.recipe) =>
  `#${theme}/${screen}/${language}${screen === 'detail' && recipe !== 'recipe-001' ? `/${recipe}` : ''}`
const current = (value) => value ? ' aria-current="page"' : ''
const checked = (value) => value ? ' checked' : ''
const selected = (value, wanted) => value === wanted ? ' selected' : ''
const button = (label, action, className = '', id = '') =>
  `<button type="button" class="button ${className}" data-action="${action}" data-id="${id}">${t(label)}</button>`
const leaf = '<span class="mark" aria-hidden="true"></span>'

function openSheet(title, content) {
  const alreadyOpen = sheet.open
  sheet.innerHTML = `<div class="sheet-content"><h2 id="sheet-title">${title}</h2>${content}</div>`
  if (!alreadyOpen) sheet.showModal()
  else sheet.querySelector('input, button, select, textarea')?.focus()
}

function shell() {
  document.documentElement.lang = app.language === 'zh' ? 'zh-CN' : 'en'
  document.documentElement.dataset.design = app.theme
  document.title = `${pick(words.brand)} · ${pick(designs[app.theme].title)}`
  $('.skip').textContent = pick(words.skip)
  $('#preview').hidden = embedded
  $('#preview').innerHTML = `<div class="preview"><div class="base-width preview__inner">
    <span class="preview__label">${t('review')}</span>
    <nav class="preview__links" aria-label="${t('review')}">${Object.entries(designs).map(([theme, design]) =>
      `<a href="${href(app.screen, theme)}"${current(theme === app.theme)}>${escape(pick(design.title))}</a>`).join('')}</nav>
    <span class="preview__note">${t('sample')}</span><a class="preview__compare" href="comparison.html?v=9">${t('compare')}</a>
  </div></div>`
  $('#shell').innerHTML = `<header class="site-header"><div class="base-width site-header__inner">
    <a class="brand" href="${href('library')}">${leaf}${t('brand')}</a>
    <nav class="top-nav" aria-label="${t('brand')}">${['library', 'menu', 'shopping'].map((key) =>
      `<a href="${href(key)}"${current(app.screen === key || (key === 'library' && app.screen === 'detail'))}>${t(key)}</a>`).join('')}</nav>
    <nav class="locale" aria-label="${t('language')}">
      <a lang="en" href="${href(app.screen, app.theme, 'en')}"${current(app.language === 'en')}>EN</a>
      <a lang="zh-CN" href="${href(app.screen, app.theme, 'zh')}"${current(app.language === 'zh')}>中文</a>
    </nav>
  </div></header>`
}

function libraryResults() {
  const { query, category, sort, favorites } = app.filters
  const filtered = recipes.filter((recipe) => (!query || recipe.title.some((title) => title.toLowerCase().includes(query.toLowerCase().trim())))
    && (!category || recipe.category === category) && (!favorites || app.favorites.has(recipe.id)))
  if (sort) filtered.sort((a, b) => pick(a.title).localeCompare(pick(b.title), app.language))
  return `<div class="result-header"><h2>${t('all')}</h2><span class="meta" role="status">${t('count', { n: filtered.length })}</span></div>
    ${filtered.length ? `<ul class="recipe-list">${filtered.map((recipe) => `<li class="recipe-card">
      <a class="recipe-link" href="${href('detail', app.theme, app.language, recipe.id)}">
        ${app.theme === 'pixel-kitchen' ? `<span class="inventory-art" aria-hidden="true"><img src="assets/pixel-${recipe.id}.png" alt="" width="24" height="24"></span>` : ''}
        <h3>${recipeName(recipe)}</h3>
        <span class="meta"><span>${t(recipe.category)}</span><span aria-hidden="true">·</span><span>${t('servingsCount', { n: 2 })}</span></span>
      </a>
      <button type="button" class="icon" data-action="favorite" data-id="${recipe.id}"
        aria-label="${t('favorite', { name: pick(recipe.title) })}" aria-pressed="${app.favorites.has(recipe.id)}">${app.favorites.has(recipe.id) ? '♥' : '♡'}</button>
    </li>`).join('')}</ul>` : `<p class="status-panel">${t('noRecipes')}</p>`}`
}

function libraryScreen() {
  const heading = t('libraryTitle')
  return `<header class="library-hero"><div class="hero-copy"><h1>${heading}</h1></div></header>
  <div class="collection-layout">
    <form class="library-tools" id="filters" aria-label="${t('search')}">
      <label class="label search">${t('search')}<input name="query" type="search" value="${escape(app.filters.query)}" placeholder="${t('query')}"></label>
      <details class="filter-options"${app.filtersExpanded ? ' open' : ''}>
        <summary id="filter-summary">${t(app.filters.category || app.filters.sort || app.filters.favorites ? 'activeFilters' : 'filters')}</summary>
        <div class="filter-fields">
          <label class="label">${t('category')}<select name="category"><option value="">${t('categories')}</option>
            ${['chinese', 'noodles'].map((key) => `<option value="${key}"${selected(app.filters.category, key)}>${t(key)}</option>`).join('')}</select></label>
          <label class="label">${t('sort')}<select name="sort"><option value="">${t('original')}</option><option value="title"${selected(app.filters.sort, 'title')}>${t('alphabetical')}</option></select></label>
          <label class="checkbox-label"><input type="checkbox" name="favorites"${checked(app.filters.favorites)}>${t('favorites')}</label>
        </div>
      </details>
    </form>
    <section class="library-results" id="results" aria-label="${t('all')}">${libraryResults()}</section>
  </div>`
}

const amountList = (ingredients, servings = 2) => `<ul class="amounts">${ingredients.map(([en, zh, quantity, unit, zhUnit]) =>
  `<li><span>${escape(pick([en, zh]))}</span><span>${number(quantity * servings / 2)} ${escape(pick([unit, zhUnit]))}</span></li>`).join('')}</ul>`
const steps = (instructions) => `<ol class="steps">${instructions.map((line) => `<li>${escape(pick(line))}</li>`).join('')}</ol>`

function detailScreen() {
  const recipe = byId(app.recipe)
  return `<a class="back" href="${href('library')}">${t('back')}</a>
    <header class="detail-head">
      <div class="block"><p class="meta">${t(recipe.category)} · ${t(recipe.role)}</p><h1>${recipeName(recipe)}</h1></div>
      <div class="actions"><button type="button" class="button" data-action="favorite" data-id="${recipe.id}"
        aria-label="${t('favorite', { name: pick(recipe.title) })}" aria-pressed="${app.favorites.has(recipe.id)}">
        <span aria-hidden="true">${app.favorites.has(recipe.id) ? '♥' : '♡'}</span>${app.language === 'zh' ? '收藏' : 'Favorite'}
      </button></div>
    </header>
    <div class="layout">
      <section class="block ingredient-block">
        <h2>${t('ingredients')}</h2>
        <form class="servings" id="servings">
          <label class="label">${t('servings')}<input type="number" name="servings" min="1" max="100" required value="${app.detailServings}"></label>
          <button type="submit" class="button">${t('apply')}</button>
        </form>${amountList(recipe.ingredients, app.detailServings)}
      </section>
      <section class="block"><details open><summary>${t('prep')}</summary>${steps(recipe.prep)}</details>
        <div class="block rule-top"><h2>${t('cooking')}</h2>${steps(recipe.steps)}</div>
      </section>
    </div>`
}

function dateFields() {
  return `<div class="date-fields">
    <label class="label">${t('date')}<input type="date" id="date-field" value="${app.date}"></label>
    <label class="label">${t('savedDates')}<select id="saved-dates"><option value="">—</option>
      <option value="${date}"${selected(app.date, date)}>${date}</option></select></label>
  </div>`
}

function aggregate(dishes) {
  const ingredients = new Map()
  for (const dish of dishes) for (const [en, zh, qty, unit, zhUnit] of byId(dish.id).ingredients) {
    const key = `${en}/${unit}`
    const total = (ingredients.get(key)?.[2] ?? 0) + qty * dish.servings / 2
    ingredients.set(key, [en, zh, total, unit, zhUnit])
  }
  return [...ingredients.values()]
}

function menuScreen() {
  return `<header><h1>${t('dailyMenu')}</h1>${dateFields()}</header>
    <div class="layout workspace-layout">
      <section class="block rule-top"><div class="heading-bar"><div><h2>${t('planned')}</h2><p class="meta">${formatDate()}</p></div></div>
        <ul class="menu-list">${app.dishes.map((dish, index) => {
    const recipe = byId(dish.id)
    return `<li><h3><a href="${href('detail', app.theme, app.language, dish.id)}">${recipeName(recipe)}</a></h3>
      <p class="meta">${t(recipe.role)} · ${t('servingsCount', { n: dish.servings })}</p>
      <div class="actions">${button('replace', 'replace', 'button--quiet', index)}</div></li>`
  }).join('')}</ul>
        <div class="actions">${button('editMenu', 'edit-menu')}</div>
      </section>
      <section class="block ingredient-block rule-top"><h2>${t('requirements')}</h2>${amountList(aggregate(app.dishes))}
        <div class="actions">${button('generate', 'generate', 'button--primary')}</div>
      </section>
    </div>`
}

function proposedItems() {
  const current = aggregate(app.dishes)
  const result = app.items.map((item) => ({ ...item }))
  for (const amount of current) {
    const needed = result.find((item) => item.name[0] === amount[0] && item.status === 'needed')
    const accounted = result.filter((item) => item.name[0] === amount[0] && item.status !== 'needed')
      .reduce((sum, item) => sum + item.quantity, 0)
    const quantity = Math.max(0, amount[2] - accounted)
    if (needed) needed.quantity = quantity
    else if (quantity) result.push(createItem([amount[0], amount[1], quantity, amount[3], amount[4]], `proposed-${result.length}`, 'pantry'))
  }
  return result.filter((item) => item.quantity !== 0)
}

function reviewMarkup() {
  if (!app.review) return ''
  const prev = aggregate([{ id: 'recipe-001', servings: 2 }, { id: 'recipe-003', servings: 2 }])
  const next = aggregate(app.dishes)
  return `<details class="review" id="review-panel"${app.reviewExpanded ? ' open' : ''}>
    <summary>${t('reviewMenu')}</summary>
    <div class="review-amounts">
      <div><h3>${t('previous')}</h3>${amountList(prev)}</div>
      <div><h3>${t('current')}</h3>${amountList(next)}</div>
    </div>
    <h3>${t('proposed')}</h3>
    <ul class="amounts proposed-rows">${proposedItems().map((item) => `<li>
      <span><strong>${escape(pick(item.name))}</strong><small class="meta">${t(item.status)}</small></span><span>${itemAmount(item)}</span>
    </li>`).join('')}</ul>
    ${app.dirty ? `<p class="meta" id="reconcile-blocked">${t('saveBeforeSync')}</p>` : ''}
    <div class="actions"><button type="button" class="button" data-action="reconcile"
      ${app.dirty ? 'disabled aria-describedby="reconcile-blocked"' : ''}>${t('reconcile')}</button></div>
  </details>`
}

function shoppingRows(items) {
  if (!items.length) return `<p class="meta">${t('noItems')}</p>`
  function rows(list) {
    return `${app.theme === 'paper-kitchen' ? `<div class="shopping-columns" aria-hidden="true"><span>${t('ingredient')}</span><span>${t('amount')}</span></div>` : ''}
    <ul class="shopping-list">${list.map((item) => `<li class="shopping-row">
      <label class="shopping-row__check"><input type="checkbox" data-purchased="${item.id}"
        aria-label="${t('purchasedLabel', { name: pick(item.name) })}"${checked(item.status === 'purchased')}></label>
      <div><strong>${escape(pick(item.name))}</strong>${item.status === 'needed' ? '' : `<span class="meta">${t(item.status)}</span>`}</div>
      <span class="quantity">${itemAmount(item)}</span>
      <button type="button" class="icon" data-action="item-actions" data-id="${item.id}" aria-haspopup="dialog"
        aria-label="${t('more', { name: pick(item.name) })}">⋯</button>
    </li>`).join('')}</ul>`
  }
  if (!app.grouped) return rows(items)
  return ['produce', 'chilled', 'pantry'].map((group) => {
    const members = items.filter((item) => item.group === group)
    return members.length ? `<div class="block"><h3>${t(group)}</h3>${rows(members)}</div>` : ''
  }).join('')
}

function shoppingScreen() {
  const header = `<div class="heading-bar"><h1>${t('shoppingTitle')}</h1>${app.items ? `<button class="icon" type="button" data-action="list-actions" aria-label="${t('actions')}" aria-haspopup="dialog">⋯</button>` : ''}</div>${dateFields()}`
  if (!app.items) return `${header}<section class="block status-panel"><h2>${t('emptyShopping')}</h2><div class="actions">${button('generate', 'generate', 'button--primary')}</div></section>`
  const remaining = app.items.filter((item) => item.status === 'needed')
  const completed = app.items.filter((item) => item.status !== 'needed')
  return `${header}
    ${reviewMarkup()}
    <section class="block">
      <div class="shopping-tools">
        <label class="checkbox-label"><input type="checkbox" id="remaining"${checked(app.remaining)}>${t('remaining')}</label>
        <label class="checkbox-label"><input type="checkbox" id="grouped"${checked(app.grouped)}>${t('grouped')}</label>
      </div>
      ${shoppingRows(remaining)}
      ${app.remaining || !completed.length ? '' : `<details class="shopping-completed"${app.completed ? ' open' : ''}>
        <summary>${t('completed', { n: completed.length })}</summary>${shoppingRows(completed)}</details>`}
      <div class="actions shopping-actions">${button('add', 'add')}${button('share', 'share')}
        <button type="button" class="button button--primary" data-action="save-list"${app.dirty ? '' : ' disabled'}>${t('saveList')}</button>
      </div>
    </section>`
}

function renderScreen() {
  $('#content').dataset.screen = app.screen
  $('#content').innerHTML = {
    library: libraryScreen, detail: detailScreen, menu: menuScreen, shopping: shoppingScreen,
  }[app.screen]()
}

function focusShoppingControl(id) {
  const control = id ? $(`[data-purchased="${id}"]`) : null
  const group = control?.closest('details')
  const target = control && (!group || group.open) ? control :
    $('.shopping-completed > summary') ?? $('#content [data-purchased]') ?? $('#content [data-action="add"]')
  target?.focus({ preventScroll: true })
}

function route(initial = false) {
  const [theme, screen, language, recipe] = location.hash.slice(1).split('/')
  const nextRecipe = byId(recipe)?.id ?? 'recipe-001'
  if (nextRecipe !== app.recipe) app.detailServings = 2
  app.recipe = nextRecipe
  app.theme = theme ? normalizeTheme(theme) : readTheme()
  if (!embedded) {
    try { localStorage.setItem(themeKey, app.theme) } catch { /* The in-memory preview still works. */ }
  }
  app.screen = ['library', 'detail', 'menu', 'shopping'].includes(screen) ? screen : 'library'
  app.language = language === 'zh' ? 'zh' : 'en'
  if (sheet.open) sheet.close()
  shell()
  renderScreen()
  if (!initial) {
    $('#content').focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }
}

function filter(form) {
  const data = new FormData(form)
  app.filters = {
    query: data.get('query'), category: data.get('category'), sort: data.get('sort'), favorites: data.has('favorites'),
  }
  $('#filter-summary').textContent = pick(words[app.filters.category || app.filters.sort || app.filters.favorites ? 'activeFilters' : 'filters'])
  $('#results').innerHTML = libraryResults()
}

function announce(key) {
  $('#announcement').textContent = pick(words[key])
}

function itemForm(item) {
  openSheet(t(item ? 'edit' : 'add'), `<form class="block" id="item-form" data-id="${item?.id ?? ''}">
    <label class="label">${t('name')}<input name="name" required value="${item ? escape(pick(item.name)) : ''}"></label>
    <div class="field-row">
      <label class="label">${t('quantity')}<input type="number" name="quantity" min=".01" step="any" value="${item?.quantity ?? ''}"></label>
      <label class="label">${t('unit')}<input name="unit" value="${item ? escape(pick(item.unit)) : ''}"></label>
    </div>
    <div class="actions"><button class="button button--primary" type="submit">${t('save')}</button>${button('cancel', 'close')}</div>
  </form>`)
}

function menuEditor() {
  openSheet(t('editMenu'), `<form class="block" id="menu-form">${app.dishes.map((dish, index) => `<div class="field-row">
    <label class="label">${t('menu')} ${index + 1}<select name="dish-${index}">${recipes.map((recipe) =>
      `<option value="${recipe.id}"${selected(dish.id, recipe.id)}>${recipeName(recipe)}</option>`).join('')}</select></label>
    <label class="label">${t('servings')}<input type="number" name="servings-${index}" min="1" max="100" required value="${dish.servings}"></label>
  </div>`).join('')}
  <div class="actions"><button class="button button--primary" type="submit">${t('save')}</button>${button('cancel', 'close')}</div></form>`)
}

const actions = {
  favorite(id) {
    app.favorites.has(id) ? app.favorites.delete(id) : app.favorites.add(id)
    if (app.screen === 'library') $('#results').innerHTML = libraryResults()
    else renderScreen()
    $([dataAction('favorite'), `[data-id="${id}"]`].join(''))?.focus()
  },
  replace(id) {
    const used = app.dishes.map((dish) => dish.id)
    const alternative = recipes.find((recipe) => !used.includes(recipe.id))
    if (alternative) app.dishes[Number(id)].id = alternative.id
    app.review = true
    renderScreen()
    $(`[data-action="replace"][data-id="${id}"]`)?.focus()
    announce('menuUpdated')
  },
  'edit-menu': menuEditor,
  generate() {
    if (!app.items) {
      app.items = aggregate(app.dishes).map((amount, index) => createItem(amount, `generated-${index}`, 'pantry'))
      app.review = false
    }
    if (app.screen === 'shopping') renderScreen()
    else location.hash = href('shopping')
  },
  reconcile() {
    app.items = proposedItems()
    app.review = false
    renderScreen()
    $('#content').focus({ preventScroll: true })
    announce('updated')
  },
  'item-actions'(id) {
    const item = app.items.find((row) => row.id === id)
    openSheet(escape(pick(item.name)), `<div class="actions">
      ${button(item.status === 'available' ? 'markNeeded' : 'markAvailable', 'availability', '', id)}
      ${button('edit', 'edit-item', '', id)}${button('remove', 'remove-item', 'button--delete', id)}${button('cancel', 'close')}
    </div>`)
  },
  'list-actions'() {
    openSheet(t('actions'), `<div class="actions">${button('delete', 'delete-prompt', 'button--delete')}${button('cancel', 'close')}</div>`)
  },
  'delete-prompt'() {
    openSheet(t('delete'), `<p>${t('deleteText')}</p><div class="actions">
      ${button('cancel', 'close')}${button('confirmDelete', 'delete-list', 'button--delete')}
    </div>`)
  },
  'delete-list'() {
    app.items = null
    app.review = false
    app.dirty = false
    sheet.close()
    renderScreen()
    $('#content [data-action="generate"]')?.focus()
  },
  'edit-item'(id) { itemForm(app.items.find((row) => row.id === id)) },
  add() { itemForm() },
  'remove-item'(id) {
    app.items = app.items.filter((row) => row.id !== id)
    app.dirty = true
    sheet.close()
    renderScreen()
    focusShoppingControl()
  },
  availability(id) {
    const item = app.items.find((row) => row.id === id)
    item.status = item.status === 'available' ? 'needed' : 'available'
    app.dirty = true
    sheet.close()
    renderScreen()
    focusShoppingControl(id)
  },
  'save-list'() {
    app.dirty = false
    renderScreen()
    $('#content [data-action="add"]')?.focus({ preventScroll: true })
    announce('saved')
  },
  share() {
    const rows = app.items.filter((item) => item.status === 'needed').map((item) => `${escape(pick(item.name))} — ${itemAmount(item)}`)
    openSheet(t('share'), `<label class="label">${t('sharePreview')}<textarea id="share-preview" rows="6" readonly>${[t('shoppingTitle'), ...rows].join('\n')}</textarea></label>
      <div class="actions">${button('copy', 'copy', 'button--primary')}${button('close', 'close')}</div>
      <p id="copy-result" role="status"></p>`)
  },
  async copy() {
    const preview = $('#share-preview')
    const result = $('#copy-result')
    try {
      await navigator.clipboard.writeText(preview.value)
      result.textContent = pick(words.copied)
    } catch {
      if (preview.isConnected) {
        preview.focus()
        preview.select()
      }
      result.textContent = pick(words.manualCopy)
    }
  },
  close() { sheet.close() },
}

function dataAction(action) {
  return `[data-action="${action}"]`
}

document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]')
  if (button && Object.hasOwn(actions, button.dataset.action)) void actions[button.dataset.action](button.dataset.id)
})
document.addEventListener('input', (event) => {
  if (event.target.name === 'query' && event.target.form?.id === 'filters') filter(event.target.form)
})
document.addEventListener('change', (event) => {
  const target = event.target
  if (target.form?.id === 'filters' && target.name !== 'query') filter(target.form)
  if ((target.id === 'date-field' || target.id === 'saved-dates') && target.value) {
    app.date = target.value
    renderScreen()
    $('#date-field').focus()
  }
  if (target.id === 'remaining' || target.id === 'grouped') {
    app[target.id] = target.checked
    renderScreen()
    $(`#${target.id}`).focus()
  }
  if (target.dataset.purchased) {
    const item = app.items.find((row) => row.id === target.dataset.purchased)
    item.status = target.checked ? 'purchased' : 'needed'
    app.dirty = true
    renderScreen()
    focusShoppingControl(item.id)
  }
})
document.addEventListener('toggle', (event) => {
  if (event.target.matches?.('.filter-options') && event.target.isConnected) app.filtersExpanded = event.target.open
  if (event.target.matches?.('.shopping-completed') && event.target.isConnected) app.completed = event.target.open
  if (event.target.id === 'review-panel' && event.target.isConnected) app.reviewExpanded = event.target.open
}, true)
document.addEventListener('submit', (event) => {
  event.preventDefault()
  const form = event.target
  const values = new FormData(form)
  if (form.id === 'filters') filter(form)
  if (form.id === 'servings') {
    app.detailServings = Number(values.get('servings'))
    renderScreen()
    $('#servings input').focus()
  }
  if (form.id === 'item-form') {
    const name = values.get('name').trim()
    if (!name) return
    const unit = values.get('unit').trim()
    const quantity = values.get('quantity') ? Number(values.get('quantity')) : null
    const item = app.items.find((row) => row.id === form.dataset.id)
    if (item) {
      if (pick(item.name) !== name) item.name = [name, name]
      if (pick(item.unit) !== unit) item.unit = [unit, unit]
      item.quantity = quantity
    } else app.items.push(createItem([name, name, quantity, unit, unit], `manual-${app.itemCounter++}`, 'pantry'))
    app.dirty = true
    sheet.close()
    renderScreen()
    focusShoppingControl(item?.id ?? app.items.at(-1)?.id)
  }
  if (form.id === 'menu-form') {
    app.dishes = app.dishes.map((_, index) =>
      ({ id: values.get(`dish-${index}`), servings: Number(values.get(`servings-${index}`)) }))
    app.review = true
    sheet.close()
    renderScreen()
    $('#content [data-action="edit-menu"]')?.focus()
    announce('menuUpdated')
  }
})
window.addEventListener('hashchange', () => route())
$('.skip').addEventListener('click', (event) => {
  event.preventDefault()
  $('#content').focus()
})
route(true)
