import { Wallet } from '../models/Wallet.js';
import { WalletTxn } from '../models/WalletTxn.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireInt } from '../utils/validate.js';
import { topUpWallet } from '../services/paymentService.js';

export const getWallet = asyncHandler(async (req, res) => {
  const wallet = await Wallet.findOne({ user: req.user._id });
  const transactions = await WalletTxn.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(30);
  res.json({ balance: wallet?.balance ?? 0, transactions });
});

export const topUp = asyncHandler(async (req, res) => {
  const amount = requireInt(req.body.amount, 'Amount', { min: 100, max: 100000 });
  const key = req.get('Idempotency-Key');
  if (key && !/^[A-Za-z0-9_\-]{8,100}$/.test(key)) throw new ApiError(400, 'Invalid Idempotency-Key');
  const { txn, replayed } = await topUpWallet({ user: req.user, amount, idempotencyKey: key });
  const wallet = await Wallet.findOne({ user: req.user._id });
  res.status(replayed ? 200 : 201).json({ balance: wallet.balance, transaction: txn, replayed });
});
