const express = require("express");
const router = express.Router();
const {
  generateQRAttendance,
  getQRAttendanceSession,
  submitQRAttendance,
  getQRAttendanceSubmissions,
  closeQRAttendanceSession,
  getTeacherQRSessions,
} = require("../controllers/qrAttendanceController");

// Generate QR code for attendance
router.post("/generate", generateQRAttendance);

// Get QR attendance session info (for students)
router.get("/:sessionId", getQRAttendanceSession);

// Submit attendance via QR
router.post("/:sessionId/submit", submitQRAttendance);

// Get submissions for a session (for teachers)
router.get("/:sessionId/submissions", getQRAttendanceSubmissions);

// Close QR attendance session
router.patch("/:sessionId/close", closeQRAttendanceSession);

// Get teacher's QR sessions
router.get("/teacher/:teacherId", getTeacherQRSessions);

module.exports = router;
