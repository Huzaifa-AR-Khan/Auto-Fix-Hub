const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const cookieParser = require("cookie-parser");
const cors = require("cors");

// Database Connection Instance
const connection = require("./config/db");

// Models
const User = require("./models/User");
const MechanicProfile = require("./models/MechanicProfile");
const ServiceCategory = require("./models/ServiceCategory");
const RepairRequest = require("./models/RepairRequest");
const Review = require("./models/Review");

// Middlewares
const { verifyToken, authorizeRoles, JWT_SECRET } = require("./middlewares/authMiddleware");
const checkMechanicVerified = require("./middlewares/checkMechanicVerified");
const upload = require("./middlewares/upload");

const app = express();
const PORT = 5000;

// =====================================
// GLOBAL MIDDLEWARES
// =====================================
app.use(express.json());
app.use(cookieParser());
app.use(cors({
    origin: "http://localhost:3000",
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true
}));

// Serve uploaded files statically
app.use("/uploads", express.static("uploads"));

// Home Route
app.get("/", (req, res) => {
    res.send("AutoFix Hub Backend Server is Running");
});

// =====================================
// 1. AUTHENTICATION ROUTES
// =====================================

// Register (Customer, Mechanic, or Admin)
// Use form-data in Postman if uploading a verificationDocument for Mechanic
app.post("/api/auth/register", upload.single("verificationDocument"), async (req, res) => {
    try {
        const {
            name, email, password, phone, address, role,
            specialization, experienceYears, workshopAddress, availabilitySlots
        } = req.body;

        if (!name || !email || !password || !phone || !address) {
            return res.status(400).json({ message: "Name, email, password, phone, and address are required." });
        }

        const userRole = role || "customer";
        if (!["admin", "mechanic", "customer"].includes(userRole)) {
            return res.status(400).json({ message: "Invalid role. Must be admin, mechanic, or customer." });
        }

        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(409).json({ message: "Email is already registered." });
        }

        // Hash password directly using bcrypt
        const hashedPassword = await bcrypt.hash(password, 10);

        const user = await User.create({
            name,
            email,
            password: hashedPassword,
            phone,
            address,
            role: userRole
        });

        let mechanicProfile = null;
        if (userRole === "mechanic") {
            if (!specialization || experienceYears === undefined || !workshopAddress) {
                return res.status(400).json({
                    message: "Mechanics must provide specialization, experienceYears, and workshopAddress."
                });
            }

            // Parse availabilitySlots if sent as comma-separated text in form-data
            let slots = [];
            if (typeof availabilitySlots === "string") {
                slots = availabilitySlots.split(",").map((s) => s.trim());
            } else if (Array.isArray(availabilitySlots)) {
                slots = availabilitySlots;
            }

            mechanicProfile = await MechanicProfile.create({
                userId: user._id,
                specialization,
                experienceYears: Number(experienceYears),
                workshopAddress,
                availabilitySlots: slots,
                verificationDocument: req.file ? req.file.path : null,
                verificationStatus: "pending"
            });
        }

        res.status(201).json({
            message: "Registration successful",
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role
            },
            mechanicProfile
        });
    } catch (error) {
        res.status(500).json({ message: "Registration failed", error: error.message });
    }
});

// Login (Issues JWT inside an HttpOnly cookie)
app.post("/api/auth/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ message: "Email and password are required." });
        }

        const user = await User.findOne({ email });
        if (!user) {
            return res.status(401).json({ message: "Invalid email or password." });
        }

        const isPasswordCorrect = await bcrypt.compare(password, user.password);
        if (!isPasswordCorrect) {
            return res.status(401).json({ message: "Invalid email or password." });
        }

        const token = jwt.sign(
            { id: user._id, role: user.role },
            JWT_SECRET,
            { expiresIn: "1d" }
        );

        res.cookie("token", token, {
            httpOnly: true,
            sameSite: "strict",
            maxAge: 24 * 60 * 60 * 1000 // 1 day
        });

        res.status(200).json({
            message: "Login successful",
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });
    } catch (error) {
        res.status(500).json({ message: "Login failed", error: error.message });
    }
});

// Logout (Clears auth cookie)
app.post("/api/auth/logout", verifyToken, (req, res) => {
    res.clearCookie("token");
    res.status(200).json({ message: "Logged out successfully." });
});

// =====================================
// 2. ADMIN ROUTES
// =====================================

