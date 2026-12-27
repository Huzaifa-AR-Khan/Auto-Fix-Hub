const mongoose = require("mongoose");
const mechanicProfileSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        unique: true
    },
    specialization: {
        type: String,
        required: true
    },
    experienceYears: {
        type: Number,
        required: true,
        min: 0
    },
    workshopAddress: {
        type: String,
        required: true
    },
    availabilitySlots: {
        type: [String],
        default: []
    },
    verificationDocument: {
        type: String,
        default: null
    },
    verificationStatus: {
        type: String,
        enum: ["pending", "approved", "rejected"],
        default: "pending"
    },
    verifiedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null
    }
}, { timestamps: true });
const MechanicProfile = mongoose.model("MechanicProfile", mechanicProfileSchema);
module.exports = MechanicProfile;