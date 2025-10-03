const mongoose = require('mongoose');

const storySchema = new mongoose.Schema({
  author: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Author is required']
  },
  title: {
    type: String,
    required: [true, 'Title is required'],
    trim: true,
    maxlength: [100, 'Title cannot be more than 100 characters']
  },
  content: {
    type: String,
    required: [true, 'Content is required'],
    maxlength: [10000, 'Content cannot be more than 10,000 characters']
  },
  narrative: {
    type: String,
    default: '',
    maxlength: [10000, 'Narrative cannot be more than 10,000 characters']
  },
  chatHistory: [{
    role: { type: String, enum: ['user', 'assistant', 'system'], required: true },
    content: { type: String, required: true, maxlength: 2000 },
    timestamp: { type: Date, default: Date.now }
  }],
  summary: {
    type: String,
    maxlength: [500, 'Summary cannot be more than 500 characters'],
    default: ''
  },
  category: {
    type: String,
    enum: [
      'family', 'travel', 'career', 'education', 'health', 
      'relationships', 'achievements', 'challenges', 'memories', 
      'life-lessons', 'hobbies', 'other'
    ],
    default: 'other'
  },
  tags: [{
    type: String,
    trim: true,
    maxlength: [20, 'Tag cannot be more than 20 characters']
  }],
  media: {
    images: [{
      url: String,
      caption: String,
      alt: String
    }],
    videos: [{
      url: String,
      caption: String,
      duration: Number
    }],
    audio: [{
      url: String,
      caption: String,
      duration: Number
    }]
  },
  location: {
    place: String,
    coordinates: {
      latitude: Number,
      longitude: Number
    }
  },
  date: {
    type: Date,
    required: [true, 'Story date is required']
  },
  privacy: {
    type: String,
    enum: ['public', 'private', 'friends', 'family'],
    default: 'private'
  },
  mood: {
    type: String,
    enum: ['happy', 'sad', 'excited', 'calm', 'nostalgic', 'proud', 'grateful', 'reflective', 'other'],
    default: 'other'
  },
  isPublished: {
    type: Boolean,
    default: true
  },
  isArchived: {
    type: Boolean,
    default: false
  },
  stats: {
    views: { type: Number, default: 0 },
    likes: { type: Number, default: 0 },
    shares: { type: Number, default: 0 },
    comments: { type: Number, default: 0 }
  },
  featured: {
    type: Boolean,
    default: false
  },
  readingTime: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for reading time calculation
storySchema.virtual('calculatedReadingTime').get(function() {
  const wordsPerMinute = 200;
  const wordCount = this.content.split(/\s+/).length;
  return Math.ceil(wordCount / wordsPerMinute);
});

// Virtual for formatted date
storySchema.virtual('formattedDate').get(function() {
  return this.date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
});

// Virtual for time ago
storySchema.virtual('timeAgo').get(function() {
  const now = new Date();
  const diffInSeconds = Math.floor((now - this.createdAt) / 1000);
  
  if (diffInSeconds < 60) return 'Just now';
  if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
  if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
  if (diffInSeconds < 2592000) return `${Math.floor(diffInSeconds / 86400)}d ago`;
  if (diffInSeconds < 31536000) return `${Math.floor(diffInSeconds / 2592000)}mo ago`;
  return `${Math.floor(diffInSeconds / 31536000)}y ago`;
});

// Indexes for better query performance
storySchema.index({ author: 1, createdAt: -1 });
storySchema.index({ category: 1, createdAt: -1 });
storySchema.index({ privacy: 1, isPublished: 1 });
storySchema.index({ tags: 1 });
storySchema.index({ 'stats.views': -1 });
storySchema.index({ featured: 1, createdAt: -1 });
storySchema.index({ date: -1 });

// Pre-save middleware to calculate reading time
storySchema.pre('save', function(next) {
  if (this.isModified('content')) {
    this.readingTime = this.calculatedReadingTime;
  }
  next();
});

// Static method to find public stories
storySchema.statics.findPublicStories = function(options = {}) {
  const query = {
    privacy: 'public',
    isPublished: true,
    isArchived: false
  };
  
  return this.find({ ...query, ...options })
    .populate('author', 'name profilePicture')
    .sort({ createdAt: -1 });
};

// Static method to find stories by category
storySchema.statics.findByCategory = function(category, options = {}) {
  const query = {
    category,
    isPublished: true,
    isArchived: false
  };
  
  return this.find({ ...query, ...options })
    .populate('author', 'name profilePicture')
    .sort({ createdAt: -1 });
};

// Instance method to increment view count
storySchema.methods.incrementViews = function() {
  this.stats.views += 1;
  return this.save();
};

// Instance method to get public story data
storySchema.methods.getPublicData = function() {
  const storyObject = this.toObject();
  
  // Remove sensitive information
  delete storyObject.author.password;
  delete storyObject.author.email;
  delete storyObject.author.phoneNumber;
  
  return storyObject;
};

// Instance method to check if user can view story
storySchema.methods.canUserView = function(userId, userRole = 'user') {
  if (userRole === 'admin' || userRole === 'moderator') return true;
  if (this.author.toString() === userId.toString()) return true;
  if (this.privacy === 'public') return true;
  if (this.privacy === 'private') return false;
  
  // For friends/family privacy, you'd need to implement relationship checking
  // This is a placeholder for future implementation
  return false;
};

module.exports = mongoose.model('Story', storySchema); 