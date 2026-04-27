const { nanoid } = require('nanoid');
const validator = require('validator');
const QRCode = require('qrcode');
const UAParser = require('ua-parser-js');
const Url = require('../models/Url');

// POST /api/url/shorten
exports.shortenUrl = async (req, res) => {
  try {
    const { originalUrl, customAlias, expiryDate } = req.body;

    // Validate URL
    if (!originalUrl) {
      return res.status(400).json({ message: 'URL is required.' });
    }

    if (!validator.isURL(originalUrl, { require_protocol: true })) {
      return res.status(400).json({ message: 'Please provide a valid URL (include http:// or https://).' });
    }

    let shortCode;

    // Custom alias
    if (customAlias) {

      // Validate alias format
      if (!/^[a-zA-Z0-9_-]{3,30}$/.test(customAlias)) {
        return res.status(400).json({
          message: 'Alias must be 3-30 characters (letters, numbers, hyphens, underscores).'
        });
      }

      // Check if alias is taken
      const existing = await Url.findOne({ shortCode: customAlias });
      if (existing) {
        return res.status(409).json({ message: 'This alias is already taken.' });
      }

      shortCode = customAlias;
    } else {
      shortCode = nanoid(7);
    }

    // Expiry date
    let expiry = null;
    if (expiryDate) {
      expiry = new Date(expiryDate);
      if (expiry <= new Date()) {
        return res.status(400).json({ message: 'Expiry date must be in the future.' });
      }
    }

    // Check for duplicate URL by same user
    const duplicate = await Url.findOne({
      originalUrl,
      userId: req.user._id,
      expiryDate: { $eq: null }
    });

    if (duplicate && !customAlias) {
      const shortUrl = `${process.env.BASE_URL}/${duplicate.shortCode}`;
      return res.json({
        message: 'You already shortened this URL!',
        url: {
          ...duplicate.toObject(),
          shortUrl
        }
      });
    }

    // Create URL
    const url = await Url.create({
      originalUrl,
      shortCode,
      userId: req.user._id,
      isCustomAlias: !!customAlias,
      expiryDate: expiry
    });

    const shortUrl = `${process.env.BASE_URL}/${shortCode}`;

    res.status(201).json({
      message: 'URL shortened successfully!',
      url: {
        ...url.toObject(),
        shortUrl
      }
    });
  } catch (error) {
    console.error('Shorten URL error:', error);
    res.status(500).json({ message: 'Server error. Please try again.' });
  }
};

// GET /api/url/user-links
exports.getUserLinks = async (req, res) => {
  try {
    const { page = 1, limit = 10, search = '', sort = '-createdAt' } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const query = { userId: req.user._id };

    if (search) {
      query.$or = [
        { originalUrl: { $regex: search, $options: 'i' } },
        { shortCode: { $regex: search, $options: 'i' } }
      ];
    }

    const [urls, total] = await Promise.all([
      Url.find(query)
        .sort(sort)
        .skip(skip)
        .limit(parseInt(limit))
        .select('-visitHistory'),
      Url.countDocuments(query)
    ]);

    const baseUrl = process.env.BASE_URL;
    const urlsWithShortUrl = urls.map(url => ({
      ...url.toObject(),
      shortUrl: `${baseUrl}/${url.shortCode}`,
      isExpired: url.isExpired()
    }));

    res.json({
      urls: urlsWithShortUrl,
      pagination: {
        total,
        page: parseInt(page),
        pages: Math.ceil(total / parseInt(limit)),
        limit: parseInt(limit)
      }
    });
  } catch (error) {
    console.error('Get user links error:', error);
    res.status(500).json({ message: 'Server error.' });
  }
};

