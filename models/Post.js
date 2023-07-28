import mongoose from "mongoose";
import mongoosePaginate from "mongoose-paginate-v2";

const PostSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    slug: { type: String, required: true },
    description: { type: String, required: true },
    hashId: { type: String, required: true, unique: true },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "PostCategory",
      required: true,
    },
    price: { type: Number, required: true },
    image: { type: Object},
    verify:{ type: Boolean, default: false },
    isBookmarked: { type: Boolean, default: false },
    bookmarkedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    isNetting: { type: Boolean, default: false },
    creator: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  {
    timestamps: true
  }
);
PostSchema.plugin(mongoosePaginate);

export default mongoose.model("Post", PostSchema);
