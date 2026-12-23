import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import userModel from '../models/userModel.js';
import { getJwtSecret } from '../middleware/authMiddleware.js';
import { validateLogin, validateRegister } from '../utils/validators.js';

function signAuthToken(user, rememberMe = false) {
  return jwt.sign(
    { id: user.id, name: user.name, email: user.email },
    getJwtSecret(),
    { expiresIn: rememberMe ? '30d' : '24h' }
  );
}

export async function register(req, res, next) {
  try {
    const validation = validateRegister(req.body);
    if (!validation.valid) {
      return res.status(400).json({
        message: validation.errors[0],
        errors: validation.errors
      });
    }

    const { name, email, password } = validation.data;

    const existingUser = await userModel.findByEmail(email);
    if (existingUser) {
      return res.status(409).json({
        message: 'An account with this email already exists.'
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const createdUser = await userModel.createUser({
      name,
      email,
      passwordHash
    });

    const token = signAuthToken(createdUser, false);

    return res.status(201).json({
      token,
      user: createdUser
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        message: 'An account with this email already exists.'
      });
    }
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const validation = validateLogin(req.body);
    if (!validation.valid) {
      return res.status(400).json({
        message: validation.errors[0],
        errors: validation.errors
      });
    }

    const { email, password, rememberMe } = validation.data;

    const userRecord = await userModel.findByEmail(email);
    if (!userRecord) {
      return res.status(401).json({
        message: 'Invalid email or password.'
      });
    }

    const isPasswordValid = await bcrypt.compare(password, userRecord.password);
    if (!isPasswordValid) {
      return res.status(401).json({
        message: 'Invalid email or password.'
      });
    }

    const user = {
      id: userRecord.id,
      name: userRecord.name,
      email: userRecord.email
    };

    const token = signAuthToken(user, rememberMe);

    return res.status(200).json({
      token,
      user
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMe(req, res, next) {
  try {
    const user = await userModel.findById(req.user.id);
    if (!user) {
      return res.status(401).json({
        message: 'User account not found.'
      });
    }

    return res.status(200).json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        created_at: user.created_at
      }
    });
  } catch (err) {
    return next(err);
  }
}
