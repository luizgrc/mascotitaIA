-- MascotitaIA — Schema v1
-- Principio: IA describe, backend decide, BD almacena

CREATE DATABASE IF NOT EXISTS mascotita CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE mascotita;

-- Usuarios (dueños de mascotas o quienes reportan avistamientos)
CREATE TABLE IF NOT EXISTS users (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email       VARCHAR(255) NOT NULL UNIQUE,
  name        VARCHAR(100) NOT NULL,
  phone       VARCHAR(30),
  created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Usuario demo para MVP (auth no implementado aún)
INSERT INTO users (id, email, name) VALUES (1, 'demo@mascotita.app', 'Usuario Demo');

-- Reportes de mascotas perdidas (el "cartelito")
CREATE TABLE IF NOT EXISTS lost_pets (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id         INT UNSIGNED NOT NULL,
  name            VARCHAR(100),
  species         ENUM('perro','gato','otro') NOT NULL,
  breed           VARCHAR(100),
  color_primary   VARCHAR(50),
  color_secondary VARCHAR(50),
  size            ENUM('small','medium','large') NOT NULL,
  age_estimate    VARCHAR(50),                        -- "2 años", "cachorro", etc.
  description     TEXT,                               -- descripción libre + lo que describe la IA
  last_seen_lat   DECIMAL(10, 8),
  last_seen_lng   DECIMAL(11, 8),
  last_seen_area  VARCHAR(200),
  image_url       VARCHAR(500) NOT NULL,              -- URL en Cloudflare R2
  status          ENUM('active','found','closed') DEFAULT 'active',
  created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Avistamientos reportados por terceros
CREATE TABLE IF NOT EXISTS sightings (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  reporter_name   VARCHAR(100),
  reporter_phone  VARCHAR(30),
  species         ENUM('perro','gato','otro') NOT NULL,
  breed           VARCHAR(100),
  color_primary   VARCHAR(50),
  color_secondary VARCHAR(50),
  size            ENUM('small','medium','large') NOT NULL,
  description     TEXT,
  seen_lat        DECIMAL(10, 8),
  seen_lng        DECIMAL(11, 8),
  seen_area       VARCHAR(200),
  image_url       VARCHAR(500) NOT NULL,              -- URL en Cloudflare R2
  created_at      DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Atributos extraídos por la IA (separados para no mezclar con datos del usuario)
CREATE TABLE IF NOT EXISTS ai_features (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  entity_type     ENUM('lost_pet','sighting') NOT NULL,
  entity_id       INT UNSIGNED NOT NULL,
  quality_score   TINYINT UNSIGNED,                   -- 0-100, calidad de la imagen
  quality_issues  JSON,                               -- ["blurry", "too_dark", "no_pet_visible"]
  ai_species      VARCHAR(50),
  ai_breed        VARCHAR(100),
  ai_colors       JSON,                               -- ["dorado", "blanco"]
  ai_size         VARCHAR(20),
  ai_markings     TEXT,                               -- manchas, cicatrices, collar, etc.
  ai_description  TEXT,                               -- descripción completa generada por IA
  confidence      TINYINT UNSIGNED,                   -- 0-100
  embedding       MEDIUMTEXT,                         -- JSON array float[] — text-embedding-004 (768 dims)
  processed_at    DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Matches calculados entre lost_pets y sightings
CREATE TABLE IF NOT EXISTS matches (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  lost_pet_id     INT UNSIGNED NOT NULL,
  sighting_id     INT UNSIGNED NOT NULL,
  score           TINYINT UNSIGNED NOT NULL,          -- 0-100
  score_breakdown JSON,                               -- {"species":30,"breed":20,"color":30,"size":20}
  notified_at     DATETIME,
  status          ENUM('pending','notified','confirmed','dismissed') DEFAULT 'pending',
  created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (lost_pet_id) REFERENCES lost_pets(id),
  FOREIGN KEY (sighting_id) REFERENCES sightings(id)
);
