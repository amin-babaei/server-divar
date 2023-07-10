import * as path from 'path'
import express from "express";
import mongoose from "mongoose";
import dotenv from "dotenv";
import userRouter from "./routes/user.js";
import postCategoryRouter from "./routes/postCategory.js";
import conversationRouter from "./routes/conversation.js";
import postRouter from "./routes/posts.js";
import messageRouter from "./routes/message.js";
import cookieParser from "cookie-parser";
import cors from "cors";
import {fileURLToPath} from 'url';
import { Server } from "socket.io";
import http from 'http'
dotenv.config();

const app = express(fileURLToPath);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use("/images", express.static(path.join(__dirname, "public", "images")));
//set a middleware to parse data
app.use(express.json()); // parses application/json
app.use(express.urlencoded({ extended: true })); // parses application/x-www-form-urlencoded
// Connect to DB
mongoose
  .connect(process.env.MONGO_URI, {
    useNewUrlParser: true,
  })
  .then(() => {
    console.log("MongoDB connected!!");
  })
  .catch((err) => {
    console.log("Failed to connect to MongoDB", err);
  });

mongoose.set("useNewUrlParser", true);
mongoose.set("useFindAndModify", false);
mongoose.set("useCreateIndex", true);

const origin =
  process.env.NODE_ENV === "development" ? "http://localhost:3000" : "https://amindivar.vercel.app";

app.use(
  cors({
    credentials: true,
    origin: origin,
  })
);

app.use(cookieParser(process.env.COOKIE_PARSER_SECRET || "COOKIE PARSER SECRET"));

app.use("/api/user", userRouter);
app.use("/api/posts", postRouter);
app.use("/api/post-category", postCategoryRouter);
app.use("/api/conversation", conversationRouter);
app.use("/api/messages", messageRouter);

app.get('/',(req,res)=>{
  res.json('server start')
})
//? PORT
const port = process.env.PORT || 5000;
const server = http.createServer(app)
server.listen(port, () => console.log(`listening on port ${port}`));

const io = new Server(server,{
  cors: {
      origin: "https://amindivar.vercel.app",
      methods: ["GET", "POST"],
      credentials: true,
      transports: ['websocket', 'polling'],
  },
  allowEIO3: true
  })
  let users = [];

const addUser = (userId, socketId) => {
  !users.some((user) => user.userId === userId) &&
    users.push({ userId, socketId });
};

const removeUser = (socketId) => {
  users = users.filter((user) => user.socketId !== socketId);
};

const getUser = (userId) => {
  return users.find((user) => user.userId === userId);
};

io.on("connection", (socket) => {
  //when ceonnect
  console.log("a user connected.");
  //take userId and socketId from user
  socket.on("addUser", (userId) => {
    addUser(userId, socket.id);
    io.emit('users:update', Array.from(users.values()));
  });

  //send and get message
  socket.on("sendMessage", ({ senderId, receiverId, text }) => {
    const user = getUser(receiverId);
    if (text.trim().length === 0) return null
    if(user){
      io.to(user.socketId).emit("getMessage", {
        senderId,
        text,
      });
    }
  });
  socket.on("typing", ({ senderId,receiverId }) => {
    socket.broadcast.emit("typing", { senderId,receiverId });
  });

  socket.on("stopTyping", () => {
    socket.broadcast.emit("stopTyping");
  });
  
  //when disconnect
  socket.on("disconnect", () => {
    console.log("a user disconnected!");
    socket.broadcast.emit("stopTyping");
    removeUser(socket.id);
    io.emit("getUsers", users);
  });
});