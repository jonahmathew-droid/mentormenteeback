// server.js
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');

// Load env variables
dotenv.config();

const mentorRoutes = require('./routes/mentorRoutes');
const menteeRoutes = require('./routes/menteeRoutes');

const app = express();

// ✅ Middleware
app.use(cors());
app.use(express.json()); // replaces body-parser.json()

// ✅ Routes
app.use('/api/mentors', mentorRoutes);
app.use('/api/mentees', menteeRoutes);

// ✅ Health check route (optional, for quick testing)
app.get('/', (req, res) => {
  res.send('✅ Mentor–Mentee API is running...');
});

// ✅ Start server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});
