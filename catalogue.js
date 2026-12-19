const groups = [
  {
    id: 'milk-candies',
    title: 'Milk candies & hard candy',
    brand: 'Azov',
    products: [
      ['M048', 'Creamy Milk Candies', '4 × 1 kg', '4 kg'],
      ['570823', 'Original Milk Candy', '4 × 1 kg', '4 kg'],
      ['M049', 'Azov Milk Candies', '4 × 1 kg', '4 kg'],
      ['M117', 'Assorted Milk Candies', '4 × 1 kg', '4 kg'],
      ['53580', 'Toffee with Milk Filling', '4 × 1 kg', '4 kg'],
      ['56543', 'Nanobons Assorted Candy', '4 × 1 kg', '4 kg'],
    ],
  },
  {
    id: 'fruit-jellies',
    title: 'Jelly & fruit confectionery',
    brand: 'Azov',
    products: [
      ['M063', 'Flower Jelly Candies', '4 × 1 kg', '4 kg'],
      ['M081', 'Assorted Jelly Marmalade', '2 kg box', '2 kg'],
      ['M082', 'Fruit & Berry Mix Jelly', '2 kg box', '2 kg'],
      ['M247', 'Dolce Villa Citrus Slices', '1 kg box', '1 kg'],
    ],
  },
  {
    id: 'pralines',
    title: 'Pralines & mini desserts',
    brand: 'Nevsky Konditer',
    products: [
      ['P512', 'Kartoshka Praline Sweets', '9 × 500 g', '4.5 kg'],
      ['T501', 'Trepet Mini Dessert', '5 × 500 g', '2.5 kg'],
      ['S551', 'Dokanto Assorted', '8 × 500 g', '4 kg'],
    ],
  },
  {
    id: 'parkur-mini',
    title: 'Parkur Mini collection',
    brand: 'Nevsky Konditer',
    products: [
      ['A521', 'Parkur Mini – Peanut', '8 × 500 g', '4 kg'],
      ['A517', 'Parkur Mini – Peanut & Hazelnut', '8 × 500 g', '4 kg'],
      ['A522', 'Parkur Mini – Peanut & Puffed Rice', '8 × 500 g', '4 kg'],
      ['4640075008974', 'Parkur Mini – Peanut & Sunflower Seeds', '8 × 500 g', '4 kg'],
    ],
  },
];

const catalogue = groups.map(({ products, ...group }) => ({
  ...group,
  products: products.map(([code, name, pack, weight]) => ({
    code,
    name,
    pack,
    weight,
    brand: group.brand,
    category: group.title,
    image: `assets/catalogue/${code}.webp`,
  })),
}));
