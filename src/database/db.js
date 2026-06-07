const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');
require('dotenv').config();

const dbPath = process.env.DATABASE_PATH || './data/teams.db';
const fullPath = path.resolve(process.cwd(), dbPath);
fs.mkdirSync(path.dirname(fullPath), { recursive: true });

const db = new Database(fullPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

module.exports = { db };
