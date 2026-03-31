const express = require("express");
const cors = require("cors");
const mysql = require("mysql2");
const bcrypt = require("bcryptjs");

const app = express();
app.use(cors());
app.use(express.json());

// --- CẤU HÌNH KẾT NỐI DB ---
const db = mysql.createConnection({
  host: "localhost",
  user: "root",
  password: "Tck112233@", // Mật khẩu của bạn
  database: "bookstore"
});

db.connect((err) => {
  if (err) {
    console.error("❌ Không thể kết nối MySQL:", err.message);
  } else {
    console.log("✅ Đã kết nối Database MySQL");
    bootstrapDatabase(); // Khởi tạo các bảng và cột cần thiết
  }
});

// --- KHỞI TẠO CẤU TRÚC DB (Bootstrap) ---
function bootstrapDatabase() {
  // 1. Tạo bảng orders
  db.query(`CREATE TABLE IF NOT EXISTS orders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    total_price DECIMAL(10,2) NOT NULL,
    items JSON NOT NULL,
    shipping_address TEXT,
    phone VARCHAR(20),
    status ENUM('pending','processing','shipped','delivered','cancelled') DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  )`);

  // 2. Tạo User Admin mặc định (admin/admin)
  const hash = bcrypt.hashSync('admin', 10);
  db.query('SELECT id FROM users WHERE username = ?', ['admin'], (err, res) => {
    if (res.length === 0) {
      db.query('INSERT INTO users (username, email, password, role) VALUES (?, ?, ?, ?)', 
      ['admin', 'admin@bookstore.com', hash, 'admin']);
    }
  });

  // 3. Kiểm tra và bổ sung cột cho bảng orders (Nếu thiếu)
  db.query(`SHOW COLUMNS FROM orders`, (err, rows) => {
    if (err) return;
    const cols = rows.map(r => r.Field);
    if (!cols.includes('shipping_address')) db.query('ALTER TABLE orders ADD COLUMN shipping_address TEXT');
    if (!cols.includes('phone')) db.query('ALTER TABLE orders ADD COLUMN phone VARCHAR(20)');
  });
}

// --- QUẢN LÝ SESSION (TOKEN) ---
const tokens = {}; 

