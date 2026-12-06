PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  merchant TEXT NOT NULL CHECK (merchant IN ('mercado_livre','shopee')),
  category TEXT NOT NULL,
  price REAL,
  commission_rate REAL,
  affiliate_url TEXT NOT NULL,
  image_url TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS channels (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  channel TEXT NOT NULL UNIQUE CHECK (channel IN ('instagram','facebook_page','tiktok')),
  account_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'not_configured',
  notes TEXT
);

INSERT OR IGNORE INTO channels(channel, account_type, status, notes) VALUES
('instagram','personal','blocked','Conta pessoal mantida; publicação automática desativada'),
('facebook_page','business_page','blocked','Página comercial; publicação bloqueada até autorização oficial da Página'),
('tiktok','creator','pending_approval','Exige aplicativo, autorização e auditoria para publicações públicas');

CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL REFERENCES products(id),
  channel TEXT NOT NULL,
  caption TEXT NOT NULL,
  media_url TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','queued','published','failed','blocked')),
  scheduled_at TEXT,
  external_post_id TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS metrics (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER REFERENCES products(id),
  channel TEXT,
  clicks INTEGER NOT NULL DEFAULT 0,
  sales INTEGER NOT NULL DEFAULT 0,
  commission REAL NOT NULL DEFAULT 0,
  measured_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  level TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

