const express = require("express");
const bcrypt = require("bcryptjs");
const db = require("./db"); // Adjust path as needed
const router = express.Router();

// =============================
// Mentee Registration
// =============================
router.post("/register", async (req, res) => {
  const { name, register_number, email, password, mentor_id } = req.body;
  try {
    if (!name || !register_number || !email || !password || !mentor_id) {
      return res.status(400).json({ message: "All fields are required" });
    }
    // Check duplicate register_number
    const [regRows] = await db.query(
      "SELECT * FROM mentees WHERE register_number = ?",
      [register_number]
    );
    if (regRows.length > 0) {
      return res.status(400).json({ message: "Register number already exists" });
    }
    // Check duplicate email
    const [rows] = await db.query(
      "SELECT * FROM mentees WHERE email = ?",
      [email]
    );
    if (rows.length > 0) {
      return res.status(400).json({ message: "Email already exists" });
    }
    // Check mentor exists
    const [mentorRows] = await db.query(
      "SELECT * FROM mentors WHERE id = ?",
      [mentor_id]
    );
    if (mentorRows.length === 0) {
      return res.status(400).json({ message: "Selected mentor does not exist" });
    }
    const mentor = mentorRows[0];
    // Optional: check mentor capacity
    if (mentor && mentor.max_capacity !== undefined) {
      const [countRows] = await db.query(
        "SELECT COUNT(*) AS menteeCount FROM mentees WHERE mentor_id = ?",
        [mentor_id]
      );
      if (countRows[0].menteeCount >= mentor.max_capacity) {
        return res.status(400).json({ message: "This mentor has reached maximum capacity" });
      }
    }
    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);
    // Insert mentee
    const [result] = await db.query(
      "INSERT INTO mentees (name, register_number, email, password, mentor_id) VALUES (?, ?, ?, ?, ?)",
      [name, register_number, email, hashedPassword, mentor_id]
    );
    res.status(201).json({ message: "✅ Mentee registered successfully", menteeId: result.insertId });
  } catch (err) {
    console.error("❌ Error in mentee registration:", err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// =============================
// Mentee Login (register_number + Password)
// =============================
router.post("/login", async (req, res) => {
  const { register_number, password } = req.body;
  try {
    if (!register_number || !password) {
      return res.status(400).json({ message: "Register Number and Password are required" });
    }
    // Query mentee by register_number
    const [rows] = await db.query(
      "SELECT * FROM mentees WHERE register_number = ?",
      [register_number]
    );
    if (!rows || rows.length === 0) {
      return res.status(400).json({ message: "Invalid Register Number or Password" });
    }
    const mentee = rows[0];
    // Make sure password field exists
    if (!mentee.password) {
      return res.status(500).json({ message: "Server error: password is missing in database entry" });
    }
    const isMatch = await bcrypt.compare(password, mentee.password);
    if (!isMatch) {
      return res.status(400).json({ message: "Invalid Register Number or Password" });
    }
    const { password: _, ...menteeData } = mentee;
    res.json({ message: "✅ Login successful", mentee: menteeData });
  } catch (err) {
    console.error("❌ Error in mentee login:", err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// =============================
// Get Mentee Dashboard Data
// =============================
router.get("/dashboard/:id", async (req, res) => {
  try {
    const menteeId = req.params.id;
    // Get mentee details
    const [menteeRows] = await db.query(
      "SELECT id, name, email, register_number, mentor_id FROM mentees WHERE id = ?",
      [menteeId]
    );
    if (!menteeRows || menteeRows.length === 0) {
      return res.status(404).json({ message: "Mentee not found" });
    }
    const mentee = menteeRows[0];
    // Get mentor details
    let mentor = null;
    if (mentee.mentor_id) {
      const [mentorRows] = await db.query(
        "SELECT id, name, department, email FROM mentors WHERE id = ?",
        [mentee.mentor_id]
      );
      mentor = (mentorRows && mentorRows.length > 0) ? mentorRows[0] : null;
    }
    // Get sessions (last 5 upcoming)
    const [sessions] = await db.query(
      "SELECT id, date, time, mode FROM sessions WHERE mentee_id = ? ORDER BY date ASC LIMIT 5",
      [menteeId]
    );
    // Get resources (shared by mentor or directly with mentee)
    const [resources] = await db.query(
      "SELECT id, title, link FROM resources WHERE mentee_id = ? OR mentor_id = ?",
      [menteeId, mentee.mentor_id]
    );
    res.json({
      mentee,
      mentor,
      sessions: sessions || [],
      resources: resources || []
    });
  } catch (err) {
    console.error("❌ Error in dashboard route:", err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

module.exports = router;
