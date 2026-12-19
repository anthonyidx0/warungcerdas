import { Router } from 'express';
import Joi from 'joi';
import { adjustStock } from '../controllers/stockController.js';
import { authenticate } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';

const router = Router();

const adjustSchema = Joi.object({
  product_id: Joi.number().integer().positive().required(),
  counted_qty: Joi.number().min(0).precision(2).max(1_000_000).required().messages({
    'number.min': 'Jumlah tidak boleh minus',
    'any.required': 'Jumlah hitungan wajib diisi',
  }),
  reason: Joi.string().trim().min(2).max(100).required(),
  notes: Joi.string().trim().max(200).allow('', null).optional(),
});

router.use(authenticate);
router.post('/adjustments', validate(adjustSchema), adjustStock);

export default router;
