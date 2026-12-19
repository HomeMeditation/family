// «Чого не їмо» на телефоні: що обрала родина і чи є це у страві з бази (склад у базі англійський).
import * as S from './store.js';
import { same, words } from './search.js';
import { tr } from './i18n.js';
import { cleanAvoid } from '../server/avoid.js';

export const KINDS = [['meat', tr('Мʼясо й птиця')], ['beef', tr('Яловичина')], ['pork', tr('Свинина')], ['poultry', tr('Птиця')], ['fish', tr('Риба й морепродукти')], ['eggs', tr('Яйця')], ['dairy', tr('Молочне')], ['nuts', tr('Горіхи')]];
export const get = () => cleanAvoid(S.get('home')?.avoid);
export const set = x => S.patch('home', { avoid: cleanAvoid(x) });
export const summary = () => { const { codes, other } = get(); return [...KINDS.filter(([c]) => codes.includes(c)).map(k => k[1]), other].filter(Boolean).join(', '); };

// [що шукаємо, схоже, яке не рахуємо]. Желатин буває і яловичий, і свинячий, ковбаса буває з будь-чого
const RE = {
  meat: [/chicken|beef|pork|lamb|mutton|veal|goat|bacon|\bham\b|jam[oó]n|prosciutto|pancetta|chorizo|salami|sausage|kabanos|steak|turkey|duck|goose|oxtail|kidney|liver|black pudding|brisket|minced? meat|mincemeat|doner|shredded meat|trotter|lard|suet|gelatin/i, /kidney beans?|goat'?s'? cheese|beef tomato(es)?|duck sauce/gi],
  beef: [/beef|veal|steak|oxtail|brisket|minced? meat|mincemeat|doner|shredded meat|suet|gelatin|sausage/i, /beef tomato(es)?|pork shoulder steaks?/gi],
  pork: [/pork|bacon|\bham\b|jam[oó]n|prosciutto|pancetta|chorizo|salami|sausage|kabanos|black pudding|minced? meat|shredded meat|trotter|lard|gelatin/i, /turkey ham/gi],
  poultry: [/chicken|turkey|duck|goose|poultry/i, /duck sauce/gi],
  fish: [/fish|salmon|tuna|prawn|shrimp|squid|calamar|\bcod\b|haddock|herring|mackerel|trout|sardine|pilchard|anchov|clam|mussel|oyster|crab|conch|seafood|barramundi|\bhake\b|sea bass/i, /oyster mushrooms?/gi],
  eggs: [/\beggs?\b|mayonnaise|meringue|omelett?e|custard/i, /egg ?plants?|flax eggs?/gi],
  dairy: [/milk|butter|chees|cream|crème|yogh?urt|ghee|custard|paneer|parmes|parmig|mozz?arella|feta|ricotta|cheddar|mascarpone|gruy[eè]re|\bbrie\b|stilton|quark|pecorino|queso|dulce de leche/i, /(coconut|almond|soya?) (milk|cream)|(peanut|vegan|almond) butter|butter beans?|butternut|cream of tartar|creamed corn/gi],
  nuts: [/\bnuts?\b|almond|walnut|pecan|cashew|hazel?n[eu]ts?|peanut|pistachio|chestnut|praline|marzipan|frangipan/i, /water chestnuts?|chestnut mushrooms?|grape nut/gi],
};
const CATS = { meat: ['Chicken', 'Beef', 'Pork', 'Lamb', 'Goat'], beef: ['Beef'], pork: ['Pork'], poultry: ['Chicken'], fish: ['Seafood'] };
export const has = (d, kind) => { const [re, not] = RE[kind]; return !!CATS[kind]?.includes(d.cat) || [d.en, ...d.has].some(x => re.test(x.replace(not, ''))); };
// Власні слова родини («гриби, кінза») звіряємо з кожним продуктом обома мовами
export const bans = ({ codes, other }, d) => codes.some(c => has(d, c)) || other.split(/[,;]+/).map(words).some(w => w.length > 0 && [d.t, ...d.ings].some(i => w.every(a => i.some(b => same(a, b)))));
