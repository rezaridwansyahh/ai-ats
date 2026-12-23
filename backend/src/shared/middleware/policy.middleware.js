import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { randomUUID } from 'crypto';

const MB = 1024 * 1024;

const POLICY_ROOT = process.env.POLICY_SOURCE_ROOT
  || path.join(process.cwd(), 'policy_sources');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    fs.mkdirSync(POLICY_ROOT, { recursive: true });
    cb(null, POLICY_ROOT);
  },
    filename: (req, file, cb) =>
    cb(null, `company${req.user.company_id}_${randomUUID()}${path.extname(file.originalname).toLowerCase()}`),
});

const fileFilter = (req, file, cb) => {
  if (['.pdf', '.docx'].includes(path.extname(file.originalname).toLowerCase())) return cb(null, true);
  cb(new Error('Only PDF and DOCX files are allowed'), false);
};

const single = multer({ storage, fileFilter, limits: { fileSize: 10 * MB, files: 1 } }).single('file');

export default (req, res, next) =>
  single(req, res, (err) => (err ? res.status(400).json({ message: err.message }) : next()));