import { Router } from 'express';
import {
  createTask,
  deleteTask,
  getTasks,
  updateTask,
  updateTaskStatus
} from '../controllers/taskController.js';
import authMiddleware from '../middleware/authMiddleware.js';

const router = Router();

router.use(authMiddleware);

router.get('/', getTasks);
router.post('/', createTask);
router.put('/:id', updateTask);
router.patch('/:id/status', updateTaskStatus);
router.delete('/:id', deleteTask);

export default router;
