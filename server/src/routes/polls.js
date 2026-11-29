import express from 'express';
import Poll from '../models/Poll.js';
import Vote from '../models/Vote.js';
import Comment from '../models/Comment.js';
import QRCode from 'qrcode';
import { protect } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

const router = express.Router();

async function ensureStatus(poll) {
  if (!poll) return poll;
  const now = new Date();
  if (poll.status === 'active' || poll.status === 'scheduled') {
    if (poll.settings?.expiresAt && now > poll.settings.expiresAt) {
      poll.status = 'expired';
      await poll.save();
    } else if (poll.status === 'scheduled' && poll.settings?.startsAt && now >= poll.settings.startsAt) {
      poll.status = 'active';
      await poll.save();
    }
  }
  return poll;
}

router.post('/', protect, async (req, res, next) => {
  try {
    const { title, description, options, category, tags, settings } = req.body;
    if (!title || !options || !Array.isArray(options) || options.length < 2) {
      throw new AppError('VALIDATION_ERROR', 'Title and at least 2 options are required', 400);
    }
    const cleanOpts = options.map(o => (typeof o === 'string' ? o : o.text)).map(t => String(t).trim()).filter(Boolean);
    if (cleanOpts.length < 2) throw new AppError('VALIDATION_ERROR', 'At least 2 non-empty options required', 400);

    const s = settings || {};
    const now = new Date();
    let status = 'active';
    if (s.startsAt && new Date(s.startsAt) > now) status = 'scheduled';
    if (s.expiresAt && new Date(s.expiresAt) <= now) status = 'expired';

    const poll = await Poll.create({
      title: title.trim(),
      description: description?.trim(),
      options: cleanOpts.map(text => ({ text })),
      creator: req.user._id,
      category: category || 'other',
      tags: Array.isArray(tags) ? tags.map(t => String(t).trim().toLowerCase()).filter(Boolean).slice(0, 10) : [],
      settings: {
        isAnonymous: !!s.isAnonymous,
        requireAuth: s.requireAuth !== false,
        allowMultiple: !!s.allowMultiple,
        minSelections: s.minSelections || 1,
        maxSelections: s.maxSelections || (s.allowMultiple ? cleanOpts.length : 1),
        hideResultsBeforeVote: !!s.hideResultsBeforeVote,
        startsAt: s.startsAt ? new Date(s.startsAt) : undefined,
        expiresAt: s.expiresAt ? new Date(s.expiresAt) : undefined
      },
      status
    });
    res.status(201).json(poll);
  } catch (err) { next(err); }
});

router.get('/', async (req, res, next) => {
  try {
    const { page = 1, limit = 10, search = '', sort = 'latest', category, tag } = req.query;
    const query = {};
    if (search) query.title = { $regex: search, $options: 'i' };
    if (category) query.category = category;
    if (tag) query.tags = tag;
    const lim = Math.min(parseInt(limit) || 10, 50);
    const skip = (Math.max(parseInt(page) || 1, 1) - 1) * lim;
    let sortOption = { createdAt: -1 };
    if (sort === 'popular') sortOption = { 'options.votesCount': -1 };
    const polls = await Poll.find(query).sort(sortOption).skip(skip).limit(lim).populate('creator', 'name');
    const total = await Poll.countDocuments(query);
    res.json({ polls, total, page: parseInt(page) || 1, totalPages: Math.ceil(total / lim) });
  } catch (err) { next(err); }
});

router.get('/:id', async (req, res, next) => {
  try {
    let poll = await Poll.findById(req.params.id).populate('creator', 'name');
    if (!poll) throw new AppError('NOT_FOUND', 'Poll not found', 404);
    poll = await ensureStatus(poll);
    res.json(poll);
  } catch (err) { next(err); }
});

