CREATE TABLE IF NOT EXISTS installments (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'Lainnya',
  price BIGINT NOT NULL CHECK (price > 0),
  interest_rate NUMERIC(6,2) NOT NULL DEFAULT 0 CHECK (interest_rate >= 0),
  tenor_months INT NOT NULL CHECK (tenor_months > 0),
  paid_count INT NOT NULL DEFAULT 0 CHECK (paid_count >= 0),
  method TEXT NOT NULL DEFAULT 'anuitas' CHECK (method IN ('anuitas','flat')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_inst_user ON installments (user_id);
