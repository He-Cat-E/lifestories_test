const jwt = require('jsonwebtoken');
const { RateLimiterMemory } = require('rate-limiter-flexible');
const rateLimit = require('express-rate-limit');

const storyLimiter = new RateLimiterMemory({ points: 10, duration: 60 });

const authLimiter = rateLimit({
	windowMs: 2 * 60 * 1000,
	max: 30,
	standardHeaders: true,
	legacyHeaders: false,
});

const protect = async (req, res, next) => {
  let token;
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
		token = req.headers.authorization.split(' ')[1];
	}
	if (!token) {
		console.log(`[${new Date().toISOString()}] Auth failed: No token provided for ${req.method} ${req.path}`)
		return res.status(401).json({ success: false, message: 'Not authorized' });
	}
	try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
		const User = require('../models/User');
		const user = await User.findById(decoded.id).select('-password');
		
		if (!user) {
			console.log(`[${new Date().toISOString()}] Auth failed: User not found for token ${token.substring(0, 10)}...`)
			return res.status(401).json({ success: false, message: 'User not found' });
		}
		
		req.user = user;
      next();
    } catch (error) {
		console.log(`[${new Date().toISOString()}] Auth failed: Invalid token ${token.substring(0, 10)}... - ${error.message}`)
		return res.status(401).json({ success: false, message: 'Token invalid' });
	}
};

const checkOwnership = (modelName) => async (req, res, next) => {
  try {
    const Model = require(`../models/${modelName}`);
    const item = await Model.findById(req.params.id);
    
    if (!item) {
      return res.status(404).json({ 
        success: false,
        message: `${modelName} not found` 
      });
    }

    if (item.author.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to perform this action' 
      });
    }
    
      next();
    } catch (error) {
    console.error('Ownership check error:', error);
      return res.status(500).json({
        success: false,
      message: 'Server error during ownership check' 
    });
  }
};

const storyLimiterMiddleware = async (req, res, next) => {
	try { await storyLimiter.consume(req.ip); return next(); }
	catch { return res.status(429).json({ success: false, message: 'Too many requests' }); }
};

module.exports = { protect, checkOwnership, storyLimiter: storyLimiterMiddleware, authLimiter }; 