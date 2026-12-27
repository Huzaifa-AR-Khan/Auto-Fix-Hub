const mongoose = require("mongoose");
const serviceCategorySchema = new mongoose.Schema({
    categoryName: {
        type: String,
        required: true,
        unique: true,
        trim: true
    },
    baseInspectionFee: {
        type: Number,
        required: true,
        min: 0
    }
}, { timestamps: true });
const ServiceCategory = mongoose.model("ServiceCategory", serviceCategorySchema);
module.exports = ServiceCategory;