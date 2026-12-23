import taskModel from '../models/taskModel.js';
import {
  parseTaskId,
  validateTaskCreate,
  validateTaskQuery,
  validateTaskStatus,
  validateTaskUpdate
} from '../utils/validators.js';

export async function getTasks(req, res, next) {
  try {
    const queryValidation = validateTaskQuery(req.query);
    if (!queryValidation.valid) {
      return res.status(400).json({
        message: queryValidation.errors[0],
        errors: queryValidation.errors
      });
    }

    const userId = req.user.id;
    const [tasks, stats] = await Promise.all([
      taskModel.findAllByUser(userId, queryValidation.data),
      taskModel.getStatsByUser(userId)
    ]);

    return res.status(200).json({ tasks, stats });
  } catch (err) {
    return next(err);
  }
}

export async function createTask(req, res, next) {
  try {
    const validation = validateTaskCreate(req.body);
    if (!validation.valid) {
      return res.status(400).json({
        message: validation.errors[0],
        errors: validation.errors
      });
    }

    const task = await taskModel.createTask(req.user.id, validation.data);
    return res.status(201).json({ task });
  } catch (err) {
    return next(err);
  }
}

export async function updateTask(req, res, next) {
  try {
    const idCheck = parseTaskId(req.params.id);
    if (!idCheck.valid) {
      return res.status(400).json({ message: idCheck.error });
    }

    const validation = validateTaskUpdate(req.body);
    if (!validation.valid) {
      return res.status(400).json({
        message: validation.errors[0],
        errors: validation.errors
      });
    }

    const task = await taskModel.updateTask(idCheck.id, req.user.id, validation.data);
    if (!task) {
      return res.status(404).json({ message: 'Task not found.' });
    }

    return res.status(200).json({ task });
  } catch (err) {
    return next(err);
  }
}

export async function updateTaskStatus(req, res, next) {
  try {
    const idCheck = parseTaskId(req.params.id);
    if (!idCheck.valid) {
      return res.status(400).json({ message: idCheck.error });
    }

    const validation = validateTaskStatus(req.body);
    if (!validation.valid) {
      return res.status(400).json({
        message: validation.errors[0],
        errors: validation.errors
      });
    }

    const task = await taskModel.updateTaskStatus(idCheck.id, req.user.id, validation.data.status);
    if (!task) {
      return res.status(404).json({ message: 'Task not found.' });
    }

    return res.status(200).json({ task });
  } catch (err) {
    return next(err);
  }
}

export async function deleteTask(req, res, next) {
  try {
    const idCheck = parseTaskId(req.params.id);
    if (!idCheck.valid) {
      return res.status(400).json({ message: idCheck.error });
    }

    const deleted = await taskModel.deleteTask(idCheck.id, req.user.id);
    if (!deleted) {
      return res.status(404).json({ message: 'Task not found.' });
    }

    return res.status(200).json({
      message: 'Task deleted successfully.',
      id: idCheck.id
    });
  } catch (err) {
    return next(err);
  }
}
