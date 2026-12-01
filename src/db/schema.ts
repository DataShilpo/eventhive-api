
export const SCHEMA_SQL = `
-- EventHive schema
-- All constraints enforced at the database level in addition to app-level checks.

CREATE TABLE IF NOT EXISTS users (
  id            BIGSERIAL PRIMARY KEY,
  name          TEXT        NOT NULL,
  email         TEXT        NOT NULL,
  password      TEXT        NOT NULL,
  role          TEXT        NOT NULL DEFAULT 'attendee'
                CHECK (role IN ('attendee', 'organizer')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- case-insensitive unique email (citext-free portable approach)
CREATE UNIQUE INDEX IF NOT EXISTS uq_users_email_lower ON users (LOWER(email));

CREATE TABLE IF NOT EXISTS events (
  id              BIGSERIAL PRIMARY KEY,
  title           TEXT        NOT NULL,
  description     TEXT        NOT NULL,
  category        TEXT        NOT NULL,
  date            TIMESTAMPTZ NOT NULL,
  location        TEXT        NOT NULL,
  total_seats     INTEGER     NOT NULL CHECK (total_seats > 0),
  available_seats INTEGER     NOT NULL CHECK (available_seats >= 0 AND available_seats <= total_seats),
  price           NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
  organizer_id    BIGINT      NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS bookings (
  id             BIGSERIAL PRIMARY KEY,
  event_id       BIGINT      NOT NULL REFERENCES events (id) ON DELETE CASCADE,
  attendee_id    BIGINT      NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  tickets_booked INTEGER     NOT NULL CHECK (tickets_booked > 0),
  total_price    NUMERIC(10, 2) NOT NULL CHECK (total_price >= 0),
  status         TEXT        NOT NULL DEFAULT 'confirmed'
                 CHECK (status IN ('confirmed', 'cancelled')),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_events_organizer ON events (organizer_id);
CREATE INDEX IF NOT EXISTS idx_events_created_at ON events (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bookings_attendee ON bookings (attendee_id);
CREATE INDEX IF NOT EXISTS idx_bookings_event_status ON bookings (event_id, status);

-- auto-refresh updated_at on any row update
CREATE OR REPLACE FUNCTION refresh_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION refresh_updated_at();

DROP TRIGGER IF EXISTS trg_events_updated_at ON events;
CREATE TRIGGER trg_events_updated_at BEFORE UPDATE ON events
  FOR EACH ROW EXECUTE FUNCTION refresh_updated_at();

DROP TRIGGER IF EXISTS trg_bookings_updated_at ON bookings;
CREATE TRIGGER trg_bookings_updated_at BEFORE UPDATE ON bookings
  FOR EACH ROW EXECUTE FUNCTION refresh_updated_at();
`;
