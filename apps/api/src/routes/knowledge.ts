import { Router } from 'express';
import crypto from 'crypto';
import multer from 'multer';
import { prisma, IngestionStatus } from '@agentsphere/database';
import { AppError } from '@agentsphere/shared';
import { authenticate, requirePermission } from '../middleware/auth';
import { recordAuditLog } from '../services/audit';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
});

const router = Router();
router.use(authenticate);

router.get('/sources', requirePermission('knowledge:read'), async (req, res, next) => {
  try {
    const sources = await prisma.knowledgeSource.findMany({
      where: { tenantId: req.auth!.tenantId },
      include: { documents: { orderBy: { createdAt: 'desc' } } },
    });
    res.json({ success: true, data: sources });
  } catch (err) {
    next(err);
  }
});

router.post('/sources', requirePermission('knowledge:write'), async (req, res, next) => {
  try {
    const { name, description } = req.body;
    if (!name) throw new AppError(400, 'VALIDATION_ERROR', 'Name is required');
    const source = await prisma.knowledgeSource.create({
      data: { tenantId: req.auth!.tenantId, name, description },
    });
    res.status(201).json({ success: true, data: source });
  } catch (err) {
    next(err);
  }
});

router.post('/upload', requirePermission('knowledge:write'), upload.single('file'), async (req, res, next) => {
  try {
    const file = req.file;
    const { knowledgeSourceId } = req.body;
    if (!file) throw new AppError(400, 'NO_FILE', 'File is required');
    if (!knowledgeSourceId) throw new AppError(400, 'NO_SOURCE', 'knowledgeSourceId is required');

    const source = await prisma.knowledgeSource.findFirst({
      where: { id: knowledgeSourceId, tenantId: req.auth!.tenantId },
    });
    if (!source) throw new AppError(404, 'SOURCE_NOT_FOUND', 'Knowledge source not found in tenant');

    const allowedTypes = ['text/plain', 'text/markdown', 'text/csv', 'application/pdf'];
    if (!allowedTypes.includes(file.mimetype) && !file.originalname.match(/\.(txt|md|csv|pdf)$/i)) {
      throw new AppError(400, 'INVALID_FILE_TYPE', 'Only PDF, TXT, Markdown, and CSV files are supported');
    }

    const text = file.buffer.toString('utf8');
    const checksum = crypto.createHash('sha256').update(file.buffer).digest('hex');

    // Chunk text into ~500 char segments
    const chunks: string[] = [];
    for (let i = 0; i < text.length; i += 500) {
      chunks.push(text.slice(i, i + 500));
    }
    if (chunks.length === 0) chunks.push('(Empty document)');

    const doc = await prisma.$transaction(async (tx) => {
      const created = await tx.document.create({
        data: {
          tenantId: req.auth!.tenantId,
          knowledgeSourceId,
          filename: file.originalname,
          mimeType: file.mimetype || 'text/plain',
          sizeBytes: file.size,
          checksum,
          status: IngestionStatus.INDEXED,
          chunkCount: chunks.length,
        },
      });

      await tx.documentChunk.createMany({
        data: chunks.map((content, idx) => ({
          documentId: created.id,
          tenantId: req.auth!.tenantId,
          chunkIndex: idx,
          content,
          metadata: { filename: file.originalname },
        })),
      });

      return created;
    });

    await recordAuditLog({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      action: 'DOCUMENT_UPLOADED',
      resource: 'Document',
      resourceId: doc.id,
      metadata: { filename: doc.filename, chunkCount: doc.chunkCount },
    });

    res.status(201).json({ success: true, data: doc });
  } catch (err) {
    next(err);
  }
});

router.get('/search', requirePermission('knowledge:read'), async (req, res, next) => {
  try {
    const q = (req.query.q as string) || '';
    const chunks = await prisma.documentChunk.findMany({
      where: {
        tenantId: req.auth!.tenantId, // Strict tenant isolation
        content: { contains: q, mode: 'insensitive' },
      },
      include: { document: { select: { filename: true, knowledgeSourceId: true } } },
      take: 10,
    });
    res.json({ success: true, data: chunks });
  } catch (err) {
    next(err);
  }
});

router.delete('/documents/:id', requirePermission('knowledge:write'), async (req, res, next) => {
  try {
    const doc = await prisma.document.findFirst({
      where: { id: String(req.params.id), tenantId: req.auth!.tenantId },
    });
    if (!doc) throw new AppError(404, 'NOT_FOUND', 'Document not found');
    await prisma.document.delete({ where: { id: doc.id } });
    res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

export default router;
