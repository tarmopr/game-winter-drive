// Compares the documents with the code: finds, captions, Muri's list, cars, houses, modules and links.
import fs from 'node:fs';
import path from 'node:path';
import { GAME } from './browser.mjs';

const read = (file) => fs.readFileSync(path.join(GAME, file), 'utf8');
const { PICTURES } = await import(path.join(GAME, 'js/albumPages.js'));

const report = (what, missing) => console.log(missing.length ? `DOCS BAD ${what} lacks: ${missing.join(', ')}` : `DOCS ok ${what}`);
const valuesOf = (source, key) => [...source.matchAll(new RegExp(`\\b${key}: (?:'([^']+)'|"([^"]+)")`, 'g'))].map(([, single, double]) => single ?? double);

const accomplishments = read('docs/ACCOMPLISHMENTS.md');
const pictures = [...PICTURES];
report('pictures', pictures.filter(([find, { caption: [estonian, english] }]) => !accomplishments.includes(`| \`${find}\` | ${estonian}<br>${english} |`)).map(([find]) => find));

const tasks = read('js/todo.js').match(/const TASKS = \[(.*?)\n\];/s)[1];
report('list', valuesOf(tasks, 'clue').filter((clue) => !accomplishments.includes(`| ${clue} |`)));

const carFiles = fs.readdirSync(path.join(GAME, 'js')).filter((file) => /^car[A-Z]/.test(file));
const inCars = (key) => carFiles.flatMap((file) => [...read(`js/${file}`).matchAll(new RegExp(`^  ${key}: '(.+)',$`, 'gm'))].map(([, value]) => value));
const cars = inCars('id');
const carNames = inCars('name');
report('cars', cars.length ? cars.filter((id) => !accomplishments.includes(`| \`${id}\` |`)) : ['every car']);

const village = read('docs/VILLAGE.md');
const { houses } = await import(path.join(GAME, 'js/layout.js'));
report('village', [
  ...houses.filter(({ id, person }) => !village.includes(`| \`${id}\` |`) || !village.includes(`**${person}`)).map(({ id }) => id),
  ...pictures.filter(([find]) => !village.includes(`\`${find}\``)).map(([find]) => find),
  ...carNames.filter((name) => !village.includes(`| **${name}** |`)),
]);

const architecture = read('docs/ARCHITECTURE.md');
const modules = fs.readdirSync(path.join(GAME, 'js')).map((file) => path.basename(file, '.js'));
report('modules', modules.filter((module) => !architecture.includes(`\`${module}\``)));

const documents = ['README.md', 'AGENTS.md', ...fs.readdirSync(path.join(GAME, 'docs')).map((file) => `docs/${file}`)];
const links = documents.flatMap((file) => [...read(file).matchAll(/\]\((?!https?:)([^)#]+)[^)]*\)/g)].map(([, target]) => path.join(path.dirname(file), target)));
report('links', links.filter((target) => !fs.existsSync(path.join(GAME, target))));
