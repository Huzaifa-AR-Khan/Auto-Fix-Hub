const mongoose = require("mongoose");
const repairRequestSchema = new mongoose.Schema({
    customerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    mechanicId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null
    },
    categoryId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "ServiceCategory",
        required: true
    },
    title: {
        type: String,
        required: true,
        trim: true
    },
    description: {
        type: String,
        required: true
    },
    serviceType: {
        type: String,
        enum: ["Door-to-Door", "Workshop Visit"],
        default: "Door-to-Door"
    },
    location: {
        type: String,
        required: true
    },
    issuePhoto: {
        type: String,
        default: null
    },
    estimatedCost: {
        type: Number,
        default: 0,
        min: 0
    },
    status: {
        type: String,
        enum: ["open", "assigned", "in_progress", "completed", "cancelled"],
        default: "open"
    }
}, { timestamps: true });
const RepairRequest = mongoose.model("RepairRequest", repairRequestSchema);
module.exports = RepairRequest;