// GET /api/url/analytics/:id
exports.getAnalytics = async (req, res) => {
  try {
    const url = await Url.findOne({
      _id: req.params.id,
      userId: req.user._id
    });

    if (!url) {
      return res.status(404).json({ message: 'URL not found.' });
    }

    // Basic analytics for all users
    const analytics = {
      totalClicks: url.clicks,
      shortCode: url.shortCode,
      originalUrl: url.originalUrl,
      shortUrl: `${process.env.BASE_URL}/${url.shortCode}`,
      createdAt: url.createdAt,
      isExpired: url.isExpired(),
      expiryDate: url.expiryDate
    };

    // Detailed analytics
    const visits = url.visitHistory || [];

    // Click trends (last 7 days)
    const last7Days = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      date.setHours(0, 0, 0, 0);
      const nextDate = new Date(date);
      nextDate.setDate(nextDate.getDate() + 1);

      const count = visits.filter(v => {
        const vDate = new Date(v.timestamp);
        return vDate >= date && vDate < nextDate;
      }).length;

      last7Days.push({
        date: date.toISOString().split('T')[0],
        clicks: count
      });
    }

    // Browser breakdown
    const browsers = {};
    visits.forEach(v => {
      const b = v.browser || 'Unknown';
      browsers[b] = (browsers[b] || 0) + 1;
    });

    // OS breakdown
    const operatingSystems = {};
    visits.forEach(v => {
      const o = v.os || 'Unknown';
      operatingSystems[o] = (operatingSystems[o] || 0) + 1;
    });

    // Device breakdown
    const devices = {};
    visits.forEach(v => {
      const d = v.device || 'Desktop';
      devices[d] = (devices[d] || 0) + 1;
    });

    analytics.clickTrends = last7Days;
    analytics.browsers = browsers;
    analytics.operatingSystems = operatingSystems;
    analytics.devices = devices;
    analytics.recentVisits = visits.slice(-20).reverse();

    res.json({ analytics });
  } catch (error) {
    console.error('Analytics error:', error);
    res.status(500).json({ message: 'Server error.' });
  }
};

// GET /api/url/stats
exports.getDashboardStats = async (req, res) => {
  try {
    const userId = req.user._id;

    const [totalLinks, urls] = await Promise.all([
      Url.countDocuments({ userId }),
      Url.find({ userId }).select('clicks')
    ]);

    const totalClicks = urls.reduce((sum, url) => sum + url.clicks, 0);

    res.json({
      totalLinks,
      totalClicks
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error.' });
  }
};

// DELETE /api/url/:id
exports.deleteUrl = async (req, res) => {
  try {
    const url = await Url.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id
    });

    if (!url) {
      return res.status(404).json({ message: 'URL not found.' });
    }

    res.json({ message: 'URL deleted successfully.' });
  } catch (error) {
    res.status(500).json({ message: 'Server error.' });
  }
};

// GET /api/url/qr/:id
exports.generateQR = async (req, res) => {
  try {
    const url = await Url.findOne({
      _id: req.params.id,
      userId: req.user._id
    });

    if (!url) {
      return res.status(404).json({ message: 'URL not found.' });
    }

    const shortUrl = `${process.env.BASE_URL}/${url.shortCode}`;
    const qrDataUrl = await QRCode.toDataURL(shortUrl, {
      width: 300,
      margin: 2,
      color: {
        dark: '#1a1a2e',
        light: '#ffffff'
      }
    });

    res.json({ qr: qrDataUrl, shortUrl });
  } catch (error) {
    res.status(500).json({ message: 'Server error.' });
  }
};

// GET /:shortCode — redirect handler
exports.redirectUrl = async (req, res) => {
  try {
    const { shortCode } = req.params;
    const url = await Url.findOne({ shortCode });

    if (!url) {
      return res.status(404).sendFile('404.html', { root: './public' });
    }

    // Check expiry
    if (url.isExpired()) {
      return res.status(410).sendFile('404.html', { root: './public' });
    }

    // Track visit
    const parser = new UAParser(req.headers['user-agent']);
    const browserInfo = parser.getBrowser();
    const osInfo = parser.getOS();
    const deviceInfo = parser.getDevice();

    url.clicks += 1;
    url.visitHistory.push({
      timestamp: new Date(),
      userAgent: req.headers['user-agent'],
      browser: browserInfo.name || 'Unknown',
      os: osInfo.name || 'Unknown',
      device: deviceInfo.type || 'Desktop',
      referrer: req.headers.referer || 'Direct',
      ip: req.ip
    });

    await url.save();

    return res.redirect(url.originalUrl);
  } catch (error) {
    console.error('Redirect error:', error);
    res.status(500).json({ message: 'Server error.' });
  }
};
