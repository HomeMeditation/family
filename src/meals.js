// Відкрита база рецептів TheMealDB. Вона англомовна, тому пошук і продукти перекладає невеликий словник.
const API = 'https://www.themealdb.com/api/json/v1/1/';
const call = async p => { const r = await fetch(API + p); if (!r.ok) throw new Error(r.status); return (await r.json()).meals || []; };

export const CATS = [['Chicken', 'Курка'], ['Beef', 'Яловичина'], ['Pork', 'Свинина'], ['Seafood', 'Риба'], ['Pasta', 'Паста'], ['Vegetarian', 'Без мʼяса'], ['Breakfast', 'Сніданки'], ['Dessert', 'Десерти']];

const DICT = {
  'chicken': 'курка', 'chicken breast': 'куряче філе', 'chicken breasts': 'куряче філе', 'chicken thighs': 'курячі стегна', 'beef': 'яловичина', 'minced beef': 'яловичий фарш', 'ground beef': 'яловичий фарш', 'pork': 'свинина', 'bacon': 'бекон', 'ham': 'шинка', 'sausages': 'ковбаски', 'salmon': 'лосось', 'tuna': 'тунець', 'cod': 'тріска', 'prawns': 'креветки', 'shrimp': 'креветки', 'fish': 'риба',
  'egg': 'яйця', 'eggs': 'яйця', 'egg yolks': 'яєчні жовтки', 'egg white': 'яєчний білок', 'milk': 'молоко', 'butter': 'масло', 'unsalted butter': 'несолоне масло', 'cream': 'вершки', 'double cream': 'жирні вершки', 'heavy cream': 'жирні вершки', 'sour cream': 'сметана', 'yogurt': 'йогурт', 'greek yogurt': 'грецький йогурт', 'cheese': 'сир', 'parmesan': 'пармезан', 'parmesan cheese': 'пармезан', 'cheddar cheese': 'чедер', 'mozzarella': 'моцарела', 'feta': 'фета', 'ricotta': 'рикота',
  'onion': 'цибуля', 'onions': 'цибуля', 'red onions': 'червона цибуля', 'red onion': 'червона цибуля', 'spring onions': 'зелена цибуля', 'shallots': 'шалот', 'garlic': 'часник', 'garlic clove': 'часник', 'garlic cloves': 'часник', 'carrot': 'морква', 'carrots': 'морква', 'potato': 'картопля', 'potatoes': 'картопля', 'tomato': 'помідори', 'tomatoes': 'помідори', 'cherry tomatoes': 'помідори чері', 'chopped tomatoes': 'різані томати', 'tomato puree': 'томатна паста', 'tomato paste': 'томатна паста', 'passata': 'пасата', 'cucumber': 'огірок', 'cabbage': 'капуста', 'broccoli': 'броколі', 'cauliflower': 'цвітна капуста', 'mushrooms': 'гриби', 'spinach': 'шпинат', 'celery': 'селера', 'leek': 'цибуля-порей', 'aubergine': 'баклажан', 'egg plants': 'баклажани', 'courgettes': 'кабачки', 'zucchini': 'кабачок', 'pumpkin': 'гарбуз', 'red pepper': 'червоний перець', 'green pepper': 'зелений перець', 'peas': 'горошок', 'lentils': 'сочевиця', 'red lentils': 'червона сочевиця', 'chickpeas': 'нут', 'kidney beans': 'червона квасоля', 'beetroot': 'буряк', 'avocado': 'авокадо', 'lettuce': 'салат',
  'lemon': 'лимон', 'lemons': 'лимони', 'lemon juice': 'лимонний сік', 'lime': 'лайм', 'apples': 'яблука', 'apple': 'яблуко', 'banana': 'банан', 'strawberries': 'полуниця', 'raspberries': 'малина', 'blueberries': 'чорниця', 'orange': 'апельсин', 'raisins': 'родзинки', 'walnuts': 'волоські горіхи', 'almonds': 'мигдаль', 'ground almonds': 'мелений мигдаль', 'coconut milk': 'кокосове молоко',
  'flour': 'борошно', 'plain flour': 'борошно', 'self-raising flour': 'борошно з розпушувачем', 'sugar': 'цукор', 'caster sugar': 'дрібний цукор', 'brown sugar': 'коричневий цукор', 'icing sugar': 'цукрова пудра', 'honey': 'мед', 'yeast': 'дріжджі', 'baking powder': 'розпушувач', 'bicarbonate of soda': 'сода', 'vanilla extract': 'ванільний екстракт', 'dark chocolate': 'чорний шоколад', 'chocolate': 'шоколад', 'cocoa': 'какао', 'rice': 'рис', 'basmati rice': 'рис басматі', 'pasta': 'паста', 'spaghetti': 'спагеті', 'noodles': 'локшина', 'bread': 'хліб', 'breadcrumbs': 'панірувальні сухарі', 'oats': 'вівсянка', 'cornstarch': 'крохмаль', 'cornflour': 'крохмаль', 'puff pastry': 'листкове тісто',
  'oil': 'олія', 'olive oil': 'оливкова олія', 'extra virgin olive oil': 'оливкова олія', 'vegetable oil': 'олія', 'sunflower oil': 'соняшникова олія', 'salt': 'сіль', 'sea salt': 'морська сіль', 'pepper': 'перець', 'black pepper': 'чорний перець', 'water': 'вода', 'soy sauce': 'соєвий соус', 'mustard': 'гірчиця', 'dijon mustard': 'діжонська гірчиця', 'vinegar': 'оцет', 'mayonnaise': 'майонез', 'chicken stock': 'курячий бульйон', 'beef stock': 'яловичий бульйон', 'vegetable stock': 'овочевий бульйон', 'white wine': 'біле вино', 'red wine': 'червоне вино', 'ginger': 'імбир', 'paprika': 'паприка', 'smoked paprika': 'копчена паприка', 'cumin': 'зіра', 'turmeric': 'куркума', 'cinnamon': 'кориця', 'nutmeg': 'мускатний горіх', 'oregano': 'орегано', 'thyme': 'чебрець', 'rosemary': 'розмарин', 'basil': 'базилік', 'parsley': 'петрушка', 'dill': 'кріп', 'coriander': 'кінза', 'bay leaf': 'лавровий лист', 'bay leaves': 'лавровий лист', 'chilli powder': 'мелений чилі',
};
const SEARCH = { 'борщ': 'borscht', 'суп': 'soup', 'пиріг': 'pie', 'торт': 'cake', 'салат': 'salad', 'піца': 'pizza', 'млинці': 'pancakes', 'карі': 'curry', 'рагу': 'stew', 'бургер': 'burger', 'лазанья': 'lasagne', 'різото': 'risotto', 'омлет': 'omelette', 'печиво': 'cookies', 'вареники': 'dumplings', 'стейк': 'steak' };
const REV = Object.fromEntries(Object.entries(DICT).reverse().map(([e, u]) => [u, e]));

