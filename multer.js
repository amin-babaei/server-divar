import multer from "multer";
import shortId from "shortid";

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, "./tmp/images/");
    },
    filename: (req, file, cb) => {
        cb(null, `${shortId.generate()}_${file.originalname}`);
    }
});

const fileFilter = (req, file, cb) => {
    if (file.mimetype == "image/jpeg" || file.mimetype == "image/png" || file.mimetype == "image/webp") {
        cb(null, true);
    } else {
        cb(new Error("Accepted images: jpeg,png,webp"), false);
    }
};

export const upload = multer({ dest: "./tmp/images/", storage, fileFilter });
