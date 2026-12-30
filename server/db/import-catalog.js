import dotenv from 'dotenv';
import { createHash } from 'node:crypto';
import { seedProducts } from '../data.js';
import { databaseConfigured, pool } from './client.js';

dotenv.config();

const ifEmptyOnly = process.argv.includes('--if-empty');
const importEnabled = process.env.IMPORT_STARTER_CATALOG === 'true';

// When invoked via startup (`--if-empty`), require explicit opt-in so production
// restarts never modify or unexpectedly populate a live database.
if (ifEmptyOnly && !importEnabled) {
  console.log('Starter catalog import skipped (IMPORT_STARTER_CATALOG is not "true").');
  process.exit(0);
}

if (!databaseConfigured || !pool) {
  throw new Error('Set DATABASE_URL before importing the starter catalog.');
}

const stableUuid = (value) => {
  const hex = createHash('sha1').update(value).digest('hex').slice(0, 32).split('');
  hex[12] = '5';
  hex[16] = ((Number.parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
  const valueHex = hex.join('');
  return `${valueHex.slice(0, 8)}-${valueHex.slice(8, 12)}-${valueHex.slice(12, 16)}-${valueHex.slice(16, 20)}-${valueHex.slice(20)}`;
};

const main = async () => {
  const client = await pool.connect();
  try {
    await client.query('SELECT pg_advisory_lock(74103822)');

    if (ifEmptyOnly) {
      const existing = await client.query('SELECT COUNT(*)::int AS count FROM products');
      if (existing.rows[0].count > 0) {
        console.log(`Starter catalog import skipped (${existing.rows[0].count} products already exist).`);
        return;
      }
    }

    await client.query('BEGIN');
    try {
      const categoryIds = new Map();
      const names = [...new Set(seedProducts.map((product) => product.category))];

      for (const name of names) {
        const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        const id = stableUuid(`category:${slug}`);
        await client.query(
          `INSERT INTO categories (id, name, slug, description)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT DO NOTHING`,
          [id, name, slug, `${name} products`],
        );
        const result = await client.query(
          'SELECT id FROM categories WHERE slug = $1 OR name = $2 LIMIT 1',
          [slug, name],
        );
        if (!result.rows[0]?.id) {
          throw new Error(`Category could not be resolved during import: ${name}`);
        }
        categoryIds.set(name, result.rows[0].id);
      }

      let insertedCount = 0;
      for (const product of seedProducts) {
        const id = stableUuid(`product:${product.id}`);
        const sku = `BUO-${product.id.toUpperCase()}`;
        const inserted = await client.query(
          `INSERT INTO products (
             id, name, brand, category_id, description, price, discount, images,
             variants, specifications, rating, review_count, stock, availability,
             warranty, featured, trending, sku
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9::jsonb, $10::jsonb,
                   $11, $12, $13, $14, $15, $16, $17, $18)
           ON CONFLICT (name, brand) DO NOTHING
           RETURNING id`,
          [
            id,
            product.name,
            product.brand,
            categoryIds.get(product.category),
            product.description,
            product.price,
            product.discount,
            JSON.stringify(product.images),
            JSON.stringify(product.variants),
            JSON.stringify(product.specifications),
            product.rating,
            product.reviewCount,
            product.stock,
            product.availability,
            product.warranty,
            product.featured || false,
            product.trending || false,
            sku,
          ],
        );
        if (inserted.rowCount) insertedCount += 1;

        const productId = inserted.rows[0]?.id || (await client.query(
          'SELECT id FROM products WHERE name = $1 AND brand = $2 LIMIT 1',
          [product.name, product.brand],
        )).rows[0]?.id;
        if (!productId) {
          throw new Error(`Imported product could not be resolved: ${product.name}`);
        }

        await client.query(
          `INSERT INTO inventory (id, product_id, current_stock, reserved_stock, available_stock)
           VALUES ($1, $2, $3, 0, $3)
           ON CONFLICT (product_id) DO NOTHING`,
          [stableUuid(`inventory:${product.id}`), productId, product.stock],
        );
      }

      await client.query('COMMIT');
      console.log(`Starter catalog import complete: ${names.length} categories checked, ${insertedCount} new products inserted (no users or demo credentials created).`);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    }
  } finally {
    await client.query('SELECT pg_advisory_unlock(74103822)');
    client.release();
    await pool.end();
  }
};

await main();
