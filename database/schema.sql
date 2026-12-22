-- ============================================================
-- EcoVision AI – PostgreSQL Database Schema
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- ENUMS
-- ============================================================

CREATE TYPE user_role AS ENUM ('admin', 'moderator', 'user');
CREATE TYPE detection_status AS ENUM ('pending', 'processed', 'failed');
CREATE TYPE color_code_type AS ENUM ('GREEN', 'YELLOW', 'RED', 'BLUE');
CREATE TYPE waste_category_type AS ENUM (
    'plastic_bottle', 'paper', 'cardboard', 'glass', 'metal',
    'food_waste', 'organic_waste', 'battery', 'e_waste', 'clothes',
    'wood', 'rubber', 'medicine_waste', 'mask', 'tetrapack',
    'can', 'bottle_cap', 'plastic_bag', 'styrofoam',
    'electronic_component', 'unknown'
);

-- ============================================================
-- USERS
-- ============================================================

CREATE TABLE users (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email           VARCHAR(255) NOT NULL UNIQUE,
    username        VARCHAR(100) NOT NULL UNIQUE,
    full_name       VARCHAR(255) NOT NULL,
    hashed_password VARCHAR(255) NOT NULL,
    role            user_role NOT NULL DEFAULT 'user',
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    is_verified     BOOLEAN NOT NULL DEFAULT FALSE,
    city            VARCHAR(100),
    state           VARCHAR(100),
    country         VARCHAR(100) DEFAULT 'India',
    latitude        DOUBLE PRECISION,
    longitude       DOUBLE PRECISION,
    green_points    INTEGER NOT NULL DEFAULT 0,
    total_detections INTEGER NOT NULL DEFAULT 0,
    total_co2_saved  DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    recycling_rate  DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    avatar_url      TEXT,
    bio             TEXT,
    device_token    TEXT,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    last_login      TIMESTAMP
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_username ON users(username);
CREATE INDEX idx_users_green_points ON users(green_points DESC);
CREATE INDEX idx_users_city ON users(city);

-- ============================================================
-- DETECTIONS
-- ============================================================

CREATE TABLE detections (
    id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id                 UUID REFERENCES users(id) ON DELETE SET NULL,
    image_url               TEXT NOT NULL,
    thumbnail_url           TEXT,
    annotated_image_url     TEXT,
    object_name             VARCHAR(200) NOT NULL,
    waste_category          waste_category_type NOT NULL,
    confidence_score        DOUBLE PRECISION NOT NULL,
    color_code              color_code_type NOT NULL,
    is_recyclable           BOOLEAN NOT NULL DEFAULT FALSE,
    recyclability_reason    TEXT,
    disposal_method         TEXT,
    recycling_instructions  TEXT,
    bounding_boxes          JSONB,
    raw_predictions         JSONB,
    xai_explanation         JSONB,
    estimated_value         DOUBLE PRECISION,
    carbon_saved            DOUBLE PRECISION,
    environmental_impact    TEXT,
    reuse_ideas             TEXT,
    diy_ideas               TEXT,
    latitude                DOUBLE PRECISION,
    longitude               DOUBLE PRECISION,
    city                    VARCHAR(100),
    state                   VARCHAR(100),
    country                 VARCHAR(100),
    device_type             VARCHAR(100),
    source                  VARCHAR(50),
    status                  detection_status NOT NULL DEFAULT 'pending',
    green_points_awarded    INTEGER NOT NULL DEFAULT 0,
    created_at              TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_detections_user_id ON detections(user_id);
CREATE INDEX idx_detections_created_at ON detections(created_at DESC);
CREATE INDEX idx_detections_category ON detections(waste_category);
CREATE INDEX idx_detections_city ON detections(city);
CREATE INDEX idx_detections_recyclable ON detections(is_recyclable);
CREATE INDEX idx_detections_geo ON detections(latitude, longitude) WHERE latitude IS NOT NULL;

-- ============================================================
-- RECYCLING CENTERS
-- ============================================================

CREATE TABLE recycling_centers (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name                VARCHAR(255) NOT NULL,
    address             TEXT NOT NULL,
    latitude            DOUBLE PRECISION NOT NULL,
    longitude           DOUBLE PRECISION NOT NULL,
    city                VARCHAR(100) NOT NULL,
    state               VARCHAR(100) NOT NULL,
    country             VARCHAR(100) NOT NULL DEFAULT 'India',
    pincode             VARCHAR(20),
    accepted_categories JSONB NOT NULL DEFAULT '[]',
    center_type         VARCHAR(100) NOT NULL,
    phone               VARCHAR(20),
    website             TEXT,
    email               VARCHAR(255),
    opening_hours       JSONB,
    is_open_24h         BOOLEAN NOT NULL DEFAULT FALSE,
    rating              DOUBLE PRECISION,
    review_count        INTEGER NOT NULL DEFAULT 0,
    is_verified         BOOLEAN NOT NULL DEFAULT FALSE,
    is_active           BOOLEAN NOT NULL DEFAULT TRUE,
    created_at          TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_centers_city ON recycling_centers(city);
CREATE INDEX idx_centers_geo ON recycling_centers(latitude, longitude);
CREATE INDEX idx_centers_active ON recycling_centers(is_active);

-- ============================================================
-- USER FEEDBACK
-- ============================================================

CREATE TABLE user_feedbacks (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    detection_id        UUID NOT NULL REFERENCES detections(id) ON DELETE CASCADE,
    user_id             UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    is_correct          BOOLEAN NOT NULL,
    correct_category    VARCHAR(100),
    rating              INTEGER CHECK (rating BETWEEN 1 AND 5),
    comment             TEXT,
    created_at          TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_feedbacks_detection ON user_feedbacks(detection_id);
CREATE INDEX idx_feedbacks_user ON user_feedbacks(user_id);

-- ============================================================
-- GREEN POINTS LOG
-- ============================================================

CREATE TABLE green_points_log (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    detection_id    UUID REFERENCES detections(id) ON DELETE SET NULL,
    points          INTEGER NOT NULL,
    reason          VARCHAR(255) NOT NULL,
    balance_after   INTEGER NOT NULL,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_points_log_user ON green_points_log(user_id);

-- ============================================================
-- DAILY STATS
-- ============================================================

CREATE TABLE daily_stats (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    stat_date           DATE NOT NULL UNIQUE,
    total_detections    INTEGER NOT NULL DEFAULT 0,
    unique_users        INTEGER NOT NULL DEFAULT 0,
    recyclable_count    INTEGER NOT NULL DEFAULT 0,
    hazardous_count     INTEGER NOT NULL DEFAULT 0,
    organic_count       INTEGER NOT NULL DEFAULT 0,
    reusable_count      INTEGER NOT NULL DEFAULT 0,
    carbon_saved_ton    DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    recycling_rate      DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    avg_confidence      DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    category_breakdown  JSONB,
    top_city            VARCHAR(100),
    created_at          TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_daily_stats_date ON daily_stats(stat_date DESC);

-- ============================================================
-- MODEL VERSIONS
-- ============================================================

CREATE TABLE model_versions (
    id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    version                 VARCHAR(50) NOT NULL,
    model_path              TEXT NOT NULL,
    description             TEXT,
    is_active               BOOLEAN NOT NULL DEFAULT FALSE,
    map50                   DOUBLE PRECISION,
    map50_95                DOUBLE PRECISION,
    precision               DOUBLE PRECISION,
    recall                  DOUBLE PRECISION,
    f1_score                DOUBLE PRECISION,
    training_epochs         INTEGER,
    training_dataset_size   INTEGER,
    per_class_metrics       JSONB,
    created_at              TIMESTAMP NOT NULL DEFAULT NOW(),
    trained_by              VARCHAR(255)
);

-- ============================================================
-- TRIGGERS
-- ============================================================

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_detections_updated_at BEFORE UPDATE ON detections FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_centers_updated_at BEFORE UPDATE ON recycling_centers FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- VIEWS
-- ============================================================

CREATE OR REPLACE VIEW detection_summary AS
SELECT
    d.id,
    d.object_name,
    d.waste_category,
    d.confidence_score,
    d.is_recyclable,
    d.color_code,
    d.carbon_saved,
    d.green_points_awarded,
    d.city,
    d.state,
    d.created_at,
    u.username,
    u.full_name
FROM detections d
LEFT JOIN users u ON d.user_id = u.id;

CREATE OR REPLACE VIEW user_leaderboard AS
SELECT
    id, username, full_name, city, state, avatar_url,
    green_points, total_detections, total_co2_saved, recycling_rate,
    RANK() OVER (ORDER BY green_points DESC) AS rank
FROM users
WHERE is_active = TRUE;

-- ============================================================
-- FUNCTIONS
-- ============================================================

CREATE OR REPLACE FUNCTION get_nearby_centers(
    p_lat DOUBLE PRECISION,
    p_lng DOUBLE PRECISION,
    p_radius_km DOUBLE PRECISION DEFAULT 10.0
)
RETURNS TABLE (
    id UUID, name TEXT, address TEXT, latitude DOUBLE PRECISION, longitude DOUBLE PRECISION,
    city VARCHAR, center_type VARCHAR, phone VARCHAR, rating DOUBLE PRECISION,
    distance_km DOUBLE PRECISION
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        rc.id, rc.name::TEXT, rc.address::TEXT, rc.latitude, rc.longitude,
        rc.city, rc.center_type, rc.phone, rc.rating,
        (6371 * acos(
            cos(radians(p_lat)) * cos(radians(rc.latitude)) *
            cos(radians(rc.longitude) - radians(p_lng)) +
            sin(radians(p_lat)) * sin(radians(rc.latitude))
        )) AS dist
    FROM recycling_centers rc
    WHERE rc.is_active = TRUE
      AND (6371 * acos(
            cos(radians(p_lat)) * cos(radians(rc.latitude)) *
            cos(radians(rc.longitude) - radians(p_lng)) +
            sin(radians(p_lat)) * sin(radians(rc.latitude))
          )) <= p_radius_km
    ORDER BY dist
    LIMIT 20;
END;
$$ LANGUAGE plpgsql;
