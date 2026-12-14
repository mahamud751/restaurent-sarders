import {
  DiscountType,
  OrderItemStatus,
  OrderStatus,
  OrderType,
  PaymentMethod,
  PaymentStatus,
  PrismaClient,
  ReservationStatus,
  Role,
  StockMovementType,
  TableStatus,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

// Deterministic PRNG (Mulberry32) so seed output is reproducible and realistic
function createRng(seed = 20261214) {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

const rng = createRng(42069);
const pick = <T>(arr: T[]): T => arr[Math.floor(rng() * arr.length)];
const randInt = (min: number, max: number) => Math.floor(rng() * (max - min + 1)) + min;

async function main() {
  console.log("🌱 Seeding Sarder's Kitchen Restaurant POS database...");

  // 1. Clear existing data in safe FK order (idempotent)
  await prisma.activityLog.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.reservation.deleteMany();
  await prisma.stockMovement.deleteMany();
  await prisma.inventoryItem.deleteMany();
  await prisma.expense.deleteMany();
  await prisma.discount.deleteMany();
  await prisma.menuAddon.deleteMany();
  await prisma.menuItem.deleteMany();
  await prisma.category.deleteMany();
  await prisma.diningTable.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.user.deleteMany();
  await prisma.setting.deleteMany();

  // Reset Order orderNumber sequence to start at 1001
  try {
    await prisma.$executeRawUnsafe(`ALTER SEQUENCE "Order_orderNumber_seq" RESTART WITH 1001;`);
  } catch {
    // Sequence name may differ if migrated differently; ignore safely
  }

  // 2. Settings
  const settings = await prisma.setting.create({
    data: {
      id: 'default',
      restaurantName: "Sarder's Kitchen",
      tagline: 'Crispy spicy chicken, creamy pasta, burgers & fresh juice bar in Mirpur 10',
      address: 'House #08, Road #06, Block-C, Mirpur 10, Dhaka',
      phone: '+880 1675-456143',
      email: 'hello@sarderskitchen.com',
      currency: 'BDT',
      currencySymbol: '৳',
      taxRate: 5,
      serviceChargeRate: 0,
      loyaltyRate: 1,
      receiptFooter: "Thank you for dining at Sarder's Kitchen, Mirpur 10! Follow us on Facebook.",
      logo: 'http://localhost:4000/uploads/sarders-kitchen-logo.png',
    },
  });

  // 3. Users
  const hash = (pw: string) => bcrypt.hashSync(pw, 10);
  const [admin, manager, cashier, waiter, kitchen] = await Promise.all([
    prisma.user.create({
      data: {
        name: 'Alex Morgan',
        email: 'admin@pos.com',
        password: hash('admin123'),
        pin: '1234',
        role: Role.ADMIN,
        phone: '+1 503 555 0101',
      },
    }),
    prisma.user.create({
      data: {
        name: 'Jordan Rivera',
        email: 'manager@pos.com',
        password: hash('manager123'),
        pin: '5678',
        role: Role.MANAGER,
        phone: '+1 503 555 0102',
      },
    }),
    prisma.user.create({
      data: {
        name: 'Casey Chen',
        email: 'cashier@pos.com',
        password: hash('cashier123'),
        pin: '1111',
        role: Role.CASHIER,
        phone: '+1 503 555 0103',
      },
    }),
    prisma.user.create({
      data: {
        name: 'Sam Patel',
        email: 'waiter@pos.com',
        password: hash('waiter123'),
        pin: '2222',
        role: Role.WAITER,
        phone: '+1 503 555 0104',
      },
    }),
    prisma.user.create({
      data: {
        name: 'Marco Rossi',
        email: 'kitchen@pos.com',
        password: hash('kitchen123'),
        pin: '3333',
        role: Role.KITCHEN,
        phone: '+1 503 555 0105',
      },
    }),
  ]);

  const orderStaff = [cashier, waiter, manager, admin];

  // 4. Categories (9)
  const categoryDefs = [
    { name: 'Starters', icon: '🥗', color: '#10B981', sortOrder: 1 },
    { name: 'Burgers', icon: '🍔', color: '#F97316', sortOrder: 2 },
    { name: 'Wood-Fired Pizza', icon: '🍕', color: '#EF4444', sortOrder: 3 },
    { name: 'Mains & Grill', icon: '🥩', color: '#B45309', sortOrder: 4 },
    { name: 'Pasta & Bowls', icon: '🍝', color: '#F59E0B', sortOrder: 5 },
    { name: 'Sides', icon: '🍟', color: '#EAB308', sortOrder: 6 },
    { name: 'Desserts', icon: '🍰', color: '#EC4899', sortOrder: 7 },
    { name: 'Coffee & Tea', icon: '☕', color: '#78350F', sortOrder: 8 },
    { name: 'Cold Drinks', icon: '🍹', color: '#0EA5E9', sortOrder: 9 },
  ];

  const categories = new Map<string, string>();
  for (const c of categoryDefs) {
    const created = await prisma.category.create({ data: c });
    categories.set(c.name, created.id);
  }

  // 5. Menu Items (~40) with valid Unsplash URLs and addons
  interface MenuSeed {
    name: string;
    category: string;
    price: number;
    cost: number;
    description: string;
    image: string;
    sku: string;
    isFeatured?: boolean;
    isVeg?: boolean;
    isSpicy?: boolean;
    prepTime?: number;
    addons?: { name: string; price: number }[];
  }

  const menuDefs: MenuSeed[] = [
    // Starters (5)
    {
      name: 'Charred Bruschetta',
      category: 'Starters',
      price: 9.5,
      cost: 2.8,
      description: 'Sourdough toast topped with heirloom tomatoes, basil, and aged balsamic glaze.',
      image: 'https://images.unsplash.com/photo-1572695157366-5e585ab2b69f?w=800&auto=format&fit=crop',
      sku: 'STR-001',
      isVeg: true,
      prepTime: 8,
      addons: [{ name: 'Burrata Topping', price: 3.5 }],
    },
    {
      name: 'Crispy Calamari',
      category: 'Starters',
      price: 13.0,
      cost: 4.5,
      description: 'Lightly dusted squid rings served with smoked paprika aioli and charred lemon.',
      image: 'https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?w=800&auto=format&fit=crop',
      sku: 'STR-002',
      isFeatured: true,
      prepTime: 10,
      addons: [{ name: 'Extra Aioli', price: 1.5 }],
    },
    {
      name: 'Roasted Tomato Soup',
      category: 'Starters',
      price: 8.5,
      cost: 2.2,
      description: 'Fire-roasted vine tomatoes blended with cream and served with herb croutons.',
      image: 'https://images.unsplash.com/photo-1547592166-23ac45744acd?w=800&auto=format&fit=crop',
      sku: 'STR-003',
      isVeg: true,
      prepTime: 7,
      addons: [{ name: 'Grilled Cheese Dippers', price: 3.0 }],
    },
    {
      name: "Sarder's Spicy Chicken Wings",
      category: 'Starters',
      price: 12.5,
      cost: 4.2,
      description: 'Crispy house-spiced chicken wings tossed in signature chili-garlic glaze with ranch dip.',
      image: 'https://images.unsplash.com/photo-1567620832903-9fc6debc209f?w=800&auto=format&fit=crop',
      sku: 'STR-004',
      isFeatured: true,
      isSpicy: true,
      prepTime: 12,
      addons: [
        { name: 'Extra Ranch Dip', price: 1.5 },
        { name: 'Make it Extra Hot', price: 0.5 },
      ],
    },
    {
      name: 'Caesar Salad',
      category: 'Starters',
      price: 11.0,
      cost: 3.1,
      description: 'Crisp romaine hearts, shaved parmesan, garlic croutons, classic Caesar dressing.',
      image: 'https://images.unsplash.com/photo-1550304943-4f24f54ddde9?w=800&auto=format&fit=crop',
      sku: 'STR-005',
      isVeg: true,
      prepTime: 6,
      addons: [
        { name: 'Grilled Chicken', price: 4.5 },
        { name: 'Grilled Shrimp', price: 6.0 },
      ],
    },

    // Burgers (5)
    {
      name: "Sarder's Signature Smash Burger",
      category: 'Burgers',
      price: 16.5,
      cost: 5.4,
      description: 'Double seared patties, melted cheddar, caramelized onions, and Sarder’s house spicy sauce.',
      image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=800&auto=format&fit=crop',
      sku: 'BRG-001',
      isFeatured: true,
      prepTime: 12,
      addons: [
        { name: 'Smoked Bacon', price: 2.5 },
        { name: 'Extra Cheddar', price: 1.5 },
        { name: 'Fried Egg', price: 2.0 },
        { name: 'Avocado Slices', price: 2.5 },
      ],
    },
    {
      name: 'Truffle Mushroom Burger',
      category: 'Burgers',
      price: 18.0,
      cost: 6.1,
      description: 'Angus beef patty, sautéed wild mushrooms, Swiss cheese, black truffle aioli.',
      image: 'https://images.unsplash.com/photo-1550547660-d9450f859349?w=800&auto=format&fit=crop',
      sku: 'BRG-002',
      isFeatured: true,
      prepTime: 13,
      addons: [
        { name: 'Extra Patty', price: 4.5 },
        { name: 'Crispy Onion Rings', price: 2.0 },
      ],
    },
    {
      name: "Sarder's Spicy Crispy Chicken",
      category: 'Burgers',
      price: 15.5,
      cost: 4.8,
      description: 'Crunchy spice-marinated fried chicken fillet glazed in chili oil with pickles and slaw.',
      image: 'https://images.unsplash.com/photo-1606755962773-d324e0a13086?w=800&auto=format&fit=crop',
      sku: 'BRG-003',
      isFeatured: true,
      isSpicy: true,
      prepTime: 12,
      addons: [
        { name: 'Pepper Jack Cheese', price: 1.5 },
        { name: 'Extra Pickles', price: 0.75 },
      ],
    },
    {
      name: 'Smoky BBQ Brisket Burger',
      category: 'Burgers',
      price: 19.0,
      cost: 6.8,
      description: 'Beef patty topped with 12-hour smoked brisket, cheddar, and bourbon BBQ glaze.',
      image: 'https://images.unsplash.com/photo-1553979459-d2229ba7433b?w=800&auto=format&fit=crop',
      sku: 'BRG-004',
      prepTime: 14,
      addons: [{ name: 'Jalapeños', price: 1.0 }],
    },
    {
      name: 'Garden Black Bean Burger',
      category: 'Burgers',
      price: 14.5,
      cost: 4.0,
      description: 'House-made spiced black bean & quinoa patty, avocado, sprouts, chipotle mayo.',
      image: 'https://images.unsplash.com/photo-1520072959219-c595dc870360?w=800&auto=format&fit=crop',
      sku: 'BRG-005',
      isVeg: true,
      prepTime: 11,
      addons: [{ name: 'Vegan Cheese', price: 1.5 }],
    },

    // Wood-Fired Pizza (5)
    {
      name: 'Margherita Classica',
      category: 'Wood-Fired Pizza',
      price: 15.0,
      cost: 3.9,
      description: 'San Marzano tomatoes, fior di latte mozzarella, fresh basil, cold-pressed olive oil.',
      image: 'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=800&auto=format&fit=crop',
      sku: 'PZA-001',
      isVeg: true,
      isFeatured: true,
      prepTime: 12,
      addons: [
        { name: 'Fresh Burrata', price: 4.0 },
        { name: 'Extra Mozzarella', price: 2.5 },
      ],
    },
    {
      name: 'Hot Honey Pepperoni',
      category: 'Wood-Fired Pizza',
      price: 18.0,
      cost: 5.2,
      description: 'Cup-and-char pepperoni, mozzarella, oregano, drizzled with chili-infused honey.',
      image: 'https://images.unsplash.com/photo-1628840042765-356cda07504e?w=800&auto=format&fit=crop',
      sku: 'PZA-002',
      isFeatured: true,
      isSpicy: true,
      prepTime: 13,
      addons: [
        { name: 'Extra Pepperoni', price: 3.0 },
        { name: 'Garlic Dip', price: 1.5 },
      ],
    },
    {
      name: 'Truffle Funghi Pizza',
      category: 'Wood-Fired Pizza',
      price: 19.0,
      cost: 5.8,
      description: 'White pie with roasted cremini & oyster mushrooms, fontina, thyme, truffle oil.',
      image: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=800&auto=format&fit=crop',
      sku: 'PZA-003',
      isVeg: true,
      prepTime: 13,
      addons: [{ name: 'Arugula & Parmesan', price: 2.5 }],
    },
    {
      name: 'BBQ Smoked Chicken Pizza',
      category: 'Wood-Fired Pizza',
      price: 18.5,
      cost: 5.5,
      description: 'Smoked chicken, red onion, gouda, cilantro, tangy house barbecue base.',
      image: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=800&auto=format&fit=crop',
      sku: 'PZA-004',
      prepTime: 13,
      addons: [{ name: 'Pickled Jalapeños', price: 1.5 }],
    },
    {
      name: 'Spicy Diavola',
      category: 'Wood-Fired Pizza',
      price: 19.5,
      cost: 5.9,
      description: 'Calabrian salami, nduja, roasted red peppers, fior di latte, chili flakes.',
      image: 'https://images.unsplash.com/photo-1604382354936-07c5d9983bd3?w=800&auto=format&fit=crop',
      sku: 'PZA-005',
      isSpicy: true,
      prepTime: 13,
      addons: [{ name: 'Extra Calabrian Chili', price: 1.5 }],
    },

    // Mains & Grill (5)
    {
      name: 'Oak-Grilled Ribeye (12oz)',
      category: 'Mains & Grill',
      price: 36.0,
      cost: 14.5,
      description: 'Prime dry-aged ribeye seared over oak embers with garlic herb butter and jus.',
      image: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=800&auto=format&fit=crop',
      sku: 'GRL-001',
      isFeatured: true,
      prepTime: 18,
      addons: [
        { name: 'Peppercorn Sauce', price: 2.5 },
        { name: 'Chimichurri', price: 2.0 },
        { name: 'Grilled Shrimp Skewer', price: 7.5 },
      ],
    },
    {
      name: 'Cedar-Plank Atlantic Salmon',
      category: 'Mains & Grill',
      price: 27.0,
      cost: 10.2,
      description: 'Roasted salmon fillet with maple-miso glaze, charred broccolini, jasmine rice.',
      image: 'https://images.unsplash.com/photo-1467003909585-2f8a72700288?w=800&auto=format&fit=crop',
      sku: 'GRL-002',
      isFeatured: true,
      prepTime: 16,
      addons: [{ name: 'Extra Broccolini', price: 4.0 }],
    },
    {
      name: 'Herb-Crusted Half Chicken',
      category: 'Mains & Grill',
      price: 22.5,
      cost: 7.4,
      description: 'Free-range half chicken brined 24h, wood-roasted with rosemary jus and baby potatoes.',
      image: 'https://images.unsplash.com/photo-1598103442097-8b74394b95c6?w=800&auto=format&fit=crop',
      sku: 'GRL-003',
      prepTime: 18,
      addons: [{ name: 'Garlic Herb Butter', price: 1.5 }],
    },
    {
      name: 'Smoked Baby Back Ribs',
      category: 'Mains & Grill',
      price: 28.0,
      cost: 10.5,
      description: 'Slow-smoked half rack glazed with apple-cider BBQ sauce, house slaw, cornbread.',
      image: 'https://images.unsplash.com/photo-1529193591184-b1d58069ecdd?w=800&auto=format&fit=crop',
      sku: 'GRL-004',
      prepTime: 16,
      addons: [{ name: 'Upgrade to Full Rack', price: 11.0 }],
    },
    {
      name: 'Chargrilled Lamb Chops',
      category: 'Mains & Grill',
      price: 32.0,
      cost: 12.8,
      description: 'Four rosemary-marinated lamb chops with mint gremolata and roasted root vegetables.',
      image: 'https://images.unsplash.com/photo-1603360946369-dc9bb6258143?w=800&auto=format&fit=crop',
      sku: 'GRL-005',
      prepTime: 17,
      addons: [{ name: 'Tzatziki Side', price: 2.5 }],
    },

    // Pasta & Bowls (4)
    {
      name: 'Truffle Tagliatelle',
      category: 'Pasta & Bowls',
      price: 21.0,
      cost: 6.2,
      description: 'Fresh egg ribbons tossed with wild mushrooms, aged Parmigiano, and black truffle cream.',
      image: 'https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?w=800&auto=format&fit=crop',
      sku: 'PST-001',
      isVeg: true,
      isFeatured: true,
      prepTime: 12,
      addons: [{ name: 'Grilled Chicken', price: 4.5 }],
    },
    {
      name: 'Spicy Vodka Rigatoni',
      category: 'Pasta & Bowls',
      price: 19.5,
      cost: 5.4,
      description: 'Al dente rigatoni in Calabrian chili tomato-cream sauce topped with whipped ricotta.',
      image: 'https://images.unsplash.com/photo-1563379926898-05f4575a45d8?w=800&auto=format&fit=crop',
      sku: 'PST-002',
      isVeg: true,
      isSpicy: true,
      prepTime: 12,
      addons: [{ name: 'Italian Sausage', price: 4.0 }],
    },
    {
      name: 'Slow-Braised Beef Ragu',
      category: 'Pasta & Bowls',
      price: 23.0,
      cost: 7.5,
      description: 'Pappardelle tossed with 8-hour red wine beef ragu, pecorino, and fresh parsley.',
      image: 'https://images.unsplash.com/photo-1551183053-bf91a1d81141?w=800&auto=format&fit=crop',
      sku: 'PST-003',
      prepTime: 13,
    },
    {
      name: 'Harvest Grain Bowl',
      category: 'Pasta & Bowls',
      price: 16.0,
      cost: 4.6,
      description: 'Warm farro, roasted sweet potato, kale, avocado, toasted pepitas, tahini lemon dressing.',
      image: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=800&auto=format&fit=crop',
      sku: 'PST-004',
      isVeg: true,
      prepTime: 9,
      addons: [
        { name: 'Soft-Boiled Egg', price: 2.0 },
        { name: 'Seared Salmon', price: 7.0 },
      ],
    },

    // Sides (4)
    {
      name: 'Truffle Parmesan Fries',
      category: 'Sides',
      price: 8.0,
      cost: 2.0,
      description: 'Hand-cut crispy fries tossed in white truffle oil, rosemary, and grated parmesan.',
      image: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=800&auto=format&fit=crop',
      sku: 'SID-001',
      isVeg: true,
      isFeatured: true,
      prepTime: 7,
      addons: [{ name: 'Garlic Aioli', price: 1.25 }],
    },
    {
      name: 'Sweet Potato Fries',
      category: 'Sides',
      price: 7.5,
      cost: 1.9,
      description: 'Crisp sweet potato fries with smoky chipotle dipping sauce.',
      image: 'https://images.unsplash.com/photo-1576107232684-1279f390859f?w=800&auto=format&fit=crop',
      sku: 'SID-002',
      isVeg: true,
      prepTime: 7,
    },
    {
      name: 'Garlic Herb Flatbread',
      category: 'Sides',
      price: 6.5,
      cost: 1.5,
      description: 'Wood-fired dough brushed with roasted garlic butter and sea salt.',
      image: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?w=800&auto=format&fit=crop',
      sku: 'SID-003',
      isVeg: true,
      prepTime: 6,
    },
    {
      name: 'Charred Broccolini',
      category: 'Sides',
      price: 8.5,
      cost: 2.4,
      description: 'Wood-grilled broccolini with toasted almonds, lemon zest, and chili flakes.',
      image: 'https://images.unsplash.com/photo-1584270354949-c26b0d5b4a0c?w=800&auto=format&fit=crop',
      sku: 'SID-004',
      isVeg: true,
      prepTime: 8,
    },

    // Desserts (4)
    {
      name: 'Molten Chocolate Lava Cake',
      category: 'Desserts',
      price: 10.5,
      cost: 3.0,
      description: 'Warm dark chocolate cake with liquid ganache center and vanilla bean gelato.',
      image: 'https://images.unsplash.com/photo-1624353365286-3f8d62daad51?w=800&auto=format&fit=crop',
      sku: 'DST-001',
      isVeg: true,
      isFeatured: true,
      prepTime: 10,
      addons: [{ name: 'Extra Scoop Gelato', price: 2.5 }],
    },
    {
      name: 'Classic Tiramisu',
      category: 'Desserts',
      price: 9.5,
      cost: 2.7,
      description: 'Espresso-soaked ladyfingers layered with mascarpone cream and Dutch cocoa.',
      image: 'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?w=800&auto=format&fit=crop',
      sku: 'DST-002',
      isVeg: true,
      prepTime: 4,
    },
    {
      name: 'Burnt Basque Cheesecake',
      category: 'Desserts',
      price: 10.0,
      cost: 2.9,
      description: 'Caramelized crust with ultra-creamy custard center, served with berry compote.',
      image: 'https://images.unsplash.com/photo-1533134242443-d4fd215305ad?w=800&auto=format&fit=crop',
      sku: 'DST-003',
      isVeg: true,
      prepTime: 4,
    },
    {
      name: 'Churros & Chocolate',
      category: 'Desserts',
      price: 8.5,
      cost: 2.1,
      description: 'Cinnamon-sugar dusted churros served warm with dark chocolate dipping sauce.',
      image: 'https://images.unsplash.com/photo-1624371414361-e670edf4898d?w=800&auto=format&fit=crop',
      sku: 'DST-004',
      isVeg: true,
      prepTime: 7,
    },

    // Coffee & Tea (4)
    {
      name: 'Double Espresso',
      category: 'Coffee & Tea',
      price: 4.0,
      cost: 0.7,
      description: 'Rich double shot pulled from locally roasted single-origin beans.',
      image: 'https://images.unsplash.com/photo-1510591509098-f4fdc6d0ff04?w=800&auto=format&fit=crop',
      sku: 'COF-001',
      isVeg: true,
      prepTime: 3,
    },
    {
      name: 'Artisan Cappuccino',
      category: 'Coffee & Tea',
      price: 5.25,
      cost: 1.0,
      description: 'Velvety microfoam over double espresso.',
      image: 'https://images.unsplash.com/photo-1572442388796-11668a67e53d?w=800&auto=format&fit=crop',
      sku: 'COF-002',
      isVeg: true,
      prepTime: 4,
      addons: [
        { name: 'Oat Milk', price: 0.75 },
        { name: 'Vanilla Syrup', price: 0.75 },
      ],
    },
    {
      name: 'Iced Caramel Latte',
      category: 'Coffee & Tea',
      price: 5.75,
      cost: 1.2,
      description: 'Chilled espresso, cold milk, house salted caramel over crystal ice.',
      image: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=800&auto=format&fit=crop',
      sku: 'COF-003',
      isVeg: true,
      prepTime: 4,
      addons: [{ name: 'Extra Espresso Shot', price: 1.25 }],
    },
    {
      name: 'Ceremonial Matcha Latte',
      category: 'Coffee & Tea',
      price: 6.0,
      cost: 1.5,
      description: 'Whisked Uji matcha with steamed oat or whole milk.',
      image: 'https://images.unsplash.com/photo-1515823064-d6e0c04616a7?w=800&auto=format&fit=crop',
      sku: 'COF-004',
      isVeg: true,
      prepTime: 4,
    },

    // Cold Drinks (4)
    {
      name: 'Fresh Berry Lemonade',
      category: 'Cold Drinks',
      price: 5.5,
      cost: 1.1,
      description: 'House-squeezed lemon juice muddled with blackberries and fresh mint.',
      image: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=800&auto=format&fit=crop',
      sku: 'DRK-001',
      isVeg: true,
      isFeatured: true,
      prepTime: 3,
    },
    {
      name: 'Sparkling Yuzu Mojito',
      category: 'Cold Drinks',
      price: 6.5,
      cost: 1.4,
      description: 'Zero-proof refresher with Japanese yuzu, lime, mint, and club soda.',
      image: 'https://images.unsplash.com/photo-1551538827-9c037cb4f32a?w=800&auto=format&fit=crop',
      sku: 'DRK-002',
      isVeg: true,
      prepTime: 4,
    },
    {
      name: 'Mango Passion Smoothie',
      category: 'Cold Drinks',
      price: 6.75,
      cost: 1.7,
      description: 'Blended ripe Alphonso mango, passionfruit puree, and coconut water.',
      image: 'https://images.unsplash.com/photo-1505252585461-04db1eb84625?w=800&auto=format&fit=crop',
      sku: 'DRK-003',
      isVeg: true,
      prepTime: 4,
    },
    {
      name: 'Craft Cola',
      category: 'Cold Drinks',
      price: 4.25,
      cost: 0.9,
      description: 'Small-batch botanical cane sugar cola served over ice with lime.',
      image: 'https://images.unsplash.com/photo-1581006852262-e4307cf6283a?w=800&auto=format&fit=crop',
      sku: 'DRK-004',
      isVeg: true,
      prepTime: 2,
    },
  ];

  const menuItems: {
    id: string;
    name: string;
    price: number;
    addons: { id: string; name: string; price: number }[];
  }[] = [];

  const toBdt = (n: number) => Math.max(20, Math.round((n * 25) / 10) * 10);

  for (const m of menuDefs) {
    const created = await prisma.menuItem.create({
      data: {
        name: m.name,
        description: m.description,
        price: toBdt(m.price),
        cost: toBdt(m.cost),
        image: m.image,
        sku: m.sku,
        categoryId: categories.get(m.category)!,
        isAvailable: true,
        isFeatured: m.isFeatured ?? false,
        isVeg: m.isVeg ?? false,
        isSpicy: m.isSpicy ?? false,
        preparationTime: m.prepTime ?? 10,
        addons: m.addons
          ? { create: m.addons.map((a) => ({ name: a.name, price: toBdt(a.price) })) }
          : undefined,
      },
      include: { addons: true },
    });
    menuItems.push({
      id: created.id,
      name: created.name,
      price: Number(created.price),
      addons: created.addons.map((a) => ({ id: a.id, name: a.name, price: Number(a.price) })),
    });
  }

  // 6. Dining Tables (16 across Main Hall, Terrace, VIP)
  const tableDefs = [
    { name: 'T1', capacity: 2, area: 'Main Hall', posX: 1, posY: 1 },
    { name: 'T2', capacity: 2, area: 'Main Hall', posX: 2, posY: 1 },
    { name: 'T3', capacity: 4, area: 'Main Hall', posX: 3, posY: 1 },
    { name: 'T4', capacity: 4, area: 'Main Hall', posX: 4, posY: 1 },
    { name: 'T5', capacity: 4, area: 'Main Hall', posX: 1, posY: 2 },
    { name: 'T6', capacity: 6, area: 'Main Hall', posX: 2, posY: 2 },
    { name: 'T7', capacity: 6, area: 'Main Hall', posX: 3, posY: 2 },
    { name: 'T8', capacity: 4, area: 'Main Hall', posX: 4, posY: 2 },
    { name: 'T9', capacity: 2, area: 'Terrace', posX: 1, posY: 1 },
    { name: 'T10', capacity: 4, area: 'Terrace', posX: 2, posY: 1 },
    { name: 'T11', capacity: 4, area: 'Terrace', posX: 3, posY: 1 },
    { name: 'T12', capacity: 6, area: 'Terrace', posX: 1, posY: 2 },
    { name: 'T13', capacity: 4, area: 'Terrace', posX: 2, posY: 2 },
    { name: 'V1', capacity: 6, area: 'VIP', posX: 1, posY: 1 },
    { name: 'V2', capacity: 8, area: 'VIP', posX: 2, posY: 1 },
    { name: 'V3', capacity: 10, area: 'VIP', posX: 3, posY: 1 },
  ];

  const tables = [];
  for (const t of tableDefs) {
    tables.push(await prisma.diningTable.create({ data: t }));
  }

  // 7. Customers (30)
  const customerNames = [
    'Olivia Bennett', 'Liam Foster', 'Emma Rodriguez', 'Noah Kim', 'Ava Thompson',
    'Elijah Brooks', 'Sophia Nguyen', 'Lucas Hayes', 'Mia Wallace', 'Mason Clark',
    'Isabella Reyes', 'Ethan Hughes', 'Amelia Price', 'Logan Sanders', 'Harper Ross',
    'Jameson Cox', 'Evelyn Diaz', 'Aiden Ward', 'Abigail Torres', 'Caleb Peterson',
    'Charlotte Gray', 'Ryan Ramirez', 'Scarlett James', 'Nathan Watson', 'Grace Kelly',
    'Dylan Morales', 'Chloe Ortiz', 'Henry Cooper', 'Zoe Richardson', 'Owen Howard',
  ];

  const customers = [];
  for (let i = 0; i < customerNames.length; i++) {
    const name = customerNames[i];
    const slug = name.toLowerCase().replace(/\s+/g, '.');
    const c = await prisma.customer.create({
      data: {
        name,
        phone: `+1 503 555 ${String(2001 + i).padStart(4, '0')}`,
        email: `${slug}@example.com`,
        address: `${100 + i * 17} NW Flanders St, Portland, OR`,
        notes: i % 5 === 0 ? 'Prefers window seating' : i % 7 === 0 ? 'Gluten sensitive' : null,
      },
    });
    customers.push(c);
  }

  // 8. Discounts (3)
  const [discWelcome, discFlat, discVip] = await Promise.all([
    prisma.discount.create({
      data: {
        name: 'Welcome 10% Off',
        code: 'WELCOME10',
        type: DiscountType.PERCENT,
        value: 10,
        minOrder: 400,
        isActive: true,
      },
    }),
    prisma.discount.create({
      data: {
        name: '৳100 Off Orders ৳600+',
        code: 'FLAT100',
        type: DiscountType.FIXED,
        value: 100,
        minOrder: 600,
        isActive: true,
      },
    }),
    prisma.discount.create({
      data: {
        name: 'VIP Member 20% Off',
        code: 'VIP20',
        type: DiscountType.PERCENT,
        value: 20,
        minOrder: 1200,
        isActive: true,
      },
    }),
  ]);
  const discounts = [discWelcome, discFlat, discVip];

  // 9. Inventory Items (15, with 4 low stock)
  const inventoryDefs = [
    { name: 'Prime Ribeye Beef', unit: 'kg', quantity: 18.5, minQuantity: 8, costPerUnit: 24.0, supplier: 'Cascade Meats' },
    { name: 'Ground Angus Chuck', unit: 'kg', quantity: 6.2, minQuantity: 10, costPerUnit: 11.5, supplier: 'Cascade Meats' }, // low
    { name: 'Atlantic Salmon Fillet', unit: 'kg', quantity: 12.0, minQuantity: 6, costPerUnit: 19.0, supplier: 'Pacific Seafood Co' },
    { name: 'Free-Range Chicken Breast', unit: 'kg', quantity: 15.0, minQuantity: 8, costPerUnit: 9.2, supplier: 'Willamette Farms' },
    { name: 'San Marzano Tomatoes', unit: 'cans', quantity: 42, minQuantity: 15, costPerUnit: 3.4, supplier: 'Napoli Imports' },
    { name: 'Fior di Latte Mozzarella', unit: 'kg', quantity: 3.5, minQuantity: 5, costPerUnit: 12.0, supplier: 'Napoli Imports' }, // low
    { name: '00 Pizza Flour', unit: 'kg', quantity: 35.0, minQuantity: 15, costPerUnit: 2.2, supplier: 'Artisan Millers' },
    { name: 'Brioche Burger Buns', unit: 'pcs', quantity: 96, minQuantity: 40, costPerUnit: 0.65, supplier: 'Portland Bakery' },
    { name: 'Russet Potatoes', unit: 'kg', quantity: 40.0, minQuantity: 15, costPerUnit: 1.4, supplier: 'Oregon Produce' },
    { name: 'Wild Mushrooms', unit: 'kg', quantity: 2.0, minQuantity: 3.5, costPerUnit: 16.0, supplier: 'Forest Foragers' }, // low
    { name: 'Extra Virgin Olive Oil', unit: 'L', quantity: 14.0, minQuantity: 5, costPerUnit: 13.5, supplier: 'Napoli Imports' },
    { name: 'Espresso Coffee Beans', unit: 'kg', quantity: 8.5, minQuantity: 4, costPerUnit: 22.0, supplier: 'Stumptown Roasters' },
    { name: 'Heavy Cream', unit: 'L', quantity: 10.0, minQuantity: 5, costPerUnit: 4.5, supplier: 'Tillamook Dairy' },
    { name: 'Aged Cheddar Cheese', unit: 'kg', quantity: 9.0, minQuantity: 4, costPerUnit: 11.0, supplier: 'Tillamook Dairy' },
    { name: 'Black Truffle Oil', unit: 'bottles', quantity: 2, minQuantity: 3, costPerUnit: 28.0, supplier: 'Napoli Imports' }, // low
  ];

  for (const inv of inventoryDefs) {
    await prisma.inventoryItem.create({
      data: {
        ...inv,
        movements: {
          create: {
            type: StockMovementType.IN,
            quantity: inv.quantity,
            note: 'Initial stock count',
            userId: manager.id,
          },
        },
      },
    });
  }

  // 10. Expenses (~20 across last 60 days)
  const now = new Date();
  const expenseDefs = [
    { title: 'Monthly Restaurant Rent', category: 'Rent', amount: 4200, daysAgo: 28 },
    { title: 'Monthly Restaurant Rent', category: 'Rent', amount: 4200, daysAgo: 58 },
    { title: 'Electricity & Gas Bill', category: 'Utilities', amount: 680, daysAgo: 12 },
    { title: 'Electricity & Gas Bill', category: 'Utilities', amount: 645, daysAgo: 42 },
    { title: 'Water & Waste Services', category: 'Utilities', amount: 210, daysAgo: 18 },
    { title: 'Weekly Meat & Seafood Delivery', category: 'Ingredients', amount: 1450, daysAgo: 2 },
    { title: 'Weekly Meat & Seafood Delivery', category: 'Ingredients', amount: 1380, daysAgo: 9 },
    { title: 'Weekly Meat & Seafood Delivery', category: 'Ingredients', amount: 1520, daysAgo: 16 },
    { title: 'Weekly Meat & Seafood Delivery', category: 'Ingredients', amount: 1410, daysAgo: 23 },
    { title: 'Fresh Produce & Dairy Restock', category: 'Ingredients', amount: 620, daysAgo: 1 },
    { title: 'Fresh Produce & Dairy Restock', category: 'Ingredients', amount: 590, daysAgo: 8 },
    { title: 'Fresh Produce & Dairy Restock', category: 'Ingredients', amount: 640, daysAgo: 15 },
    { title: 'Italian Dry Goods & Oil', category: 'Ingredients', amount: 480, daysAgo: 5 },
    { title: 'Coffee Beans & Tea Supply', category: 'Ingredients', amount: 310, daysAgo: 10 },
    { title: 'Takeaway Packaging & Napkins', category: 'Supplies', amount: 245, daysAgo: 6 },
    { title: 'Kitchen Cleaning Chemicals', category: 'Supplies', amount: 165, daysAgo: 14 },
    { title: 'Local Instagram & Google Ads', category: 'Marketing', amount: 350, daysAgo: 7 },
    { title: 'Wood-Fired Oven Maintenance', category: 'Maintenance', amount: 290, daysAgo: 20 },
    { title: 'POS Thermal Receipt Paper Rolls', category: 'Supplies', amount: 85, daysAgo: 0 },
    { title: 'Espresso Machine Descaling', category: 'Maintenance', amount: 140, daysAgo: 3 },
  ];

  await prisma.expense.createMany({
    data: expenseDefs.map((e) => {
      const d = new Date(now);
      d.setDate(d.getDate() - e.daysAgo);
      d.setHours(10, 0, 0, 0);
      return {
        title: e.title,
        category: e.category,
        amount: e.amount,
        date: d,
        userId: manager.id,
      };
    }),
  });

  // 11. Reservations (8: today & upcoming)
  const reservationDefs = [
    { customerName: 'Olivia Bennett', phone: '+1 503 555 2001', partySize: 4, offsetHours: 1, status: ReservationStatus.CONFIRMED, tableIdx: 2, customerIdx: 0, notes: 'Anniversary dinner' },
    { customerName: 'Liam Foster', phone: '+1 503 555 2002', partySize: 2, offsetHours: 2, status: ReservationStatus.PENDING, tableIdx: null, customerIdx: 1, notes: 'Terrace preferred' },
    { customerName: 'Emma Rodriguez', phone: '+1 503 555 2003', partySize: 6, offsetHours: 3, status: ReservationStatus.PENDING, tableIdx: 13, customerIdx: 2, notes: 'Birthday celebration' },
    { customerName: 'Noah Kim', phone: '+1 503 555 2004', partySize: 4, offsetHours: 4, status: ReservationStatus.CONFIRMED, tableIdx: 5, customerIdx: 3, notes: null },
    { customerName: 'Sophia Nguyen', phone: '+1 503 555 2007', partySize: 8, offsetHours: 26, status: ReservationStatus.PENDING, tableIdx: 14, customerIdx: 6, notes: 'Team lunch' },
    { customerName: 'Mason Clark', phone: '+1 503 555 2010', partySize: 2, offsetHours: 28, status: ReservationStatus.CONFIRMED, tableIdx: 0, customerIdx: 9, notes: null },
    { customerName: 'Harper Ross', phone: '+1 503 555 2015', partySize: 4, offsetHours: -2, status: ReservationStatus.COMPLETED, tableIdx: 3, customerIdx: 14, notes: null },
    { customerName: 'Ethan Hughes', phone: '+1 503 555 2012', partySize: 3, offsetHours: 50, status: ReservationStatus.PENDING, tableIdx: null, customerIdx: 11, notes: 'High chair needed' },
  ];

  for (const r of reservationDefs) {
    const dt = new Date(now.getTime() + r.offsetHours * 3600 * 1000);
    await prisma.reservation.create({
      data: {
        customerName: r.customerName,
        phone: r.phone,
        partySize: r.partySize,
        dateTime: dt,
        status: r.status,
        notes: r.notes,
        tableId: r.tableIdx !== null ? tables[r.tableIdx].id : null,
        customerId: customers[r.customerIdx].id,
      },
    });
  }

  // 12. ~300 Historical Paid Orders over the last 60 days (including ~10 today & ~10 yesterday)
  const taxRate = Number(settings.taxRate);
  const loyaltyRate = Number(settings.loyaltyRate);
  const customerStats = new Map<string, { visits: number; totalSpent: number; loyaltyPoints: number }>();

  const buildOrderPayload = (createdAt: Date, isActive = false, forcedStatus?: OrderStatus, forcedTableId?: string) => {
    const typeRoll = rng();
    const type: OrderType = forcedTableId
      ? OrderType.DINE_IN
      : typeRoll < 0.58
      ? OrderType.DINE_IN
      : typeRoll < 0.84
      ? OrderType.TAKEAWAY
      : OrderType.DELIVERY;

    const itemCount = randInt(1, 4);
    const chosenItems = [];
    for (let j = 0; j < itemCount; j++) {
      const mi = pick(menuItems);
      const qty = rng() < 0.72 ? 1 : randInt(2, 3);
      const selectedAddons = mi.addons.length > 0 && rng() < 0.35 ? [pick(mi.addons)] : [];
      const addonSum = selectedAddons.reduce((s, a) => s + a.price, 0);
      const unitPrice = round2(mi.price + addonSum);
      const lineTotal = round2(unitPrice * qty);
      chosenItems.push({
        menuItemId: mi.id,
        name: mi.name,
        price: unitPrice,
        quantity: qty,
        addons: selectedAddons,
        notes: rng() < 0.12 ? pick(['No onions', 'Extra spicy', 'Sauce on side', 'Well done']) : null,
        status: isActive
          ? forcedStatus === OrderStatus.READY
            ? OrderItemStatus.READY
            : forcedStatus === OrderStatus.PREPARING
            ? OrderItemStatus.PREPARING
            : OrderItemStatus.PENDING
          : OrderItemStatus.SERVED,
        total: lineTotal,
        createdAt,
      });
    }

    const subtotal = round2(chosenItems.reduce((s, i) => s + i.total, 0));

    let discount: typeof discWelcome | null = null;
    let discountAmount = 0;
    if (!isActive && rng() < 0.16) {
      const candidate = pick(discounts);
      if (subtotal >= Number(candidate.minOrder)) {
        discount = candidate;
        discountAmount =
          candidate.type === DiscountType.PERCENT
            ? round2((subtotal * Number(candidate.value)) / 100)
            : round2(Math.min(Number(candidate.value), subtotal));
      }
    }

    const afterDiscount = Math.max(0, round2(subtotal - discountAmount));
    const serviceCharge = 0;
    const taxAmount = round2((afterDiscount * taxRate) / 100);
    const total = round2(afterDiscount + serviceCharge + taxAmount);

    const customer = rng() < 0.65 ? pick(customers) : null;
    const staff = pick(orderStaff);
    const tableId = forcedTableId ?? (type === OrderType.DINE_IN ? pick(tables).id : null);

    const methodRoll = rng();
    const method: PaymentMethod =
      methodRoll < 0.48 ? PaymentMethod.CARD : methodRoll < 0.82 ? PaymentMethod.CASH : PaymentMethod.MOBILE;
    const tendered = method === PaymentMethod.CASH ? Math.ceil(total / 5) * 5 : total;
    const change = round2(Math.max(tendered - total, 0));

    if (!isActive && customer) {
      const prev = customerStats.get(customer.id) ?? { visits: 0, totalSpent: 0, loyaltyPoints: 0 };
      prev.visits += 1;
      prev.totalSpent = round2(prev.totalSpent + total);
      prev.loyaltyPoints += Math.floor(total * loyaltyRate);
      customerStats.set(customer.id, prev);
    }

    const completedAt = isActive ? null : new Date(createdAt.getTime() + randInt(15, 45) * 60 * 1000);

    return {
      type,
      status: isActive ? (forcedStatus ?? OrderStatus.PENDING) : OrderStatus.COMPLETED,
      paymentStatus: isActive ? PaymentStatus.UNPAID : PaymentStatus.PAID,
      tableId,
      customerId: customer?.id ?? null,
      userId: staff.id,
      discountId: discount?.id ?? null,
      guests: type === OrderType.DINE_IN ? randInt(1, 6) : 1,
      subtotal,
      discountAmount,
      serviceCharge,
      taxAmount,
      total,
      paidAmount: isActive ? 0 : total,
      deliveryAddress: type === OrderType.DELIVERY ? customer?.address ?? '520 SW Oak St, Portland, OR' : null,
      completedAt,
      createdAt,
      items: { create: chosenItems },
      payments: isActive
        ? undefined
        : {
            create: {
              amount: total,
              tendered,
              change,
              method,
              reference: method === PaymentMethod.CARD ? `AUTH-${randInt(100000, 999999)}` : null,
              receivedById: staff.id,
              createdAt: completedAt ?? createdAt,
            },
          },
    };
  };

  // Generate timestamps for 300 historical orders:
  // - 10 orders today (earlier today so dashboard & hourlySales look great)
  // - 10 orders yesterday (for salesChange / ordersChange)
  // - 280 orders across days 2..59
  const historicalTimestamps: Date[] = [];

  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const currentHour = Math.max(now.getHours(), 1);
  for (let i = 0; i < 10; i++) {
    const d = new Date(todayStart);
    const h = Math.min(currentHour, Math.max(0, Math.floor((i / 10) * currentHour)));
    d.setHours(h, randInt(0, 55), randInt(0, 59), 0);
    if (d > now) d.setTime(now.getTime() - randInt(5, 40) * 60 * 1000);
    historicalTimestamps.push(d);
  }

  for (let i = 0; i < 10; i++) {
    const d = new Date(todayStart);
    d.setDate(d.getDate() - 1);
    d.setHours(randInt(10, 21), randInt(0, 59), randInt(0, 59), 0);
    historicalTimestamps.push(d);
  }

  for (let i = 0; i < 280; i++) {
    const daysAgo = randInt(2, 59);
    const d = new Date(todayStart);
    d.setDate(d.getDate() - daysAgo);
    d.setHours(randInt(10, 22), randInt(0, 59), randInt(0, 59), 0);
    historicalTimestamps.push(d);
  }

  historicalTimestamps.sort((a, b) => a.getTime() - b.getTime());

  // Insert in batches of 20
  const BATCH = 20;
  for (let i = 0; i < historicalTimestamps.length; i += BATCH) {
    const slice = historicalTimestamps.slice(i, i + BATCH);
    await Promise.all(
      slice.map((ts) =>
        prisma.order.create({
          data: buildOrderPayload(ts, false),
        }),
      ),
    );
  }

  // Update customer stats
  await Promise.all(
    Array.from(customerStats.entries()).map(([id, stats]) =>
      prisma.customer.update({
        where: { id },
        data: stats,
      }),
    ),
  );

  // 13. 5 Active Orders on 5 occupied tables for live Kitchen & Tables screens
  const activeConfigs: { tableIdx: number; status: OrderStatus; minsAgo: number }[] = [
    { tableIdx: 0, status: OrderStatus.PENDING, minsAgo: 4 },
    { tableIdx: 2, status: OrderStatus.PENDING, minsAgo: 8 },
    { tableIdx: 4, status: OrderStatus.PREPARING, minsAgo: 14 },
    { tableIdx: 8, status: OrderStatus.PREPARING, minsAgo: 19 },
    { tableIdx: 13, status: OrderStatus.READY, minsAgo: 25 },
  ];

  for (const cfg of activeConfigs) {
    const table = tables[cfg.tableIdx];
    const ts = new Date(now.getTime() - cfg.minsAgo * 60 * 1000);
    await prisma.order.create({
      data: buildOrderPayload(ts, true, cfg.status, table.id),
    });
    await prisma.diningTable.update({
      where: { id: table.id },
      data: { status: TableStatus.OCCUPIED },
    });
  }

  // Mark one table as RESERVED and one as CLEANING for variety
  await prisma.diningTable.update({
    where: { id: tables[5].id },
    data: { status: TableStatus.RESERVED },
  });
  await prisma.diningTable.update({
    where: { id: tables[6].id },
    data: { status: TableStatus.CLEANING },
  });

  // 14. Seed a few initial activity logs
  await prisma.activityLog.createMany({
    data: [
      { userId: admin.id, action: 'SYSTEM_SEEDED', entity: 'Setting', entityId: 'default', details: { restaurant: "Sarder's Kitchen" } },
      { userId: manager.id, action: 'INVENTORY_AUDITED', entity: 'InventoryItem', details: { itemsChecked: inventoryDefs.length } },
      { userId: cashier.id, action: 'SHIFT_OPENED', entity: 'User', entityId: cashier.id, details: { register: 'POS-1' } },
    ],
  });

  console.log('✅ Seed complete!');
  console.log(`   Users: 5 | Categories: ${categoryDefs.length} | Menu Items: ${menuItems.length}`);
  console.log(`   Tables: ${tables.length} | Customers: ${customers.length} | Inventory: ${inventoryDefs.length}`);
  console.log(`   Orders: ${historicalTimestamps.length} historical + ${activeConfigs.length} active`);
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
