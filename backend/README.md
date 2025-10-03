# LifeStories Backend API

A robust Node.js backend API for the LifeStories application, built with Express.js and MongoDB.

## 🚀 Features

- **User Authentication**: JWT-based authentication with phone/email verification
- **Story Management**: CRUD operations for life stories with rich media support
- **Security**: Password hashing, rate limiting, CORS protection
- **Notifications**: SMS and email notifications using Twilio and Nodemailer
- **File Upload**: Cloudinary integration for media storage
- **Validation**: Comprehensive input validation and error handling
- **Performance**: Database indexing, compression, and caching

## 📋 Prerequisites

- Node.js (v18 or higher)
- MongoDB (local or Atlas)
- Twilio account (for SMS)
- Gmail account (for email)
- Cloudinary account (for file uploads)

## 🛠️ Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd backend
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Environment Setup**
   ```bash
   cp .env.example .env
   ```
   
   Edit `.env` file with your configuration:
   ```env
   NODE_ENV=development
   PORT=5000
   MONGODB_URI=mongodb://localhost:27017/lifestories
   JWT_SECRET=your-super-secret-jwt-key
   TWILIO_ACCOUNT_SID=your-twilio-sid
   TWILIO_AUTH_TOKEN=your-twilio-token
   TWILIO_PHONE_NUMBER=+1234567890
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_USER=your-email@gmail.com
   SMTP_PASS=your-app-password
   CLOUDINARY_CLOUD_NAME=your-cloud-name
   CLOUDINARY_API_KEY=your-api-key
   CLOUDINARY_API_SECRET=your-api-secret
   FRONTEND_URL=http://localhost:3000
   ```

4. **Start the server**
   ```bash
   # Development
   npm run dev
   
   # Production
   npm start
   ```

## 📁 Project Structure

```
backend/
├── src/
│   ├── models/          # MongoDB schemas
│   │   ├── User.js
│   │   └── Story.js
│   ├── routes/          # API routes
│   │   ├── auth.js
│   │   ├── users.js
│   │   ├── stories.js
│   │   └── verification.js
│   ├── middleware/      # Custom middleware
│   │   ├── auth.js
│   │   ├── errorHandler.js
│   │   └── notFound.js
│   ├── utils/           # Utility functions
│   │   └── notifications.js
│   └── server.js        # Main server file
├── package.json
├── .env.example
└── README.md
```

## 🔌 API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - User login
- `GET /api/auth/me` - Get current user
- `POST /api/auth/logout` - User logout
- `POST /api/auth/forgot-password` - Request password reset
- `POST /api/auth/reset-password` - Reset password

### Users
- `GET /api/users/profile` - Get user profile
- `PUT /api/users/profile` - Update user profile
- `DELETE /api/users/profile` - Delete user account

### Stories
- `GET /api/stories` - Get all stories (with filters)
- `POST /api/stories` - Create new story
- `GET /api/stories/:id` - Get story by ID
- `PUT /api/stories/:id` - Update story
- `DELETE /api/stories/:id` - Delete story

### Verification
- `POST /api/verification/send-sms` - Send SMS verification
- `POST /api/verification/verify-sms` - Verify SMS code
- `POST /api/verification/send-email` - Send email verification
- `POST /api/verification/verify-email` - Verify email

## 🔐 Security Features

- **JWT Authentication**: Secure token-based authentication
- **Password Hashing**: bcrypt with configurable rounds
- **Rate Limiting**: Prevents abuse and DDoS attacks
- **CORS Protection**: Configurable cross-origin requests
- **Input Validation**: Comprehensive validation using express-validator
- **Helmet**: Security headers for Express
- **Compression**: Response compression for better performance

## 📊 Database Models

### User Model
- Basic info (name, email, phone)
- Authentication (password, verification status)
- Profile (bio, date of birth, profile picture)
- Preferences (notifications, privacy, theme)
- Statistics (stories count, followers, views)
- Role-based access control

### Story Model
- Content (title, content, summary)
- Media (images, videos, audio)
- Metadata (category, tags, location, date)
- Privacy settings (public, private, friends, family)
- Statistics (views, likes, shares, comments)
- Reading time calculation

## 🚀 Deployment

### Environment Variables
Make sure to set all required environment variables in production:

```bash
NODE_ENV=production
MONGODB_URI_PROD=your-production-mongodb-uri
JWT_SECRET=your-production-jwt-secret
# ... other production variables
```

### PM2 (Recommended)
```bash
npm install -g pm2
pm2 start src/server.js --name "lifestories-api"
pm2 save
pm2 startup
```

### Docker
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 5000
CMD ["npm", "start"]
```

## 🧪 Testing

```bash
# Run tests
npm test

# Run tests with coverage
npm run test:coverage

# Run tests in watch mode
npm run test:watch
```

## 📝 API Response Format

All API responses follow a consistent format:

```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    // Response data
  }
}
```

Error responses:
```json
{
  "success": false,
  "message": "Error description",
  "errors": [
    // Validation errors (if any)
  ]
}
```

## 🔧 Development

### Code Quality
```bash
# Lint code
npm run lint

# Fix linting issues
npm run lint:fix
```

### Database
```bash
# Connect to MongoDB shell
mongosh

# Use database
use lifestories

# View collections
show collections
```

## 📞 Support

For support and questions:
- Create an issue in the repository
- Contact the development team
- Check the API documentation

## 📄 License

This project is licensed under the MIT License.
