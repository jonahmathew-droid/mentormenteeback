const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('./db'); // Adjust path as needed

const router = express.Router();

// Mentor Registration
router.post('/register', async (req, res) => {
  const { name, mentor_code, email, password } = req.body;
  try {
    if (!name || !mentor_code || !email || !password) {
      return res.status(400).json({ message: 'All fields are required' });
    }
    const [rows] = await db.query('SELECT * FROM mentors WHERE email = ?', [email]);
    if (rows.length > 0) {
      return res.status(400).json({ message: 'Email already exists' });
    }
    const [codeRows] = await db.query('SELECT * FROM mentors WHERE mentor_code = ?', [mentor_code]);
    if (codeRows.length > 0) {
      return res.status(400).json({ message: 'Mentor Code already exists' });
    }
    const hashedPassword = await bcrypt.hash(password, 10);
    await db.query(
      'INSERT INTO mentors (name, mentor_code, email, password, max_capacity) VALUES (?, ?, ?, ?, ?)',
      [name, mentor_code, email, hashedPassword, 10]
    );
    res.status(201).json({ message: '✅ Mentor registered successfully' });
  } catch (err) {
    console.error('Error in mentor registration:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// Mentor Login (by Mentor Code only)
router.post('/login', async (req, res) => {
  const { mentor_code, password } = req.body;
  try {
    if (!mentor_code || !password) {
      return res.status(400).json({ message: 'Mentor Code and password are required' });
    }
    const [rows] = await db.query('SELECT * FROM mentors WHERE mentor_code = ?', [mentor_code]);
    if (rows.length === 0) {
      return res.status(400).json({ message: 'Invalid Mentor Code or password' });
    }
    const mentor = rows[0];
    const isMatch = await bcrypt.compare(password, mentor.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid Mentor Code or password' });
    }
    const { password: _, ...mentorData } = mentor;
    res.json({ message: '✅ Login successful', mentor: mentorData });
  } catch (err) {
    console.error('Error in mentor login:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// Mentor Dashboard
router.get('/dashboard/:id', async (req, res) => {
  try {
    const mentorId = req.params.id;
    const [mentorRows] = await db.query(
      'SELECT id, name, email, department, mentor_code FROM mentors WHERE id = ?', [mentorId]
    );
    if (!mentorRows || mentorRows.length === 0) {
      return res.status(404).json({ message: 'Mentor not found' });
    }
    const mentor = mentorRows[0];
    const [menteeRows] = await db.query(
      'SELECT id, name, email, register_number FROM mentees WHERE mentor_id = ?', [mentorId]
    );
    const [sessions] = await db.query(
      'SELECT id, date, time, mode FROM sessions WHERE mentor_id = ? ORDER BY date ASC LIMIT 5', [mentorId]
    );
    const [resources] = await db.query(
      'SELECT id, title, link FROM resources WHERE mentor_id = ? ORDER BY id DESC LIMIT 5', [mentorId]
    );
    res.json({
      mentor,
      mentees: menteeRows || [],
      sessions: sessions || [],
      resources: resources || []
    });
  } catch (err) {
    console.error('Error fetching mentor dashboard:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// Get All Mentors (for dropdown)
router.get('/', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT id, name, mentor_code FROM mentors');
    res.json(rows);
  } catch (err) {
    console.error('Error fetching mentors:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

module.exports = router;
