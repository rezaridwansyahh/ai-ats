import multer from 'multer';
import path from 'path';

const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  const allowedTypes = [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
    'application/zip',
    'application/x-zip-compressed',
    'application/octet-stream', // some OS/browsers send ZIP with this MIME
  ];
  const allowedExts = ['.pdf', '.docx', '.txt', '.zip'];
  const ext = path.extname(file.originalname).toLowerCase();

  if (allowedTypes.includes(file.mimetype) || allowedExts.includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error('Only PDF, DOCX, TXT, and ZIP files are allowed'), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB
});

//People Hub uploaders 
const MB = 1024 * 1024;

function makeUpload(exts, maxMb, message) {
  const single = multer({
    storage,
    limits: { fileSize: maxMb * MB, files: 1 },
    fileFilter: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      if (exts.includes(ext)) return cb(null, true);
      cb(new Error(message), false);
    },
  }).single('file');

  return (req, res, next) => single(req, res, (err) => (err ? res.status(400).json({ message: err.message }) : next()));
}

export const uploadDocument = makeUpload(['.pdf', '.jpg', '.jpeg', '.png'], 10, 'Only PDF, JPG and PNG files are allowed');
export const uploadSpreadsheet = makeUpload(['.xlsx', '.csv'], 5, 'Only .xlsx and .csv files are allowed');

export default upload;