const QRAttendance = require("../models/QRAttendance");
const asyncHandler = require("express-async-handler");
const { v4: uuidv4 } = require("uuid");
const QRCode = require("qrcode");

// @desc Generate QR Code for Attendance
// @route POST /qr-attendance/generate
// @access Private (Teacher/HOD)
const generateQRAttendance = asyncHandler(async (req, res) => {
  const { teacher, paper, date, hour } = req.body;

  if (!teacher || !paper || !date || !hour) {
    return res.status(400).json({ message: "All fields are required" });
  }

  // Check if there's already an active session for this paper/date/hour
  const existingSession = await QRAttendance.findOne({
    paper,
    date,
    hour,
    isActive: true,
  });

  if (existingSession) {
    // Return existing session
    const qrUrl = `${process.env.CLIENT_URL || 'http://localhost:3000'}/qr-attendance/${existingSession.sessionId}`;
    const qrCode = await QRCode.toDataURL(qrUrl);
    
    return res.status(200).json({
      sessionId: existingSession.sessionId,
      qrCode,
      qrUrl,
      expiresAt: existingSession.expiresAt,
      submissions: existingSession.submissions,
    });
  }

  // Create new session
  const sessionId = uuidv4();
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes from now

  const qrSession = await QRAttendance.create({
    sessionId,
    teacher,
    paper,
    date,
    hour,
    expiresAt,
  });

  // Generate QR code URL
  const qrUrl = `${process.env.CLIENT_URL || 'http://localhost:3000'}/qr-attendance/${sessionId}`;
  const qrCode = await QRCode.toDataURL(qrUrl);

  res.status(201).json({
    sessionId,
    qrCode,
    qrUrl,
    expiresAt,
    submissions: [],
  });
});

// @desc Get QR Attendance Session Info
// @route GET /qr-attendance/:sessionId
// @access Public
const getQRAttendanceSession = asyncHandler(async (req, res) => {
  const { sessionId } = req.params;

  const session = await QRAttendance.findOne({ sessionId })
    .populate("paper", "paper")
    .populate("teacher", "name");

  if (!session) {
    return res.status(404).json({ message: "Session not found" });
  }

  if (!session.isActive || new Date() > session.expiresAt) {
    return res.status(410).json({ message: "Session has expired" });
  }

  res.json({
    sessionId: session.sessionId,
    paper: session.paper,
    teacher: session.teacher,
    date: session.date,
    hour: session.hour,
    expiresAt: session.expiresAt,
  });
});

// @desc Submit Student Attendance via QR
// @route POST /qr-attendance/:sessionId/submit
// @access Public
const submitQRAttendance = asyncHandler(async (req, res) => {
  const { sessionId } = req.params;
  const { studentName, rollNumber, className, department } = req.body;

  if (!studentName || !rollNumber || !className || !department) {
    return res.status(400).json({ message: "All fields are required" });
  }

  const session = await QRAttendance.findOne({ sessionId });

  if (!session) {
    return res.status(404).json({ message: "Session not found" });
  }

  if (!session.isActive || new Date() > session.expiresAt) {
    return res.status(410).json({ message: "Session has expired" });
  }

  // Check if student already submitted
  const existingSubmission = session.submissions.find(
    (sub) => sub.rollNumber === rollNumber
  );

  if (existingSubmission) {
    return res.status(409).json({ message: "Attendance already submitted" });
  }

  // Add submission
  session.submissions.push({
    studentName,
    rollNumber,
    className,
    department,
  });

  await session.save();

  res.status(201).json({ message: "Attendance submitted successfully" });
});

// @desc Get QR Attendance Submissions
// @route GET /qr-attendance/:sessionId/submissions
// @access Private (Teacher/HOD)
const getQRAttendanceSubmissions = asyncHandler(async (req, res) => {
  const { sessionId } = req.params;

  const session = await QRAttendance.findOne({ sessionId })
    .populate("paper", "paper")
    .populate("teacher", "name");

  if (!session) {
    return res.status(404).json({ message: "Session not found" });
  }

  res.json({
    sessionId: session.sessionId,
    paper: session.paper,
    teacher: session.teacher,
    date: session.date,
    hour: session.hour,
    isActive: session.isActive,
    expiresAt: session.expiresAt,
    submissions: session.submissions,
    totalSubmissions: session.submissions.length,
  });
});

// @desc Close QR Attendance Session
// @route PATCH /qr-attendance/:sessionId/close
// @access Private (Teacher/HOD)
const closeQRAttendanceSession = asyncHandler(async (req, res) => {
  const { sessionId } = req.params;

  const session = await QRAttendance.findOne({ sessionId });

  if (!session) {
    return res.status(404).json({ message: "Session not found" });
  }

  session.isActive = false;
  await session.save();

  res.json({ message: "Session closed successfully" });
});

// @desc Get Teacher's QR Attendance Sessions
// @route GET /qr-attendance/teacher/:teacherId
// @access Private (Teacher/HOD)
const getTeacherQRSessions = asyncHandler(async (req, res) => {
  const { teacherId } = req.params;

  const sessions = await QRAttendance.find({ teacher: teacherId })
    .populate("paper", "paper")
    .sort({ createdAt: -1 })
    .limit(20);

  res.json(sessions);
});

module.exports = {
  generateQRAttendance,
  getQRAttendanceSession,
  submitQRAttendance,
  getQRAttendanceSubmissions,
  closeQRAttendanceSession,
  getTeacherQRSessions,
};
