import jwt from "jsonwebtoken";
import User from "../models/User.js";

const clearAuthCookie = (res) => {
  res.clearCookie("token", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  });
};

const verifyTokenCandidates = (candidates) => {
  let lastError = null;
  for (const token of candidates) {
    try {
      return jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError;
};

export const protect = async (req, res, next) => {
  try {
    const bearerToken =
      req.headers.authorization && req.headers.authorization.startsWith("Bearer ")
        ? req.headers.authorization.split(" ")[1]
        : null;
    const cookieToken = req.cookies?.token || null;

    const candidates = [bearerToken, cookieToken].filter(
      (t, idx, arr) => Boolean(t) && arr.indexOf(t) === idx
    );

    if (candidates.length === 0) {
      return res.status(401).json({
        success: false,
        message: "Not authorized. Please login.",
      });
    }

    const decoded = verifyTokenCandidates(candidates);

    const user = await User.findById(decoded.id).select("-password");

    if (!user) {
      clearAuthCookie(res);
      return res.status(401).json({
        success: false,
        message: "User not found.",
      });
    }

    req.user = user;

    next();
  } catch (error) {
    clearAuthCookie(res);
    if (error?.name === "TokenExpiredError" || error?.name === "JsonWebTokenError") {
      console.warn(`Auth failed: ${error.message}`);
    } else {
      console.error(error);
    }

    return res.status(401).json({
      success: false,
      message: "Invalid or expired token.",
    });
  }
};