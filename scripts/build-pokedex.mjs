import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const folder = process.argv[2];
if (!folder) throw new Error('Pass the directory containing the PokeAPI CSV files.');

function readCsv(name) {
  const source = readFileSync(join(folder, name + '.csv'), 'utf8').trimEnd();
  const rows = source.split(/\r?\n/).map(line =>
    Array.from(line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,"]*))/g), ([, quoted, plain]) =>
      quoted === undefined ? plain : quoted.replaceAll('""', '"')
    )
  );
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
const forms = by(readCsv('pokemon_forms'), 'pokemon_id');
const formNames = by(readCsv('pokemon_form_names'), 'pokemon_form_id');
const abilitySlots = by(readCsv('pokemon_abilities'), 'pokemon_id');
const abilityNames = by(readCsv('ability_names'), 'ability_id');
const abilities = Object.fromEntries(readCsv('abilities').map(row => [
  row.id, [row.identifier, localized(abilityNames[row.id], 'name') || row.identifier]
]));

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
  const formLabel = localized(names, 'form_name') || form?.form_identifier || '';
  const chineseFullName = localized(names, 'pokemon_name', ['12', '4']);
  const englishFullName = localized(names, 'pokemon_name', ['9']);
  return [{
    id: Number(mon.id),
    dex: Number(mon.species_id),
    slug: mon.identifier,
    name: mon.is_default === '1' ? chinese : chineseFullName || chinese + ' · ' + (formLabel || mon.identifier),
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
writeFileSync(new URL('../dist/pokedex.js', import.meta.url),
  '// Generated from the PokeAPI CSV dataset by scripts/build-pokedex.mjs.\n' +
  'globalThis.POKEDEX = [\n' + pokemon.map(mon => '  ' + JSON.stringify(mon)).join(',\n') + '\n];\n');
console.log(pokemon.filter(mon => mon.default).length + ' species, ' + pokemon.length + ' entries');
