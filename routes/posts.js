import express from "express";
import asyncHandler from "express-async-handler";
import { isAdmin, isAuthWithCookie } from "../utils.js";
import Post from "../models/Post.js";
import shortId from "shortid";
import PostCategory from "../models/postCategory.js";
import cookie from "cookie";
import User from "../models/user.js";
import { upload } from '../multer.js'
import { convertSlug } from '../utils.js'

function decideMiddleware(req, res, next) {
  const parsedCookie = cookie.parse(req.headers.cookie || "");
  if (parsedCookie.userToken) {
    return isAuthWithCookie(req, res, next);
  }
  next();
}

function setSort(sort) {
  const sortObj = {};
  switch (sort) {
    case "desc": {
      sortObj.price = -1;
      return sortObj;
    }
    case "asc": {
      sortObj.price = 1;
      return sortObj;
    }
    case "popular": {
      sortObj.likesCount = -1;
      return sortObj;
    }
    case "most": {
      sortObj.readingTime = -1;
      return sortObj;
    }
    default: {
      sortObj.createdAt = -1;
      return sortObj;
    }
  }
}

const router = express.Router();

router.get(
  "/seed",
  isAuthWithCookie,
  isAdmin,
  asyncHandler(async (req, res) => {
    const createdPosts = await Post.insertMany();
    return res.status(200).json({ createdPosts });
  })
);

// add new post
router.post(
  "/create",
  upload.single('image'),
  isAuthWithCookie,
  asyncHandler(async (req, res) => {
    const { title, description, isNetting, category, price } = req.body;
    const image = req.file;

    const post = new Post({
      title,
      slug: convertSlug(req.body.title),
      description,
      hashId: shortId.generate(),
      category,
      image: image,
      isNetting,
      price,
      creator: req.user._id,
    });

    await post.save();

    return res.status(201).json({
      message: "پست جدید با موفقیت ساخته شد", data: post,
    });
  })
);

// update post
router.put(
  "/edit/:postId",
  upload.single('image'),
  isAuthWithCookie,
  asyncHandler(async (req, res) => {
    const postId = req.params.postId;
    const user = await User.findOne({ _id: req.user._id });
    if (!user) return res.status(401).json({ message: "لطفا لاگین کنید" });

    let { title, description, isNetting, category, price, image } = req.body;

    const updates = {
      title,
      description,
      isNetting,
      category,
      price
    };

    if (req.file) {
      const image = req.file;
      updates.image = image;
    }
    const post = await Post.findById(postId);

    if (JSON.stringify(post.creator) !== JSON.stringify(user._id)) {
      return res.status(401).json({ message: "شما اجازه این کار را ندارید" })
    }

    if (!post) {
      const error = new Error('همچین آگهی پیدا نشد !');
      error.statusCode = 404;
      throw error;
    }
    Post.findOneAndUpdate({ _id: postId }, {
      $set: updates
    }, {
      new: true
    }).then(post => {
      return res.status(201).json({
        message: "آپدیت موفقیت آمیز بود", data: post,
      });
    })
      .catch(err => {
        return res.status(400).json({
          message: "error", err,
        });
      });

  })
);

// bookmark put :
router.put(
  "/bookmark/:postId",
  isAuthWithCookie,
  asyncHandler(async (req, res) => {
    const post = await Post.findById(req.params.postId);
    const user = await User.findById(req.user._id);
    if (post.bookmarkedUsers.includes(req.user._id)) {
      post.bookmarkedUsers.pull(req.user._id);
      user.bookmarkedPosts.pull(req.params.postId);
      await user.save();
      await post.save();
      return res.status(200).json({ message: "از نشان ها خارج شد" });
    } else {
      post.bookmarkedUsers.push(req.user._id);
      user.bookmarkedPosts.push(req.params.postId);
      await user.save();
      await post.save();
      return res.status(200).json({ message: "با موفقیت نشانه گذاری شد" });
    }
  })
);

