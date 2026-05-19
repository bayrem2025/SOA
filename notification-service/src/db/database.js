const path = require('path');

let db = null;

async function initDatabase() {
  const { createRxDatabase } = require('rxdb');
  const { getRxStorageLoki } = require('rxdb/plugins/storage-lokijs');
  const LokiFsStructuredAdapter = require('lokijs/src/loki-fs-structured-adapter');

  const dbPath = path.join(__dirname, '..', '..', 'notifications.db');

  db = await createRxDatabase({
    name: dbPath,
    storage: getRxStorageLoki({
      adapter: new LokiFsStructuredAdapter()
    }),
    ignoreDuplicate: true
  });

  await db.addCollections({
    notifications: {
      schema: {
        version: 0,
        primaryKey: 'id',
        type: 'object',
        properties: {
          id: { type: 'string', maxLength: 100 },
          patient_id: { type: 'string' },
          type: { type: 'string' },
          message: { type: 'string' },
          appointment_id: { type: 'string' },
          read: { type: 'boolean', default: false },
          created_at: { type: 'string' }
        },
        required: ['id', 'patient_id', 'type', 'message', 'appointment_id', 'read', 'created_at']
      }
    }
  });

  console.log('RxDB database initialized');
  return db;
}

function getDb() {
  if (!db) {
    throw new Error('Database not initialized. Call initDatabase() first.');
  }
  return db;
}

module.exports = { initDatabase, getDb };