router.post('/:id/vote', protect, async (req, res, next) => {
  try {
    const { optionIds } = req.body;
    if (!optionIds || !Array.isArray(optionIds) || optionIds.length === 0) {
      throw new AppError('VALIDATION_ERROR', 'Please select at least one option', 400);
    }
    const uniqueIds = [...new Set(optionIds.map(String))];
    if (uniqueIds.length !== optionIds.length) {
      throw new AppError('VALIDATION_ERROR', 'Duplicate selections are not allowed', 400);
    }

    const poll = await Poll.findById(req.params.id);
    if (!poll) throw new AppError('NOT_FOUND', 'Poll not found', 404);
    await ensureStatus(poll);

    if (!poll.isActiveNow()) {
      throw new AppError('POLL_CLOSED', 'Poll is not open for voting', 400);
    }
    if (poll.settings?.requireAuth && !req.user) {
      throw new AppError('UNAUTHORIZED', 'Authentication required', 401);
    }

    const optionIdSet = new Set(poll.options.map(o => String(o._id)));
    for (const id of uniqueIds) {
      if (!optionIdSet.has(id)) throw new AppError('VALIDATION_ERROR', 'Invalid option selected', 400);
    }

    const settings = poll.settings || {};
    const minSel = settings.minSelections || 1;
    const maxSel = settings.allowMultiple ? (settings.maxSelections || poll.options.length) : 1;
    if (uniqueIds.length < minSel || uniqueIds.length > maxSel) {
      throw new AppError('VALIDATION_ERROR', 'Select between ' + minSel + ' and ' + maxSel + ' options', 400);
    }
    if (!settings.allowMultiple && uniqueIds.length > 1) {
      throw new AppError('VALIDATION_ERROR', 'Multiple selections not allowed', 400);
    }

    const existing = await Vote.findOne({ poll: poll._id, user: req.user._id });
    if (existing) throw new AppError('ALREADY_VOTED', 'You have already voted on this poll', 400);

    await Vote.create({ poll: poll._id, user: req.user._id, selectedOptions: uniqueIds });

    for (const optId of uniqueIds) {
      await Poll.updateOne({ _id: poll._id, 'options._id': optId }, { $inc: { 'options.$.votesCount': 1 } });
    }

    const updatedPoll = await Poll.findById(poll._id);
    const io = req.app.get('io');
    if (io) io.to('poll:' + poll._id).emit('voteUpdate', { options: updatedPoll.options, totalVotes: updatedPoll.options.reduce((a,o)=>a+(o.votesCount||0),0) });

    res.json({ success: true, message: 'Vote recorded successfully' });
  } catch (err) {
    if (err.code === 11000) return next(new AppError('ALREADY_VOTED', 'You have already voted on this poll', 400));
    next(err);
  }
});

router.get('/:id/results', protect, async (req, res, next) => {
  try {
    let poll = await Poll.findById(req.params.id).populate('creator', 'name');
    if (!poll) throw new AppError('NOT_FOUND', 'Poll not found', 404);
    poll = await ensureStatus(poll);

    const isCreator = String(poll.creator?._id || poll.creator) === String(req.user._id);
    const vote = await Vote.findOne({ poll: poll._id, user: req.user._id });

    if (poll.settings?.hideResultsBeforeVote && !vote && !isCreator) {
      throw new AppError('RESULTS_HIDDEN', 'Results are hidden until you vote', 403);
    }

    const totalVotes = poll.options.reduce((a, o) => a + (o.votesCount || 0), 0);
    res.json({
      poll: {
        _id: poll._id,
        title: poll.title,
        options: poll.options.map(o => ({ _id: o._id, text: o.text, votesCount: o.votesCount })),
        status: poll.status,
        settings: { isAnonymous: poll.settings?.isAnonymous, hideResultsBeforeVote: poll.settings?.hideResultsBeforeVote }
      },
      totalVotes,
      hasVoted: !!vote,
      isCreator
    });
  } catch (err) { next(err); }
});

router.post('/:id/close', protect, async (req, res, next) => {
  try {
    const poll = await Poll.findById(req.params.id);
    if (!poll) throw new AppError('NOT_FOUND', 'Poll not found', 404);
    if (String(poll.creator) !== String(req.user._id)) throw new AppError('FORBIDDEN', 'Not authorized', 403);
    poll.status = 'closed';
    await poll.save();
    res.json({ success: true, message: 'Poll closed' });
  } catch (err) { next(err); }
});

router.get('/user/mine', protect, async (req, res, next) => {
  try {
    const polls = await Poll.find({ creator: req.user._id }).sort({ createdAt: -1 });
    res.json(polls);
  } catch (err) { next(err); }
});

// Creator dashboard aggregation
router.get('/user/dashboard', protect, async (req, res, next) => {
  try {
    const polls = await Poll.find({ creator: req.user._id }).select('title status createdAt options').lean();
    const totalPolls = polls.length;
    const byStatus = polls.reduce((acc, p) => { acc[p.status] = (acc[p.status]||0)+1; return acc; }, {});
    const totalVotes = polls.reduce((a, p) => a + p.options.reduce((b,o)=>b+(o.votesCount||0),0), 0);
    const recent = polls.sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt)).slice(0,5).map(p=>({ _id:p._id, title:p.title, status:p.status, votes: p.options.reduce((b,o)=>b+(o.votesCount||0),0), createdAt:p.createdAt }));
    res.json({ totalPolls, totalVotes, byStatus, recent });
  } catch (err) { next(err); }
});

