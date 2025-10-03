const express = require('express');
const { body, validationResult } = require('express-validator');
const jwt = require('jsonwebtoken');
const { sendInvitationEmail } = require('../utils/notifications');
const { protect, authLimiter } = require('../middleware/auth');

const router = express.Router();

// Generate invitation token with all the data
const generateInvitationToken = (invitationData) => {
  return jwt.sign(invitationData, process.env.JWT_SECRET, {
    expiresIn: '7d' // Invitation expires in 7 days
  });
};

// @route   POST /api/invitations/send
// @desc    Send invitation email using SendGrid
// @access  Public
router.post('/send', [
  authLimiter,
  body('firstName')
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('First name is required and must be between 1 and 50 characters'),
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email address'),
  body('relationship')
    .optional()
    .trim()
    .isIn(['daughter', 'son', 'child', 'sister', 'brother', 'mother', 'father', 'wife', 'husband', 'friend', 'cousin', 'aunt', 'uncle', 'grandmother', 'grandfather', 'niece', 'nephew'])
    .withMessage('Invalid relationship type'),
  body('childName')
    .optional()
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('Child name must be between 1 and 50 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { firstName, email, relationship, childName } = req.body;

    // Create invitation data object
    const invitationData = {
      firstName,
      email,
      relationship: relationship || null,
      childName: childName || null,
      invitedAt: new Date().toISOString(),
      type: 'family-invitation'
    };

    // Generate invitation token
    const invitationToken = generateInvitationToken(invitationData);

    // Create invitation URL
    const invitationUrl = `${process.env.FRONTEND_URL}/onboarding?token=${invitationToken}`;

    // Send invitation email
    try {
      await sendInvitationEmail(email, {
        firstName,
        relationship,
        childName,
        invitationUrl,
      });

      res.json({
        success: true,
        message: 'Invitation email sent successfully',
        data: {
          email,
          invitationToken,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() // 7 days from now
        }
      });
    } catch (error) {
      console.error('Email sending failed:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to send invitation email. Please try again.'
      });
    }
  } catch (error) {
    console.error('Send invitation error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// @route   POST /api/invitations/verify
// @desc    Verify invitation token and return invitation data
// @access  Public
router.post('/verify', [
  body('token')
    .trim()
    .notEmpty()
    .withMessage('Invitation token is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { token } = req.body;

    try {
      // Verify and decode the invitation token
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      
      // Check if token is expired
      if (decoded.exp && Date.now() >= decoded.exp * 1000) {
        return res.status(400).json({
          success: false,
          message: 'Invitation has expired'
        });
      }

      // Check if it's a valid invitation token
      if (decoded.type !== 'family-invitation') {
        return res.status(400).json({
          success: false,
          message: 'Invalid invitation token'
        });
      }

      res.json({
        success: true,
        message: 'Invitation token is valid',
        data: {
          firstName: decoded.firstName,
          email: decoded.email,
          relationship: decoded.relationship,
          childName: decoded.childName,
          message: decoded.message,
          invitedAt: decoded.invitedAt,
          expiresAt: new Date(decoded.exp * 1000).toISOString()
        }
      });
    } catch (jwtError) {
      console.error('Token verification failed:', jwtError);
      res.status(400).json({
        success: false,
        message: 'Invalid or expired invitation token'
      });
    }
  } catch (error) {
    console.error('Verify invitation error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// @route   POST /api/invitations/resend
// @desc    Resend invitation email
// @access  Public
router.post('/resend', [
  authLimiter,
  body('token')
    .trim()
    .notEmpty()
    .withMessage('Invitation token is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { token } = req.body;

    try {
      // Verify and decode the invitation token
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      
      // Check if token is expired
      if (decoded.exp && Date.now() >= decoded.exp * 1000) {
        return res.status(400).json({
          success: false,
          message: 'Invitation has expired'
        });
      }

      // Generate new invitation token with extended expiry
      const newInvitationData = {
        ...decoded,
        invitedAt: new Date().toISOString(),
        type: 'family-invitation'
      };

      const newInvitationToken = generateInvitationToken(newInvitationData);
      const invitationUrl = `${process.env.FRONTEND_URL}/invitation?token=${newInvitationToken}`;

      // Resend invitation email
      await sendInvitationEmail(decoded.email, {
        firstName: decoded.firstName,
        relationship: decoded.relationship,
        childName: decoded.childName,
        invitationUrl,
        message: decoded.message
      });

      res.json({
        success: true,
        message: 'Invitation email resent successfully',
        data: {
          email: decoded.email,
          invitationToken: newInvitationToken,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
        }
      });
    } catch (jwtError) {
      console.error('Token verification failed:', jwtError);
      res.status(400).json({
        success: false,
        message: 'Invalid or expired invitation token'
      });
    }
  } catch (error) {
    console.error('Resend invitation error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

module.exports = router; 