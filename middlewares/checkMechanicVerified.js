const MechanicProfile = require("../models/MechanicProfile");

const checkMechanicVerified = async (req, res, next) => {
    try {
        const profile = await MechanicProfile.findOne({ userId: req.user._id });

        if (!profile) {
            return res.status(404).json({
                message: "Mechanic profile not found."
            });
        }

        if (profile.verificationStatus !== "approved") {
            return res.status(403).json({
                message: `Your account status is '${profile.verificationStatus}'. Admin approval is required first.`
            });
        }

        req.mechanicProfile = profile;
        next();
    } catch (error) {
        return res.status(500).json({
            message: "Error verifying mechanic status.",
            error: error.message
        });
    }
};

module.exports = checkMechanicVerified;