// Analytics for a poll
router.get('/:id/analytics', protect, async (req, res, next) => {
  try {
    const poll = await Poll.findById(req.params.id);
    if (!poll) throw new AppError('NOT_FOUND', 'Poll not found', 404);
    if (String(poll.creator) !== String(req.user._id)) throw new AppError('FORBIDDEN', 'Not authorized', 403);
    const totalVotes = poll.options.reduce((a,o)=>a+(o.votesCount||0),0);
    const distribution = poll.options.map(o => ({ text: o.text, votes: o.votesCount||0, pct: totalVotes ? Math.round(((o.votesCount||0)/totalVotes)*100) : 0 }));
    res.json({ pollId: poll._id, title: poll.title, status: poll.status, totalVotes, distribution, createdAt: poll.createdAt });
  } catch (err) { next(err); }
});

// Export results (JSON)
router.get('/:id/export', protect, async (req, res, next) => {
  try {
    const format = req.query.format === 'csv' ? 'csv' : 'json';
    const poll = await Poll.findById(req.params.id);
    if (!poll) throw new AppError('NOT_FOUND', 'Poll not found', 404);
    if (String(poll.creator) !== String(req.user._id)) throw new AppError('FORBIDDEN', 'Not authorized', 403);
    const totalVotes = poll.options.reduce((a,o)=>a+(o.votesCount||0),0);
    const rows = poll.options.map(o => ({ option: o.text, votes: o.votesCount||0, percentage: totalVotes ? ((o.votesCount||0)/totalVotes*100).toFixed(2) : '0.00' }));
    if (format === 'csv') {
      const escape = (v) => {
        const s = String(v);
        // prevent formula injection
        const safe = /^[=+\-@]/.test(s) ? "'" + s : s;
        return '"' + safe.replace(/"/g,'""') + '"';
      };
      const csv = ['option,votes,percentage', ...rows.map(r => `${escape(r.option)},${r.votes},${r.percentage}`)].join('\n');
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="poll-${poll._id}.csv"`);
      return res.send(csv);
    }
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="poll-${poll._id}.json"`);
    res.json({ poll: { _id: poll._id, title: poll.title, status: poll.status }, totalVotes, results: rows });
  } catch (err) { next(err); }
});

// QR code for poll
router.get('/:id/qr', async (req, res, next) => {
  try {
    const poll = await Poll.findById(req.params.id);
    if (!poll) throw new AppError('NOT_FOUND', 'Poll not found', 404);
    const url = `${process.env.CLIENT_ORIGIN || 'http://localhost:5173'}/polls/${poll._id}`;
    const dataUrl = await QRCode.toDataURL(url);
    res.json({ url, qr: dataUrl });
  } catch (err) { next(err); }
});

// Comments
router.get('/:id/comments', async (req, res, next) => {
  try {
    const comments = await Comment.find({ poll: req.params.id }).populate('user', 'name').sort({ createdAt: -1 });
    res.json(comments);
  } catch (err) { next(err); }
});

router.post('/:id/comments', protect, async (req, res, next) => {
  try {
    const { text } = req.body;
    if (!text || !text.trim()) throw new AppError('VALIDATION_ERROR', 'Comment text required', 400);
    const comment = await Comment.create({ poll: req.params.id, user: req.user._id, text: text.trim() });
    const populated = await comment.populate('user', 'name');
    const io = req.app.get('io');
    if (io) io.to('poll:' + req.params.id).emit('newComment', populated);
    res.status(201).json(populated);
  } catch (err) { next(err); }
});

// Reactions on a comment
router.post('/:id/comments/:commentId/react', protect, async (req, res, next) => {
  try {
    const { reaction } = req.body;
    if (!reaction) throw new AppError('VALIDATION_ERROR', 'Reaction required', 400);
    const comment = await Comment.findById(req.params.commentId);
    if (!comment) throw new AppError('NOT_FOUND', 'Comment not found', 404);
    const current = comment.reactions.get(reaction) || 0;
    comment.reactions.set(reaction, current + 1);
    await comment.save();
    res.json(comment);
  } catch (err) { next(err); }
});

export default router;
