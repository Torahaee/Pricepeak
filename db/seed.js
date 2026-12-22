import 'dotenv/config';
import mysql from 'mysql2/promise';
import { pathToFileURL } from 'url';

const CATEGORY_COLORS = {
  Phones: 'ede9fe/5b21b6',
  Laptops: 'e0f2fe/0369a1',
  Headphones: 'fce7f3/9d174d',
  Watches: 'dcfce7/166534',
  TVs: 'f3e8ff/6b21a8',
  'Home Appliances': 'ffedd5/9a3412',
  Fashion: 'fef3c7/92400e',
};

function makeImageUrl(category, brand) {
  const palette = CATEGORY_COLORS[category] || 'f1f5f9/334155';
  const label = encodeURIComponent(`${brand}\n${category}`);
  return `https://placehold.co/400x400/${palette}?text=${label}`;
}

export const CATALOG = [
  // PHONES (12)
  ['Apple iPhone 15 (128GB)', 'Apple', 'Phones', '6.1-inch Super Retina XDR display, A16 Bionic chip, 48MP main camera.', 66999, 65499],
  ['Apple iPhone 15 Pro (128GB)', 'Apple', 'Phones', 'Titanium design, A17 Pro chip, 48MP pro camera system, USB-C.', 127990, 124999],
  ['Apple iPhone 14 (128GB)', 'Apple', 'Phones', '6.1-inch OLED display, A15 Bionic chip, dual-camera system.', 57999, 55999],
  ['Apple iPhone 13 (128GB)', 'Apple', 'Phones', '6.1-inch Super Retina XDR display, A15 Bionic, great everyday value.', 49999, 48499],
  ['Samsung Galaxy S24 Ultra (256GB)', 'Samsung', 'Phones', '6.8-inch AMOLED 120Hz display, Snapdragon 8 Gen 3, 200MP quad camera.', 119999, 117999],
  ['Samsung Galaxy S24 5G (128GB)', 'Samsung', 'Phones', 'Compact flagship with 6.2-inch Dynamic AMOLED 2X and Galaxy AI.', 74999, 72999],
  ['Samsung Galaxy S23 FE 5G (128GB)', 'Samsung', 'Phones', 'Flagship-inspired 50MP camera, 120Hz AMOLED, IP68 protection.', 36999, 34999],
  ['OnePlus 12R 5G (128GB)', 'OnePlus', 'Phones', '6.78-inch LTPO AMOLED display, Snapdragon 8 Gen 2, 100W fast charging.', 39999, 38999],
  ['OnePlus Nord CE 4 5G (128GB)', 'OnePlus', 'Phones', 'Snapdragon 7 Gen 3, 5500mAh battery, 100W SUPERVOOC charging.', 24999, 23999],
  ['Google Pixel 8a (128GB)', 'Google', 'Phones', 'Tensor G3 processor, 64MP dual camera, 120Hz Actua display.', 49499, 47999],
  ['Xiaomi Redmi Note 13 Pro 5G (256GB)', 'Xiaomi', 'Phones', '200MP OIS camera, 1.5K AMOLED display, 67W turbo charging.', 24999, 25799],
  ['Realme GT 6T 5G (256GB)', 'Realme', 'Phones', 'Snapdragon 7+ Gen 3, 120W SuperVOOC charging, 6000 nits LTPO display.', 31999, 32499],

  // LAPTOPS (10)
  ['Apple MacBook Air M2 (13-inch, 256GB)', 'Apple', 'Laptops', 'Fanless Apple M2 laptop with Liquid Retina display and 18-hour battery.', 89990, 91490],
  ['Apple MacBook Air M3 (13-inch, 256GB)', 'Apple', 'Laptops', 'Next-gen Apple M3 chip with Wi-Fi 6E and Liquid Retina display.', 104990, 102990],
  ['HP Pavilion 15 Laptop (Intel Core i5, 16GB/512GB)', 'HP', 'Laptops', '15.6-inch FHD IPS laptop with backlit keyboard and B&O audio.', 58990, 57490],
  ['HP Victus Gaming Laptop (Ryzen 5, RTX 3050)', 'HP', 'Laptops', '15.6-inch 144Hz FHD gaming laptop with 16GB RAM and 512GB SSD.', 61990, 59990],
  ['Lenovo IdeaPad Slim 5 Laptop (Ryzen 7, 16GB/512GB)', 'Lenovo', 'Laptops', 'Thin-and-light metal laptop with 14-inch WUXGA display.', 62490, 63990],
  ['Lenovo Legion 5 Gaming Laptop (RTX 4060)', 'Lenovo', 'Laptops', 'High-refresh gaming laptop with strong thermals and QHD display.', 114990, 111990],
  ['ASUS ROG Zephyrus G14 Laptop (RTX 4060)', 'ASUS', 'Laptops', 'Compact 14-inch OLED gaming laptop with Ryzen 9 processor.', 154990, 152490],
  ['ASUS Vivobook 16 Laptop (Core i5, 16GB/512GB)', 'ASUS', 'Laptops', 'Spacious 16-inch FHD+ productivity laptop with slim bezels.', 52990, 51490],
  ['Dell Inspiron 15 Laptop (Core i5, 16GB/512GB)', 'Dell', 'Laptops', 'Reliable everyday laptop with 15.6-inch 120Hz FHD display.', 54990, 53490],
  ['Acer Aspire Lite Laptop (Core i5, 16GB/512GB)', 'Acer', 'Laptops', 'Lightweight metal-body laptop suited for students and office work.', 44990, 42990],

  // HEADPHONES (10)
  ['Sony WH-1000XM5 Wireless Headphones', 'Sony', 'Headphones', 'Over-ear active noise cancellation, 30-hour battery, multipoint pairing.', 26990, 27890],
  ['Sony WH-1000XM4 Wireless Headphones', 'Sony', 'Headphones', 'Industry-classic ANC over-ear headphones with Speak-to-Chat.', 19990, 18990],
  ['Sony WF-1000XM5 Earbuds', 'Sony', 'Headphones', 'Compact flagship noise-canceling true wireless earbuds.', 21990, 22490],
  ['Apple AirPods Pro (2nd Generation)', 'Apple', 'Headphones', 'Active Noise Cancellation, Adaptive Transparency, MagSafe USB-C case.', 19990, 18999],
  ['Apple AirPods (3rd Generation)', 'Apple', 'Headphones', 'Spatial Audio earbuds with sweat and water resistance.', 16990, 15999],
  ['Bose QuietComfort Ultra Headphones', 'Bose', 'Headphones', 'Immersive spatial audio headphones with top-tier noise cancellation.', 32900, 34490],
  ['Sennheiser Momentum 4 Wireless Headphones', 'Sennheiser', 'Headphones', 'Audiophile 42mm transducers with up to 60 hours of battery life.', 24990, 25990],
  ['JBL Tune 770NC Wireless Headphones', 'JBL', 'Headphones', 'Adaptive noise cancelling over-ear headphones with 70-hour battery.', 5999, 5499],
  ['OnePlus Buds 3 TWS Earbuds', 'OnePlus', 'Headphones', 'Dual dynamic drivers, 49dB smart ANC, LHDC 5.0 audio.', 5499, 5299],
  ['boAt Rockerz 550 Wireless Headphones', 'boAt', 'Headphones', 'Over-ear budget wireless headphones with 20-hour playback.', 1799, 1599],

  // WATCHES (8)
  ['Apple Watch Series 9 (GPS, 45mm)', 'Apple', 'Watches', 'S9 SiP chip, Always-On Retina display, double tap gesture control.', 38900, 37990],
  ['Apple Watch SE (2nd Gen, 40mm)', 'Apple', 'Watches', 'Essential fitness tracking, crash detection, and watchOS ecosystem.', 24900, 23990],
  ['Samsung Galaxy Watch 6 (44mm, Bluetooth)', 'Samsung', 'Watches', 'Sapphire crystal display, body composition tracking, Wear OS.', 22999, 21999],
  ['Garmin Forerunner 255 GPS Watch', 'Garmin', 'Watches', 'Multi-band GPS running smartwatch with HRV status and 14-day battery.', 31490, 32990],
  ['Amazfit GTR 4 Smartwatch', 'Amazfit', 'Watches', 'Dual-band GPS, 1.43-inch AMOLED display, up to 14-day battery.', 15999, 15299],
  ['Noise ColorFit Pro 5 Max Smartwatch', 'Noise', 'Watches', '1.96-inch AMOLED display, Bluetooth calling, 100+ sports modes.', 3499, 3299],
  ['Fitbit Charge 6 Fitness Watch', 'Fitbit', 'Watches', 'Built-in GPS, heart rate tracking, Google Maps and Wallet support.', 14999, 15499],
  ['Fossil Gen 6 Smartwatch (44mm)', 'Fossil', 'Watches', 'Classic stainless steel smartwatch powered by Wear OS.', 14995, 13995],

  // TVs (8)
  ['Samsung 55-inch Crystal 4K Smart TV', 'Samsung', 'TVs', 'Ultra HD 4K LED TV with Crystal Processor 4K and PurColor.', 44990, 42990],
  ['Samsung 43-inch Crystal 4K UHD TV', 'Samsung', 'TVs', 'Slim Bezel-less 4K smart TV with HDR and voice assistant.', 29990, 28990],
  ['LG 55-inch UR7500 4K Smart LED TV', 'LG', 'TVs', 'webOS 23 smart TV with α5 AI Processor 4K Gen6 and HDR10.', 43990, 41990],
  ['Sony Bravia 55-inch X74L 4K Google TV', 'Sony', 'TVs', '4K Processor X1, Dolby Audio, and built-in Google TV.', 57990, 55990],
  ['Sony Bravia 43-inch 4K Google TV', 'Sony', 'TVs', 'Vibrant 4K HDR picture with Clear Phase audio clarity.', 39990, 38490],
  ['OnePlus 50-inch Y1S Pro 4K Smart TV', 'OnePlus', 'TVs', 'Bezel-less 4K LED TV with Dolby Audio and MEMC.', 30999, 29499],
  ['TCL 55-inch 4K QLED Google TV', 'TCL', 'TVs', 'Quantum Dot 4K display with Dolby Vision and Atmos.', 38990, 36990],
  ['Xiaomi Smart TV X 43-inch 4K Google TV', 'Xiaomi', 'TVs', 'Budget 4K Dolby Vision smart TV with vivid picture engine.', 25999, 24999],

  // HOME APPLIANCES (8)
  ['Dyson V8 Absolute Cordless Vacuum', 'Dyson', 'Home Appliances', 'Lightweight cordless stick vacuum with 40-minute fade-free suction.', 31900, 32990],
  ['Philips Digital Air Fryer (4.1L)', 'Philips', 'Home Appliances', 'Rapid Air technology for low-oil cooking with 7 touch presets.', 7499, 6999],
  ['LG 1.5 Ton 5 Star Dual Inverter Split AC', 'LG', 'Home Appliances', 'Energy-efficient 5-star inverter AC with 6-in-1 cooling.', 44990, 43490],
  ['Samsung 253L 3 Star Inverter Refrigerator', 'Samsung', 'Home Appliances', 'Frost-free double door refrigerator with digital inverter compressor.', 26490, 25990],
  ['Bosch 7 kg Front Load Washing Machine', 'Bosch', 'Home Appliances', 'Fully automatic front load washer with Anti-Tangle and AllergyPlus.', 30990, 29990],
  ['Kent Grand Plus RO Water Purifier', 'Kent', 'Home Appliances', 'RO + UV + UF water purification with TDS control and 9L tank.', 17499, 17999],
  ['Instant Pot Duo 7-in-1 Pressure Cooker (6L)', 'Instant Pot', 'Home Appliances', 'Multi-use electric pressure cooker, slow cooker, and steamer.', 9499, 9999],
  ['IFB 25L Convection Microwave Oven', 'IFB', 'Home Appliances', 'Auto-cook menus, grilling, baking, and stainless steel cavity.', 12990, 12490],

  // FASHION (8)
  ['Nike Air Max SC Men Running Shoes', 'Nike', 'Fashion', 'Breathable mesh upper with visible Air cushioning for daily comfort.', 5495, 5195],
  ['Adidas Ultraboost Light Running Shoes', 'Adidas', 'Fashion', 'Responsive Boost midsole with Primeknit upper for long runs.', 12999, 12499],
  ['Puma Smash v2 Casual Sneakers', 'Puma', 'Fashion', 'Classic low-top suede-inspired sneakers for everyday style.', 2499, 2299],
  ['Levis 511 Slim Fit Denim Jeans', 'Levis', 'Fashion', 'Iconic slim fit stretch denim jeans in classic indigo wash.', 2999, 2799],
  ['Allen Solly Men Cotton Formal Shirt', 'Allen Solly', 'Fashion', 'Slim-fit breathable cotton button-down shirt for office wear.', 1699, 1599],
  ['Tommy Hilfiger Men Leather Wallet', 'Tommy Hilfiger', 'Fashion', 'Genuine leather bifold wallet with multiple card slots.', 2299, 2149],
  ['Ray-Ban Classic Aviator Sunglasses', 'Ray-Ban', 'Fashion', 'Timeless metal frame aviator sunglasses with UV protection.', 7490, 7190],
  ['Fastrack Reflex Casual Backpack (28L)', 'Fastrack', 'Fashion', 'Water-resistant laptop backpack with padded shoulder straps.', 1499, 1349],
];

