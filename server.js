import express from 'express';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcrypt';
import session from 'express-session';

// Initialize environment variables
dotenv.config();

// Create Express app
const app = express();
const PORT = process.env.PORT || 3000;

// Get __dirname equivalent in ES module
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({
  secret: process.env.SESSION_SECRET || 'scm-connect-secret',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 3600000 } // 1 hour
}));

// Database connection
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'scm_connect',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Test database connection
async function testConnection() {
  try {
    const connection = await pool.getConnection();
    console.log('Database connected successfully');
    connection.release();
  } catch (error) {
    console.error('Database connection failed:', error);
  }
}

testConnection();

// Create database tables if they don't exist
async function initializeDatabase() {
  try {
    const connection = await pool.getConnection();
    
    // Users table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(50) NOT NULL UNIQUE,
        password VARCHAR(255) NOT NULL,
        role ENUM('admin', 'user') NOT NULL DEFAULT 'user',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    // Products table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS products (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        quantity INT NOT NULL DEFAULT 0,
        length FLOAT,
        width FLOAT,
        height FLOAT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);
    
    // Quality table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS quality (
        id INT AUTO_INCREMENT PRIMARY KEY,
        product_id INT NOT NULL,
        manufactured_quantity INT NOT NULL,
        quality_status ENUM('approved', 'not approved') NOT NULL,
        remark TEXT,
        date DATE NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (product_id) REFERENCES products(id)
      )
    `);
    
    // Inventory table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS inventory (
        id INT AUTO_INCREMENT PRIMARY KEY,
        product_id INT NOT NULL,
        available_quantity INT NOT NULL,
        manufacturing_date DATE NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (product_id) REFERENCES products(id)
      )
    `);
    
    // Dispatch table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS dispatch (
        id INT AUTO_INCREMENT PRIMARY KEY,
        product_id INT NOT NULL,
        quantity INT NOT NULL,
        vehicle_no VARCHAR(20) NOT NULL,
        dispatch_date DATE NOT NULL,
        destination VARCHAR(100) NOT NULL,
        invoice_no VARCHAR(50) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (product_id) REFERENCES products(id)
      )
    `);
    
    // Create default admin user if not exists
    const [users] = await connection.query('SELECT * FROM users WHERE username = ?', ['admin']);
    
    if (users.length === 0) {
      const hashedPassword = await bcrypt.hash('admin123', 10);
      await connection.query(
        'INSERT INTO users (username, password, role) VALUES (?, ?, ?)',
        ['admin', hashedPassword, 'admin']
      );
      console.log('Default admin user created');
    }
    
    connection.release();
    console.log('Database tables initialized');
  } catch (error) {
    console.error('Error initializing database:', error);
  }
}

initializeDatabase();

// Authentication middleware
function isAuthenticated(req, res, next) {
  if (req.session.user) {
    return next();
  }
  res.status(401).json({ message: 'Unauthorized' });
}

function isAdmin(req, res, next) {
  if (req.session.user && req.session.user.role === 'admin') {
    return next();
  }
  res.status(403).json({ message: 'Forbidden' });
}

// Routes
// Login route
app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    
    const [users] = await pool.query('SELECT * FROM users WHERE username = ?', [username]);
    
    if (users.length === 0) {
      return res.status(401).json({ message: 'Invalid username or password' });
    }
    
    const user = users[0];
    const passwordMatch = await bcrypt.compare(password, user.password);
    
    if (!passwordMatch) {
      return res.status(401).json({ message: 'Invalid username or password' });
    }
    
    // Set user in session
    req.session.user = {
      id: user.id,
      username: user.username,
      role: user.role
    };
    
    res.json({ 
      message: 'Login successful',
      user: {
        username: user.username,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Logout route
app.get('/api/logout', (req, res) => {
  req.session.destroy();
  res.json({ message: 'Logged out successfully' });
});

// Product routes
app.get('/api/products', isAuthenticated, async (req, res) => {
  try {
    const [products] = await pool.query('SELECT * FROM products');
    res.json(products);
  } catch (error) {
    console.error('Error fetching products:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

app.post('/api/products', isAdmin, async (req, res) => {
  try {
    const { name, quantity, length, width, height } = req.body;
    
    const [result] = await pool.query(
      'INSERT INTO products (name, quantity, length, width, height) VALUES (?, ?, ?, ?, ?)',
      [name, quantity, length, width, height]
    );
    
    res.status(201).json({ 
      id: result.insertId,
      name,
      quantity,
      length,
      width,
      height
    });
  } catch (error) {
    console.error('Error creating product:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

app.put('/api/products/:id', isAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, quantity, length, width, height } = req.body;
    
    await pool.query(
      'UPDATE products SET name = ?, quantity = ?, length = ?, width = ?, height = ? WHERE id = ?',
      [name, quantity, length, width, height, id]
    );
    
    res.json({ message: 'Product updated successfully' });
  } catch (error) {
    console.error('Error updating product:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Quality routes
app.get('/api/quality', isAuthenticated, async (req, res) => {
  try {
    const [quality] = await pool.query(`
      SELECT q.*, p.name as product_name 
      FROM quality q
      JOIN products p ON q.product_id = p.id
      ORDER BY q.date DESC
    `);
    res.json(quality);
  } catch (error) {
    console.error('Error fetching quality records:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

app.post('/api/quality', isAdmin, async (req, res) => {
  try {
    const { product_id, manufactured_quantity, quality_status, remark, date } = req.body;
    
    const [result] = await pool.query(
      'INSERT INTO quality (product_id, manufactured_quantity, quality_status, remark, date) VALUES (?, ?, ?, ?, ?)',
      [product_id, manufactured_quantity, quality_status, remark, date]
    );
    
    // If approved, update inventory
    if (quality_status === 'approved') {
      // Check if product exists in inventory
      const [inventory] = await pool.query(
        'SELECT * FROM inventory WHERE product_id = ?',
        [product_id]
      );
      
      if (inventory.length > 0) {
        // Update existing inventory
        await pool.query(
          'UPDATE inventory SET available_quantity = available_quantity + ?, manufacturing_date = ? WHERE product_id = ?',
          [manufactured_quantity, date, product_id]
        );
      } else {
        // Create new inventory entry
        await pool.query(
          'INSERT INTO inventory (product_id, available_quantity, manufacturing_date) VALUES (?, ?, ?)',
          [product_id, manufactured_quantity, date]
        );
      }
      
      // Update product quantity
      await pool.query(
        'UPDATE products SET quantity = quantity + ? WHERE id = ?',
        [manufactured_quantity, product_id]
      );
    }
    
    res.status(201).json({ id: result.insertId });
  } catch (error) {
    console.error('Error creating quality record:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Inventory routes
app.get('/api/inventory', isAuthenticated, async (req, res) => {
  try {
    const [inventory] = await pool.query(`
      SELECT i.*, p.name as product_name 
      FROM inventory i
      JOIN products p ON i.product_id = p.id
    `);
    res.json(inventory);
  } catch (error) {
    console.error('Error fetching inventory:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Dispatch routes
app.get('/api/dispatch', isAuthenticated, async (req, res) => {
  try {
    const [dispatch] = await pool.query(`
      SELECT d.*, p.name as product_name 
      FROM dispatch d
      JOIN products p ON d.product_id = p.id
      ORDER BY d.dispatch_date DESC
    `);
    res.json(dispatch);
  } catch (error) {
    console.error('Error fetching dispatch records:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

app.post('/api/dispatch', isAdmin, async (req, res) => {
  try {
    const { product_id, quantity, vehicle_no, dispatch_date, destination, invoice_no } = req.body;
    
    // Check if enough inventory is available
    const [inventory] = await pool.query(
      'SELECT available_quantity FROM inventory WHERE product_id = ?',
      [product_id]
    );
    
    if (inventory.length === 0 || inventory[0].available_quantity < quantity) {
      return res.status(400).json({ message: 'Not enough inventory available' });
    }
    
    // Create dispatch record
    const [result] = await pool.query(
      'INSERT INTO dispatch (product_id, quantity, vehicle_no, dispatch_date, destination, invoice_no) VALUES (?, ?, ?, ?, ?, ?)',
      [product_id, quantity, vehicle_no, dispatch_date, destination, invoice_no]
    );
    
    // Update inventory
    await pool.query(
      'UPDATE inventory SET available_quantity = available_quantity - ? WHERE product_id = ?',
      [quantity, product_id]
    );
    
    // Update product quantity
    await pool.query(
      'UPDATE products SET quantity = quantity - ? WHERE id = ?',
      [quantity, product_id]
    );
    
    res.status(201).json({ id: result.insertId });
  } catch (error) {
    console.error('Error creating dispatch record:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Serve the main HTML file for all routes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start the server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

export { pool };