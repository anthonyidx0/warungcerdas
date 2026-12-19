import { Router } from 'express';
import Joi from 'joi';
import {
  createBatch,
  getBatches,
  disposeBatch,
  updateBatch,
} from '../controllers/batchController.js';
import { authenticate } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { isoDay, qty } from '../utils/schemas.js';

const router = Router();

const idParamSchema = Joi.object({
  id: Joi.number().integer().positive().required(),
});

const createBatchSchema = Joi.object({
  product_id: Joi.number().integer().positive().required(),
  quantity: qty().required(),
  buy_price: Joi.number().min(0).default(0),
  expired_date: isoDay().allow(null).default(null),
  supplier: Joi.string().trim().max(100).allow('', null).default(null),
});

const updateBatchSchema = Joi.object({
  expired_date: isoDay().allow(null).required(),
});

const listBatchQuerySchema = Joi.object({
  exp_status: Joi.string()
    .valid('safe', 'near_exp', 'expired', 'unrecorded')
    .optional(),
  exp_days: Joi.number().integer().min(1).max(365).default(30),
  product_id: Joi.number().integer().positive().optional(),
});

const disposeBatchSchema = Joi.object({
  action: Joi.string().valid('SEPARATE', 'RETURN').required(),
  quantity: qty().required(),
  notes: Joi.string().trim().max(255).allow('', null).optional(),
});

router.use(authenticate);

router.post('/', validate(createBatchSchema), createBatch);
router.get('/', validate(listBatchQuerySchema, 'query'), getBatches);
router.patch(
  '/:id',
  validate(idParamSchema, 'params'),
  validate(updateBatchSchema),
  updateBatch
);
router.patch(
  '/:id/dispose',
  validate(idParamSchema, 'params'),
  validate(disposeBatchSchema),
  disposeBatch
);

export default router;