function generateToken(user) {
  // Token chứa username ở đầu để dễ dàng phục hồi sau khi server restart
  const token = `${user.username}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  tokens[token] = { id: user.id, username: user.username, role: user.role };
  return token;
}

// Middleware xác thực người dùng
function authenticate(req, res, next) {
  const auth = req.header('Authorization') || '';
  const token = auth.replace('Bearer ', '').trim();

  if (!token) return res.status(401).json({ error: 'Unauthorized' });

  // Nếu token có trong RAM (Server đang chạy liên tục)
  if (tokens[token]) {
    req.user = tokens[token];
    return next();
  }

  // Nếu Server vừa restart, tìm lại User dựa trên phần đầu của Token
  const usernameFromToken = token.split('-')[0];
  db.query('SELECT id, username, role FROM users WHERE username = ?', [usernameFromToken], (err, results) => {
    if (err || results.length === 0) return res.status(401).json({ error: 'Unauthorized' });
    
    req.user = results[0];
    tokens[token] = req.user; // Nạp lại vào RAM cache
    next();
  });
}

function authorizeAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden: admin only' });
  }
  next();
}

// --- API AUTHENTICATION ---
app.post('/api/register', (req, res) => {
  const { username, email, password } = req.body;
  if (!username || !email || !password) return res.status(400).json({ error: 'Thiếu thông tin' });

  const hashedPassword = bcrypt.hashSync(password, 10);
  db.query('INSERT INTO users (username, email, password, role) VALUES (?, ?, ?, ?)',
    [username, email, hashedPassword, 'user'], (err) => {
      if (err) return res.status(500).json({ error: 'Username hoặc Email đã tồn tại' });
      res.json({ message: 'Registration successful' });
    });
});

app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  db.query('SELECT * FROM users WHERE username = ?', [username], (err, results) => {
    if (err || results.length === 0) return res.status(401).json({ error: 'Sai tài khoản' });

    const user = results[0];
    if (bcrypt.compareSync(password, user.password)) {
      const token = generateToken(user);
      res.json({ token, role: user.role });
    } else {
      res.status(401).json({ error: 'Sai mật khẩu' });
    }
  });
});

// --- API PROFILE (Dành cho trang Profile của bạn) ---
app.get('/api/profile', authenticate, (req, res) => {
  db.query('SELECT username, email, role, created_at FROM users WHERE id = ?', [req.user.id], (err, results) => {
    if (err || results.length === 0) return res.status(404).json({ error: 'User not found' });
    
    const user = results[0];
    const diff = Date.now() - new Date(user.created_at).getTime();
    
    res.json({
      username: user.username,
      email: user.email,
      role: user.role,
      created_at: user.created_at,
      member_since_days: Math.floor(diff / (1000 * 60 * 60 * 24)) || 0
    });
  });
});

app.put('/api/profile', authenticate, (req, res) => {
  const { username, email } = req.body;

  if (!username && !email) {
    return res.status(400).json({ error: 'Phải cung cấp username hoặc email' });
  }

  db.query('SELECT username, email FROM users WHERE id = ?', [req.user.id], (err, results) => {
    if (err || !results.length) return res.status(404).json({ error: 'User not found' });

    const current = results[0];
    const newUsername = (username || current.username).trim();
    const newEmail = (email || current.email).trim();

    if (!newUsername || !newEmail) {
      return res.status(400).json({ error: 'Username và Email không được để trống' });
    }

    db.query('SELECT username, email FROM users WHERE (username = ? OR email = ?) AND id <> ?', [newUsername, newEmail, req.user.id], (err2, dup) => {
      if (err2) return res.status(500).json({ error: 'Lỗi kiểm tra trùng lặp' });
      if (dup.length > 0) {
        const usernameExists = dup.some(u => u.username === newUsername);
        const emailExists = dup.some(u => u.email === newEmail);
        if (usernameExists) return res.status(409).json({ error: 'Username đã tồn tại' });
        if (emailExists) return res.status(409).json({ error: 'Email đã tồn tại' });
        return res.status(409).json({ error: 'Username hoặc Email đã tồn tại' });
      }

      db.query('UPDATE users SET username = ?, email = ? WHERE id = ?', [newUsername, newEmail, req.user.id], (err3) => {
        if (err3) return res.status(500).json({ error: 'Không thể cập nhật profile' });

        // Update in-memory token cache for current user id
        Object.keys(tokens).forEach(token => {
          if (tokens[token].id === req.user.id) {
            tokens[token].username = newUsername;
          }
        });

        req.user.username = newUsername;

        res.json({ message: 'Profile đã được cập nhật', username: newUsername, email: newEmail });
      });
    });
  });
});

app.post('/api/change-password', authenticate, (req, res) => {
  const { current_password, new_password } = req.body;
  if (!current_password || !new_password) {
    return res.status(400).json({ error: 'Cần mật khẩu hiện tại và mật khẩu mới' });
  }

  db.query('SELECT password FROM users WHERE id = ?', [req.user.id], (err, results) => {
    if (err || !results.length) return res.status(404).json({ error: 'User not found' });
    if (!bcrypt.compareSync(current_password, results[0].password)) {
      return res.status(401).json({ error: 'Mật khẩu hiện tại không đúng' });
    }
    const newHash = bcrypt.hashSync(new_password, 10);
    db.query('UPDATE users SET password = ? WHERE id = ?', [newHash, req.user.id], () => {
      res.json({ message: 'Password changed successfully' });
    });
  });
});

// --- API BOOKS ---
app.get("/books", (req, res) => {
  db.query("SELECT * FROM books", (err, result) => {
    res.json(result);
  });
});

app.post('/api/books', authenticate, authorizeAdmin, (req, res) => {
  const { title, price, image, description } = req.body;
  db.query('INSERT INTO books (title, price, image, description) VALUES (?, ?, ?, ?)',
    [title, price, image, description], (err, result) => {
      res.json({ message: 'Added', id: result.insertId });
    });
});

// --- API ORDERS ---
app.post('/api/orders', authenticate, (req, res) => {
  const { items, total_price, shipping_address, phone } = req.body;
  const itemsPayload = JSON.stringify(items);
  db.query('INSERT INTO orders (user_id, total_price, items, shipping_address, phone) VALUES (?, ?, ?, ?, ?)', 
    [req.user.id, total_price, itemsPayload, shipping_address, phone], (err, result) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ message: 'Order created', order_id: result.insertId });
    });
});

app.get('/api/orders/my', authenticate, (req, res) => {
  db.query('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC', [req.user.id], (err, results) => {
    res.json(results);
  });
});

// --- TRACKER & OTHERS ---
app.post("/tracker", (req, res) => {
  const { url, action, time } = req.body;
  db.query("INSERT INTO tracker_logs(url, action, time) VALUES (?, ?, ?)", [url, action, time], () => {
    res.json({ message: "Tracked" });
  });
});

app.listen(4000, () => console.log("🚀 Server AI BookStore đang chạy tại: http://localhost:4000"));