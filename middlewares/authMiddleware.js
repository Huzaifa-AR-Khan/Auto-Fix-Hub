const jwt = require("jsonwebtoken");
const User = require("../models/User");

const JWT_SECRET = "autofix_super_secret_key_2026";

// 1. Verify JWT Token from HttpOnly Cookie
const verifyToken = async (req, res, next) => {
    try {
        const token = req.cookies.token;

        if (!token) {
            return res.status(401).json({
                message: "Access denied. Please login first."
            });
        }

        const decoded = jwt.verify(token, JWT_SECRET);
        const user = await User.findById(decoded.id).select("-password");

        if (!user) {
            return res.status(401).json({
                message: "User not found. Invalid token."
            });
        }

        req.user = user;
        next();
    } catch (error) {
        return res.status(401).json({
            message: "Invalid or expired token.",
            error: error.message
        });
    }
};

// 2. Role-Based Access Control (RBAC)
const authorizeRoles = (...allowedRoles) => {
    return (req, res, next) => {
        if (!req.user || !allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                message: `Forbidden: Only [${allowedRoles.join(", ")}] can access this route.`
            });
        }
        next();
    };
};

module.exports = { verifyToken, authorizeRoles, JWT_SECRET };