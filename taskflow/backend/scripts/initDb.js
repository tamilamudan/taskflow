import { initDatabase, pool } from '../config/db.js';

async function run() {
  try {
    await initDatabase();
    console.log('TaskFlow database initialized and seeded successfully.');
    await pool.end();
    process.exit(0);
  } catch (err) {
    console.error('Database initialization failed:', err.message);
    try {
      await pool.end();
    } catch {
      // Ignore pool close errors during failure exit
    }
    process.exit(1);
  }
}

run();
