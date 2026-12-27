const mongoose = require("mongoose");
const reviewSchema = new mongoose.Schema({
    requestId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "RepairRequest",
        required: true,
        unique: true
    },
    customerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    mechanicId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    rating: {
        type: Number,
        required: true,
     validate: {
        validator: function (value) {
            return value >= 1 && value <= 5;
        },
        message: "Rating must be a whole number between 1 and 5"
    }
    },
    comment: {
        type: String,
        trim: true,
        default: ""
    }
}, { timestamps: true });
const Review = mongoose.model("Review", reviewSchema);
module.exports = Review;