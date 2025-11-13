
const { configurations } = require('../config/config');
const { StatusCodes } = require('http-status-codes');
const jwt = require('jsonwebtoken');
const { io } = require("../../app");

const PublicRoutes = [
  "/api/v1/auth/login",
  "/api/v1/auth/resetPassword",
  "/api/v1/auth/forgotPassword",
  "/api/v1/auth/setNewPassword"
];

exports.verifyToken = async (req, res, next) => {
  const path = req.path;
  if (PublicRoutes.includes(path)) {
    return next();
  }

  const authHeader = req.header("Authorization");

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    io.emit("loginerror", {
      status: 2,
      data: "Access denied. No token provided.",
    });
    return res.status(StatusCodes.OK).json({ status: 2, data: "Access denied. No token provided." });
  }

  const token = authHeader.split(" ")[1];
  try {
    jwt.verify(token, configurations.jwtSecret, (err, decoded) => {
      if (err) {
        const errorMessage = err.name === "TokenExpiredError"
          ? "Token has expired"
          : "Invalid token";

        io.emit("loginerror", { status: 2, data: "errorMessage", token });
        return res.status(StatusCodes.OK).json({ status: 2, data: errorMessage });
      }

      const email = decoded.email.email;
      const findloginuser = configurations.userSession.find((session) => {
        return session.email === email && session.token === token;
      });

      if (findloginuser) {
        req.user = findloginuser; // Attach the user info to the request
        findloginuser.lastActivity = Date.now(); // Update last activity time
        return next();
      } else {
        // io.emit("loginerror", {
        //   status: 2,
        //   data: "Unauthorized",
        //   token,
        // });
        return res.status(StatusCodes.OK).json({ status: 2, data: "Unauthorized" });
      }
    });
  } catch (error) {
    console.error('Token verification error:', error);
    io.emit("loginerror", { status: 2, data: "Invalid token.", token });
    return res.status(StatusCodes.OK).json({ status: 2, data: "Invalid token." });
  }
};