export const ua = en => { const t = DICT[en.trim().toLowerCase()]; return t ? t[0].toUpperCase() + t.slice(1) : en.trim(); };
export function toEnglish(q) {
  const s = q.trim().toLowerCase();
  if (!/[а-яіїєґ]/.test(s)) return s;
  return SEARCH[s] || REV[s] || null;
}
const short = m => ({ id: m.idMeal, title: m.strMeal, img: m.strMealThumb });
export const byCat = async c => (await call('filter.php?c=' + encodeURIComponent(c))).map(short);
export async function search(q) {
  const e = encodeURIComponent(q);
  // Спершу за назвою, потім за головним продуктом
  const [a, b] = await Promise.all([call('search.php?s=' + e), call('filter.php?i=' + encodeURIComponent(q.replace(/ /g, '_'))).catch(() => [])]);
  const seen = new Set();
  return [...a, ...b].filter(m => !seen.has(m.idMeal) && seen.add(m.idMeal)).map(short);
}
export async function full(id) {
  const [m] = await call('lookup.php?i=' + encodeURIComponent(id));
  if (!m) throw new Error('empty');
  const ing = [];
  for (let i = 1; i <= 20; i++) { const n = (m['strIngredient' + i] || '').trim(); if (n) ing.push({ name: ua(n), amount: (m['strMeasure' + i] || '').trim() }); }
  return { src: 'mealdb:' + m.idMeal, title: m.strMeal, img: m.strMealThumb, link: m.strSource || m.strYoutube || '', ing, steps: (m.strInstructions || '').replace(/\r/g, '').trim(), en: true };
}