// Get all pending mechanics (joined with User details)
app.get("/api/admin/mechanics/pending", verifyToken, authorizeRoles("admin"), async (req, res) => {
    try {
        const pendingMechanics = await MechanicProfile.find({ verificationStatus: "pending" })
            .populate("userId", "name email phone address");

        res.status(200).json(pendingMechanics);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Approve or Reject a mechanic (Dynamic route parameter :mechanicId)
app.patch("/api/admin/mechanics/:mechanicId/verify", verifyToken, authorizeRoles("admin"), async (req, res) => {
    try {
        const { status } = req.body; // "approved" or "rejected"
        if (!["approved", "rejected"].includes(status)) {
            return res.status(400).json({ message: "Status must be 'approved' or 'rejected'." });
        }

        const profile = await MechanicProfile.findOneAndUpdate(
            { userId: req.params.mechanicId },
            { verificationStatus: status, verifiedBy: req.user._id },
            { new: true, runValidators: true }
        ).populate("userId", "name email");

        if (!profile) {
            return res.status(404).json({ message: "Mechanic profile not found." });
        }

        res.status(200).json({
            message: `Mechanic has been ${status}.`,
            profile
        });
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

// =====================================
// 3. SERVICE CATEGORY ROUTES
// =====================================

// Create a category (Admin only)
app.post("/api/categories", verifyToken, authorizeRoles("admin"), async (req, res) => {
    try {
        const category = await ServiceCategory.create(req.body);
        res.status(201).json(category);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

// Get all categories (Public)
app.get("/api/categories", async (req, res) => {
    try {
        const categories = await ServiceCategory.find();
        res.status(200).json(categories);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// =====================================
// 4. REPAIR REQUEST ROUTES (CRUD + POPULATE)
// =====================================

// Create a repair request (Customer only, optional issuePhoto upload)
app.post("/api/requests", verifyToken, authorizeRoles("customer"), upload.single("issuePhoto"), async (req, res) => {
    try {
        const { categoryId, title, description, serviceType, location } = req.body;

        const request = await RepairRequest.create({
            customerId: req.user._id,
            categoryId,
            title,
            description,
            serviceType: serviceType || "Door-to-Door",
            location,
            issuePhoto: req.file ? req.file.path : null
        });

        res.status(201).json({
            message: "Repair request created successfully.",
            request
        });
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

// Get repair requests (Role-scoped + populated)
app.get("/api/requests", verifyToken, async (req, res) => {
    try {
        let filter = {};
        if (req.user.role === "customer") {
            filter = { customerId: req.user._id };
        } else if (req.user.role === "mechanic") {
            filter = {
                $or: [
                    { status: "open" },
                    { mechanicId: req.user._id }
                ]
            };
        }

        const requests = await RepairRequest.find(filter)
            .populate("customerId", "name email phone address")
            .populate("mechanicId", "name email phone")
            .populate("categoryId", "categoryName baseInspectionFee");

        res.status(200).json(requests);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Get single repair request by ID (Dynamic route :requestId)
app.get("/api/requests/:requestId", verifyToken, async (req, res) => {
    try {
        const request = await RepairRequest.findById(req.params.requestId)
            .populate("customerId", "name email phone address")
            .populate("mechanicId", "name email phone")
            .populate("categoryId", "categoryName baseInspectionFee");

        if (!request) {
            return res.status(404).json({ message: "Repair request not found." });
        }

        res.status(200).json(request);
    } catch (error) {
        res.status(400).json({ message: "Invalid request ID.", error: error.message });
    }
});

// Mechanic accepts an open request (Must be verified by Admin)
app.patch("/api/requests/:requestId/accept", verifyToken, authorizeRoles("mechanic"), checkMechanicVerified, async (req, res) => {
    try {
        const request = await RepairRequest.findById(req.params.requestId);
        if (!request) {
            return res.status(404).json({ message: "Repair request not found." });
        }
        if (request.status !== "open") {
            return res.status(400).json({ message: "This request is no longer open." });
        }

        request.mechanicId = req.user._id;
        request.status = "assigned";
        await request.save();

        res.status(200).json({ message: "Job accepted successfully.", request });
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

// Assigned mechanic updates job status & estimatedCost
app.patch("/api/requests/:requestId/status", verifyToken, authorizeRoles("mechanic"), checkMechanicVerified, async (req, res) => {
    try {
        const { status, estimatedCost } = req.body;
        const request = await RepairRequest.findById(req.params.requestId);

        if (!request) {
            return res.status(404).json({ message: "Repair request not found." });
        }
        if (!request.mechanicId || request.mechanicId.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: "You are not assigned to this job." });
        }

        if (status) request.status = status;
        if (estimatedCost !== undefined) request.estimatedCost = estimatedCost;
        await request.save();

        res.status(200).json({ message: "Job status updated.", request });
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

// Delete an unassigned request (Customer or Admin)
app.delete("/api/requests/:requestId", verifyToken, authorizeRoles("customer", "admin"), async (req, res) => {
    try {
        const request = await RepairRequest.findById(req.params.requestId);
        if (!request) {
            return res.status(404).json({ message: "Repair request not found." });
        }
        if (req.user.role === "customer" && request.customerId.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: "You can only delete your own requests." });
        }
        if (request.status !== "open" && req.user.role !== "admin") {
            return res.status(400).json({ message: "Cannot delete a request that is already assigned or completed." });
        }

        await RepairRequest.findByIdAndDelete(req.params.requestId);
        res.status(200).json({ message: "Repair request deleted successfully." });
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

// =====================================
// 5. REVIEW ROUTES
// =====================================

// Submit a review for a completed repair request (Customer only)
app.post("/api/requests/:requestId/review", verifyToken, authorizeRoles("customer"), async (req, res) => {
    try {
        const { rating, comment } = req.body;
        const request = await RepairRequest.findById(req.params.requestId);

        if (!request) {
            return res.status(404).json({ message: "Repair request not found." });
        }
        if (request.customerId.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: "You can only review your own repair requests." });
        }
        if (request.status !== "completed") {
            return res.status(400).json({ message: "You can only review a completed repair." });
        }

        const review = await Review.create({
            requestId: request._id,
            customerId: req.user._id,
            mechanicId: request.mechanicId,
            rating,
            comment
        });

        res.status(201).json({ message: "Review submitted successfully.", review });
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

// =====================================
// 404 FALLBACK ROUTE
// =====================================
app.use((req, res) => {
    res.status(404).json({ message: "Route not found." });
});

// =====================================
// START SERVER AFTER DB CONNECTION
// =====================================
connection.once("connected", () => {
    app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
    });
});