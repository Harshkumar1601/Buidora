// =============================================================
// Centralized Error Handling Middleware
// =============================================================

/**
 * 404 Not Found handler
 */
const notFound = (req, res, next) => {
  const error = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
};

/**
 * Global error handler
 * Formats all errors into consistent API response structure
 */
const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || err.status || 500;
  let message = err.message || 'Internal Server Error';
  let errors = null;

  // Mongoose Validation Error
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Validation failed';
    errors = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
  }

  // Mongoose Duplicate Key Error
  if (err.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyValue)[0];
    message = `${field.charAt(0).toUpperCase() + field.slice(1)} already exists`;
  }

  // Mongoose Cast Error (invalid ObjectId)
  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${err.path}: ${err.value}`;
  }

  // JWT Errors
  if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid authentication token';
  }

  if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Authentication token has expired';
  }

  // Express Validator Errors
  if (err.type === 'validation') {
    statusCode = 400;
    message = 'Validation failed';
    errors = err.errors;
  }

  // Don't expose internal error details in production
  const isDev = process.env.NODE_ENV === 'development';

  const response = {
    success: false,
    message,
    ...(errors && { errors }),
    ...(isDev && {
      stack: err.stack,
      details: err.message,
    }),
  };

  if (isDev) {
    console.error(`❌ [${statusCode}] ${message}`, err.stack ? '\n' + err.stack : '');
  }

  res.status(statusCode).json(response);
};

/**
 * Async error wrapper (alternative to express-async-errors)
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = { notFound, errorHandler, asyncHandler };
