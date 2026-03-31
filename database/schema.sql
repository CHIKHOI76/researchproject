CREATE DATABASE IF NOT EXISTS bookstore;
USE bookstore;

CREATE TABLE IF NOT EXISTS books (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  author VARCHAR(255),
  price DECIMAL(10,2),
  image VARCHAR(255),
  description TEXT
);

CREATE TABLE IF NOT EXISTS cart (
  id INT AUTO_INCREMENT PRIMARY KEY,
  book_id INT,
  FOREIGN KEY (book_id) REFERENCES books(id)
);

CREATE TABLE IF NOT EXISTS tracker_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  url VARCHAR(500),
  action VARCHAR(100),
  time DATETIME DEFAULT CURRENT_TIMESTAMP,
  is_malicious BOOLEAN DEFAULT FALSE,
  confidence_score DECIMAL(5,4)
);

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(100) UNIQUE NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  role ENUM('user', 'admin') DEFAULT 'user',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS orders (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  total_price DECIMAL(10,2) NOT NULL,
  items TEXT NOT NULL,
  shipping_address TEXT,
  status ENUM('pending','processing','shipped','delivered','cancelled') DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Insert sample books
INSERT INTO books (title, author, price, image, description) VALUES
('The Great Gatsby', 'F. Scott Fitzgerald', 10.99, 'https://via.placeholder.com/200x300?text=Gatsby', 'A classic American novel about the Jazz Age.'),
('1984', 'George Orwell', 9.99, 'https://via.placeholder.com/200x300?text=1984', 'A dystopian social science fiction novel.'),
('To Kill a Mockingbird', 'Harper Lee', 12.99, 'https://via.placeholder.com/200x300?text=Mockingbird', 'A novel about racial injustice in the American South.');

-- Insert sample users
INSERT INTO users (username, email, password, role) VALUES
('admin', 'admin@bookstore.com', 'admin123', 'admin'),
('user', 'user@bookstore.com', 'user123', 'user');
