const express = require('express');
const { body, validationResult } = require('express-validator');
const jwt = require('jsonwebtoken');
const Story = require('../models/Story');
const User = require('../models/User');
const { protect, checkOwnership, storyLimiter } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/stories
// @desc    Get stories - if authenticated, returns user's stories; if not, returns public stories
// @access  Public/Private
router.get('/', async (req, res) => {
  const requestId = Math.random().toString(36).substring(7)
  console.log(`[${new Date().toISOString()}] [${requestId}] GET /api/stories called from ${req.ip}`)
  console.log(`[${new Date().toISOString()}] [${requestId}] Headers:`, req.headers.authorization ? 'Has auth token' : 'No auth token')
  console.log(`[${new Date().toISOString()}] [${requestId}] User-Agent:`, req.headers['user-agent']?.substring(0, 100))
  console.log(`[${new Date().toISOString()}] [${requestId}] Referer:`, req.headers.referer || 'No referer')
  
  try {
    const {
      page = 1,
      limit = 10,
      category,
      author,
      privacy = 'public',
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    let query = {};
    let isAuthenticatedUser = false;

    // Check if user is authenticated
    try {
      const token = req.headers.authorization?.replace('Bearer ', '');
      if (token) {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.id).select('-password');
        
        if (user) {
          // If authenticated, return user's own stories
          query = {
            author: user._id,
            isArchived: false
          };
          isAuthenticatedUser = true;
        }
      }
    } catch (authError) {
      // Token invalid or expired, continue as public user
      console.log('Auth check failed, returning public stories:', authError.message);
    }

    // If not authenticated, return public stories
    if (!isAuthenticatedUser) {
      query = {
        isPublished: true,
        isArchived: false,
        privacy: 'public'
      };
    }

    // Add filters
    if (category) query.category = category;
    if (author && !isAuthenticatedUser) query.author = author;
    if (privacy && !isAuthenticatedUser) query.privacy = privacy;

    // Pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const sort = { [sortBy]: sortOrder === 'desc' ? -1 : 1 };

    const stories = await Story.find(query)
      .populate('author', 'name profilePicture')
      .sort(sort)
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Story.countDocuments(query);

    console.log(`[${new Date().toISOString()}] [${requestId}] GET /api/stories completed - returning ${stories.length} stories`)
    console.log(`[${new Date().toISOString()}] [${requestId}] Response sent successfully`)

    res.json({
      success: true,
      data: {
        stories,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(total / parseInt(limit)),
          totalStories: total,
          hasNext: skip + stories.length < total,
          hasPrev: parseInt(page) > 1
        }
      }
    });
  } catch (error) {
    console.error('Get stories error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// @route   POST /api/stories
// @desc    Create new story
// @access  Private
router.post('/', [
  protect,
  storyLimiter,
  body('title')
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Title must be between 1 and 100 characters'),
  body('content')
    .trim()
    .isLength({ min: 1, max: 10000 })
    .withMessage('Content must be between 1 and 10,000 characters'),
  body('summary')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Summary cannot be more than 500 characters'),
  body('category')
    .optional()
    .isIn(['family', 'travel', 'career', 'education', 'health', 'relationships', 'achievements', 'challenges', 'memories', 'life-lessons', 'hobbies', 'other'])
    .withMessage('Invalid category'),
  body('tags')
    .optional()
    .isArray({ max: 10 })
    .withMessage('Tags must be an array with maximum 10 items'),
  body('privacy')
    .optional()
    .isIn(['public', 'private', 'friends', 'family'])
    .withMessage('Invalid privacy setting'),
  body('mood')
    .optional()
    .isIn(['happy', 'sad', 'excited', 'calm', 'nostalgic', 'proud', 'grateful', 'reflective', 'other'])
    .withMessage('Invalid mood'),
  body('date')
    .isISO8601()
    .withMessage('Invalid date format')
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

    const storyData = {
      ...req.body,
      author: req.user._id
    };

    const story = await Story.create(storyData);

    // Populate author info
    await story.populate('author', 'name profilePicture');

    res.status(201).json({
      success: true,
      message: 'Story created successfully',
      data: {
        story
      }
    });
  } catch (error) {
    console.error('Create story error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// @route   GET /api/stories/upload-signature
// @desc    Get Cloudinary upload signature
// @access  Private
router.get('/upload-signature', protect, async (req, res) => {
  try {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;
    const folder = process.env.CLOUDINARY_UPLOAD_FOLDER || 'lifestories';
    if (!cloudName || !apiKey || !apiSecret) {
      return res.status(500).json({ success: false, message: 'Cloudinary not configured' });
    }
    const timestamp = Math.floor(Date.now() / 1000);
    // Build string to sign in alphabetical order of params
    const paramsToSign = [`folder=${folder}`, `timestamp=${timestamp}`].join('&');
    const crypto = require('crypto');
    const signature = crypto
      .createHash('sha1')
      .update(paramsToSign + apiSecret)
      .digest('hex');

    res.json({ success: true, data: { cloudName, apiKey, timestamp, signature, folder } });
  } catch (error) {
    console.error('Cloudinary signature error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   GET /api/stories/:id
// @desc    Get story by ID
// @access  Public
router.get('/:id', async (req, res) => {
  try {
    const story = await Story.findById(req.params.id)
      .populate('author', 'name profilePicture bio');

    if (!story) {
      return res.status(404).json({
        success: false,
        message: 'Story not found'
      });
    }

    // If requester is the owner (via JWT), allow access even if not published/archived
    let isOwner = false;
    try {
      const auth = req.headers.authorization?.replace('Bearer ', '');
      if (auth) {
        const jwt = require('jsonwebtoken');
        const decoded = jwt.verify(auth, process.env.JWT_SECRET);
        if (decoded?.id && story.author && story.author._id) {
          isOwner = String(story.author._id) === String(decoded.id);
        }
      }
    } catch {}

    if (!isOwner) {
      if (!story.isPublished || story.isArchived) {
        return res.status(404).json({
          success: false,
          message: 'Story not found'
        });
      }
    }

    // Increment view count
    await story.incrementViews();

    res.json({
      success: true,
      data: {
        story: isOwner ? story : story.getPublicData()
      }
    });
  } catch (error) {
    console.error('Get story error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// @route   PUT /api/stories/:id
// @desc    Update story
// @access  Private
router.put('/:id', [
  protect,
  checkOwnership('Story'),
  body('title')
    .optional()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Title must be between 1 and 100 characters'),
  body('content')
    .optional()
    .trim()
    .isLength({ min: 1, max: 10000 })
    .withMessage('Content must be between 1 and 10,000 characters'),
  body('summary')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Summary cannot be more than 500 characters'),
  body('category')
    .optional()
    .isIn(['family', 'travel', 'career', 'education', 'health', 'relationships', 'achievements', 'challenges', 'memories', 'life-lessons', 'hobbies', 'other'])
    .withMessage('Invalid category'),
  body('tags')
    .optional()
    .isArray({ max: 10 })
    .withMessage('Tags must be an array with maximum 10 items'),
  body('privacy')
    .optional()
    .isIn(['public', 'private', 'friends', 'family'])
    .withMessage('Invalid privacy setting'),
  body('mood')
    .optional()
    .isIn(['happy', 'sad', 'excited', 'calm', 'nostalgic', 'proud', 'grateful', 'reflective', 'other'])
    .withMessage('Invalid mood'),
  body('date')
    .optional()
    .isISO8601()
    .withMessage('Invalid date format')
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

    const story = await Story.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    ).populate('author', 'name profilePicture');

    res.json({
      success: true,
      message: 'Story updated successfully',
      data: {
        story
      }
    });
  } catch (error) {
    console.error('Update story error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// @route   DELETE /api/stories/:id
// @desc    Delete story
// @access  Private
router.delete('/:id', [
  protect,
  checkOwnership('Story')
], async (req, res) => {
  try {
    await Story.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: 'Story deleted successfully'
    });
  } catch (error) {
    console.error('Delete story error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// @route   GET /api/stories/user/:userId
// @desc    Get stories by user
// @access  Public
router.get('/user/:userId', async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const stories = await Story.find({
      author: req.params.userId,
      isPublished: true,
      isArchived: false
    })
      .populate('author', 'name profilePicture')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Story.countDocuments({
      author: req.params.userId,
      isPublished: true,
      isArchived: false
    });

    res.json({
      success: true,
      data: {
        stories,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(total / parseInt(limit)),
          totalStories: total,
          hasNext: skip + stories.length < total,
          hasPrev: parseInt(page) > 1
        }
      }
    });
  } catch (error) {
    console.error('Get user stories error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});



module.exports = router; 