export async function seedCatalog(conn) {
  // Ensure platforms and categories exist
  await conn.query("INSERT IGNORE INTO Platforms (platform_name) VALUES ('Amazon'), ('Flipkart')");
  const categories = [...new Set(CATALOG.map((item) => item[2]))];
  for (const cat of categories) {
    await conn.query('INSERT IGNORE INTO Categories (category_name) VALUES (?)', [cat]);
  }

  const [catRows] = await conn.query('SELECT category_id, category_name FROM Categories');
  const catMap = Object.fromEntries(catRows.map((r) => [r.category_name, r.category_id]));

  const [platRows] = await conn.query('SELECT platform_id, platform_name FROM Platforms');
  const platMap = Object.fromEntries(platRows.map((r) => [r.platform_name, r.platform_id]));

  for (const [name, brand, category, description, amazonPrice, flipkartPrice] of CATALOG) {
    const categoryId = catMap[category];
    const imageUrl = makeImageUrl(category, brand);

    await conn.query(
      `INSERT INTO Products (product_name, category_id, brand, image_url, description)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         category_id = VALUES(category_id),
         brand = VALUES(brand),
         image_url = VALUES(image_url),
         description = VALUES(description)`,
      [name, categoryId, brand, imageUrl, description]
    );

    const [[prod]] = await conn.query('SELECT product_id FROM Products WHERE product_name = ?', [name]);
    const amazonUrl = `https://www.amazon.in/s?k=${encodeURIComponent(name)}`;
    const flipkartUrl = `https://www.flipkart.com/search?q=${encodeURIComponent(name)}`;

    await conn.query(
      `INSERT INTO Listings (product_id, platform_id, price, product_url)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         price = VALUES(price),
         product_url = VALUES(product_url)`,
      [prod.product_id, platMap.Amazon, amazonPrice, amazonUrl]
    );

    await conn.query(
      `INSERT INTO Listings (product_id, platform_id, price, product_url)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         price = VALUES(price),
         product_url = VALUES(product_url)`,
      [prod.product_id, platMap.Flipkart, flipkartPrice, flipkartUrl]
    );
  }
}

// Allow running directly: node db/seed.js
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  (async () => {
    const conn = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      port: Number(process.env.DB_PORT) || 3306,
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME || 'pricepeak',
      connectTimeout: 10000,
    });
    try {
      await seedCatalog(conn);
      const [[counts]] = await conn.query(`
        SELECT
          (SELECT COUNT(*) FROM Categories) AS categories,
          (SELECT COUNT(*) FROM Products) AS products,
          (SELECT COUNT(*) FROM Platforms) AS platforms,
          (SELECT COUNT(*) FROM Listings) AS listings
      `);
      console.log('Seed completed (idempotent). Counts:', counts);
    } finally {
      await conn.end();
    }
  })().catch((err) => {
    console.error('Seed failed:', err.code, err.message);
    process.exit(1);
  });
}
