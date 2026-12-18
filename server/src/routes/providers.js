import { Router } from 'express';
import { authorize, protect } from '../middleware/auth.js';
import { uploadDocuments } from '../middleware/upload.js';
import {
  apply,
  downloadDocument,
  getProvider,
  myProfile,
  providerReviews,
} from '../controllers/providerController.js';

const router = Router();
router.use(protect);

// Order matters: "/me" must come before "/:id".
router.get('/me', authorize('Provider'), myProfile);
router.post('/apply', authorize('Provider'), uploadDocuments, apply);
router.get('/:id', getProvider);
router.get('/:id/reviews', providerReviews);
router.get('/:id/documents/:docId', authorize('Provider', 'Admin'), downloadDocument);

export default router;
