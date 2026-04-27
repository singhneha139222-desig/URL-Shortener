const premiumCheck = (req, res, next) => {
  if (!req.user.isPremium) {
    return res.status(403).json({
      message: 'This feature is available for premium users only.',
      upgrade: true
    });
  }
  next();
};

module.exports = premiumCheck;
