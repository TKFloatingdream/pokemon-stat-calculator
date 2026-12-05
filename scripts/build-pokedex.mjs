import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const folder = process.argv[2];
if (!folder) throw new Error('Pass the directory containing the PokeAPI CSV files.');

function readCsv(name) {
  const source = readFileSync(join(folder, name + '.csv'), 'utf8').trimEnd();
  const rows = [];
  let fields = [];
  for (const [token, quoted, plain, separator] of source.matchAll(/(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r?\n|$)/g)) {
    if (!token) break;
    fields.push(quoted === undefined ? plain : quoted.replaceAll('""', '"'));
    if (separator !== ',') {
      rows.push(fields);
      fields = [];
    }
  }
  if (fields.length) rows.push(fields);
  const headers = rows.shift();
  return rows.map(fields => Object.fromEntries(headers.map((header, index) => [header, fields[index] ?? ''])));
}

function by(rows, key) {
  return Object.groupBy(rows, row => row[key]);
}

function localized(rows = [], field, languageIds = ['12', '4', '9']) {
  for (const languageId of languageIds) {
    const value = rows.find(row => row.local_language_id === languageId)?.[field];
    if (value) return value;
  }
  return '';
}

const species = readCsv('pokemon_species').filter(row => Number(row.id) <= 1025);
const speciesById = Object.fromEntries(species.map(row => [row.id, row]));
const speciesNames = by(readCsv('pokemon_species_names'), 'pokemon_species_id');
const children = by(species, 'evolves_from_species_id');
const stats = by(readCsv('pokemon_stats'), 'pokemon_id');
const types = by(readCsv('pokemon_types'), 'pokemon_id');
const formRows = readCsv('pokemon_forms');
const forms = by(formRows, 'pokemon_id');
const formNames = by(readCsv('pokemon_form_names'), 'pokemon_form_id');
const abilitySlots = by(readCsv('pokemon_abilities'), 'pokemon_id');
const abilityNames = by(readCsv('ability_names'), 'ability_id');
const abilities = Object.fromEntries(readCsv('abilities').map(row => [
  row.id, [row.identifier, localized(abilityNames[row.id], 'name') || row.identifier]
]));
const versionOrder = Object.fromEntries(readCsv('version_groups').filter(row => Number(row.order) <= 29)
  .map(row => [row.id, Number(row.order)]));
const flavorText = by(readCsv('ability_flavor_text').map(row => ({ ...row, local_language_id: row.language_id }))
  .sort((a, b) => (versionOrder[b.version_group_id] ?? 0) - (versionOrder[a.version_group_id] ?? 0)), 'ability_id');
// Translations for entries that do not yet have Chinese text in the source.
const descriptionTranslations = {
  'mega-sol': '使用招式时，视为处于日照非常强烈的天气，即使场上没有这种天气。',
  dragonize: '将自己的一般属性招式变为龙属性，并使这些招式的威力提高20%。',
  'aura-guard': '受到接触类招式攻击时，伤害减半。招式受到远隔特性影响时，伤害照常结算。',
  'piercing-drill': '使用接触类招式时，可以命中处于守住等防护状态的目标，造成原伤害的四分之一。其他效果照常结算。',
  eelevate: '浮在空中，免疫地面属性招式、撒菱、毒菱和黏黏网。用攻击击倒目标后，最高的一项能力提升一级。',
  'fire-mane': '自己的火属性招式威力提高50%。',
  'spicy-spray': '受到招式伤害时，使攻击者陷入灼伤。',
  'special-order': '出场时，特攻提升一级。',
};
const abilityDescriptions = Object.fromEntries(Object.entries(abilities).flatMap(([id, [slug]]) => {
  const description = localized(flavorText[id], 'flavor_text', ['12', '4']).replace(/\s+/g, '').trim()
    || descriptionTranslations[slug]
    || localized(flavorText[id], 'flavor_text', ['9']).replace(/\s+/g, ' ').trim();
  return description ? [[slug, description]] : [];
}));
const gigantamaxStyles = {
  'toxtricity-amped-gmax': '高调的样子',
  'toxtricity-low-key-gmax': '低调的样子',
  'urshifu-single-strike-gmax': '一击流',
  'urshifu-rapid-strike-gmax': '连击流',
};

function canEvolve(mon, form) {
  // Some forms evolve independently of their default variety.
  if (mon.identifier === 'basculin-white-striped') return true;
  if (mon.species_id === '550' || mon.identifier === 'floette-eternal') return false;
  if (form?.is_mega === '1' || form?.is_battle_only === '1') return false;
  if (mon.identifier.startsWith('pikachu-') || mon.identifier === 'eevee-starter') return false;
  return Boolean(children[mon.species_id]?.length);
}

