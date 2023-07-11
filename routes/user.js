import express from "express";
import asyncHandler from "express-async-handler";
import { registerValidation, loginValidation } from "../validation.js";
import bcrypt from "bcryptjs";
import * as data from "../data.js";
import User from "../models/user.js";
import fetch from 'node-fetch';
import { generateToken, isAdmin, isAuth, isAuthWithCookie, setCookie } from "./../utils.js";
import cookie from "cookie";
import Post from "../models/Post.js";
import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";

const router = express.Router();

router.get(
  "/seed",
  // isAuth,
  // isAdmin,
  asyncHandler(async (req, res) => {
    const createdUsers = await User.insertMany(data.users);
    res.send({ createdUsers });
  })
);

router.get("/", async (req, res) => {
  const userId = req.query.userId;
  const name = req.query.name;
  try {
    const user = userId
      ? await User.findById(userId)
      : await User.findOne({ name: name });
    if(!user) return res.status(404).json({message:'یوزر پیدا نشد'})
    const {bookmarkedPosts, password, ...other } = user._doc;
    res.status(200).json(other);
  } catch (err) {
    res.status(500).json(err);
  }
});

router.post(
  "/signup",
  asyncHandler(async (req, res) => {
    // validate user data
    const {name,email,phoneNumber,password} = req.body
    const { error } = registerValidation({name,email,phoneNumber,password});
    if (error) return res.status(400).json({ message: error.details[0].message });

    const emailExist = await User.findOne({ email: req.body.email });
    const phoneNumberExist = await User.findOne({
      phoneNumber: req.body.phoneNumber,
    });

    if (emailExist) return res.status(400).json({ message: "این ایمیل قبلا ثبت شده است" });
    if (phoneNumberExist) return res.status(400).json({ message: "این شماره تلفن قبلا ثبت شده است" });

    // HASH PASSWORD :
    const salt = await bcrypt.genSaltSync(10);
    const hashedPassword = await bcrypt.hashSync(req.body.password, salt);

    const secretKey = "6LehipEjAAAAAHFfxiei5PkF3ABHFaY2_EGkYB-x"
    const verifyUrl = `https://google.com/recaptcha/api/siteverify?secret=${secretKey}&response=${req.body.token}
    &remoteip=${req.connection.remoteAddress}`;

    const response = await fetch(verifyUrl, {
        method: "POST",
        headers: {
            Accept: "application/json",
            "Content-Type": "application/x-www-form-urlencoded; charset=utf-8",
        },
    });
    const recaptcha = await response.json();

    if(recaptcha.success){
      const user = new User({
        name: req.body.name,
        email: req.body.email.toLowerCase(),
        phoneNumber: req.body.phoneNumber,
        password: hashedPassword,
      });

      const savedUser = await user.save();
      res.json({
        _id: savedUser._id,
        name: savedUser.name,
        email: savedUser.email,
        isAdmin: savedUser.isAdmin,
        phoneNumber: savedUser.phoneNumber,
      });
    }else{
      return res.status(400).json({message:'خطا در احراز هویت ربات'})
    }
  })
);

router.post(
  "/signin",
  asyncHandler(async (req, res) => {
    // validate user data
    const { error } = loginValidation(req.body);
    if (error) return res.status(400).json({ message: error.details[0].message });

    // checking if the email exists :
    const user = await User.findOne({ email: req.body.email.toLowerCase() });
    if (!user) return res.status(400).json({ message: "ایمیل وجود ندارد" });

    // PASSWORD IS CORRECT :
    const validPass = await bcrypt.compare(req.body.password, user.password);
    if (!validPass) return res.status(400).json({ message: "ایمیل یا رمز عبور اشتباه است" });

    //? set the httpOnly cookie from back-end
    setCookie(user, res);

    res.send({
      _id: user._id,
      name: user.name,
      phoneNumber: user.phoneNumber,
      email: user.email,
      isAdmin: user.isAdmin,
    });
  })
);

router.delete(
  "/logout",
  asyncHandler(async (req, res) => {
    const cookieOptions = {
      maxAge: 1,
      httpOnly: true,
      signed: true,
      sameSite: "strict",
      secure: true,
      path: "/",
      domain: process.env.NODE_ENV === "development" ? "localhost" : "amindivar.onrender.com",
    };
    // Set cookie
    res.cookie("userToken", null, cookieOptions); //
    return res.status(200).json({ roles: null, auth: false });
  })
);

router.get(
  "/load",
  isAuthWithCookie,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user._id).select('name email phoneNumber isAdmin');
    if (user) {
      return res.status(200).send(user);
    }
    return res.status(400).json({ message: "user no found" });
  })
);

router.delete(
  "/delete/:id",
  isAuthWithCookie,
  asyncHandler(async (req, res) => {
    const userId = req.params.id;
    const user = await User.findById(req.user._id)

    if(!JSON.stringify(userId)) return res.status(404).json({ message: "همچین کاربری نداریم" })
    if (JSON.stringify(user._id) === JSON.stringify(userId)) {
      await User.findByIdAndRemove({_id: userId})
      await Post.deleteMany({ creator: { $in: userId } })
      return res.status(200).json({ message: "حساب شما با موفقیت حذف شد" })
    }else {
      return res.status(403).json({ message: "شما اجازه حذف ندارید" })
    }
  })
);
router.delete(
  "/delete/chat/:chatId/:userId",
  isAuthWithCookie,
  asyncHandler(async (req, res) => {
    const chatId = req.params.chatId;
    const userId = req.params.userId;
    const user = await User.findById(req.user._id)
  
    if(!JSON.stringify(chatId)) return res.status(404).json({ message: "همچین گفتگویی نداریم" })
    if (JSON.stringify(user._id) === JSON.stringify(userId)) {
      await Conversation.deleteMany({ _id: { $in: chatId } })
      await Message.deleteMany({ conversationId: { $in: chatId} })
      return res.status(200).json({ message: "گفتگو با موفقیت حذف شد" })
    }else {
      return res.status(403).json({ message: "شما اجازه حذف ندارید" })
    }
  })
);

export default router;
