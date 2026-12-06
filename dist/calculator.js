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
  const weathers = { none: '无天气', sun: '晴天', rain: '雨天', sand: '沙暴', snow: '雪天' };
  const weatherMessages = {
    sun: '火属性招式增强，水属性招式减弱。招式伤害另行结算。',
    rain: '水属性招式增强，火属性招式减弱。招式伤害另行结算。',
    sand: '特防加成适用于岩石属性宝可梦。',
    snow: '防御加成适用于冰属性宝可梦。',
  };
  const powerItems = {
    'power-weight': ['力量负重', 'HP'], 'power-bracer': ['力量护腕', '攻击'], 'power-belt': ['力量腰带', '防御'],
    'power-lens': ['力量镜', '特攻'], 'power-band': ['力量束带', '特防'], 'power-anklet': ['力量护踝', '速度'],
  };
  const choiceLock = '持有者通常只能使用首次选定的招式，换下再登场后可以重新选择。';
  const items = {
    none: { name: '无道具', description: '当前未携带道具。' },
    'choice-band': { name: '讲究头带', description: '攻击 ×1.5。' + choiceLock, mods: { atk: 1.5 } },
    'choice-specs': { name: '讲究眼镜', description: '特攻 ×1.5。' + choiceLock, mods: { spa: 1.5 } },
    'choice-scarf': { name: '讲究围巾', description: '速度 ×1.5。' + choiceLock, mods: { spe: 1.5 } },
    'assault-vest': { name: '突击背心', description: '特防 ×1.5。持有者无法主动选择变化招式。', mods: { spd: 1.5 } },
    eviolite: { name: '进化奇石', description: '能进化的宝可梦携带时，防御和特防都 ×1.5。', mods: { def: 1.5, spd: 1.5 }, fits: mon => mon.evolves, requirement: '可进化的宝可梦' },
    'light-ball': { name: '电气球', description: '皮卡丘携带时，攻击和特攻都 ×2。使用投掷命中时可令目标麻痹。在支持该机制的作品中，亲代皮卡丘或雷丘携带它生蛋，孵出的皮丘会学会伏特攻击。', mods: { atk: 2, spa: 2 }, fits: mon => mon.dex === 25, requirement: '皮卡丘' },
    'iron-ball': { name: '黑色铁球', description: '速度减半，并使飞行属性或飘浮等处于空中的持有者接触地面，可被地面属性招式命中。作为投掷道具时，招式威力为 130。', mods: { spe: 0.5 } },
    ...Object.fromEntries(Object.entries(powerItems).map(([id, [name, stat]]) => [id, {
      name, description: '携带时速度减半。通过击倒宝可梦获得努力值时，' + stat + '额外获得 8 点努力值。生蛋时可让后代继承持有亲代的' + stat + '个体值。',
      mods: { spe: 0.5 },
    }])),
    'toxic-orb': { name: '剧毒宝珠', description: '回合结束时，令尚无主要异常且可中毒的持有者陷入剧毒。使用投掷命中时也可令目标陷入剧毒。', orb: 'toxic' },
    'flame-orb': { name: '火焰宝珠', description: '回合结束时，令尚无主要异常且可被灼伤的持有者陷入灼伤。使用投掷命中时也可令目标灼伤。', orb: 'burn' },
    'macho-brace': { name: '强制锻炼器', description: '速度减半，战斗中获得的努力值翻倍。', mods: { spe: 0.5 }, legacy: true },
    'thick-club': { name: '粗骨头', description: '卡拉卡拉或嘎啦嘎啦携带时，攻击 ×2。', mods: { atk: 2 }, fits: mon => [104, 105].includes(mon.dex), requirement: '卡拉卡拉或嘎啦嘎啦', legacy: true },
    'deep-sea-tooth': { name: '深海之牙', description: '珍珠贝携带时，特攻 ×2。在支持该进化的作品中，携带它进行连接交换会进化为猎斑鱼。', mods: { spa: 2 }, fits: mon => mon.dex === 366, requirement: '珍珠贝', legacy: true },
    'deep-sea-scale': { name: '深海鳞片', description: '珍珠贝携带时，特防 ×2。在支持该进化的作品中，携带它进行连接交换会进化为樱花鱼。', mods: { spd: 2 }, fits: mon => mon.dex === 366, requirement: '珍珠贝', legacy: true },
    'quick-powder': { name: '速度粉', description: '未变身的百变怪携带时，速度 ×2。变身后效果消失。', mods: { spe: 2 }, fits: mon => mon.dex === 132, requirement: '未变身的百变怪', legacy: true },
    'metal-powder': { name: '金属粉', description: '未变身的百变怪携带时，防御 ×2。变身后效果消失。', mods: { def: 2 }, fits: mon => mon.dex === 132, requirement: '未变身的百变怪', legacy: true },
  };
  const abilityEffects = {
    guts: { mods: { atk: 1.5 }, status: true },
    'quick-feet': { mods: { spe: 1.5 }, status: true },
    'marvel-scale': { mods: { def: 1.5 }, status: true },
    'huge-power': { mods: { atk: 2 } },
    'pure-power': { mods: { atk: 2 } },
    hustle: { mods: { atk: 1.5 }, description: '物理招式的命中率也会降低。' },
    'gorilla-tactics': { mods: { atk: 1.5 } },
    'swift-swim': { weather: 'rain', mods: { spe: 2 } },
    chlorophyll: { weather: 'sun', mods: { spe: 2 } },
    'sand-rush': { weather: 'sand', mods: { spe: 2 } },
    'slush-rush': { weather: 'snow', mods: { spe: 2 } },
    'solar-power': { weather: 'sun', mods: { spa: 1.5 }, description: '太阳之力在晴天回合结束时还会扣除部分 HP。' },
    'orichalcum-pulse': { weather: 'sun', mods: { atk: 4 / 3 } },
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

  function orbImmunity(mon, ability, status, weather) {
    if (ability === 'comatose' || ability === 'purifying-salt') return '特性免疫异常状态';
    if (weather === 'sun' && ability === 'leaf-guard') return '晴天的「叶子防守」防止异常状态';
    if (status === 'toxic' && (mon.types.includes(4) || mon.types.includes(9))) return '毒属性或钢属性免疫剧毒宝珠';
    if (status === 'toxic' && ability === 'immunity') return '「免疫」特性防止中毒';
    if (status === 'burn' && mon.types.includes(10)) return '火属性免疫灼伤';
    if (status === 'burn' && ['water-veil', 'water-bubble', 'thermal-exchange'].includes(ability)) return '特性防止灼伤';
    return '';
  }

  function calculateBattle(mon, values, ability, itemId, selectedStatus, selectedWeather = 'none') {
    const item = items[itemId];
    const abilityName = mon.abilities.find(([id]) => id === ability)?.[1] ?? ability;
    const notes = [];
    const modifiers = {};
    const sources = {};
    const suppressesWeather = ['cloud-nine', 'air-lock'].includes(ability);
    const weather = suppressesWeather ? 'none' : selectedWeather;
    const defenseStat = weather === 'sand' && mon.types.includes(6) ? 'spd'
      : weather === 'snow' && mon.types.includes(15) ? 'def' : '';
    let status = selectedStatus;
    let orbActivated = false;

    function apply(name, changes, source = name) {
      const effects = Object.entries(changes).map(([key, value]) => {
        // The game chains modifiers in increments of 1/4096.
        modifiers[key] = Math.round((modifiers[key] ?? 4096) * Math.round(value * 4096) / 4096);
        (sources[key] ??= []).push(source);
        return statNames[key] + (value === 4 / 3 ? ' 约 ×1.33' : ' ×' + value);
      });
      notes.push(name + ' · ' + effects.join('、'));
    }

    if (selectedWeather !== 'none' && suppressesWeather) {
      notes.push(abilityName + ' · ' + weathers[selectedWeather] + '的效果被抑制。');
    } else if (defenseStat) {
      const source = weathers[weather] + (weather === 'sand' ? '（岩石属性）' : '（冰属性）');
      sources[defenseStat] = [source];
      notes.push(source + ' · ' + statNames[defenseStat] + ' ×1.5');
    } else if (weather !== 'none') {
      notes.push(weathers[weather] + ' · ' + weatherMessages[weather]);
    }

    if (item.orb) {
      if (status !== 'none') {
        notes.push(item.name + ' · 已有' + statuses[status] + '，保留当前异常。');
      } else {
        const immunity = orbImmunity(mon, ability, item.orb, weather);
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
    if (effect && (!effect.status || status !== 'none') && (!effect.weather || effect.weather === weather)) {
      const source = effect.weather ? weathers[weather] + '触发' + abilityName
        : orbActivated && effect.status ? item.name + '触发' + abilityName : abilityName;
      apply(effect.weather ? source : abilityName, effect.mods, source);
      if (effect.description) notes.push(effect.description);
    }
    if (ability === 'protosynthesis' && weather === 'sun') {
      let best = 1;
      for (let index = 2; index < stats.length; index++) {
        if (values[index] > values[best]) best = index;
      }
      const [key] = stats[best];
      apply(weathers[weather] + '触发' + abilityName, { [key]: key === 'spe' ? 1.5 : 1.3 });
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
      const base = key === defenseStat ? Math.ceil(values[index] * 1.5 - 0.5) : values[index];
      const value = base * (modifiers[key] ?? 4096) / 4096;
      // Battle modifiers round to nearest, with halves rounded down.
      const rounded = Math.ceil(value - 0.5);
      return key === 'spe' && paralysisPenalty ? Math.floor(rounded / 2) : rounded;
    });
    return { adjusted, status, notes, sources };
  }

  return { stats, natures, statuses, weathers, items, calculateStats, calculateBattle };
})();