const pokemon = readCsv('pokemon').flatMap(mon => {
  const info = speciesById[mon.species_id];
  const statRows = stats[mon.id];
  const typeRows = types[mon.id];
  if (!info || statRows?.length !== 6 || !typeRows?.length || typeRows.some(row => Number(row.type_id) > 18)) return [];
  const english = localized(speciesNames[info.id], 'name', ['9']) || info.identifier;
  const chinese = localized(speciesNames[info.id], 'name') || english;
  const traditional = localized(speciesNames[info.id], 'name', ['4']);
  const form = forms[mon.id]?.find(row => row.is_default === '1');
  const names = formNames[form?.id];
  const gigantamax = form?.form_identifier.endsWith('gmax');
  const style = gigantamaxStyles[mon.identifier];
  const formLabel = gigantamax ? (style ? '超极巨化（' + style + '）' : '超极巨化')
    : localized(names, 'form_name') || form?.form_identifier || '';
  const chineseFullName = localized(names, 'pokemon_name', ['12', '4']);
  const englishFullName = localized(names, 'pokemon_name', ['9']);
  return [{
    id: Number(mon.id),
    dex: Number(mon.species_id),
    slug: mon.identifier,
    name: mon.is_default === '1' ? chinese : (gigantamax ? '' : chineseFullName) || chinese + ' · ' + (formLabel || mon.identifier),
    en: mon.is_default === '1' ? english : englishFullName || mon.identifier,
    zhHant: traditional,
    h: Number(mon.height),
    w: Number(mon.weight),
    stats: statRows.sort((a, b) => a.stat_id - b.stat_id).map(row => Number(row.base_stat)),
    types: typeRows.sort((a, b) => a.slot - b.slot).map(row => Number(row.type_id)),
    abilities: (abilitySlots[mon.id] ?? []).sort((a, b) => a.slot - b.slot)
      .filter(row => abilities[row.ability_id])
      .map(row => [...abilities[row.ability_id], row.is_hidden === '1']),
    prev: Number(info.evolves_from_species_id) || null,
    next: (children[info.id] ?? []).map(row => Number(row.id)),
    evolves: canEvolve(mon, form),
    default: mon.is_default === '1',
    form: formLabel,
  }];
});

pokemon.sort((a, b) => a.dex - b.dex || Number(b.default) - Number(a.default) || a.id - b.id);

const varieties = new Set(pokemon.map(mon => mon.id));
const defaults = Object.fromEntries(pokemon.filter(mon => mon.default).map(mon => [mon.dex, mon.id]));
const formVariety = Object.fromEntries(formRows.map(row => [row.id, Number(row.pokemon_id)]));
const evolutions = {};
const coveredSpecies = new Set();

for (const rule of readCsv('pokemon_evolution')) {
  const parentSpecies = speciesById[rule.evolved_species_id]?.evolves_from_species_id;
  if (!parentSpecies) continue;
  const parent = rule.required_pokemon_form_id ? formVariety[rule.required_pokemon_form_id] : defaults[parentSpecies];
  const child = rule.evolved_pokemon_form_id ? formVariety[rule.evolved_pokemon_form_id] : defaults[rule.evolved_species_id];
  if (!varieties.has(parent) || !varieties.has(child)) continue;
  (evolutions[parent] ??= new Set()).add(child);
  coveredSpecies.add(rule.evolved_species_id);
}
for (const child of species) {
  const parent = defaults[child.evolves_from_species_id];
  if (parent && defaults[child.id] && !coveredSpecies.has(child.id)) {
    (evolutions[parent] ??= new Set()).add(defaults[child.id]);
  }
}

writeFileSync(new URL('../dist/pokedex.js', import.meta.url),
  '// Generated from the PokeAPI CSV dataset by scripts/build-pokedex.mjs.\n' +
  'globalThis.POKEDEX = [\n' + pokemon.map(mon => '  ' + JSON.stringify(mon)).join(',\n') + '\n];\n' +
  'globalThis.ABILITY_DESCRIPTIONS = ' + JSON.stringify(abilityDescriptions, null, 2) + ';\n' +
  'globalThis.POKEMON_EVOLUTIONS = ' + JSON.stringify(Object.fromEntries(Object.entries(evolutions)
    .map(([parent, next]) => [parent, [...next].sort((a, b) => a - b)]))) + ';\n');
console.log(pokemon.filter(mon => mon.default).length + ' species, ' + pokemon.length + ' entries');
