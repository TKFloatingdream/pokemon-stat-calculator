(() => {
  const { stats, natures, statuses, items, calculateStats, calculateBattle } = globalThis.StatCalculator;
  const pokemon = globalThis.POKEDEX;
  const abilityDescriptions = globalThis.ABILITY_DESCRIPTIONS;
  const evolutions = globalThis.POKEMON_EVOLUTIONS;
  const byId = new Map(pokemon.map(mon => [mon.id, mon]));
  const preEvolutions = new Map();
  for (const [parent, children] of Object.entries(evolutions)) {
    for (const child of children) {
      if (!preEvolutions.has(child)) preEvolutions.set(child, []);
      preEvolutions.get(child).push(Number(parent));
    }
  }
  const forms = Object.groupBy(pokemon, mon => mon.dex);
  const $ = id => document.getElementById(id);
  const search = $('search');
  const searchToggle = $('search-toggle');
  const searchMenu = $('search-menu');
  const matches = $('matches');
  const level = $('level');
  const customLevel = $('custom-level');
  const customLevelField = $('custom-level-field');
  const nature = $('nature');
  const ability = $('ability');
  const abilityDescription = $('ability-description');
  const item = $('item');
  const status = $('status');
  let current;
  let results = [];
  let activeMatch = -1;
  let exactMatch = -1;

  const types = [
    [], ['一般', '#aeb7a4'], ['格斗', '#ef8f83'], ['飞行', '#aab6fb'], ['毒', '#ce98e7'],
    ['地面', '#e2b27a'], ['岩石', '#d2c28c'], ['虫', '#b0cb6f'], ['幽灵', '#a7a0dc'],
    ['钢', '#adc2ca'], ['火', '#f7a268'], ['水', '#89b7f0'], ['草', '#87d99d'],
    ['电', '#eed368'], ['超能力', '#f299a7'], ['冰', '#a9e6eb'], ['龙', '#a2a4fa'],
    ['恶', '#b5a3a2'], ['妖精', '#eeb5d8'],
  ];
  const statNames = Object.fromEntries(stats.map(([key, label]) => [key, label]));
  const raisedMultiplier = '×1.1';
  const loweredMultiplier = '×0.9';

  function node(tag, className, content) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (content != null) element.textContent = content;
    return element;
  }

  function option(value, name) {
    return new Option(name, value);
  }

  function dexNumber(id) {
    return '#' + String(id).padStart(4, '0');
  }

  function route(id) {
    return '#/pokemon/' + id;
  }

  function addStatInput(row, label, suffix, max, value) {
    const input = node('input', 'stat-input');
    input.type = 'number';
    input.inputMode = 'numeric';
    input.min = '0';
    input.max = String(max);
    input.step = '1';
    input.value = String(value);
    input.setAttribute('aria-label', label + suffix);
    input.addEventListener('input', calculate);
    row.insertCell().append(input);
    return input;
  }

  const rows = stats.map(([key, label]) => {
    const row = $('stat-rows').insertRow();
    const title = node('th', '', label);
    title.scope = 'row';
    const indicator = node('span', 'nature-indicator');
    const arrow = node('span', 'nature-arrow');
    const multiplier = node('span');
    arrow.setAttribute('aria-hidden', 'true');
    indicator.hidden = true;
    indicator.append(arrow, multiplier);
    title.append(indicator);
    row.append(title);
    const base = row.insertCell();
    base.className = 'stat-base';
    const iv = addStatInput(row, label, '个体值', 31, 31);
    const ev = addStatInput(row, label, '努力值', 252, 0);
    const profile = row.insertCell();
    profile.className = 'profile-value';
    const battle = row.insertCell();
    battle.className = 'battle-value';
    return { key, indicator, arrow, multiplier, base, iv, ev, profile, battle };
  });

  nature.append(...natures.map(([name, plus, minus], index) => option(
    index, plus ? `${name}（+${statNames[plus]} −${statNames[minus]}）` : name + '（无修正）'
  )));
  const itemGroups = { standard: node('optgroup'), legacy: node('optgroup') };
  itemGroups.standard.label = '常用道具';
  itemGroups.legacy.label = '往作道具';
  item.append(option('none', items.none.name), itemGroups.standard, itemGroups.legacy);
  for (const [id, info] of Object.entries(items)) {
    if (id === 'none') continue;
    itemGroups[info.legacy ? 'legacy' : 'standard'].append(option(id, info.name));
  }
  status.append(...Object.entries(statuses).map(([id, name]) => option(id, name)));
  level.addEventListener('change', () => {
    customLevelField.hidden = level.value !== 'custom';
    if (!customLevelField.hidden) customLevel.focus();
    calculate();
  });
  customLevel.addEventListener('input', calculate);
  [nature, ability, item, status].forEach(control => control.addEventListener('change', calculate));
  $('forms').addEventListener('change', event => { window.location.hash = route(event.target.value); });
  $('reset').addEventListener('click', () => {
    level.value = '50';
    customLevel.value = '50';
    customLevelField.hidden = true;
    nature.value = '0';
    ability.selectedIndex = current.abilities.length ? 1 : 0;
    item.value = 'none';
    status.value = 'none';
    rows.forEach(row => { row.iv.value = '31'; row.ev.value = '0'; });
    calculate();
  });

  function readNumber(input) {
    const value = input.valueAsNumber;
    const valid = Number.isInteger(value) && value >= Number(input.min) && value <= Number(input.max);
    input.setAttribute('aria-invalid', String(!valid));
    return valid ? value : null;
  }

  function calculate() {
    if (!current) return;
    const description = abilityDescriptions[ability.value] ?? '';
    abilityDescription.textContent = description;
    abilityDescription.hidden = !description;

    const currentLevel = level.value === 'custom' ? readNumber(customLevel) : Number(level.value);
    const ivs = rows.map(row => readNumber(row.iv));
    const evs = rows.map(row => readNumber(row.ev));
    const evTotal = evs.reduce((total, value) => total + (value ?? 0), 0);
    const [, plus, minus] = natures[nature.selectedIndex];
    const error = currentLevel === null ? '请输入 1–100 的整数等级'
      : ivs.includes(null) ? '个体值范围为 0–31'
      : evs.includes(null) ? '单项努力值范围为 0–252'
      : evTotal > 510 ? '总努力值超出 ' + (evTotal - 510) + ' 点'
      : '';
    $('ev-total').replaceChildren(evs.includes(null) ? '— ' : evTotal + ' ', node('small', '', '/ 510'));
    $('ev-progress').value = Math.min(evTotal, 510);
    $('ev-total').closest('.ev-footer').classList.toggle('invalid', Boolean(error));
    $('ev-message').textContent = error || '单项上限 252';

    const values = error ? null : calculateStats(current.stats, ivs, evs, currentLevel, natures[nature.selectedIndex]);
    const battle = values ? calculateBattle(current, values, ability.value, item.value, status.value) : null;
    rows.forEach((row, index) => {
      const raised = row.key === plus;
      const lowered = row.key === minus;
      row.indicator.hidden = !raised && !lowered;
      row.indicator.classList.toggle('down', lowered);
      if (raised || lowered) {
        row.arrow.textContent = raised ? '↑' : '↓';
        row.multiplier.textContent = raised ? raisedMultiplier : loweredMultiplier;
      }
      row.profile.textContent = values?.[index] ?? '—';
      row.battle.textContent = battle?.adjusted[index] ?? '—';
      const delta = battle ? battle.adjusted[index] - values[index] : 0;
      row.battle.classList.toggle('down', delta < 0);
      if (delta) {
        const adjustment = node('span', 'battle-adjustment');
        const difference = node('small', 'battle-delta', delta > 0 ? '+' + delta : '−' + Math.abs(delta));
        const tooltip = node('span', 'battle-tooltip', battle.sources[row.key].join('、'));
        tooltip.id = 'battle-source-' + row.key;
        tooltip.setAttribute('role', 'tooltip');
        difference.tabIndex = 0;
        difference.setAttribute('aria-describedby', tooltip.id);
        adjustment.append(difference, tooltip);
        row.battle.append(adjustment);
      }
    });
    $('effect-summary').replaceChildren(...(battle?.notes ?? ['修正输入后将重新计算对战值。']).map(note => node('p', '', note)));
  }

  function renderArtwork(mon) {
    const image = $('artwork');
    const fallback = $('artwork-fallback');
    const base = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/';
    const sources = [
      ...([1, 25, 68, 133].includes(mon.id) ? ['./artwork/' + mon.id + '.png'] : []),
      base + 'other/official-artwork/' + mon.id + '.png',
      'https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/official-artwork/' + mon.id + '.png',
      base + mon.id + '.png',
    ];
    let index = 0;
    image.hidden = true;
    fallback.hidden = false;
    image.alt = mon.name;
    image.onload = () => { image.hidden = false; fallback.hidden = true; };
    image.onerror = () => {
      index += 1;
      if (index < sources.length) image.src = sources[index];
    };
    image.src = sources[0];
  }

  function evolutionRoots(id) {
    const parents = preEvolutions.get(id);
    return parents ? parents.flatMap(evolutionRoots) : [id];
  }

  function evolutionBranch(id, selected) {
    const branch = node('li');
    const link = node('a', 'evolution-node', byId.get(id).name);
    link.href = route(id);
    if (id === selected) link.setAttribute('aria-current', 'page');
    branch.append(link);
    const children = evolutions[id] ?? [];
    if (children.length) {
      const branched = children.length > 1;
      if (branched) branch.append(node('span', 'evolution-branch-label', '分支进化'));
      const descendants = node('ul', branched ? 'evolution-branches' : 'evolution-steps');
      descendants.append(...children.map(child => evolutionBranch(child, selected)));
      branch.append(descendants);
    }
    return branch;
  }

  function renderProfile(mon) {
    const previousAbility = current?.dex === mon.dex ? ability.value : '';
    current = mon;
    $('workspace').hidden = false;
    document.title = mon.name + '｜宝可梦能力值计算器';
    $('dex-number').textContent = dexNumber(mon.dex);
    $('pokemon-name').textContent = mon.name;
    $('calculator-pokemon').textContent = mon.name;
    $('pokemon-english').textContent = mon.en;
    $('height').textContent = mon.h ? mon.h / 10 + ' m' : '—';
    $('weight').textContent = mon.w ? mon.w / 10 + ' kg' : '—';
    $('types').replaceChildren(...mon.types.map(id => {
      const badge = node('span', 'type', types[id][0]);
      badge.style.setProperty('--type', types[id][1]);
      return badge;
    }));
    document.querySelector('.profile-top').style.setProperty('--type-color', types[mon.types[0]][1]);
    renderArtwork(mon);

    $('ability-list').replaceChildren(...(mon.abilities.length ? mon.abilities.map(([id, name, hidden]) => {
      const entry = node('span', '', name);
      if (abilityDescriptions[id]) entry.title = abilityDescriptions[id];
      if (hidden) entry.append(node('small', '', '隐藏'));
      return entry;
    }) : ['—']));
    ability.replaceChildren(option('', '不应用特性'), ...mon.abilities.map(([id, name, hidden]) => option(id, name + (hidden ? '（隐藏）' : ''))));
    ability.selectedIndex = mon.abilities.length ? 1 : 0;
    if (previousAbility && mon.abilities.some(([id]) => id === previousAbility)) ability.value = previousAbility;

    const linkedId = evolutions[mon.id] || preEvolutions.has(mon.id) ? mon.id : mon.dex;
    const hasEvolution = Boolean(evolutions[linkedId] || preEvolutions.has(linkedId));
    $('evolution-row').hidden = !hasEvolution;
    const roots = hasEvolution ? [...new Set(evolutionRoots(linkedId))] : [];
    const tree = $('evolution');
    tree.replaceChildren(...roots.map(root => evolutionBranch(root, linkedId)));
    tree.classList.toggle('evolution-linear', roots.length === 1 && !tree.querySelector('.evolution-branches'));
    $('form-row').hidden = forms[mon.dex].length < 2;
    $('forms').replaceChildren(...forms[mon.dex].map(form => option(form.id, form.form || form.name)));
    $('forms').value = String(mon.id);
    $('base-total').textContent = mon.stats.reduce((sum, value) => sum + value, 0);
    $('base-stats').replaceChildren(...stats.map(([, label, color], index) => {
      const line = node('div', 'base-line');
      const bar = node('div', 'bar');
      bar.setAttribute('aria-hidden', 'true');
      const fill = node('i');
      fill.style.width = Math.min(100, mon.stats[index] / 180 * 100) + '%';
      fill.style.backgroundColor = color;
      bar.append(fill);
      line.append(node('span', '', label), node('b', '', mon.stats[index]), bar);
      rows[index].base.textContent = mon.stats[index];
      return line;
    }));
    calculate();
  }

  function showRoute() {
    if (!window.location.hash) history.replaceState(null, '', route(1));
    const id = Number(window.location.hash.match(/^#\/pokemon\/(\d+)$/)?.[1]);
    const mon = byId.get(id);
    $('route-notice').hidden = Boolean(mon);
    $('route-notice').textContent = mon ? '' : '图鉴编号或形态不存在，请搜索其他宝可梦。';
    search.value = '';
    closeResults();
    if (!mon) {
      current = undefined;
      $('workspace').hidden = true;
      document.title = '宝可梦能力值计算器';
      return;
    }
    renderProfile(mon);
  }

  function normalize(value) {
    return value.trim().toLowerCase().normalize('NFKC').replace(/[\s.·_'-]/g, '');
  }
  const searchNames = new Map(pokemon.map(mon => [
    mon.id, [mon.name, mon.zhHant, mon.en, mon.slug].filter(Boolean).map(normalize),
  ]));

  function findMatches() {
    const query = normalize(search.value);
    const number = query.match(/^#?(\d+)$/)?.[1];
    exactMatch = -1;
    if (!query) {
      results = pokemon;
    } else if (number) {
      const id = Number(number);
      results = forms[id] ?? (byId.has(id) ? [byId.get(id)] : []);
    } else {
      results = pokemon.filter(mon => searchNames.get(mon.id).some(name => name.includes(query)));
      exactMatch = results.findIndex(mon => searchNames.get(mon.id).includes(query));
    }
    selectMatch(-1);
    matches.replaceChildren(...results.map((mon, index) => {
      const choice = node('div', 'match');
      choice.id = 'match-' + index;
      choice.dataset.index = String(index);
      choice.setAttribute('role', 'option');
      choice.setAttribute('aria-selected', 'false');
      choice.append(node('span', '', dexNumber(mon.dex)), node('strong', '', mon.name), node('small', '', mon.en));
      return choice;
    }));
    $('search-empty').hidden = results.length > 0;
    toggleSearchMenu(true);
    searchMenu.scrollTop = 0;
  }

  function selectMatch(index) {
    if (activeMatch >= 0) matches.children[activeMatch]?.setAttribute('aria-selected', 'false');
    activeMatch = index;
    const choice = index >= 0 ? matches.children[index] : null;
    if (choice) {
      choice.setAttribute('aria-selected', 'true');
      search.setAttribute('aria-activedescendant', choice.id);
      choice.scrollIntoView({ block: 'nearest' });
    } else {
      search.removeAttribute('aria-activedescendant');
    }
  }

  function toggleSearchMenu(open) {
    searchMenu.hidden = !open;
    search.setAttribute('aria-expanded', String(open));
    searchToggle.setAttribute('aria-expanded', String(open));
    searchToggle.setAttribute('aria-label', open ? '收起宝可梦列表' : '展开宝可梦列表');
  }

  function closeResults() {
    selectMatch(-1);
    results = [];
    toggleSearchMenu(false);
  }

  function choose(index) {
    const mon = results[index];
    if (!mon) return;
    search.value = '';
    closeResults();
    if (window.location.hash !== route(mon.id)) window.location.hash = route(mon.id);
  }

  search.addEventListener('input', findMatches);
  search.addEventListener('focus', findMatches);
  search.addEventListener('click', () => { if (searchMenu.hidden) findMatches(); });
  search.addEventListener('blur', closeResults);
  searchToggle.addEventListener('mousedown', event => event.preventDefault());
  searchToggle.addEventListener('click', () => {
    if (!searchMenu.hidden) {
      closeResults();
      return;
    }
    search.focus();
    if (searchMenu.hidden) findMatches();
  });
  matches.addEventListener('mousedown', event => {
    if (event.target.closest('.match')) event.preventDefault();
  });
  matches.addEventListener('click', event => {
    const choice = event.target.closest('.match');
    if (choice) choose(Number(choice.dataset.index));
  });
  search.addEventListener('keydown', event => {
    if (event.isComposing) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeResults();
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (searchMenu.hidden) findMatches();
      if (!results.length) return;
      const offset = event.key === 'ArrowDown' ? 1 : -1;
      selectMatch(activeMatch === -1 && offset < 0 ? results.length - 1 : (activeMatch + offset + results.length) % results.length);
    }
    if (event.key === 'Enter' && results.length) {
      event.preventDefault();
      choose(activeMatch >= 0 ? activeMatch : Math.max(0, exactMatch));
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey && !event.target.closest('input,select,textarea,[contenteditable]')) {
      event.preventDefault();
      search.focus();
    }
  });
  window.addEventListener('hashchange', showRoute);
  showRoute();
})();
