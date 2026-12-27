const mongoose = require("mongoose");
const connection = mongoose.connection;

connection.on("connected", () => {
    console.log("Database Connection Established");
});
connection.on("error", (error) => {
    console.log("Database Connection Error:", error.message);
});
connection.on("disconnected", () => {
    console.log("Database Disconnected");
});
mongoose.connect("mongodb://127.0.0.1:27017/autofix_hub")
    .then(() => {
        console.log("MongoDB Connected Successfully");
    })
    .catch((error) => {
        console.log("Connection Failed:", error.message);
        process.exit(1);
    });
module.exports = connection;