const jwt = require('jsonwebtoken');
const User = require('../models/User');
const CaretakerConnection = require('../models/CaretakerConnection');

function getJwtSecret() {
  return process.env.JWT_SECRET || 'diacare-dev-fallback-secret-change-in-production';
}

function signToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role
    },
    getJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

    if (!token) {
      return res.status(401).json({ error: 'Authentication required. Please log in.' });
    }

    const decoded = jwt.verify(token, getJwtSecret());
    const user = await User.findById(decoded.sub);
    if (!user) {
      return res.status(401).json({ error: 'Account no longer exists.' });
    }

    req.user = user;
    return next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired session token.' });
  }
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Access denied. This action requires role: ${allowedRoles.join(' or ')}.`
      });
    }
    return next();
  };
}

/**
 * Resolves the target patientId safely.
 * - Patients always operate on their own req.user._id (never trusting a supplied patientId).
 * - Caretakers may read a connected patient's records ONLY if an active CaretakerConnection exists
 *   and the required permission flag is true.
 */
async function resolveAccessiblePatient(req, requiredPermission = null, allowCaretaker = true) {
  if (req.user.role === 'patient') {
    return { patientId: req.user._id, isCaretakerView: false, connection: null };
  }

  if (req.user.role === 'caretaker' && allowCaretaker) {
    const requestedPatientId = req.query.patientId || req.params.patientId || req.body?.patientId;
    if (!requestedPatientId) {
      const err = new Error('patientId query parameter is required for caretaker view.');
      err.status = 400;
      throw err;
    }

    const connection = await CaretakerConnection.findOne({
      patientId: requestedPatientId,
      caretakerId: req.user._id,
      status: 'active'
    });

    if (!connection) {
      const err = new Error('You do not have an active approved connection to this patient.');
      err.status = 403;
      throw err;
    }

    if (requiredPermission && !connection.permissions?.[requiredPermission]) {
      const err = new Error(`Patient has not granted '${requiredPermission}' permission.`);
      err.status = 403;
      throw err;
    }

    return { patientId: connection.patientId, isCaretakerView: true, connection };
  }

  const err = new Error('You are not authorized to access patient health records.');
  err.status = 403;
  throw err;
}

module.exports = {
  signToken,
  requireAuth,
  requireRole,
  resolveAccessiblePatient
};
