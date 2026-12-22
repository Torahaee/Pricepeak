import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mysql from 'mysql2/promise';
import { seedCatalog } from './seed.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function init() {
  const schemaPath = path.resolve(__dirname, '..', 'schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'pricepeak',
    multipleStatements: true,
    connectTimeout: 10000,
  });

  try {
    await conn.query(sql);

    // Safe migration: add image_url column if upgrading from an older table
    const [cols] = await conn.query("SHOW COLUMNS FROM Products LIKE 'image_url'");
    if (cols.length === 0) {
      await conn.query('ALTER TABLE Products ADD COLUMN image_url VARCHAR(500) DEFAULT NULL AFTER brand');
      console.log('Added image_url column to Products.');
    }

    await seedCatalog(conn);

    const [counts] = await conn.query(`
      SELECT
        (SELECT COUNT(*) FROM Categories) AS categories,
        (SELECT COUNT(*) FROM Products) AS products,
        (SELECT COUNT(*) FROM Platforms) AS platforms,
        (SELECT COUNT(*) FROM Listings) AS listings,
        (SELECT COUNT(*) FROM Users) AS users,
        (SELECT COUNT(*) FROM Wishlist) AS wishlist
    `);
    console.log('schema.sql and seed completed successfully.');
    console.log('Counts:', counts[0]);
  } finally {
    await conn.end();
  }
}

init().catch((err) => {
  console.error('Database initialization failed:', err.code, err.message);
  process.exit(1);
});
