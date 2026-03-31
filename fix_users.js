const mysql = require('mysql2');
const bcrypt = require('bcryptjs');

const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: 'Tck112233@',
  database: 'bookstore'
});

db.connect((err) => {
  if (err) {
    console.error('Connection error:', err);
    return;
  }
  console.log('Connected to database');

  // Delete duplicates, keeping only the first occurrence of each username
  db.query(`
    DELETE FROM users
    WHERE id NOT IN (
      SELECT MIN(id)
      FROM (SELECT * FROM users) t
      GROUP BY username
    )
  `, (err) => {
    if (err) {
      console.error('Delete duplicates error:', err.message);
      db.end();
      return;
    }
    console.log('Deleted duplicate users');

    // Update admin password
    const adminHash = bcrypt.hashSync('admin123', 10);
    db.query('UPDATE users SET password = ? WHERE username = ?', [adminHash, 'admin'], (err) => {
      if (err) {
        console.error('Update admin password error:', err.message);
      } else {
        console.log('Updated admin password');
      }

      // Update user password
      const userHash = bcrypt.hashSync('user123', 10);
      db.query('UPDATE users SET password = ? WHERE username = ?', [userHash, 'user'], (err) => {
        if (err) {
          console.error('Update user password error:', err.message);
        } else {
          console.log('Updated user password');
        }

        // Show final users
        db.query('SELECT username, LENGTH(password) as hash_length FROM users', (err, res) => {
          if (err) {
            console.error('Select error:', err.message);
          } else {
            console.log('Final users:');
            res.forEach(u => console.log(`${u.username}: hash length ${u.hash_length}`));
          }
          db.end();
        });
      });
    });
  });
});