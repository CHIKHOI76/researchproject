const mysql = require('mysql2');

// Create connection to the database
const connection = mysql.createConnection({
  host: 'localhost',
  user: 'root',     // default MySQL user
  password: 'Tck112233@', // password you set when installing MySQL
  database: 'bookstore'      // database created in setup
});

connection.connect((err) => {
  if (err) {
    console.error('Connection error: ' + err.stack);
    return;
  }
  console.log('Database connected successfully!');
});

module.exports = connection;