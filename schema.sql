-- PricePeak MySQL Schema (Idempotent — safe to re-run)
-- All product prices seeded by db/seed.js are SAMPLE PRICES for demo comparison, not live retailer data.

CREATE TABLE IF NOT EXISTS Users (
  user_id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS Categories (
  category_id INT AUTO_INCREMENT PRIMARY KEY,
  category_name VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS Platforms (
  platform_id INT AUTO_INCREMENT PRIMARY KEY,
  platform_name VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS Products (
  product_id INT AUTO_INCREMENT PRIMARY KEY,
  product_name VARCHAR(255) NOT NULL UNIQUE,
  category_id INT NOT NULL,
  brand VARCHAR(100) NOT NULL,
  image_url VARCHAR(500) DEFAULT NULL,
  description TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (category_id) REFERENCES Categories(category_id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS Listings (
  listing_id INT AUTO_INCREMENT PRIMARY KEY,
  product_id INT NOT NULL,
  platform_id INT NOT NULL,
  price DECIMAL(10, 2) NOT NULL,
  product_url VARCHAR(500) NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY unique_product_platform (product_id, platform_id),
  FOREIGN KEY (product_id) REFERENCES Products(product_id) ON DELETE CASCADE,
  FOREIGN KEY (platform_id) REFERENCES Platforms(platform_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS Wishlist (
  wishlist_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  product_id INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY unique_user_product (user_id, product_id),
  FOREIGN KEY (user_id) REFERENCES Users(user_id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES Products(product_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS SearchCache (
  cache_key VARCHAR(255) PRIMARY KEY,
  query_text VARCHAR(255) NOT NULL,
  results_json LONGTEXT NOT NULL,
  source VARCHAR(50) NOT NULL DEFAULT 'serper_live',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  expires_at DATETIME NOT NULL
);

INSERT IGNORE INTO Platforms (platform_name) VALUES
  ('Amazon'),
  ('Flipkart');

INSERT IGNORE INTO Categories (category_name) VALUES
  ('Phones'),
  ('Laptops'),
  ('Headphones'),
  ('Watches'),
  ('TVs'),
  ('Home Appliances'),
  ('Fashion');
