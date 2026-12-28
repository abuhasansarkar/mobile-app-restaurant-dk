export const shops = [
  {
    name: 'Forno Vesterbro',
    type: 'Pizza',
    style: ['Italiensk', 'Italian'],
    eta: 20,
    fee: 1900,
    min: 8000,
    rating: 4.9,
    street: 'Istedgade 31',
    photo: require('../assets/menu/43.jpg'),
    cat: require('../assets/menu/Pizza.png'),
    label: 'F',
    color: '#963b22',
  },
  {
    name: 'Bro Burger',
    type: 'Burger',
    style: ['Amerikansk', 'American'],
    eta: 25,
    fee: 1500,
    min: 7500,
    rating: 4.8,
    street: 'Enghavevej 8',
    photo: require('../assets/menu/16.jpg'),
    cat: require('../assets/menu/Burgers.png'),
    label: 'B',
    color: '#26221f',
  },
  {
    name: 'Grøn & Korn',
    type: 'Grønt',
    style: ['Salater', 'Salads'],
    eta: 15,
    fee: 0,
    min: 6500,
    rating: 4.7,
    street: 'Værnedamsvej 10',
    photo: require('../assets/menu/41.jpg'),
    cat: require('../assets/menu/Healthy.png'),
    label: 'G',
    color: '#356250',
  },
  {
    name: 'Sød Studio',
    type: 'Dessert',
    style: ['Bageri', 'Bakery'],
    eta: 30,
    fee: 1200,
    min: 4000,
    rating: 4.8,
    street: 'Gasværksvej 3',
    photo: require('../assets/menu/38.jpg'),
    cat: require('../assets/menu/Dessert.png'),
    label: 'S',
    color: '#944266',
  },
  {
    name: 'Kaffe & Co.',
    type: 'Kaffe',
    style: ['Café', 'Café'],
    eta: 15,
    fee: 1000,
    min: 3000,
    rating: 4.6,
    street: 'Istedgade 60',
    photo: require('../assets/menu/76.jpg'),
    cat: require('../assets/menu/Coffee.png'),
    label: 'K',
    color: '#824425',
  },
];
export const dishes = [
  {
    shop: 0,
    name: 'Pizza Diavola',
    price: 10900,
    photo: require('../assets/menu/25.jpg'),
    desc: ['Tomat, mozzarella, stærk salami og basilikum', 'Tomato, mozzarella, spicy salami and basil'],
    allergy: ['Gluten, mælk', 'Gluten, milk'],
  },
  {
    shop: 0,
    name: 'Margherita',
    price: 9500,
    photo: require('../assets/menu/64.jpg'),
    desc: ['San Marzano, mozzarella og frisk basilikum', 'San Marzano, mozzarella and fresh basil'],
    allergy: ['Gluten, mælk', 'Gluten, milk'],
  },
  {
    shop: 0,
    name: 'Pizza Verde',
    price: 11900,
    photo: require('../assets/menu/51.jpg'),
    desc: ['Rucola, parmesan og olivenolie', 'Rocket, parmesan and olive oil'],
    allergy: ['Gluten, mælk', 'Gluten, milk'],
  },
  {
    shop: 1,
    name: 'Bro Classic',
    price: 8900,
    photo: require('../assets/menu/39.jpg'),
    desc: ['Oksekød, cheddar og syltede agurker', 'Beef, cheddar and pickles'],
    allergy: ['Gluten, æg, mælk', 'Gluten, egg, milk'],
  },
  {
    shop: 1,
    name: 'Double Smash',
    price: 11500,
    photo: require('../assets/menu/54.jpg'),
    desc: ['Dobbelt bøf og karamelliserede løg', 'Double patty and caramelised onions'],
    allergy: ['Gluten, mælk', 'Gluten, milk'],
  },
  {
    shop: 2,
    name: 'Green Bowl',
    price: 9900,
    photo: require('../assets/menu/41.jpg'),
    desc: ['Grøntsager, quinoa og tahin', 'Vegetables, quinoa and tahini'],
    allergy: ['Sesam', 'Sesame'],
  },
  {
    shop: 2,
    name: 'Falafel Wrap',
    price: 7900,
    photo: require('../assets/menu/48.jpg'),
    desc: ['Hummus, falafel og sprød salat', 'Hummus, falafel and crispy greens'],
    allergy: ['Gluten, sesam', 'Gluten, sesame'],
  },
  {
    shop: 3,
    name: 'Cookie Box',
    price: 6900,
    photo: require('../assets/menu/38.jpg'),
    desc: ['Fire cookies med chokolade', 'Four chocolate cookies'],
    allergy: ['Gluten, æg, mælk', 'Gluten, egg, milk'],
  },
  {
    shop: 3,
    name: 'Cinnamon Rolls',
    price: 4900,
    photo: require('../assets/menu/15.jpg'),
    desc: ['To kanelsnegle', 'Two cinnamon rolls'],
    allergy: ['Gluten, mælk', 'Gluten, milk'],
  },
  {
    shop: 4,
    name: 'Iced Latte',
    price: 3900,
    photo: require('../assets/menu/76.jpg'),
    desc: ['Espresso, is og mælk', 'Espresso, ice and milk'],
    allergy: ['Mælk', 'Milk'],
  },
  {
    shop: 4,
    name: 'Kaffe & Kage',
    price: 6900,
    photo: require('../assets/menu/24.jpg'),
    desc: ['Kaffe med dagens kage', 'Coffee with cake of the day'],
    allergy: ['Gluten, mælk', 'Gluten, milk'],
  },
];
export type Line = { id: number; qty: number; big: boolean; extra: boolean };
export type Group = {
  shop: number;
  lines: Line[];
  pickup: boolean;
  fee: number;
  subtotal: number;
  discount: number;
  total: number;
  missing: number;
};
export type Order = {
  id: number;
  groups: Group[];
  address: string;
  time: string;
  pickupStages?: Record<number, number>;
  card: boolean;
  paid: number[];
  cancelled: boolean;
  note: string;
};
export type Task = {
  id: number;
  order: number;
  shop: number;
  due: number;
  address: string;
  stage: number;
  reason?: string;
  received?: number;
};
export const extraNames = [
  ['Chiliolie', 'Chilli oil'],
  ['Cheddar', 'Cheddar'],
  ['Avocado', 'Avocado'],
  ['Chokolade', 'Chocolate'],
  ['Havremælk', 'Oat milk'],
];
export const cost = (l: Line) => (dishes[l.id].price + (l.big ? 2500 : 0) + (l.extra ? 800 : 0)) * l.qty;
export const same = (a: Line, b: Line) => a.id === b.id && a.extra === b.extra && a.big === b.big;
export function add(lines: Line[], line: Line) {
  return lines.some((l) => same(l, line))
    ? lines.map((l) => (same(l, line) ? { ...l, qty: l.qty + line.qty } : l))
    : [...lines, line];
}
export function group(lines: Line[], pickup: boolean, modes: Record<number, boolean>, coupon: boolean): Group[] {
  return [...new Set(lines.map((l) => dishes[l.id].shop))].map((shop) => {
    const items = lines.filter((l) => dishes[l.id].shop === shop),
      subtotal = items.reduce((n, l) => n + cost(l), 0),
      take = modes[shop] ?? pickup,
      fee = take ? 0 : shops[shop].fee,
      discount = coupon ? Math.round(subtotal / 10) : 0;
    return {
      shop,
      lines: items,
      pickup: take,
      fee,
      discount,
      subtotal,
      total: subtotal + fee - discount,
      missing: Math.max(0, shops[shop].min - subtotal),
    };
  });
}
export const sum = (g: Group[]) => g.reduce((n, x) => n + x.total, 0);
export const sample: Order = {
  id: 1042,
  groups: group([{ id: 0, qty: 1, extra: false, big: false }], false, {}, false),
  address: 'Vesterbrogade 24, 1620 København V',
  time: '18.45',
  card: false,
  paid: [],
  cancelled: false,
  note: '',
};
export const tasksFor = (o: Order): Task[] =>
  o.groups
    .filter((g) => !g.pickup && (!o.card || o.paid.includes(g.shop)))
    .map((g) => ({
      id: o.id * 10 + g.shop,
      order: o.id,
      shop: g.shop,
      due: o.card ? 0 : g.total,
      address: o.address,
      stage: 0,
    }));