// find bookmarked post for a user
router.get(
  "/bookmarks",
  isAuthWithCookie,
  asyncHandler(async (req, res) => {
    const user = await User.findOne({ _id: req.user._id });
    if (!user) return res.status(401).json({ message: "لطفا لاگین کنید" });

    const page = req.query.page || 1;
    const limit = 6;

    const options = {
      page: parseInt(page),
      limit: parseInt(limit),
      sort: {},
      populate: {
        path: "creator category",
        select: "name email phoneNumber title englishTitle",
      },
    };
    options.sort = setSort(req.query.sort);
    Post.paginate({ _id: { $in: user.bookmarkedPosts } }, options)
      .then((response) => {
        const newDocs = response.docs.map((post) => {
          if (post.bookmarkedUsers.includes(req.user._id)) {
            post.isBookmarked = true;
          }
          post = post.toObject();
          delete post.bookmarkedUsers;
          return post;
        });

        response.docs = newDocs;
        return res.status(200).json({ data: response });
      })
      .catch((error) => {
        return res.status(400).json({ message: error });
      });
  })
);
router.get(
  "/my-posts",
  isAuthWithCookie,
  asyncHandler(async (req, res) => {
    const user = await User.findOne({ _id: req.user._id });
    if (!user) return res.status(401).json({ message: "لطفا لاگین کنید" });

    const page = req.query.page || 1;
    const limit = 6;

    const options = {
      page: parseInt(page),
      limit: parseInt(limit),
      sort: {},
      populate: {
        path: "creator category",
        select: "name email phoneNumber title englishTitle",
      },
    };
    options.sort = setSort(req.query.sort);
    Post.paginate({ creator: { $in: req.user._id } }, options)
      .then((response) => {
        const newDocs = response.docs.map((post) => {
          return post;
        });
        response.docs = newDocs;
        return res.status(200).json({ data: response });
      })
      .catch((error) => {
        return res.status(400).json(error.message);
      });
  })
);
router.delete(
  "/my-posts/:postId",
  isAuthWithCookie,
  asyncHandler(async (req, res) => {
    const post = await Post.findById(req.params.postId);
    const user = await User.findById(req.user._id);

    if (!post) return res.status(404).json({ message: "همچین پستی پیدا نشد" })

    if (JSON.stringify(post.creator) === JSON.stringify(user._id)) {
      await Post.findByIdAndRemove(req.params.postId)
      return res.status(200).json({ message: "با موفقیت حذف شد" })
    } else if (user.isAdmin) {
      await Post.findByIdAndRemove(req.params.postId)
      return res.status(200).json({ message: "با موفقیت حذف شد" })
    } else {
      return res.status(403).json({ message: "شما اجازه حذف ندارید" })
    }
  })
);

//  find one post by slug
router.get("/:hashId/:slug", decideMiddleware, async (req, res) => {
  const slug = req.params.slug;
  const hashId = req.params.hashId;
  try {
    let post = await Post.findOne({ hashId, slug })
      .populate({ path: "creator", select: "name phoneNumber email" })
      .populate({ path: "category", select: "title englishTitle" })

    if (!post) {
      return res.status(404).json({ message: "پستی با این مشخصات پیدا نشد" });
    }

    if (req.user) {

      if (post.bookmarkedUsers.includes(req.user._id)) {
        post.isBookmarked = true;
      }

    }
    post = post.toObject();
    delete post.bookmarkedUsers;
    return res.status(200).json({ data: post });
  } catch (error) {
    return res.status(404).json(error.message);
  }
});

// query for posts based on query parameters
router.get("/", decideMiddleware, async (req, res) => {
  const categoryid = req.query.categoryId;
  const query = { verify: true }; // modify the query object to only include posts with verify=true

  if (categoryid) {
    query.category = categoryid;
  }

  const { category } = req.query || "";

  if (category) {
    const { _id } = await PostCategory.findOne({ englishTitle: category });
    query.category = _id;
  }

  const page = req.query.page || 1;
  const limit = 6;

  const options = {
    page: parseInt(page),
    limit: parseInt(limit),
    sort: {},
    populate: {
      path: "category",
      select: "title englishTitle",
    },
  };

  options.sort = setSort(req.query.sort);

  Post.paginate(query, options)
    .then((response) => {
      const newDocs = response.docs.map((post) => {
        if (!req.user) {
          post = post.toObject();
          delete post.bookmarkedUsers;
          return post;
        }
        if (post.bookmarkedUsers.includes(req.user._id)) {
          post.isBookmarked = true;
        }
        post = post.toObject();
        delete post.bookmarkedUsers;
        return post;
      });

      response.docs = newDocs;
      return res.status(200).json({ data: response });
    })
    .catch((error) => {
      return res.status(400).json({ message: error });
    });
});

router.get("/await-verify", isAuthWithCookie,isAdmin, async (req, res) => {
  const categoryid = req.query.categoryId;
  const query = { verify: false };

  if (categoryid) {
    query.category = categoryid;
  }

  const { category } = req.query || "";

  if (category) {
    const { _id } = await PostCategory.findOne({ englishTitle: category });
    query.category = _id;
  }

  const page = req.query.page || 1;
  const limit = 6;

  const options = {
    page: parseInt(page),
    limit: parseInt(limit),
    sort: {},
    populate: {
      path: "category",
      select: "title englishTitle",
    },
  };

  options.sort = setSort(req.query.sort);

  Post.paginate(query, options)
    .then((response) => {
      const newDocs = response.docs.map((post) => {
        if (!req.user) {
          post = post.toObject();
          delete post.bookmarkedUsers;
          return post;
        }
        if (post.bookmarkedUsers.includes(req.user._id)) {
          post.isBookmarked = true;
        }
        post = post.toObject();
        delete post.bookmarkedUsers;
        return post;
      });

      response.docs = newDocs;
      return res.status(200).json({ data: response });
    })
    .catch((error) => {
      return res.status(400).json({ message: error });
    });
});

router.put("/verify/:postId",isAuthWithCookie,isAdmin, async (req, res) => {
  try {
    const postId = req.params.postId;
    const post = await Post.findById(postId);

    if (!post) {
      return res.status(404).json({ message: "پستی با این مشخصات پیدا نشد" });
    }

    post.verify = true;
    await post.save();

    return res.status(200).json({ message: "پست مورد نظر تایید شد" });
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }
});
export default router;
