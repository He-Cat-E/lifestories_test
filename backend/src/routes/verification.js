const express = require('express');
const { body, validationResult } = require('express-validator');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { protect, authLimiter } = require('../middleware/auth');
const { sendVerificationSMS, verifySMSCode, sendVerificationEmail } = require('../utils/notifications');

const router = express.Router();

// @route   POST /api/verification/send-sms
// @desc    Send SMS verification code using Twilio Verify
// @access  Public
router.post('/send-sms', [
  authLimiter,
  body('phoneNumber')
    .trim()
    .notEmpty()
    .withMessage('Phone number is required'),
  body('countryCode')
    .trim()
    .notEmpty()
    .withMessage('Country code is required')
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

    const { phoneNumber, countryCode } = req.body;
    const fullPhoneNumber = `${countryCode}${phoneNumber}`;

    // Send verification using Twilio Verify
    try {
      const result = await sendVerificationSMS(fullPhoneNumber);
      
      res.json({
        success: true,
        message: 'Verification code sent successfully',
        data: {
          phoneNumber: fullPhoneNumber,
          status: result.status,
          sid: result.sid
        }
      });
    } catch (error) {
      console.error('SMS sending failed:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to send verification code. Please try again.'
      });
    }
  } catch (error) {
    console.error('Send SMS error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// @route   POST /api/verification/verify-sms
// @desc    Verify SMS code using Twilio Verify
// @access  Public
router.post('/verify-sms', [
  authLimiter,
  body('phoneNumber')
    .trim()
    .notEmpty()
    .withMessage('Phone number is required'),
  body('countryCode')
    .trim()
    .notEmpty()
    .withMessage('Country code is required'),
  body('code')
    .trim()
    .isLength({ min: 4, max: 4 })
    .withMessage('Verification code must be exactly 4 digits')
    .isNumeric()
    .withMessage('Verification code must contain only numbers')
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

    const { phoneNumber, countryCode, code } = req.body;
    const fullPhoneNumber = `${countryCode}${phoneNumber}`;

    // Verify code using Twilio Verify
    try {
      const result = await verifySMSCode(fullPhoneNumber, code);

      if (result.valid) {
        // Find and update user
        const user = await User.findOne({ phoneNumber });
        if (user) {
          user.isPhoneVerified = true;
          await user.save();
        }

        // Generate verification token
        const verificationToken = jwt.sign(
          { 
            phoneNumber: fullPhoneNumber,
            verified: true 
          },
          process.env.JWT_SECRET,
          { expiresIn: '1h' }
        );

        res.json({
          success: true,
          message: 'Phone number verified successfully',
          data: {
            verified: true,
            token: verificationToken,
            status: result.status
          }
        });
      } else {
        res.status(400).json({
          success: false,
          message: 'Invalid verification code. Please try again.',
          data: {
            status: result.status
          }
        });
      }
    } catch (error) {
      console.error('Verification check failed:', error);
      res.status(400).json({
        success: false,
        message: 'Invalid verification code. Please try again.'
      });
    }
  } catch (error) {
    console.error('Verify SMS error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// @route   POST /api/verification/resend-sms
// @desc    Resend SMS verification code using Twilio Verify
// @access  Public
router.post('/resend-sms', [
  authLimiter,
  body('phoneNumber')
    .trim()
    .notEmpty()
    .withMessage('Phone number is required'),
  body('countryCode')
    .trim()
    .notEmpty()
    .withMessage('Country code is required')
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

    const { phoneNumber, countryCode } = req.body;
    const fullPhoneNumber = `${countryCode}${phoneNumber}`;

    // Send new verification using Twilio Verify
    try {
      const result = await sendVerificationSMS(fullPhoneNumber);
      
      res.json({
        success: true,
        message: 'New verification code sent successfully',
        data: {
          phoneNumber: fullPhoneNumber,
          status: result.status,
          sid: result.sid
        }
      });
    } catch (error) {
      console.error('SMS sending failed:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to send verification code. Please try again.'
      });
    }
  } catch (error) {
    console.error('Resend SMS error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

module.exports = router; 