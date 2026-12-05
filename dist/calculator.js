globalThis.StatCalculator = (() => {
  const stats = [
    ['hp', 'HP', '#80cf96'], ['atk', '攻击', '#f0a07e'], ['def', '防御', '#efc77a'],
    ['spa', '特攻', '#95b6ec'], ['spd', '特防', '#92c9b2'], ['spe', '速度', '#d3a3df'],
  ];
  const natures = [
    ['勤奋'], ['怕寂寞', 'atk', 'def'], ['勇敢', 'atk', 'spe'], ['固执', 'atk', 'spa'], ['顽皮', 'atk', 'spd'],
    ['大胆', 'def', 'atk'], ['坦率'], ['悠闲', 'def', 'spe'], ['淘气', 'def', 'spa'], ['乐天', 'def', 'spd'],
    ['胆小', 'spe', 'atk'], ['急躁', 'spe', 'def'], ['认真'], ['爽朗', 'spe', 'spa'], ['天真', 'spe', 'spd'],
    ['内敛', 'spa', 'atk'], ['慢吞吞', 'spa', 'def'], ['冷静', 'spa', 'spe'], ['害羞'], ['马虎', 'spa', 'spd'],
    ['温和', 'spd', 'atk'], ['温顺', 'spd', 'def'], ['自大', 'spd', 'spe'], ['慎重', 'spd', 'spa'], ['浮躁'],
  ];
  const statuses = {
    none: '无异常', poison: '中毒', toxic: '剧毒', burn: '灼伤', paralysis: '麻痹', sleep: '睡眠', freeze: '冰冻',
  };
  const powerItems = {
    'power-weight': '力量负重', 'power-bracer': '力量护腕', 'power-belt': '力量腰带',
    'power-lens': '力量镜', 'power-band': '力量束带', 'power-anklet': '力量护踝',
  };
  const items = {
    none: { name: '无道具' },
    'choice-band': { name: '讲究头带', mods: { atk: 1.5 } },
    'choice-specs': { name: '讲究眼镜', mods: { spa: 1.5 } },
    'choice-scarf': { name: '讲究围巾', mods: { spe: 1.5 } },
    'assault-vest': { name: '突击背心', mods: { spd: 1.5 } },
    eviolite: { name: '进化奇石', mods: { def: 1.5, spd: 1.5 }, fits: mon => mon.evolves, requirement: '可进化的宝可梦' },
    'light-ball': { name: '电气球', mods: { atk: 2, spa: 2 }, fits: mon => mon.dex === 25, requirement: '皮卡丘' },
    'iron-ball': { name: '黑色铁球', mods: { spe: 0.5 } },
    ...Object.fromEntries(Object.entries(powerItems).map(([id, name]) => [id, { name, mods: { spe: 0.5 } }])),
    'toxic-orb': { name: '剧毒宝珠', orb: 'toxic' },
    'flame-orb': { name: '火焰宝珠', orb: 'burn' },
    'macho-brace': { name: '强制锻炼器', mods: { spe: 0.5 }, legacy: true },
    'thick-club': { name: '粗骨头', mods: { atk: 2 }, fits: mon => [104, 105].includes(mon.dex), requirement: '卡拉卡拉或嘎啦嘎啦', legacy: true },
    'deep-sea-tooth': { name: '深海之牙', mods: { spa: 2 }, fits: mon => mon.dex === 366, requirement: '珍珠贝', legacy: true },
    'deep-sea-scale': { name: '深海鳞片', mods: { spd: 2 }, fits: mon => mon.dex === 366, requirement: '珍珠贝', legacy: true },
    'quick-powder': { name: '速度粉', mods: { spe: 2 }, fits: mon => mon.dex === 132, requirement: '未变身的百变怪', legacy: true },
    'metal-powder': { name: '金属粉', mods: { def: 2 }, fits: mon => mon.dex === 132, requirement: '未变身的百变怪', legacy: true },
  };
  const abilityEffects = {
    guts: { mods: { atk: 1.5 }, status: true },
    'quick-feet': { mods: { spe: 1.5 }, status: true },
    'marvel-scale': { mods: { def: 1.5 }, status: true },
    'huge-power': { mods: { atk: 2 } },
    'pure-power': { mods: { atk: 2 } },
    hustle: { mods: { atk: 1.5 }, description: '物理招式的命中率也会降低。' },
    'gorilla-tactics': { mods: { atk: 1.5 } },
  };
  const statNames = Object.fromEntries(stats.map(([key, name]) => [key, name]));

  function calculateStats(base, ivs, evs, level, nature) {
    const [, raises, lowers] = nature;
    return stats.map(([key], index) => {
      const scaled = Math.floor((2 * base[index] + ivs[index] + Math.floor(evs[index] / 4)) * level / 100);
      if (key === 'hp') return base[index] === 1 ? 1 : scaled + level + 10;
      const percent = key === raises ? 110 : key === lowers ? 90 : 100;
      return Math.floor((scaled + 5) * percent / 100);
    });
  }

  function orbImmunity(mon, ability, status) {
    if (ability === 'comatose' || ability === 'purifying-salt') return '特性免疫异常状态';
    if (status === 'toxic' && (mon.types.includes(4) || mon.types.includes(9))) return '毒属性或钢属性免疫剧毒宝珠';
    if (status === 'toxic' && ability === 'immunity') return '「免疫」特性防止中毒';
    if (status === 'burn' && mon.types.includes(10)) return '火属性免疫灼伤';
    if (status === 'burn' && ['water-veil', 'water-bubble', 'thermal-exchange'].includes(ability)) return '特性防止灼伤';
    return '';
  }

  function calculateBattle(mon, values, ability, itemId, selectedStatus) {
    const item = items[itemId];
    const abilityName = mon.abilities.find(([id]) => id === ability)?.[1] ?? ability;
    const notes = [];
    const modifiers = {};
    const sources = {};
    let status = selectedStatus;
    let orbActivated = false;

    function apply(name, changes, source = name) {
      const effects = Object.entries(changes).map(([key, value]) => {
        modifiers[key] = (modifiers[key] ?? 1) * value;
        (sources[key] ??= []).push(source);
        return statNames[key] + ' ×' + value;
      });
      notes.push(name + ' · ' + effects.join('、'));
    }

    if (item.orb) {
      if (status !== 'none') {
        notes.push(item.name + ' · 已有' + statuses[status] + '，保留当前异常。');
      } else {
        const immunity = orbImmunity(mon, ability, item.orb);
        if (immunity) {
          notes.push(item.name + ' · ' + immunity + '。');
        } else {
          status = item.orb;
          orbActivated = true;
          notes.push(item.name + ' · 按回合结束后进入' + statuses[status] + '计算。');
        }
      }
    }
    if (item.mods) {
      if (!item.fits || item.fits(mon)) {
        apply(item.name, item.mods);
      } else {
        notes.push(item.name + ' · 仅对' + item.requirement + '生效。');
      }
    }
    const effect = abilityEffects[ability];
    if (effect && (!effect.status || status !== 'none')) {
      const source = orbActivated && effect.status ? item.name + '触发' + abilityName : abilityName;
      apply(abilityName, effect.mods, source);
      if (effect.description) notes.push(effect.description);
    }
    const paralysisPenalty = status === 'paralysis' && ability !== 'quick-feet';
    if (status === 'paralysis') {
      notes.push(paralysisPenalty ? '麻痹 · 结算速度修正后再减半。' : '飞毛腿 · 忽略麻痹的速度下降。');
      if (paralysisPenalty) (sources.spe ??= []).push(statuses.paralysis);
    }
    if (status === 'burn') {
      notes.push(ability === 'guts' ? '毅力 · 免除灼伤对物理伤害的减半效果。' : '灼伤 · 通常使物理伤害减半，攻击数值保持原值。');
    }
    if (['poison', 'toxic'].includes(status) && ability === 'toxic-boost') {
      notes.push('中毒激升 · 物理招式威力提高，攻击数值保持原值。');
    }
    if (status === 'burn' && ability === 'flare-boost') {
      notes.push('受热激升 · 特殊招式威力提高，特攻数值保持原值。');
    }
    if (!notes.length) notes.push(status === 'none' ? '当前配置没有触发能力值修正。' : statuses[status] + ' · 当前配置没有触发能力值修正。');

    const adjusted = stats.map(([key], index) => {
      const value = values[index] * (modifiers[key] ?? 1);
      // Battle modifiers round to nearest, with halves rounded down.
      const rounded = Math.ceil(value - 0.5);
      return key === 'spe' && paralysisPenalty ? Math.floor(rounded / 2) : rounded;
    });
    return { adjusted, status, notes, sources };
  }

  return { stats, natures, statuses, items, calculateStats, calculateBattle };
})();
