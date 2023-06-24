import mongoose from "mongoose";

const MessageSchema = new mongoose.Schema(
  {
    conversationId: {
      type: String,
    },
    sender: {
      type: String,
    },
    text: {
      type: String,
      trim:true,
      minLength:1
    },
  },
  { timestamps: true }
);

export default mongoose.model("Message", MessageSchema);