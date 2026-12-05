globalThis.installItemPicker = (select, items) => {
  const control = document.getElementById('item-control');
  const toggle = document.getElementById('item-toggle');
  const menu = document.getElementById('item-menu');
  const options = document.getElementById('item-options');
  const selectedIcon = document.getElementById('item-image');
  const selectedName = document.getElementById('item-name');
  const tooltip = document.getElementById('item-tooltip');
  const previewName = document.getElementById('item-preview-name');
  const previewEffect = document.getElementById('item-preview-effect');
  const buttons = new Map();

  function setIcon(image, id) {
    image.hidden = id === 'none';
    if (id === 'none') image.removeAttribute('src');
    else image.src = './items/' + id + '.png';
  }

  function preview(id) {
    previewName.textContent = items[id].name;
    previewEffect.textContent = items[id].description;
    buttons.forEach((button, itemId) => button.classList.toggle('previewed', itemId === id));
  }

  function refresh() {
    const id = select.value;
    setIcon(selectedIcon, id);
    selectedName.textContent = items[id].name;
    tooltip.textContent = items[id].description;
    tooltip.hidden = id === 'none';
    buttons.forEach((button, itemId) => button.setAttribute('aria-pressed', String(itemId === id)));
    preview(id);
  }

  function positionMenu() {
    const bounds = control.getBoundingClientRect();
    const below = window.innerHeight - bounds.bottom;
    menu.classList.toggle('opens-up', below < menu.offsetHeight + 6 && bounds.top > below);
  }

  function showMenu(open) {
    toggle.setAttribute('aria-expanded', String(open));
    menu.hidden = !open;
    if (open) {
      preview(select.value);
      positionMenu();
      options.scrollTop = buttons.get(select.value).offsetTop - 4;
    }
  }

  let legacyHeadingAdded = false;
  for (const [id, item] of Object.entries(items)) {
    select.add(new Option(item.name, id));
    if (item.legacy && !legacyHeadingAdded) {
      const heading = document.createElement('div');
      heading.className = 'item-group-label';
      heading.textContent = '往作道具';
      options.append(heading);
      legacyHeadingAdded = true;
    }
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'item-option';
    button.setAttribute('aria-describedby', 'item-preview-effect');
    const image = document.createElement('img');
    image.className = 'item-icon';
    image.width = 26;
    image.height = 26;
    image.alt = '';
    setIcon(image, id);
    button.append(image, item.name);
    button.addEventListener('pointerenter', () => preview(id));
    button.addEventListener('focus', () => preview(id));
    button.addEventListener('click', () => {
      select.value = id;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      showMenu(false);
      toggle.focus();
    });
    options.append(button);
    buttons.set(id, button);
  }

  select.addEventListener('change', refresh);
  toggle.addEventListener('click', () => showMenu(menu.hidden));
  control.addEventListener('focusout', event => {
    if (!control.contains(event.relatedTarget)) showMenu(false);
  });
  document.addEventListener('click', event => {
    if (!control.contains(event.target)) showMenu(false);
  });
  window.addEventListener('resize', () => {
    if (!menu.hidden) positionMenu();
  });
  control.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !menu.hidden) {
      event.preventDefault();
      showMenu(false);
      toggle.focus();
      return;
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    if (menu.hidden) {
      if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
      event.preventDefault();
      showMenu(true);
      buttons.get(select.value)?.focus();
      return;
    }
    event.preventDefault();
    const choices = [...buttons.values()];
    const active = choices.indexOf(document.activeElement);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? choices.length - 1
      : active < 0 ? choices.indexOf(buttons.get(select.value))
      : Math.max(0, Math.min(choices.length - 1, active + (event.key === 'ArrowDown' ? 1 : -1)));
    choices[next]?.focus();
  });
  refresh();
  return refresh;
};
